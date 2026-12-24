-- Safar Saathi Bus: initial schema, RLS and server functions.
-- Points change ONLY through the functions below (security definer). Clients never write points.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Rider',
  role text not null default 'passenger' check (role in ('passenger','conductor','driver','manager','agent')),
  points int not null default 0 check (points >= 0),
  lang text not null default 'en' check (lang in ('en','ur')),
  created_at timestamptz not null default now()
);

create table public.routes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,            -- e.g. 'R10'
  name text not null,
  color text not null default '#2563eb'
);

create table public.stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes(id) on delete cascade,
  name text not null,
  lat float8 not null,
  lng float8 not null,
  seq int not null,
  unique (route_id, seq)
);

create table public.buses (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  route_id uuid not null references public.routes(id),
  capacity int not null check (capacity > 0),
  rider_count int not null default 0 check (rider_count >= 0),
  status text not null default 'idle' check (status in ('idle','running','full','problem')),
  current_stop_seq int not null default 1,
  lat float8,
  lng float8,
  loc_updated_at timestamptz,
  driver_id uuid references public.profiles(id),
  conductor_id uuid references public.profiles(id)
);

create table public.bus_stop_times (
  bus_id uuid not null references public.buses(id) on delete cascade,
  stop_id uuid not null references public.stops(id) on delete cascade,
  planned_time time not null,
  reached_at timestamptz,
  departed_at timestamptz,
  primary key (bus_id, stop_id)
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  passenger_id uuid not null references public.profiles(id),
  bus_id uuid not null references public.buses(id),
  destination_stop_id uuid references public.stops(id),
  boarded_at timestamptz not null default now(),
  ended_at timestamptz,
  fare int not null check (fare >= 0),
  share_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  last_lat float8,
  last_lng float8,
  last_loc_at timestamptz,
  sos_at timestamptz
);
-- one open trip per passenger+bus makes repeat scans a no-op
create unique index trips_one_open on public.trips (passenger_id, bus_id) where ended_at is null;

create table public.point_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  amount int not null,
  type text not null check (type in ('topup','fare','bonus','transfer','refund')),
  trip_id uuid references public.trips(id),
  created_at timestamptz not null default now()
);
create unique index point_entries_one_per_trip_type on public.point_entries (trip_id, type) where trip_id is not null;

