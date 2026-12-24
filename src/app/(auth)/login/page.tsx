"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, signUp } from "@/lib/api";
import { HOME_FOR_ROLE, useProfile } from "@/lib/useProfile";
import { useT } from "@/lib/i18n";
import LanguageToggle from "@/components/ui/LanguageToggle";

const DEMO = [
  ["Passenger", "passenger@demo.test"], ["Passenger 2", "passenger2@demo.test"],
  ["Agent (cash top-up)", "agent@demo.test"], ["Conductor", "conductor@demo.test"], ["Driver", "driver@demo.test"], ["Manager", "manager@demo.test"],
];

export default function LoginPage() {
  const router = useRouter();
  const { t } = useT();
  const { profile, loading } = useProfile();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (profile) router.replace(HOME_FOR_ROLE[profile.role]); }, [profile, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      if (signup) await signUp(email, password, name || email.split("@")[0]);
      await signIn(email, password);
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  if (loading) return <main className="grid min-h-screen place-items-center">{t("loading")}</main>;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("appName")}</h1>
        <LanguageToggle />
      </div>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {signup && <input className="rounded border p-3" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />}
        <input className="rounded border p-3" type="email" required placeholder={t("email")} value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="rounded border p-3" type="password" required minLength={6} placeholder={t("password")} value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="rounded bg-blue-600 p-3 font-semibold text-white disabled:opacity-50">{signup ? "Sign up" : t("signIn")}</button>
        <button type="button" onClick={() => setSignup(!signup)} className="text-sm underline">{signup ? t("signIn") : "New passenger? Sign up"}</button>
      </form>
      {process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_LOGIN === "1" ? (
        <div className="rounded border border-dashed p-3 text-sm">
          <p className="mb-2 font-medium">Demo accounts (tap to fill, password in team chat)</p>
          <div className="flex flex-wrap gap-2">
            {DEMO.map(([label, em]) => (
              <button key={em} type="button" onClick={() => setEmail(em)} className="rounded bg-slate-100 px-2 py-1">{label}</button>
            ))}
          </div>
        </div>
      ) : null}
    </main>
  );
}
