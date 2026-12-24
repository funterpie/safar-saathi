-- Pink Bus: women-only buses running alongside regular (red) buses on routes marked "Pink Bus" on the Think Transportation map
-- (R1, R2, R3, R9, R10). Enforced in the database before any fare is charged. Already applied to project dqgxowqslrsepgberibe.
alter table public.buses add column service text not null default 'regular' check (service in ('regular','pink'));
alter table public.routes add column pink_service boolean not null default false;
update public.routes set pink_service = true where code in ('R1','R2','R3','R9','R10');

create or replace function public.enforce_pink_bus() returns trigger
language plpgsql security definer set search_path = public as $$
declare svc text; g text;
begin
  select service into svc from public.buses where id = new.bus_id;
  if svc = 'pink' then
    select gender into g from public.profiles where id = new.passenger_id;
    if g is distinct from 'female' then
      raise exception 'Pink Bus is for women only. A woman passenger can set Female in her profile.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger enforce_pink_bus before insert on public.trips for each row execute function public.enforce_pink_bus();
revoke execute on function public.enforce_pink_bus() from public, anon, authenticated;

insert into public.buses (number, route_id, capacity, status, service)
select v.number, r.id, v.capacity, 'idle', v.service from public.routes r join (values
  ('R10', 'PBS-1003P', 40, 'pink'), ('R9', 'PBS-0901', 40, 'regular'), ('R9', 'PBS-0902P', 40, 'pink')
) as v(code, number, capacity, service) on v.code = r.code
where not exists (select 1 from public.buses b where b.number = v.number);
insert into public.bus_stop_times (bus_id, stop_id, planned_time)
select b.id, s.id, time '08:00' + ((select coalesce(sum(s2.leg_seconds), 0) from public.stops s2 where s2.route_id = s.route_id and s2.seq <= s.seq) * 1.25 + (s.seq - 1) * 30) * interval '1 second'
from public.buses b join public.stops s on s.route_id = b.route_id
where b.number in ('PBS-1003P','PBS-0901','PBS-0902P') on conflict do nothing;
