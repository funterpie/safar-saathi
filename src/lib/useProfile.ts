"use client";
import { useEffect, useState } from "react";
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
  const refresh = async () => { try { setProfile(await getMyProfile()); } finally { setLoading(false); } };
  useEffect(() => {
    refresh();
    const { data } = supabase.auth.onAuthStateChange(() => { refresh(); });
    return () => data.subscription.unsubscribe();
  }, []);
  return { profile, loading, refresh };
}
