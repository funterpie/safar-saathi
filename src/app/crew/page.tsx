"use client";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/api";
import { useProfile } from "@/lib/useProfile";
import LanguageToggle from "@/components/ui/LanguageToggle";

// PLACEHOLDER by Taha so login redirects work. Abdullah replaces this page with the real screen.
export default function Page() {
  const router = useRouter();
  const { profile, loading } = useProfile();
  if (loading) return <main className="p-6">...</main>;
  if (!profile) { router.replace("/login"); return null; }
  return (
    <main className="mx-auto max-w-md p-6">
      <div className="mb-4 flex items-center justify-between"><h1 className="text-xl font-bold">Crew (conductor + driver)</h1><LanguageToggle /></div>
      <p>Hello {profile.name} ({profile.role}), points: {profile.points}</p>
      <button className="mt-4 rounded border px-3 py-2" onClick={async () => { await signOut(); router.replace("/login"); }}>Sign out</button>
    </main>
  );
}
