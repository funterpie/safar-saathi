"use client";
import { useEffect, useState } from "react";
import { getFareConfig } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { FareConfig, Profile } from "@/lib/supabase/types";

/** Points are NOT self-service: agents/counters add them for cash, JazzCash/Easypaisa later. Balance updates live (realtime). */
export default function WalletTab({ profile }: { profile: Profile }) {
  const { t } = useT();
  const [cfg, setCfg] = useState<FareConfig | null>(null);
  useEffect(() => { getFareConfig().then(setCfg).catch(() => {}); }, []);
  const rate = cfg?.pkr_per_point ?? 80;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-3xl bg-blue-600 p-6 text-white shadow">
        <p className="text-sm opacity-80">{t("points")}</p>
        <p className="text-6xl font-bold">{Number(profile.points).toFixed(2)}</p>
        <p className="mt-1 text-lg opacity-90">{t("worth")} {t("rs")} {Math.round(Number(profile.points) * rate)}</p>
        {Number(profile.points) < 1 && <p className="mt-3 rounded-lg bg-white/20 p-2 text-sm">{t("lowBalance")}</p>}
      </section>
      <section className="flex flex-col gap-3 rounded-2xl border p-4">
        <p className="font-semibold">{t("rsPerPoint")}</p>
        <p className="text-sm text-slate-600">{cfg ? `≤ ${cfg.short_km} ${t("km")}: ${t("rs")} ${cfg.short_fare_pkr} (${cfg.short_fare_pkr / rate} ${t("pts")}) · > ${cfg.short_km} ${t("km")}: ${t("rs")} ${cfg.long_fare_pkr} (${cfg.long_fare_pkr / rate} ${t("pts")})` : t("fareTable")}</p>
        <p className="rounded-xl bg-amber-50 p-3 text-sm">{t("howToAddPoints")}</p>
        <div className="grid grid-cols-2 gap-2">
          {["JazzCash", "Easypaisa"].map((n) => (
            <button key={n} disabled className="min-h-12 rounded-xl border border-dashed text-sm text-slate-400">{n} · {t("comingSoon")}</button>
          ))}
        </div>
        <p className="text-xs text-slate-500">Points are a prepaid fare balance in this prototype, not a bank account.</p>
      </section>
    </div>
  );
}
