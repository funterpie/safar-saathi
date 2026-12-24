-- Crew can report abusive passengers (needs a live scan); 3+ reports in 30 days flag a passenger for the manager.
-- Passenger complaints now also record the bus's conductor; manager scorecard covers drivers and conductors. Already applied.
create table public.passenger_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  passenger_id uuid references public.profiles(id),
  bus_id uuid references public.buses(id),
  category text not null check (category in ('abuse','harassment','violence','fare_evasion','other')),
  text text,
  status text not null default 'open' check (status in ('open','reviewing','resolved')),
  manager_note text,
  created_at timestamptz not null default now()
);
create index passenger_reports_passenger on public.passenger_reports (passenger_id, created_at desc);
alter table public.passenger_reports enable row level security;
create policy passenger_reports_read on public.passenger_reports for select to authenticated using (reporter_id = auth.uid() or public.my_role() = 'manager');

create or replace function public.report_passenger(p_passenger uuid, p_bus uuid, p_category text, p_text text default null) returns json
language plpgsql security definer set search_path = public as $$
declare rid uuid; strikes int := 0;
begin
  perform public.require_role(array['conductor','driver','agent']);
  if p_passenger is not null then perform public.require_scan(p_passenger); end if;
  if (select count(*) from public.passenger_reports where reporter_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'too many reports, try again later';
  end if;
  insert into public.passenger_reports (reporter_id, passenger_id, bus_id, category, text) values (auth.uid(), p_passenger, p_bus, p_category, left(p_text, 500)) returning id into rid;
  if p_passenger is not null then select count(*) into strikes from public.passenger_reports where passenger_id = p_passenger and created_at > now() - interval '30 days'; end if;
  return json_build_object('id', rid, 'reports_30d', strikes);
end $$;

create or replace function public.update_passenger_report(p_id uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['manager']);
  if p_status not in ('open','reviewing','resolved') then raise exception 'bad status'; end if;
  update public.passenger_reports set status = p_status, manager_note = coalesce(left(p_note, 500), manager_note) where id = p_id;
end $$;

create or replace function public.get_flagged_passengers() returns table (passenger_id uuid, passenger_name text, reports_30d int, last_report timestamptz, categories text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_role(array['manager']);
  return query select p.id, p.name, count(r.id)::int, max(r.created_at), string_agg(distinct r.category, ', ')
  from public.profiles p join public.passenger_reports r on r.passenger_id = p.id and r.created_at > now() - interval '30 days'
  group by p.id, p.name having count(r.id) >= 3 order by 3 desc;
end $$;

alter table public.complaints add column conductor_id uuid references public.profiles(id);
create or replace function public.file_complaint(p_bus uuid, p_category text, p_text text default null, p_trip uuid default null, p_lat float8 default null, p_lng float8 default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; b public.buses;
begin
  perform public.require_role(array['passenger']);
  select * into b from public.buses where id = p_bus;
  if not found then raise exception 'bus not found'; end if;
  if (select count(*) from public.complaints where reporter_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too many reports, try again later';
  end if;
  insert into public.complaints (bus_id, trip_id, reporter_id, driver_id, conductor_id, category, priority, text, lat, lng)
  values (p_bus, p_trip, auth.uid(), b.driver_id, b.conductor_id, p_category, p_category = 'harassment', left(p_text, 500), p_lat, p_lng)
  returning id into cid;
  return cid;
end $$;

create or replace function public.get_crew_scorecard() returns table (person_id uuid, person_name text, role text, bus_number text, total int, open int, harassment int, rash_driving int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_role(array['manager']);
  return query
  select p.id, p.name, p.role, (select string_agg(b.number, ', ') from public.buses b where b.driver_id = p.id or b.conductor_id = p.id),
         count(c.id)::int, (count(c.id) filter (where c.status <> 'resolved'))::int,
         (count(c.id) filter (where c.category = 'harassment'))::int, (count(c.id) filter (where c.category = 'rash_driving'))::int
  from public.profiles p left join public.complaints c on (c.driver_id = p.id or c.conductor_id = p.id)
  where p.role in ('driver','conductor') group by p.id, p.name, p.role order by 6 desc, 5 desc;
end $$;

revoke execute on function public.report_passenger(uuid,uuid,text,text), public.update_passenger_report(uuid,text,text), public.get_flagged_passengers(), public.get_crew_scorecard() from public, anon;
grant execute on function public.report_passenger(uuid,uuid,text,text), public.update_passenger_report(uuid,text,text), public.get_flagged_passengers(), public.get_crew_scorecard() to authenticated;
