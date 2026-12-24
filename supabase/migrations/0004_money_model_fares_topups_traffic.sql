-- Money model (1 point = Rs 80), distance fares, NO self top-up, agent/manager top-ups, payment intents, traffic probes.
-- Already applied to project dqgxowqslrsepgberibe.

create table public.fare_config (
  id boolean primary key default true check (id),
  pkr_per_point numeric not null default 80 check (pkr_per_point > 0),
  short_km numeric not null default 15 check (short_km > 0),
  short_fare_pkr numeric not null default 80,
  long_fare_pkr numeric not null default 120,
  empty_bus_bonus_points numeric not null default 0.25,
  empty_bus_threshold_pct int not null default 40
);
insert into public.fare_config default values;
alter table public.fare_config enable row level security;
create policy fare_config_read on public.fare_config for select to authenticated using (true);

alter table public.profiles alter column points type numeric(10,2) using points::numeric;
alter table public.point_entries alter column amount type numeric(10,2) using amount::numeric;
alter table public.point_entries
  add column pkr numeric(10,2),
  add column method text check (method in ('cash_agent','jazzcash','easypaisa','manager','fare','bonus','system')),
  add column counterparty uuid references public.profiles(id);
update public.point_entries set pkr = amount * 80,
  method = case type when 'fare' then 'fare' when 'bonus' then 'bonus' else 'system' end;
alter table public.trips alter column fare type numeric(10,2) using fare::numeric;

alter table public.stops add column km numeric(7,2), add column leg_seconds int;
alter table public.routes add column geometry jsonb, add column total_km numeric(7,2), add column free_flow_min numeric(6,1), add column source text;
alter table public.trips add column pickup_stop_id uuid references public.stops(id), add column distance_km numeric(7,2), add column fare_pkr numeric(10,2);
alter table public.buses add column speed_kmh numeric(5,1);

create or replace function public.pkr_to_points(p_pkr numeric) returns numeric
language sql stable security definer set search_path = public as
$$ select round(p_pkr / pkr_per_point, 2) from public.fare_config $$;

