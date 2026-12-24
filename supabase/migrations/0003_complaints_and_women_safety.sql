-- Driver complaints, women-safety features. Already applied to project dqgxowqslrsepgberibe.
alter table public.buses
  add column ladies_capacity int not null default 8 check (ladies_capacity >= 0),
  add column ladies_count int not null default 0 check (ladies_count >= 0);
alter table public.profiles add column gender text check (gender in ('female','male','other'));

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid not null references public.buses(id) on delete cascade,
  trip_id uuid references public.trips(id),
  reporter_id uuid not null references public.profiles(id),
  driver_id uuid references public.profiles(id),
  category text not null check (category in ('rash_driving','rude_behaviour','overcharging','harassment','late_or_skipped_stop','dirty_or_unsafe_bus','other')),
  priority boolean not null default false,
  text text, lat float8, lng float8,
  status text not null default 'open' check (status in ('open','reviewing','resolved')),
  manager_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index complaints_bus_idx on public.complaints (bus_id, created_at desc);

create table public.stop_safety_ratings (
  stop_id uuid not null references public.stops(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  rating int not null check (rating between 1 and 5),
  note text,
  created_at timestamptz not null default now(),
  primary key (stop_id, user_id)
);

alter table public.complaints enable row level security;
alter table public.stop_safety_ratings enable row level security;
create policy complaints_read on public.complaints for select to authenticated
  using (reporter_id = auth.uid() or public.my_role() = 'manager');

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
  insert into public.complaints (bus_id, trip_id, reporter_id, driver_id, category, priority, text, lat, lng)
  values (p_bus, p_trip, auth.uid(), b.driver_id, p_category, p_category = 'harassment', left(p_text, 500), p_lat, p_lng)
  returning id into cid;
  return cid;
end $$;

create or replace function public.update_complaint(p_id uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['manager']);
  if p_status not in ('open','reviewing','resolved') then raise exception 'bad status'; end if;
  update public.complaints set status = p_status, manager_note = coalesce(left(p_note, 500), manager_note),
    resolved_at = case when p_status = 'resolved' then now() else null end where id = p_id;
end $$;

create or replace function public.get_driver_scorecard() returns table (driver_id uuid, driver_name text, bus_number text, total int, open int, harassment int, rash_driving int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_role(array['manager']);
  return query
  select p.id, p.name, b.number, count(c.id)::int, (count(c.id) filter (where c.status <> 'resolved'))::int,
         (count(c.id) filter (where c.category = 'harassment'))::int, (count(c.id) filter (where c.category = 'rash_driving'))::int
  from public.profiles p left join public.buses b on b.driver_id = p.id left join public.complaints c on c.driver_id = p.id
  where p.role = 'driver' group by p.id, p.name, b.number order by 5 desc, 4 desc;
end $$;

create or replace function public.rate_stop_safety(p_stop uuid, p_rating int, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['passenger','conductor','driver','manager']);
  insert into public.stop_safety_ratings (stop_id, user_id, rating, note) values (p_stop, auth.uid(), p_rating, left(p_note, 200))
  on conflict (stop_id, user_id) do update set rating = excluded.rating, note = excluded.note, created_at = now();
end $$;

create or replace function public.get_stop_safety() returns table (stop_id uuid, avg_rating numeric, votes int)
language sql stable security definer set search_path = public as $$
  select stop_id, round(avg(rating)::numeric, 1), count(*)::int from public.stop_safety_ratings group by stop_id
$$;

create or replace function public.adjust_ladies_count(p_bus uuid, p_delta int) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform public.require_role(array['conductor','driver','manager']);
  update public.buses set ladies_count = least(greatest(ladies_count + p_delta, 0), ladies_capacity) where id = p_bus returning ladies_count into n;
  return n;
end $$;

create or replace function public.set_gender(p_gender text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_gender not in ('female','male','other') then raise exception 'bad value'; end if;
  update public.profiles set gender = p_gender where id = auth.uid();
end $$;

revoke execute on function public.file_complaint(uuid,text,text,uuid,float8,float8), public.update_complaint(uuid,text,text), public.get_driver_scorecard(),
  public.rate_stop_safety(uuid,int,text), public.get_stop_safety(), public.adjust_ladies_count(uuid,int), public.set_gender(text) from public, anon;
grant execute on function public.file_complaint(uuid,text,text,uuid,float8,float8), public.update_complaint(uuid,text,text), public.get_driver_scorecard(),
  public.rate_stop_safety(uuid,int,text), public.get_stop_safety(), public.adjust_ladies_count(uuid,int), public.set_gender(text) to authenticated;

alter publication supabase_realtime add table public.complaints;
