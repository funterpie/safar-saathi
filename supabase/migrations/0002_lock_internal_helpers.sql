-- Internal helpers must not be callable from the client API (Supabase grants execute to signed-in roles by default).
-- Already applied to project dqgxowqslrsepgberibe.
revoke execute on function public.check_capacity(uuid), public.require_role(text[]), public.handle_new_user() from authenticated, anon, public;