create or replace function public.quote_fare(p_bus uuid, p_pickup uuid, p_drop uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare b public.buses; a public.stops; d public.stops; c public.fare_config; v_km numeric; v_pkr numeric;
begin
  perform public.require_role(array['passenger','agent','conductor','driver','manager']);
  select * into b from public.buses where id = p_bus;
  if not found then raise exception 'bus not found'; end if;
  select * into a from public.stops where id = p_pickup and route_id = b.route_id;
  if not found then raise exception 'pickup is not on this route'; end if;
  select * into d from public.stops where id = p_drop and route_id = b.route_id;
  if not found then raise exception 'drop-off is not on this route'; end if;
  if a.id = d.id then raise exception 'pickup and drop-off must differ'; end if;
  if a.km is null or d.km is null then raise exception 'route distances are missing'; end if;
  select * into c from public.fare_config;
  v_km := abs(d.km - a.km);
  v_pkr := case when v_km <= c.short_km then c.short_fare_pkr else c.long_fare_pkr end;
  return json_build_object('km', v_km, 'pkr', v_pkr, 'points', round(v_pkr / c.pkr_per_point, 2), 'pickup', a.name, 'drop', d.name);
end $$;

drop function public.board_trip(uuid, uuid, uuid);
create or replace function public.board_trip(p_passenger uuid, p_bus uuid, p_pickup uuid, p_drop uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  b public.buses; pr public.profiles; t public.trips; c public.fare_config; q json;
  v_pts numeric; v_pkr numeric; v_km numeric; v_bonus numeric := 0; v_bal numeric;
begin
  perform public.require_role(array['conductor','driver','manager']);
  select * into b from public.buses where id = p_bus for update;
  if not found then raise exception 'bus not found'; end if;

  select * into t from public.trips where passenger_id = p_passenger and bus_id = p_bus and ended_at is null;
  if found then
    select * into pr from public.profiles where id = p_passenger;
    return json_build_object('trip_id', t.id, 'fare', t.fare, 'fare_pkr', t.fare_pkr, 'km', t.distance_km, 'share_token', t.share_token,
      'passenger', pr.name, 'repeat', true, 'bonus', 0, 'balance', pr.points);
  end if;

  if b.rider_count >= b.capacity then raise exception 'bus is full'; end if;
  select * into pr from public.profiles where id = p_passenger for update;
  if not found or pr.role <> 'passenger' then raise exception 'passenger not found'; end if;

  q := public.quote_fare(p_bus, p_pickup, p_drop);
  v_pts := (q->>'points')::numeric; v_pkr := (q->>'pkr')::numeric; v_km := (q->>'km')::numeric;
  if pr.points < v_pts then raise exception 'not enough points (need %, have %)', v_pts, pr.points; end if;

  insert into public.trips (passenger_id, bus_id, pickup_stop_id, destination_stop_id, fare, fare_pkr, distance_km)
  values (p_passenger, p_bus, p_pickup, p_drop, v_pts, v_pkr, v_km) returning * into t;
  update public.profiles set points = points - v_pts where id = p_passenger returning points into v_bal;
  insert into public.point_entries (user_id, amount, pkr, type, method, trip_id) values (p_passenger, -v_pts, -v_pkr, 'fare', 'fare', t.id);

  select * into c from public.fare_config;
  if b.rider_count * 100 < b.capacity * c.empty_bus_threshold_pct then
    v_bonus := c.empty_bus_bonus_points;
    update public.profiles set points = points + v_bonus where id = p_passenger returning points into v_bal;
    insert into public.point_entries (user_id, amount, pkr, type, method, trip_id)
    values (p_passenger, v_bonus, v_bonus * c.pkr_per_point, 'bonus', 'bonus', t.id);
  end if;

  update public.buses set rider_count = rider_count + 1, status = case when status = 'idle' then 'running' else status end where id = p_bus;
  perform public.check_capacity(p_bus);
  return json_build_object('trip_id', t.id, 'fare', v_pts, 'fare_pkr', v_pkr, 'km', v_km, 'share_token', t.share_token,
    'passenger', pr.name, 'repeat', false, 'bonus', v_bonus, 'balance', v_bal);
end $$;

-- NO self-service top-up. Agents (cash, deducted from their float) and managers only.
drop function public.top_up_points(int);

create or replace function public.agent_top_up(p_passenger uuid, p_pkr numeric) returns json
language plpgsql security definer set search_path = public as $$
declare me public.profiles; pr public.profiles; pts numeric;
begin
  perform public.require_role(array['agent','manager']);
  if p_pkr is null or p_pkr < 20 or p_pkr > 5000 or (p_pkr % 20) <> 0 then raise exception 'amount must be Rs 20 to Rs 5000 in steps of Rs 20'; end if;
  select * into me from public.profiles where id = auth.uid() for update;
  select * into pr from public.profiles where id = p_passenger for update;
  if not found or pr.role <> 'passenger' then raise exception 'passenger not found'; end if;
  pts := public.pkr_to_points(p_pkr);
  if me.role = 'agent' then
    if me.points < pts then raise exception 'agent float too low (have %, need %)', me.points, pts; end if;
    update public.profiles set points = points - pts where id = me.id;
    insert into public.point_entries (user_id, amount, pkr, type, method, counterparty) values (me.id, -pts, -p_pkr, 'transfer', 'cash_agent', p_passenger);
  end if;
  update public.profiles set points = points + pts where id = p_passenger;
  insert into public.point_entries (user_id, amount, pkr, type, method, counterparty)
  values (p_passenger, pts, p_pkr, 'topup', case when me.role = 'agent' then 'cash_agent' else 'manager' end, me.id);
  return json_build_object('passenger', pr.name, 'points_added', pts, 'pkr', p_pkr, 'balance', pr.points + pts);
end $$;

create or replace function public.issue_points(p_user uuid, p_pkr numeric) returns numeric
language plpgsql security definer set search_path = public as $$
declare pts numeric; bal numeric;
begin
  perform public.require_role(array['manager']);
  if p_pkr is null or p_pkr < 20 or p_pkr > 100000 or (p_pkr % 20) <> 0 then raise exception 'amount must be a multiple of Rs 20 up to Rs 100000'; end if;
  pts := public.pkr_to_points(p_pkr);
  update public.profiles set points = points + pts where id = p_user returning points into bal;
  if bal is null then raise exception 'user not found'; end if;
  insert into public.point_entries (user_id, amount, pkr, type, method, counterparty) values (p_user, pts, p_pkr, 'topup', 'manager', auth.uid());
  return bal;
end $$;

-- Future JazzCash / Easypaisa: intents are created by the user, credited ONLY by a trusted server (service role) after the provider confirms.
create table public.payment_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  pkr numeric(10,2) not null check (pkr >= 20 and pkr <= 5000 and (pkr % 20) = 0),
  provider text not null check (provider in ('jazzcash','easypaisa')),
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  provider_ref text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
alter table public.payment_intents enable row level security;
create policy intents_read on public.payment_intents for select to authenticated using (user_id = auth.uid() or public.my_role() = 'manager');

create or replace function public.create_payment_intent(p_pkr numeric, p_provider text) returns uuid
language plpgsql security definer set search_path = public as $$
declare iid uuid;
begin
  perform public.require_role(array['passenger']);
  insert into public.payment_intents (user_id, pkr, provider) values (auth.uid(), p_pkr, p_provider) returning id into iid;
  return iid;
end $$;

create or replace function public.credit_payment(p_intent uuid, p_provider_ref text) returns numeric
language plpgsql security definer set search_path = public as $$
declare i public.payment_intents; pts numeric; bal numeric;
begin
  select * into i from public.payment_intents where id = p_intent for update;
  if not found then raise exception 'intent not found'; end if;
  if i.status = 'paid' then select points into bal from public.profiles where id = i.user_id; return bal; end if;
  pts := public.pkr_to_points(i.pkr);
  update public.payment_intents set status = 'paid', provider_ref = p_provider_ref, paid_at = now() where id = i.id;
  update public.profiles set points = points + pts where id = i.user_id returning points into bal;
  insert into public.point_entries (user_id, amount, pkr, type, method) values (i.user_id, pts, i.pkr, 'topup', i.provider);
  return bal;
end $$;

-- Traffic: bus location pings become speed samples
create table public.bus_positions (
  id bigint generated always as identity primary key,
  bus_id uuid not null references public.buses(id) on delete cascade,
  lat float8 not null, lng float8 not null,
  speed_kmh numeric(5,1),
  recorded_at timestamptz not null default now()
);
create index bus_positions_bus_time on public.bus_positions (bus_id, recorded_at desc);
alter table public.bus_positions enable row level security;
create policy positions_read on public.bus_positions for select to authenticated using (public.my_role() = 'manager');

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
      spd := least(round((dist / (dt / 3600.0))::numeric, 1), 120);
    end if;
  end if;
  update public.buses set lat = p_lat, lng = p_lng, loc_updated_at = now(), speed_kmh = coalesce(spd, speed_kmh) where id = p_bus;
  insert into public.bus_positions (bus_id, lat, lng, speed_kmh) values (p_bus, p_lat, p_lng, spd);
end $$;

create or replace function public.get_traffic(p_route uuid)
returns table (stop_id uuid, stop_name text, seq int, avg_kmh numeric, samples int, level text, source text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_role(array['passenger','agent','conductor','driver','manager']);
  return query
  with probes as (
    select bp.lat, bp.lng, bp.speed_kmh from public.bus_positions bp join public.buses b on b.id = bp.bus_id
    where b.route_id = p_route and bp.recorded_at > now() - interval '20 minutes' and bp.speed_kmh is not null
  ), nearest as (
    select (select s2.id from public.stops s2 where s2.route_id = p_route order by (s2.lat - p.lat)^2 + (s2.lng - p.lng)^2 limit 1) as sid, p.speed_kmh
    from probes p
  ), base as (
    select case when extract(hour from now() at time zone 'Asia/Karachi') in (7,8,9,16,17,18,19) then 14.0 else 28.0 end as kmh
  )
  select s.id, s.name, s.seq,
         coalesce(round(avg(n.speed_kmh), 1), base.kmh)::numeric,
         count(n.speed_kmh)::int,
         case when coalesce(avg(n.speed_kmh), base.kmh) < 8 then 'jam' when coalesce(avg(n.speed_kmh), base.kmh) < 18 then 'slow' else 'free' end,
         case when count(n.speed_kmh) > 0 then 'live' else 'estimate' end
  from public.stops s cross join base left join nearest n on n.sid = s.id
  where s.route_id = p_route
  group by s.id, s.name, s.seq, base.kmh order by s.seq;
end $$;

revoke execute on function public.pkr_to_points(numeric), public.quote_fare(uuid,uuid,uuid), public.board_trip(uuid,uuid,uuid,uuid),
  public.agent_top_up(uuid,numeric), public.issue_points(uuid,numeric), public.create_payment_intent(numeric,text),
  public.credit_payment(uuid,text), public.update_location(uuid,float8,float8), public.get_traffic(uuid) from public, anon;
grant execute on function public.quote_fare(uuid,uuid,uuid), public.board_trip(uuid,uuid,uuid,uuid), public.agent_top_up(uuid,numeric),
  public.issue_points(uuid,numeric), public.create_payment_intent(numeric,text), public.update_location(uuid,float8,float8), public.get_traffic(uuid) to authenticated;
revoke execute on function public.pkr_to_points(numeric), public.credit_payment(uuid,text) from authenticated;

alter publication supabase_realtime add table public.profiles, public.point_entries;
