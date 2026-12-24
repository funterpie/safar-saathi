"use client";
import { useCallback, useEffect, useState } from "react";
import { Link2, ReceiptText } from "lucide-react";
import { createPaymentIntent, getFareConfig, onTableChange } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import type { FareConfig, PointEntry, Profile } from "@/lib/supabase/types";

/** Points are NOT self-service for cash: agents/counters add them. JazzCash/Easypaisa create a payment intent (webhook credits it later). */
export default function WalletTab({ profile }: { profile: Profile }) {
  const { t } = useT();
  const [cfg, setCfg] = useState<FareConfig | null>(null);
  const [rows, setRows] = useState<PointEntry[] | null>(null);
  const [pkr, setPkr] = useState(160);
  const [intent, setIntent] = useState<{ id: string; provider: string } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from("point_entries").select("*").order("created_at", { ascending: false }).limit(30);
    setRows((data ?? []) as PointEntry[]);
  }, []);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const off = onTableChange("point_entries", load);
    getFareConfig().then(setCfg).catch(() => {});
    return () => { clearTimeout(first); off(); };
  }, [load]);

  const rate = cfg?.pkr_per_point ?? 80;

  async function pay(provider: "jazzcash" | "easypaisa") {
    setBusy(true); setMsg(null);
    try { setIntent({ id: await createPaymentIntent(pkr, provider), provider }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(false); }
  }

  const label = (r: PointEntry) => r.type === "topup" ? t("topup") : r.type === "fare" ? t("fare") : r.type === "bonus" ? t("bonus") : r.type === "transfer" ? t("transfer") : r.type;

  return (
    <div className="flex flex-col gap-4">
      {msg && <p role="status" className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container"}`}>{msg.text}</p>}

      {/* Balance */}
      <section className="rounded-xl bg-primary-container p-5 text-on-primary-container">
        <p className="font-label text-xs uppercase text-inverse-primary">{t("availableBalance")}</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-display text-4xl font-bold tabular-nums">{Number(profile.points).toFixed(2)}</span>
          <span className="font-label text-sm text-inverse-primary">PTS</span>
          <span className="font-label text-sm text-secondary">{t("rs")} {Math.round(Number(profile.points) * rate)}</span>
        </p>
        <p className="mt-1 font-label text-xs text-inverse-primary">{t("rateNote")} {rate}</p>
        {Number(profile.points) < 1 && <p className="mt-3 rounded-lg bg-surface-container-lowest/20 p-2 text-sm">{t("lowBalance")}</p>}
      </section>

      {/* How fares work */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <p className="mb-1 font-semibold">{t("rsPerPoint")}</p>
        <p className="text-sm text-on-surface-variant">{cfg ? `≤ ${cfg.short_km} ${t("km")}: ${t("rs")} ${cfg.short_fare_pkr} (${(cfg.short_fare_pkr / rate).toFixed(1)} ${t("pts")}) · > ${cfg.short_km} ${t("km")}: ${t("rs")} ${cfg.long_fare_pkr} (${(cfg.long_fare_pkr / rate).toFixed(1)} ${t("pts")})` : t("fareTable")}</p>
        <p className="mt-2 rounded-lg bg-warning-container p-3 text-sm text-on-warning-container">{t("howToAddPoints")}</p>
      </section>

      {/* Mobile wallet top-up */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-headline text-base font-semibold">{t("topUpVia")}</h2>
          <span className="rounded bg-secondary-container px-2 py-0.5 font-label text-[10px] font-semibold text-on-secondary-container">{t("instantIntent")}</span>
        </div>
        <div className="mb-2 grid grid-cols-3 gap-2">
          {[80, 160, 400].map((a) => (
            <button key={a} onClick={() => setPkr(a)} className={`min-h-10 rounded-md font-label text-sm ${pkr === a ? "bg-primary text-on-primary" : "bg-surface-container-high text-on-surface"}`}>
              {t("rs")} {a}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {(["jazzcash", "easypaisa"] as const).map((pr) => (
            <button key={pr} disabled={busy} onClick={() => pay(pr)} className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-outline-variant bg-surface font-semibold capitalize disabled:opacity-50">
              {pr} <Link2 className="size-4 text-secondary" />
            </button>
          ))}
        </div>
        {intent && (
          <div className="mt-3 rounded-lg bg-success-container p-3">
            <p className="text-sm font-semibold">{t("paymentLink")} · {intent.provider === "jazzcash" ? "JazzCash" : "Easypaisa"}</p>
            <p className="font-label text-xs text-on-surface-variant">#{intent.id.slice(0, 8)} · {t("rs")} {pkr} ({(pkr / rate).toFixed(1)} PTS)</p>
          </div>
        )}
        <div className="mt-3 flex items-center justify-between rounded-lg border border-dashed border-outline-variant p-3 opacity-80">
          <div><p className="font-semibold">{t("smsUssd")}</p><p className="text-xs text-on-surface-variant">{t("smsUssdHint")}</p></div>
          <span className="rounded bg-warning-container px-2 py-0.5 font-label text-[10px] font-semibold text-on-warning-container">{t("soon")}</span>
        </div>
      </section>

      {/* History */}
      <section>
        <h2 className="mb-2 font-headline text-base font-semibold">{t("pointsHistory")}</h2>
        {rows === null ? <div className="h-24 animate-pulse rounded-lg bg-surface-container" />
          : rows.length === 0 ? (
            <div className="rounded-lg border border-outline-variant bg-surface-container-low p-5 text-center">
              <ReceiptText className="mx-auto mb-2 size-6 text-on-surface-variant" />
              <p className="text-sm text-on-surface-variant">{t("noRidesYet")}</p>
            </div>
          ) : (
            <div className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest">
              {rows.slice(0, 20).map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 p-3">
                  <div>
                    <p className="text-sm font-medium">{label(r)}</p>
                    <p className="text-xs text-on-surface-variant">{new Date(r.created_at).toLocaleString()}{r.pkr != null ? ` · ${t("rs")} ${Math.abs(Number(r.pkr))}` : ""}{r.method ? ` · ${r.method}` : ""}</p>
                  </div>
                  <span className={`font-label text-sm font-semibold tabular-nums ${r.amount >= 0 ? "text-success" : "text-error"}`}>{r.amount > 0 ? "+" : ""}{Number(r.amount).toFixed(2)} PTS</span>
                </div>
              ))}
            </div>
          )}
      </section>
    </div>
  );
}
