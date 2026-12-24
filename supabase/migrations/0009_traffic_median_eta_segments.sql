-- Found by running a simulated bus through a jam: (1) a plain mean hid the jam behind GPS-glitch samples -> use the median and drop impossible
-- speeds; (2) ETA used one route-wide average so a jam on one segment never changed arrival times -> ETA sums every remaining leg,
-- each slowed by the traffic at the stop it is heading to. Already applied to project dqgxowqslrsepgberibe.
create or replace function public.traffic_compute(p_route uuid)
returns table (stop_id uuid, stop_name text, seq int, avg_kmh numeric, samples int, level text, source text)
language plpgsql stable security definer set search_path = public as $$
begin
  return query
  with probes as (
    select bp.lat, bp.lng, bp.speed_kmh from public.bus_positions bp join public.buses b on b.id = bp.bus_id
    where b.route_id = p_route and bp.recorded_at > now() - interval '20 minutes' and bp.speed_kmh is not null and bp.speed_kmh <= 80
  ), nearest as (
    select (select s2.id from public.stops s2 where s2.route_id = p_route order by (s2.lat - p.lat)^2 + (s2.lng - p.lng)^2 limit 1) as sid, p.speed_kmh
    from probes p
  ), base as (
    select case when extract(hour from now() at time zone 'Asia/Karachi') in (7,8,9,16,17,18,19) then 14.0 else 28.0 end as kmh
  ), agg as (
    select s.id as sid, s.name as sname, s.seq as sseq, base.kmh as bkmh,
           count(n.speed_kmh)::int as cnt,
           percentile_cont(0.5) within group (order by n.speed_kmh) as med
    from public.stops s cross join base left join nearest n on n.sid = s.id
    where s.route_id = p_route group by s.id, s.name, s.seq, base.kmh
  )
  select sid, sname, sseq, round(coalesce(med, bkmh)::numeric, 1), cnt,
         case when coalesce(med, bkmh) < 8 then 'jam' when coalesce(med, bkmh) < 18 then 'slow' else 'free' end,
         case when cnt > 0 then 'live' else 'estimate' end
  from agg order by sseq;
end $$;
revoke execute on function public.traffic_compute(uuid) from authenticated, public, anon;

create or replace function public.update_location(p_bus uuid, p_lat float8, p_lng float8) returns void
language plpgsql security definer set search_path = public as $$
declare prev record; dt numeric; dist numeric; spd numeric;
begin
  perform public.require_role(array['conductor','driver','manager']);
  select lat, lng, loc_updated_at into prev from public.buses where id = p_bus;
  if prev.lat is not null and prev.loc_updated_at is not null then
    dt := extract(epoch from (now() - prev.loc_updated_at));
    if dt >= 3 and dt <= 180 then
      dist := 12742 * asin(sqrt(power(sin(radians(p_lat - prev.lat) / 2), 2) + cos(radians(prev.lat)) * cos(radians(p_lat)) * power(sin(radians(p_lng - prev.lng) / 2), 2)));
      spd := round((dist / (dt / 3600.0))::numeric, 1);
      if spd > 80 then spd := null; end if;
    end if;
  end if;
  update public.buses set lat = p_lat, lng = p_lng, loc_updated_at = now(), speed_kmh = coalesce(spd, speed_kmh) where id = p_bus;
  insert into public.bus_positions (bus_id, lat, lng, speed_kmh) values (p_bus, p_lat, p_lng, spd);
end $$;

create or replace function public.get_eta(p_stop uuid)
returns table (bus_id uuid, bus_number text, status text, stops_away int, minutes numeric, eta_time timestamptz, planned_time time, level text, source text)
language plpgsql volatile security definer set search_path = public as $$
declare tgt public.stops;
begin
  perform public.require_role(array['passenger','agent','conductor','driver','manager']);
  select * into tgt from public.stops where id = p_stop;
  if not found then raise exception 'stop not found'; end if;
  return query
  with tr as (select t.seq as sq, t.avg_kmh as kmh, t.samples as smp from public.get_traffic(tgt.route_id) t),
  legs as (
    select b2.id as bid, s.leg_seconds as lsec, least(greatest(28.0 / greatest(coalesce(tr.kmh, 28), 5), 1.0), 3.0) as f
    from public.buses b2
    join public.stops s on s.route_id = tgt.route_id and s.seq > b2.current_stop_seq and s.seq <= tgt.seq
    left join tr on tr.sq = s.seq
    where b2.route_id = tgt.route_id and b2.current_stop_seq < tgt.seq
  ), tot as (
    select bid, sum(lsec * f + 30) as secs, max(f) as worst from legs group by bid
  )
  select b.id, b.number, b.status, (tgt.seq - b.current_stop_seq)::int,
         round(tot.secs / 60.0, 1),
         now() + tot.secs * interval '1 second',
         (select bst.planned_time from public.bus_stop_times bst where bst.bus_id = b.id and bst.stop_id = tgt.id),
         case when tot.worst >= 1.8 then 'jam' when tot.worst >= 1.25 then 'slow' else 'free' end,
         case when (select coalesce(bool_or(tr2.smp > 0), false) from tr tr2) then 'live' else 'estimate' end
  from public.buses b join tot on tot.bid = b.id
  order by 5;
end $$;
revoke execute on function public.get_eta(uuid) from public, anon;
grant execute on function public.get_eta(uuid) to authenticated;
