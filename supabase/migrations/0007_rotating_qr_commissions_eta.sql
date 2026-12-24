-- Rotating QR (8-char tokens, 60 s life, rotated every 30 s by the app), scan grants (a live scan opens a 2-minute window for that
-- staff member), conductor + agent top-ups with commission ledger, ETA. Already applied to project dqgxowqslrsepgberibe.

create table public.qr_tokens (
  token text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null
);
create index qr_tokens_user on public.qr_tokens (user_id);
alter table public.qr_tokens enable row level security;

create table public.scan_grants (
  passenger_id uuid not null references public.profiles(id) on delete cascade,
  staff_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  primary key (passenger_id, staff_id)
);
alter table public.scan_grants enable row level security;

create or replace function public.issue_qr_token() returns json
language plpgsql security definer set search_path = public as $$
declare tok text; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int; tries int := 0; exp timestamptz := now() + interval '60 seconds'; bytes bytea;
begin
  perform public.require_role(array['passenger']);
  delete from public.qr_tokens where expires_at < now();
  loop
    bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex'); tok := '';
    for i in 0..7 loop tok := tok || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1); end loop;
    begin
      insert into public.qr_tokens (token, user_id, expires_at) values (tok, auth.uid(), exp);
      exit;
    exception when unique_violation then
      tries := tries + 1; if tries > 5 then raise exception 'try again'; end if;
    end;
  end loop;
  return json_build_object('token', tok, 'expires_at', exp);
end $$;

