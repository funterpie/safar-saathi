-- Crew are paid THROUGH the system (answer to the mentor's "why would the driver/conductor want this?"). Already applied to project dqgxowqslrsepgberibe.
-- A commission on every digital boarding on their bus (conductor 3%, driver 1% by default, set in fare_config), on top of top-up commission.
-- It is an operator liability recorded here, never deducted from the passenger. my_earnings() is the screen that makes the app worth carrying.
alter table public.fare_config
  add column conductor_boarding_pct numeric not null default 3.0,
  add column driver_boarding_pct numeric not null default 1.0;
alter table public.commissions add column kind text not null default 'topup' check (kind in ('topup','boarding','bonus'));

create or replace function public.trip_crew_commission() returns trigger
language plpgsql security definer set search_path = public as $$
declare b public.buses; c public.fare_config;
begin
  select * into b from public.buses where id = new.bus_id;
  select * into c from public.fare_config;
  if coalesce(new.fare_pkr, 0) > 0 then
    if b.conductor_id is not null then
      insert into public.commissions (earner_id, passenger_id, topup_pkr, rate_pct, commission_pkr, kind)
      values (b.conductor_id, new.passenger_id, new.fare_pkr, c.conductor_boarding_pct, round(new.fare_pkr * c.conductor_boarding_pct / 100, 2), 'boarding');
    end if;
    if b.driver_id is not null then
      insert into public.commissions (earner_id, passenger_id, topup_pkr, rate_pct, commission_pkr, kind)
      values (b.driver_id, new.passenger_id, new.fare_pkr, c.driver_boarding_pct, round(new.fare_pkr * c.driver_boarding_pct / 100, 2), 'boarding');
    end if;
  end if;
  return new;
end $$;
create trigger trip_crew_commission after insert on public.trips for each row execute function public.trip_crew_commission();
revoke execute on function public.trip_crew_commission() from public, anon, authenticated;

create or replace function public.my_earnings() returns json
language plpgsql stable security definer set search_path = public as $$
declare day0 timestamptz := date_trunc('day', now() at time zone 'Asia/Karachi') at time zone 'Asia/Karachi';
begin
  perform public.require_role(array['agent','conductor','driver','manager']);
  return (select json_build_object(
    'today_pkr', coalesce(sum(commission_pkr) filter (where created_at >= day0), 0),
    'week_pkr', coalesce(sum(commission_pkr) filter (where created_at >= day0 - interval '6 days'), 0),
    'pending_pkr', coalesce(sum(commission_pkr) filter (where not settled), 0),
    'today_boarding_pkr', coalesce(sum(commission_pkr) filter (where created_at >= day0 and kind = 'boarding'), 0),
    'today_topup_pkr', coalesce(sum(commission_pkr) filter (where created_at >= day0 and kind = 'topup'), 0),
    'today_bonus_pkr', coalesce(sum(commission_pkr) filter (where created_at >= day0 and kind = 'bonus'), 0),
    'boardings_today', count(*) filter (where created_at >= day0 and kind = 'boarding'),
    'topups_today', count(*) filter (where created_at >= day0 and kind = 'topup'))
  from public.commissions where earner_id = auth.uid());
end $$;

drop function public.commission_report();
create or replace function public.commission_report()
returns table (earner_id uuid, earner_name text, role text, topups int, topup_pkr numeric, commission_pkr numeric, pending_pkr numeric, boarding_commission numeric, topup_commission numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_role(array['manager']);
  return query select p.id, p.name, p.role, (count(c.id) filter (where c.kind = 'topup'))::int, coalesce(sum(c.topup_pkr) filter (where c.kind = 'topup'), 0),
    coalesce(sum(c.commission_pkr), 0), coalesce(sum(c.commission_pkr) filter (where not c.settled), 0),
    coalesce(sum(c.commission_pkr) filter (where c.kind = 'boarding'), 0), coalesce(sum(c.commission_pkr) filter (where c.kind = 'topup'), 0)
  from public.profiles p join public.commissions c on c.earner_id = p.id group by p.id, p.name, p.role order by 7 desc;
end $$;

-- Cash still works (nobody is excluded) but every cash rider is recorded, so the operator sees the real picture.
create table public.cash_rider_log (
  id bigint generated always as identity primary key,
  bus_id uuid not null references public.buses(id) on delete cascade,
  by_user uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index cash_rider_log_bus_time on public.cash_rider_log (bus_id, created_at desc);
alter table public.cash_rider_log enable row level security;

create or replace function public.add_cash_rider(p_bus uuid) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.require_role(array['conductor','driver','manager']);
  update public.buses set rider_count = rider_count + 1 where id = p_bus and rider_count < capacity returning rider_count into n;
  if n is null then raise exception 'bus is full or not found'; end if;
  insert into public.cash_rider_log (bus_id, by_user) values (p_bus, auth.uid());
  perform public.check_capacity(p_bus);
  return n;
end $$;

create or replace function public.get_revenue_overview()
returns table (bus_number text, route_code text, crew text, digital_boardings int, digital_pkr numeric, cash_riders int, cash_share_pct numeric, fleet_cash_share_pct numeric, review boolean)
language plpgsql stable security definer set search_path = public as $$
declare day0 timestamptz := date_trunc('day', now() at time zone 'Asia/Karachi') at time zone 'Asia/Karachi'; fleet numeric;
begin
  perform public.require_role(array['manager']);
  select case when sum(d.dig + d.cash) > 0 then round(100.0 * sum(d.cash) / sum(d.dig + d.cash), 1) else 0 end into fleet from (
    select (select count(*) from public.trips t where t.bus_id = b.id and t.boarded_at >= day0) as dig,
           (select count(*) from public.cash_rider_log c where c.bus_id = b.id and c.created_at >= day0) as cash from public.buses b) d;
  return query
  select b.number, r.code, (select string_agg(distinct p.name, ' / ') from public.profiles p where p.id in (b.driver_id, b.conductor_id)),
         x.dig::int, x.pkr, x.cash::int, case when x.dig + x.cash > 0 then round(100.0 * x.cash / (x.dig + x.cash), 1) else 0 end, fleet,
         (x.dig + x.cash >= 10 and 100.0 * x.cash / nullif(x.dig + x.cash, 0) >= greatest(40, 2 * fleet))
  from public.buses b join public.routes r on r.id = b.route_id
  cross join lateral (select (select count(*) from public.trips t where t.bus_id = b.id and t.boarded_at >= day0) as dig,
                             (select coalesce(sum(t.fare_pkr), 0) from public.trips t where t.bus_id = b.id and t.boarded_at >= day0) as pkr,
                             (select count(*) from public.cash_rider_log c where c.bus_id = b.id and c.created_at >= day0) as cash) x
  order by 7 desc, 1;
end $$;

revoke execute on function public.my_earnings(), public.commission_report(), public.add_cash_rider(uuid), public.get_revenue_overview() from public, anon;
grant execute on function public.my_earnings(), public.commission_report(), public.add_cash_rider(uuid), public.get_revenue_overview() to authenticated;
