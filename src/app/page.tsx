"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { HOME_FOR_ROLE, useProfile } from "@/lib/useProfile";

// Home: send signed-in users to their role screen, everyone else to login.
export default function Home() {
  const router = useRouter();
  const { profile, loading } = useProfile();
  useEffect(() => {
    if (loading) return;
    router.replace(profile ? HOME_FOR_ROLE[profile.role] : "/login");
  }, [profile, loading, router]);
  return <main className="grid min-h-screen place-items-center">...</main>;
}
