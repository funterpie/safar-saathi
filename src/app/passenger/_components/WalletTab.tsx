"use client";
import { useState } from "react";
import { topUpPoints } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Profile } from "@/lib/supabase/types";

export default function WalletTab({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function top(n: number) {
    setBusy(true); setMsg(null);
    try { await topUpPoints(n); setMsg({ ok: true, text: `+${n} ${t("points")}` }); onChanged(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-3xl bg-blue-600 p-6 text-white shadow">
        <p className="text-sm opacity-80">{t("points")}</p>
        <p className="text-6xl font-bold">{profile.points}</p>
        {profile.points < 1 && <p className="mt-2 rounded-lg bg-white/20 p-2 text-sm">{t("lowBalance")}</p>}
      </section>
      {msg && <p role="status" className={`rounded-xl p-3 font-medium ${msg.ok ? "bg-green-100 text-green-900" : "bg-red-100 text-red-900"}`}>{msg.text}</p>}
      <section className="rounded-2xl border p-4">
        <p className="mb-3 font-semibold">{t("topUp")} (demo)</p>
        <div className="grid grid-cols-3 gap-2">
          {[5, 10, 20].map((n) => (
            <button key={n} disabled={busy} onClick={() => top(n)} className="min-h-14 rounded-xl bg-blue-50 text-lg font-bold text-blue-700 active:scale-95 disabled:opacity-40">+{n}</button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {["JazzCash", "Easypaisa"].map((n) => (
            <button key={n} disabled className="min-h-12 rounded-xl border border-dashed text-sm text-slate-400">{n} · {t("comingSoon")}</button>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">Points are not real money in this prototype.</p>
      </section>
    </div>
  );
}
