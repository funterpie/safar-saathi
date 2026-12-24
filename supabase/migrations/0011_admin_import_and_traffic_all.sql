-- Manager-only bulk route import (used by scripts/import-network.mjs) and one-call traffic for the journey planner. Already applied.
create or replace function public.admin_import_routes(p_routes jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare r jsonb; s jsonb; rid uuid; n_routes int := 0; n_stops int := 0; skipped text[] := '{}';
begin
  perform public.require_role(array['manager']);
  for r in select * from jsonb_array_elements(p_routes) loop
    if exists (select 1 from public.routes where code = r->>'code') then skipped := skipped || (r->>'code'); continue; end if;
    insert into public.routes (code, name, color, total_km, free_flow_min, source)
    values (r->>'code', r->>'name', coalesce(r->>'color', '#2563eb'), (r->>'total_km')::numeric, (r->>'free_flow_min')::numeric, r->>'source')
    returning id into rid;
    n_routes := n_routes + 1;
    for s in select * from jsonb_array_elements(r->'stops') loop
      insert into public.stops (route_id, name, lat, lng, seq, km, leg_seconds)
      values (rid, s->>'name', (s->>'lat')::float8, (s->>'lng')::float8, (s->>'seq')::int, (s->>'km')::numeric, (s->>'leg_seconds')::int);
      n_stops := n_stops + 1;
    end loop;
  end loop;
  return json_build_object('routes', n_routes, 'stops', n_stops, 'skipped', skipped);
end $$;
revoke execute on function public.admin_import_routes(jsonb) from public, anon;
grant execute on function public.admin_import_routes(jsonb) to authenticated;

create or replace function public.get_traffic_all() returns table (route_id uuid, stop_id uuid, seq int, avg_kmh numeric, samples int)
language plpgsql volatile security definer set search_path = public as $$
declare r record;
begin
  perform public.require_role(array['passenger','agent','conductor','driver','manager']);
  for r in select id from public.routes loop
    return query select r.id, t.stop_id, t.seq, t.avg_kmh, t.samples from public.traffic_snapshot(r.id) t;
  end loop;
end $$;
revoke execute on function public.get_traffic_all() from public, anon;
grant execute on function public.get_traffic_all() to authenticated;