create table public.dispatch_alerts (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid not null references public.buses(id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  handled boolean not null default false,
  handled_at timestamptz
);
create unique index one_open_alert_per_bus on public.dispatch_alerts (bus_id) where handled = false;

create table public.problems (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid not null references public.buses(id) on delete cascade,
  text text not null,
  tag text not null default 'other',
  source text not null default 'text' check (source in ('text','voice')),
  reported_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.road_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id),
  kind text not null check (kind in ('water','gas','power','telecom','construction','accident','other')),
  lat float8 not null,
  lng float8 not null,
  note text,
  route_id uuid references public.routes(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  resolved boolean not null default false
);

-- ---------- helpers ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.require_role(roles text[]) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not (public.my_role() = any(roles)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end $$;

-- new auth user -> profile. Role is ALWAYS passenger here; staff roles are set by an admin in SQL.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- raise ONE open alert when load reaches 90%
create or replace function public.check_capacity(p_bus uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b public.buses;
begin
  select * into b from public.buses where id = p_bus;
  if b.rider_count * 10 >= b.capacity * 9 then
    insert into public.dispatch_alerts (bus_id, reason)
    values (p_bus, format('Bus %s is %s%% full (%s/%s riders)', b.number, round(100.0*b.rider_count/b.capacity), b.rider_count, b.capacity))
    on conflict (bus_id) where handled = false do nothing;
    update public.buses set status = 'full' where id = p_bus;
  end if;
end $$;

-- ---------- RPCs ----------
create or replace function public.top_up_points(p_amount int) returns int
language plpgsql security definer set search_path = public as $$
declare bal int;
begin
  perform public.require_role(array['passenger','agent']);
  if p_amount is null or p_amount < 1 or p_amount > 50 then raise exception 'amount must be 1-50'; end if;
  update public.profiles set points = points + p_amount where id = auth.uid() returning points into bal;
  insert into public.point_entries (user_id, amount, type) values (auth.uid(), p_amount, 'topup');
  return bal;
end $$;

create or replace function public.board_trip(p_passenger uuid, p_bus uuid, p_destination uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  b public.buses; pr public.profiles; t public.trips; dest public.stops; total int;
  v_fare int; v_bonus int := 0; pname text;
begin
  perform public.require_role(array['conductor','driver','manager']);
  select * into b from public.buses where id = p_bus for update;
  if not found then raise exception 'bus not found'; end if;

  -- repeat scan: same rider, same bus, trip still open -> deduct nothing
  select * into t from public.trips where passenger_id = p_passenger and bus_id = p_bus and ended_at is null;
  if found then
    select name into pname from public.profiles where id = p_passenger;
    return json_build_object('trip_id', t.id, 'fare', t.fare, 'share_token', t.share_token, 'passenger', pname, 'repeat', true, 'bonus', 0);
  end if;

  if b.rider_count >= b.capacity then raise exception 'bus is full'; end if;
  select * into pr from public.profiles where id = p_passenger for update;
  if not found or pr.role <> 'passenger' then raise exception 'passenger not found'; end if;

  select * into dest from public.stops where id = p_destination and route_id = b.route_id;
  if not found then raise exception 'destination is not on this bus route'; end if;
  select count(*) into total from public.stops where route_id = b.route_id;
  -- assumed rule: more than half the route = 2 points, else 1
  v_fare := case when abs(dest.seq - b.current_stop_seq) > total / 2.0 then 2 else 1 end;
  if pr.points < v_fare then raise exception 'not enough points (need %, have %)', v_fare, pr.points; end if;

  insert into public.trips (passenger_id, bus_id, destination_stop_id, fare)
  values (p_passenger, p_bus, p_destination, v_fare) returning * into t;
  update public.profiles set points = points - v_fare where id = p_passenger;
  insert into public.point_entries (user_id, amount, type, trip_id) values (p_passenger, -v_fare, 'fare', t.id);

  -- empty-bus bonus: boarding a bus under 40% full earns +1 point
  if b.rider_count * 10 < b.capacity * 4 then
    v_bonus := 1;
    update public.profiles set points = points + 1 where id = p_passenger;
    insert into public.point_entries (user_id, amount, type, trip_id) values (p_passenger, 1, 'bonus', t.id);
  end if;

  update public.buses set rider_count = rider_count + 1, status = case when status = 'idle' then 'running' else status end where id = p_bus;
  perform public.check_capacity(p_bus);
  return json_build_object('trip_id', t.id, 'fare', v_fare, 'share_token', t.share_token, 'passenger', pr.name, 'repeat', false, 'bonus', v_bonus);
end $$;

create or replace function public.add_cash_rider(p_bus uuid) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.require_role(array['conductor','driver','manager']);
  update public.buses set rider_count = rider_count + 1 where id = p_bus and rider_count < capacity returning rider_count into n;
  if n is null then raise exception 'bus is full or not found'; end if;
  perform public.check_capacity(p_bus);
  return n;
end $$;

create or replace function public.remove_rider(p_bus uuid) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.require_role(array['conductor','driver','manager']);
  update public.buses set rider_count = greatest(rider_count - 1, 0) where id = p_bus returning rider_count into n;
  return n;
end $$;

create or replace function public.end_trip(p_trip uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t public.trips;
begin
  perform public.require_role(array['passenger']);
  update public.trips set ended_at = now() where id = p_trip and passenger_id = auth.uid() and ended_at is null returning * into t;
  if found then
    update public.buses set rider_count = greatest(rider_count - 1, 0) where id = t.bus_id;
  end if;
end $$;

create or replace function public.mark_bus_full(p_bus uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b public.buses;
begin
  perform public.require_role(array['conductor','driver','manager']);
  select * into b from public.buses where id = p_bus;
  if not found then raise exception 'bus not found'; end if;
  update public.buses set status = 'full' where id = p_bus;
  insert into public.dispatch_alerts (bus_id, reason)
  values (p_bus, format('Bus %s marked full by crew (%s/%s riders)', b.number, b.rider_count, b.capacity))
  on conflict (bus_id) where handled = false do nothing;
end $$;

create or replace function public.update_bus_stop(p_bus uuid, p_stop uuid, p_event text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.stops;
begin
  perform public.require_role(array['conductor','driver','manager']);
  if p_event not in ('reached','departed') then raise exception 'event must be reached or departed'; end if;
  select * into s from public.stops where id = p_stop;
  if p_event = 'reached' then
    update public.bus_stop_times set reached_at = now() where bus_id = p_bus and stop_id = p_stop;
  else
    update public.bus_stop_times set departed_at = now() where bus_id = p_bus and stop_id = p_stop;
    update public.buses set current_stop_seq = s.seq where id = p_bus;
  end if;
end $$;

create or replace function public.update_location(p_bus uuid, p_lat float8, p_lng float8) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['conductor','driver','manager']);
  update public.buses set lat = p_lat, lng = p_lng, loc_updated_at = now() where id = p_bus;
end $$;

create or replace function public.update_trip_location(p_token text, p_lat float8, p_lng float8) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['passenger']);
  update public.trips set last_lat = p_lat, last_lng = p_lng, last_loc_at = now()
  where share_token = p_token and passenger_id = auth.uid() and ended_at is null;
end $$;

-- anon-safe: bus number, route, locations, times, flags. Never names, points or ids.
create or replace function public.get_trip_public(p_token text) returns json
language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  select t.ended_at, t.last_lat, t.last_lng, t.last_loc_at, t.sos_at, b.number as bus_number, b.lat as bus_lat, b.lng as bus_lng,
         b.loc_updated_at as bus_loc_at, rt.code as route_code
    into r
  from public.trips t join public.buses b on b.id = t.bus_id join public.routes rt on rt.id = b.route_id
  where t.share_token = p_token;
  if not found then return null; end if;
  if r.ended_at is not null then
    return json_build_object('ended', true, 'bus_number', r.bus_number, 'route_code', r.route_code);
  end if;
  return json_build_object('ended', false, 'bus_number', r.bus_number, 'route_code', r.route_code,
    'rider_lat', r.last_lat, 'rider_lng', r.last_lng, 'rider_updated_at', r.last_loc_at,
    'bus_lat', r.bus_lat, 'bus_lng', r.bus_lng, 'bus_updated_at', r.bus_loc_at,
    'sos', r.sos_at is not null);
end $$;

create or replace function public.send_next_bus(p_alert uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['manager']);
  update public.dispatch_alerts set handled = true, handled_at = now() where id = p_alert and handled = false;
end $$;

create or replace function public.report_problem(p_bus uuid, p_text text, p_tag text default 'other', p_source text default 'text') returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['conductor','driver','manager']);
  insert into public.problems (bus_id, text, tag, source, reported_by) values (p_bus, left(p_text, 500), left(p_tag, 40), p_source, auth.uid());
  update public.buses set status = 'problem' where id = p_bus and status <> 'full';
end $$;

create or replace function public.report_road_cut(p_kind text, p_lat float8, p_lng float8, p_note text default null, p_route uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  perform public.require_role(array['passenger','conductor','driver','manager']);
  insert into public.road_reports (reporter_id, kind, lat, lng, note, route_id)
  values (auth.uid(), p_kind, p_lat, p_lng, left(p_note, 300), p_route) returning id into rid;
  return rid;
end $$;

create or replace function public.resolve_road_cut(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['manager']);
  update public.road_reports set resolved = true where id = p_report;
end $$;

create or replace function public.trigger_sos(p_trip uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['passenger']);
  update public.trips set sos_at = coalesce(sos_at, now()) where id = p_trip and passenger_id = auth.uid() and ended_at is null;
end $$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.routes enable row level security;
alter table public.stops enable row level security;
alter table public.buses enable row level security;
alter table public.bus_stop_times enable row level security;
alter table public.trips enable row level security;
alter table public.point_entries enable row level security;
alter table public.dispatch_alerts enable row level security;
alter table public.problems enable row level security;
alter table public.road_reports enable row level security;

-- profiles: read own (manager reads all). No client updates at all (points/role are protected).
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.my_role() = 'manager');
-- language is the only self-editable thing, via RPC below.
create or replace function public.set_language(p_lang text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_lang not in ('en','ur') then raise exception 'bad language'; end if;
  update public.profiles set lang = p_lang where id = auth.uid();
end $$;

-- reference/live data readable by any signed-in user (crowd meter, maps)
create policy routes_read on public.routes for select to authenticated using (true);
create policy stops_read on public.stops for select to authenticated using (true);
create policy buses_read on public.buses for select to authenticated using (true);
create policy bst_read on public.bus_stop_times for select to authenticated using (true);
create policy roadreports_read on public.road_reports for select to authenticated using (true);

-- own trips / own history; staff see trips of buses (manager: all)
create policy trips_read on public.trips for select to authenticated
  using (passenger_id = auth.uid() or public.my_role() in ('manager','conductor','driver'));
create policy points_read on public.point_entries for select to authenticated
  using (user_id = auth.uid() or public.my_role() = 'manager');
create policy alerts_read on public.dispatch_alerts for select to authenticated
  using (public.my_role() in ('manager','conductor','driver'));
create policy problems_read on public.problems for select to authenticated
  using (public.my_role() in ('manager','conductor','driver'));
-- no insert/update/delete policies: all writes go through the security definer functions above.

-- ---------- function permissions ----------
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.top_up_points(int), public.board_trip(uuid,uuid,uuid), public.add_cash_rider(uuid), public.remove_rider(uuid),
  public.end_trip(uuid), public.mark_bus_full(uuid), public.update_bus_stop(uuid,uuid,text), public.update_location(uuid,float8,float8),
  public.update_trip_location(text,float8,float8), public.send_next_bus(uuid), public.report_problem(uuid,text,text,text),
  public.report_road_cut(text,float8,float8,text,uuid), public.resolve_road_cut(uuid), public.trigger_sos(uuid), public.set_language(text),
  public.my_role()
to authenticated;
grant execute on function public.get_trip_public(text) to anon, authenticated;

-- ---------- realtime ----------
alter publication supabase_realtime add table public.buses, public.dispatch_alerts, public.problems, public.trips, public.road_reports;
