"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getMyProfile } from "./api";
import { supabase } from "./supabase/client";
import type { Profile, Role } from "./supabase/types";

export const HOME_FOR_ROLE: Record<Role, string> = {
  passenger: "/passenger", agent: "/passenger", conductor: "/crew", driver: "/crew", manager: "/manager",
};

/** Current user's profile. `loading` is true until the first answer; `profile` is null when signed out. */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = async () => {
    try { setProfile(await getMyProfile()); } catch { setProfile(null); } finally { setLoading(false); }
  };
  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const { data } = supabase.auth.onAuthStateChange(() => { setTimeout(refresh, 0); });
    return () => { clearTimeout(first); data.subscription.unsubscribe(); };
  }, []);
  return { profile, loading, refresh };
}

/**
 * Use at the top of every role screen. Redirects happen in an effect (NEVER call router.replace while rendering:
 * that causes a redirect loop). Returns `profile` only when the user is signed in AND has one of `roles`;
 * until then `ready` is false, so render a skeleton.
 *   const { profile, ready, refresh } = useRequireRole(["manager"]);
 *   if (!ready) return <Skeleton />;
 */
export function useRequireRole(roles: Role[]) {
  const router = useRouter();
  const { profile, loading, refresh } = useProfile();
  const key = roles.join(",");
  const allowed = !!profile && key.split(",").includes(profile.role);
  useEffect(() => {
    if (loading) return;
    if (!profile) router.replace("/login");
    else if (!allowed) router.replace(HOME_FOR_ROLE[profile.role]);
  }, [loading, profile, allowed, router]);
  return { profile: allowed ? profile : null, ready: !loading && allowed, loading, refresh };
}
