-- ETA per stop + a 15-second cache for traffic (found by the stress test: uncached get_traffic hit p95 14 s under 25 parallel reads).
-- Already applied to project dqgxowqslrsepgberibe.
alter function public.get_traffic(uuid) rename to traffic_compute;
revoke execute on function public.traffic_compute(uuid) from authenticated, public, anon;

create table public.traffic_cache (
  route_id uuid primary key references public.routes(id) on delete cascade,
  computed_at timestamptz not null,
  payload jsonb not null
);
alter table public.traffic_cache enable row level security;

create or replace function public.get_traffic(p_route uuid)
returns table (stop_id uuid, stop_name text, seq int, avg_kmh numeric, samples int, level text, source text)
language plpgsql volatile security definer set search_path = public as $$
declare cached public.traffic_cache; fresh jsonb;
begin
  perform public.require_role(array['passenger','agent','conductor','driver','manager']);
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
revoke execute on function public.get_traffic(uuid) from public, anon;
grant execute on function public.get_traffic(uuid) to authenticated;

create or replace function public.get_eta(p_stop uuid)
returns table (bus_id uuid, bus_number text, status text, stops_away int, minutes numeric, eta_time timestamptz, planned_time time, level text, source text)
language plpgsql volatile security definer set search_path = public as $$
declare tgt public.stops; kmh numeric; live boolean; factor numeric; lvl text;
begin
  perform public.require_role(array['passenger','agent','conductor','driver','manager']);
  select * into tgt from public.stops where id = p_stop;
  if not found then raise exception 'stop not found'; end if;
  select coalesce(avg(t.avg_kmh), 28), coalesce(bool_or(t.samples > 0), false) into kmh, live from public.get_traffic(tgt.route_id) t;
  factor := least(greatest(28.0 / greatest(kmh, 5), 1.0), 3.0);
  lvl := case when factor >= 1.8 then 'jam' when factor >= 1.25 then 'slow' else 'free' end;
  return query
  select b.id, b.number, b.status, (tgt.seq - b.current_stop_seq)::int,
    round(((select coalesce(sum(s.leg_seconds), 0) from public.stops s where s.route_id = tgt.route_id and s.seq > b.current_stop_seq and s.seq <= tgt.seq) * factor
           + (tgt.seq - b.current_stop_seq) * 30) / 60.0, 1),
    now() + (((select coalesce(sum(s.leg_seconds), 0) from public.stops s where s.route_id = tgt.route_id and s.seq > b.current_stop_seq and s.seq <= tgt.seq) * factor
           + (tgt.seq - b.current_stop_seq) * 30) * interval '1 second'),
    (select bst.planned_time from public.bus_stop_times bst where bst.bus_id = b.id and bst.stop_id = tgt.id),
    lvl, case when live then 'live' else 'estimate' end
  from public.buses b where b.route_id = tgt.route_id and b.current_stop_seq < tgt.seq order by 5;
end $$;
revoke execute on function public.get_eta(uuid) from public, anon;
grant execute on function public.get_eta(uuid) to authenticated;
create index if not exists bus_positions_recent on public.bus_positions (recorded_at desc);
