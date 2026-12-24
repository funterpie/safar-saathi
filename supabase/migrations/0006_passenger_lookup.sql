-- Staff see who they are scanning (name + balance) before charging or topping up. Already applied.
create or replace function public.passenger_lookup(p_id uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare pr public.profiles;
begin
  perform public.require_role(array['agent','conductor','driver','manager']);
  select * into pr from public.profiles where id = p_id and role = 'passenger';
  if not found then raise exception 'passenger not found'; end if;
  return json_build_object('id', pr.id, 'name', pr.name, 'points', pr.points, 'gender', pr.gender);
end $$;
revoke execute on function public.passenger_lookup(uuid) from public, anon;
grant execute on function public.passenger_lookup(uuid) to authenticated;
