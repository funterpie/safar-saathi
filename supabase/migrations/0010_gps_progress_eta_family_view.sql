-- GPS-driven progress along the route, per-leg ETA core, richer family view. Already applied to project dqgxowqslrsepgberibe.
create or replace function public.traffic_snapshot(p_route uuid)
returns table (stop_id uuid, stop_name text, seq int, avg_kmh numeric, samples int, level text, source text)
language plpgsql volatile security definer set search_path = public as $$
declare cached public.traffic_cache; fresh jsonb;
begin
  select * into cached from public.traffic_cache where route_id = p_route;
  if not found or cached.computed_at < now() - interval '15 seconds' then
    select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) into fresh from public.traffic_compute(p_route) t;
    insert into public.traffic_cache (route_id, computed_at, payload) values (p_route, now(), fresh)
    on conflict (route_id) do update set computed_at = excluded.computed_at, payload = excluded.payload;
  else
    fresh := cached.payload;
  end if;
  return query select (x->>'stop_id')::uuid, x->>'stop_name', (x->>'seq')::int, (x->>'avg_kmh')::numeric, (x->>'samples')::int, x->>'level', x->>'source'
               from jsonb_array_elements(fresh) x order by (x->>'seq')::int;
end $$;
revoke execute on function public.traffic_snapshot(uuid) from authenticated, public, anon;

create or replace function public.get_traffic(p_route uuid)
returns table (stop_id uuid, stop_name text, seq int, avg_kmh numeric, samples int, level text, source text)
language plpgsql volatile security definer set search_path = public as $$
begin
  perform public.require_role(array['passenger','agent','conductor','driver','manager']);
  return query select * from public.traffic_snapshot(p_route);
end $$;

create or replace function public.bus_progress(p_bus uuid) returns table (seg int, frac numeric, fresh boolean)
language plpgsql stable security definer set search_path = public as $$
declare b public.buses; r record; best numeric := 1e18; bs int; bf numeric := 0; k numeric; px numeric; py numeric; x1 numeric; y1 numeric; x2 numeric; y2 numeric; dx numeric; dy numeric; t numeric; d numeric;
begin
  select * into b from public.buses where id = p_bus;
  if b.id is null then return; end if;
  bs := b.current_stop_seq;
  if b.lat is null or b.loc_updated_at is null or b.loc_updated_at < now() - interval '3 minutes' then
    return query select bs, 0::numeric, false; return;
  end if;
  k := cos(radians(b.lat)) * 111.32; px := b.lng * k; py := b.lat * 110.57;
  for r in select s1.seq as sq, s1.lat as la1, s1.lng as lo1, s2.lat as la2, s2.lng as lo2
           from public.stops s1 join public.stops s2 on s2.route_id = s1.route_id and s2.seq = s1.seq + 1
           where s1.route_id = b.route_id order by s1.seq loop
    x1 := r.lo1 * k; y1 := r.la1 * 110.57; x2 := r.lo2 * k; y2 := r.la2 * 110.57; dx := x2 - x1; dy := y2 - y1;
    t := case when dx * dx + dy * dy = 0 then 0 else least(1, greatest(0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy))) end;
    d := (px - (x1 + t * dx)) ^ 2 + (py - (y1 + t * dy)) ^ 2;
    if d < best then best := d; bs := r.sq; bf := t; end if;
  end loop;
  if best > 2.25 then return query select b.current_stop_seq, 0::numeric, false; return; end if;
  return query select bs, round(bf, 3), true;
end $$;
revoke execute on function public.bus_progress(uuid) from authenticated, public, anon;

create or replace function public.bus_eta_core(p_bus uuid, p_stop uuid)
returns table (stops_away int, minutes numeric, eta_time timestamptz, level text, source text)
language plpgsql volatile security definer set search_path = public as $$
declare tgt public.stops; b public.buses; pg record; secs numeric; worst numeric; live boolean;
begin
  select * into tgt from public.stops where id = p_stop;
  select * into b from public.buses where id = p_bus;
  if tgt.id is null or b.id is null or tgt.route_id <> b.route_id then return; end if;
  select * into pg from public.bus_progress(p_bus);
  if tgt.seq <= pg.seg then return; end if;
  with tr as (select t.seq as sq, t.avg_kmh as kmh, t.samples as smp from public.traffic_snapshot(tgt.route_id) t),
  legs as (
    select least(greatest(28.0 / greatest(coalesce(tr.kmh, 28), 5), 1.0), 3.0) as f, s.leg_seconds as lsec,
           case when s.seq = pg.seg + 1 then (1 - pg.frac) else 1 end as w
    from public.stops s left join tr on tr.sq = s.seq
    where s.route_id = tgt.route_id and s.seq > pg.seg and s.seq <= tgt.seq
  )
  select sum(lsec * f * w + 30), max(f), (select coalesce(bool_or(smp > 0), false) from tr) into secs, worst, live from legs;
  return query select (tgt.seq - pg.seg)::int, round(secs / 60.0, 1), now() + secs * interval '1 second',
    (case when worst >= 1.8 then 'jam' when worst >= 1.25 then 'slow' else 'free' end)::text, (case when live then 'live' else 'estimate' end)::text;