create or replace function public.resolve_qr(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare tk public.qr_tokens; pr public.profiles; clean text;
begin
  perform public.require_role(array['agent','conductor','driver','manager']);
  clean := upper(regexp_replace(coalesce(p_token, ''), '^\s*SS:', '', 'i')); clean := btrim(clean);
  select * into tk from public.qr_tokens where token = clean and expires_at > now();
  if not found then raise exception 'QR expired or invalid: ask the passenger to refresh their QR'; end if;
  select * into pr from public.profiles where id = tk.user_id and role = 'passenger';
  if not found then raise exception 'passenger not found'; end if;
  insert into public.scan_grants (passenger_id, staff_id, expires_at) values (pr.id, auth.uid(), now() + interval '2 minutes')
  on conflict (passenger_id, staff_id) do update set expires_at = excluded.expires_at;
  return json_build_object('id', pr.id, 'name', pr.name, 'points', pr.points, 'gender', pr.gender);
end $$;

create or replace function public.require_scan(p_passenger uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if public.my_role() = 'manager' then return; end if;
  if not exists (select 1 from public.scan_grants where passenger_id = p_passenger and staff_id = auth.uid() and expires_at > now()) then
    raise exception 'scan the passenger''s current QR first' using errcode = '42501';
  end if;
end $$;

alter table public.fare_config
  add column agent_commission_pct numeric not null default 2.0,
  add column conductor_commission_pct numeric not null default 1.0;

create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  earner_id uuid not null references public.profiles(id),
  passenger_id uuid references public.profiles(id),
  topup_pkr numeric(10,2) not null,
  rate_pct numeric not null,
  commission_pkr numeric(10,2) not null,
  settled boolean not null default false,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index commissions_earner on public.commissions (earner_id, created_at desc);
alter table public.commissions enable row level security;
create policy commissions_read on public.commissions for select to authenticated using (earner_id = auth.uid() or public.my_role() = 'manager');

create or replace function public.agent_top_up(p_passenger uuid, p_pkr numeric) returns json
language plpgsql security definer set search_path = public as $$
declare me public.profiles; pr public.profiles; pts numeric; c public.fare_config; v_rate numeric := 0; v_comm numeric := 0;
begin
  perform public.require_role(array['agent','conductor','manager']);
  perform public.require_scan(p_passenger);
  if p_pkr is null or p_pkr < 20 or p_pkr > 5000 or (p_pkr % 20) <> 0 then raise exception 'amount must be Rs 20 to Rs 5000 in steps of Rs 20'; end if;
  select * into me from public.profiles where id = auth.uid() for update;
  select * into pr from public.profiles where id = p_passenger for update;
  if not found or pr.role <> 'passenger' then raise exception 'passenger not found'; end if;
  select * into c from public.fare_config;
  pts := public.pkr_to_points(p_pkr);
  if me.role in ('agent','conductor') then
    if me.points < pts then raise exception 'your float is too low (have %, need %)', me.points, pts; end if;
    update public.profiles set points = points - pts where id = me.id;
    insert into public.point_entries (user_id, amount, pkr, type, method, counterparty) values (me.id, -pts, -p_pkr, 'transfer', 'cash_agent', p_passenger);
    v_rate := case when me.role = 'agent' then c.agent_commission_pct else c.conductor_commission_pct end;
    v_comm := round(p_pkr * v_rate / 100, 2);
    insert into public.commissions (earner_id, passenger_id, topup_pkr, rate_pct, commission_pkr) values (me.id, p_passenger, p_pkr, v_rate, v_comm);
  end if;
  update public.profiles set points = points + pts where id = p_passenger;
  insert into public.point_entries (user_id, amount, pkr, type, method, counterparty)
  values (p_passenger, pts, p_pkr, 'topup', case when me.role = 'manager' then 'manager' else 'cash_agent' end, me.id);
  return json_build_object('passenger', pr.name, 'points_added', pts, 'pkr', p_pkr, 'balance', pr.points + pts, 'commission_pkr', v_comm);
end $$;

create or replace function public.my_commission() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_role(array['agent','conductor','manager']);
  return (select json_build_object(
    'today_pkr', coalesce(sum(commission_pkr) filter (where created_at >= date_trunc('day', now() at time zone 'Asia/Karachi') at time zone 'Asia/Karachi'), 0),
    'today_count', count(*) filter (where created_at >= date_trunc('day', now() at time zone 'Asia/Karachi') at time zone 'Asia/Karachi'),
    'pending_pkr', coalesce(sum(commission_pkr) filter (where not settled), 0),
    'total_pkr', coalesce(sum(commission_pkr), 0))
  from public.commissions where earner_id = auth.uid());
end $$;

create or replace function public.commission_report()
returns table (earner_id uuid, earner_name text, role text, topups int, topup_pkr numeric, commission_pkr numeric, pending_pkr numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_role(array['manager']);
  return query select p.id, p.name, p.role, count(c.id)::int, coalesce(sum(c.topup_pkr), 0), coalesce(sum(c.commission_pkr), 0),
    coalesce(sum(c.commission_pkr) filter (where not c.settled), 0)
  from public.profiles p join public.commissions c on c.earner_id = p.id group by p.id, p.name, p.role order by 7 desc;
end $$;

create or replace function public.settle_commission(p_earner uuid) returns numeric
language plpgsql security definer set search_path = public as $$
declare amt numeric;
begin
  perform public.require_role(array['manager']);
  select coalesce(sum(commission_pkr), 0) into amt from public.commissions where earner_id = p_earner and not settled;
  update public.commissions set settled = true, settled_at = now() where earner_id = p_earner and not settled;
  return amt;
end $$;

-- boarding now also needs a live scan (body otherwise identical to 0004)
create or replace function public.board_trip(p_passenger uuid, p_bus uuid, p_pickup uuid, p_drop uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  b public.buses; pr public.profiles; t public.trips; c public.fare_config; q json;
  v_pts numeric; v_pkr numeric; v_km numeric; v_bonus numeric := 0; v_bal numeric;
begin
  perform public.require_role(array['conductor','driver','manager']);
  perform public.require_scan(p_passenger);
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

revoke execute on function public.issue_qr_token(), public.resolve_qr(text), public.require_scan(uuid), public.my_commission(),
  public.commission_report(), public.settle_commission(uuid) from public, anon;
grant execute on function public.issue_qr_token(), public.resolve_qr(text), public.my_commission(), public.commission_report(),
  public.settle_commission(uuid) to authenticated;
revoke execute on function public.require_scan(uuid) from authenticated;