end $$;
revoke execute on function public.bus_eta_core(uuid, uuid) from authenticated, public, anon;

create or replace function public.get_eta(p_stop uuid)
returns table (bus_id uuid, bus_number text, status text, stops_away int, minutes numeric, eta_time timestamptz, planned_time time, level text, source text)
language plpgsql volatile security definer set search_path = public as $$
declare tgt public.stops;
begin
  perform public.require_role(array['passenger','agent','conductor','driver','manager']);
  select * into tgt from public.stops where id = p_stop;
  if not found then raise exception 'stop not found'; end if;
  return query
  select b.id, b.number, b.status, c.stops_away, c.minutes, c.eta_time,
         (select bst.planned_time from public.bus_stop_times bst where bst.bus_id = b.id and bst.stop_id = tgt.id), c.level, c.source
  from public.buses b cross join lateral public.bus_eta_core(b.id, p_stop) c
  where b.route_id = tgt.route_id order by c.minutes;
end $$;

create or replace function public.get_trip_public(p_token text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare r record; pg record; v_pick text; v_dest text; v_next text; v_pos numeric; v_prog numeric; v_min numeric; v_time timestamptz; v_level text; v_src text; v_dseq int; v_maxseq int;
begin
  select t.ended_at, t.last_lat, t.last_lng, t.last_loc_at, t.sos_at, t.bus_id, t.destination_stop_id, t.pickup_stop_id,
         b.number as bus_number, b.lat as bus_lat, b.lng as bus_lng, b.loc_updated_at as bus_loc_at, b.speed_kmh, b.route_id,
         rt.code as route_code, rt.name as route_name, rt.total_km
    into r
  from public.trips t join public.buses b on b.id = t.bus_id join public.routes rt on rt.id = b.route_id
  where t.share_token = p_token;
  if not found then return null; end if;
  if r.ended_at is not null then
    return json_build_object('ended', true, 'bus_number', r.bus_number, 'route_code', r.route_code);
  end if;
  select name into v_pick from public.stops where id = r.pickup_stop_id;
  select name, seq into v_dest, v_dseq from public.stops where id = r.destination_stop_id;
  select * into pg from public.bus_progress(r.bus_id);
  select max(seq) into v_maxseq from public.stops where route_id = r.route_id;
  select name into v_next from public.stops where route_id = r.route_id and seq = least(pg.seg + 1, v_maxseq);
  select s1.km + (coalesce(s2.km, s1.km) - s1.km) * pg.frac into v_pos
    from public.stops s1 left join public.stops s2 on s2.route_id = s1.route_id and s2.seq = s1.seq + 1 where s1.route_id = r.route_id and s1.seq = pg.seg;
  v_prog := case when coalesce(r.total_km, 0) > 0 and v_pos is not null then round(100 * v_pos / r.total_km, 1) end;
  if r.destination_stop_id is not null then
    select minutes, eta_time, level, source into v_min, v_time, v_level, v_src from public.bus_eta_core(r.bus_id, r.destination_stop_id);
  end if;
  return json_build_object('ended', false, 'bus_number', r.bus_number, 'route_code', r.route_code, 'route_name', r.route_name,
    'rider_lat', r.last_lat, 'rider_lng', r.last_lng, 'rider_updated_at', r.last_loc_at,
    'bus_lat', r.bus_lat, 'bus_lng', r.bus_lng, 'bus_updated_at', r.bus_loc_at, 'bus_speed_kmh', r.speed_kmh, 'gps_fresh', pg.fresh,
    'sos', r.sos_at is not null, 'pickup', v_pick, 'destination', v_dest, 'next_stop', v_next, 'progress_pct', v_prog,
    'passed_destination', (v_dseq is not null and v_dseq <= pg.seg and pg.fresh),
    'eta_minutes', v_min, 'eta_time', v_time, 'eta_level', v_level, 'eta_source', v_src);
end $$;
revoke execute on function public.get_trip_public(text) from public;
grant execute on function public.get_trip_public(text) to anon, authenticated;
grant execute on function public.get_traffic(uuid), public.get_eta(uuid) to authenticated;
revoke execute on function public.get_traffic(uuid), public.get_eta(uuid) from public, anon;
