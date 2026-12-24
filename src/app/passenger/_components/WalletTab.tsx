"use client";
import { useCallback, useEffect, useState } from "react";
import { Smartphone, Wallet as WalletIcon } from "lucide-react";
import { onTableChange, topUpPoints } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import type { PointEntry, Profile } from "@/lib/supabase/types";

const DEMO_AMOUNTS = [100, 250, 500];

export default function WalletTab({ profile, onChanged }: { profile: Profile; onChanged: () => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [rows, setRows] = useState<PointEntry[] | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from("point_entries").select("*").order("created_at", { ascending: false }).limit(50);
    setRows((data ?? []) as PointEntry[]);
  }, []);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const off = onTableChange("point_entries", load);
    return () => { clearTimeout(first); off(); };
  }, [load]);

  async function top(n: number) {
    setBusy(true); setMsg(null);
    try { await topUpPoints(n); setMsg({ ok: true, text: `+${n} ${t("points")}` }); onChanged(); load(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(false); }
  }

  const label = (ty: PointEntry["type"]) => ty === "topup" ? t("topup") : ty === "fare" ? t("fare") : ty === "bonus" ? t("bonus") : ty;

  return (
    <div className="flex flex-col gap-4">
      {/* Balance card */}
      <section className="rounded-xl bg-primary-container p-5 text-on-primary-container">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-label text-xs uppercase text-inverse-primary">{t("availableBalance")}</p>
            <p className="font-display text-4xl font-bold tabular-nums">{profile.points}</p>
            <p className="font-label text-xs text-inverse-primary">{profile.points} PTS</p>
          </div>
          <WalletIcon className="size-7 text-secondary" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {DEMO_AMOUNTS.map((n) => (
            <button key={n} disabled={busy} onClick={() => top(n)}
              className={`min-h-11 rounded-md font-label text-sm tabular-nums ${n === 500 ? "bg-secondary text-on-secondary" : "bg-surface-container-lowest text-on-surface"}`}>
              +{n} PTS
            </button>
          ))}
        </div>
        {msg && <p role="status" className={`mt-2 font-label text-xs ${msg.ok ? "text-success-container" : "text-error-container"}`}>{msg.text}</p>}
      </section>

      {/* Coming soon payment channels */}
      <section>
        <h2 className="mb-2 font-label text-xs uppercase text-on-surface-variant">{t("paymentMethods")}</h2>
        <div className="grid grid-cols-2 gap-3">
          {["JazzCash", "SMS Load"].map((n) => (
            <div key={n} className="rounded-lg border border-outline-variant bg-surface-container-low p-3 opacity-80">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{n}</span>
                <span className="rounded bg-warning-container px-1.5 py-0.5 font-label text-[10px] text-on-warning-container">{t("soon")}</span>
              </div>
              <p className="text-xs text-on-surface-variant">{n === "JazzCash" ? t("jazzcashHint") : t("smsHint")}</p>
            </div>
          ))}
        </div>
      </section>

      {/* History */}
      <section>
        <h2 className="mb-2 font-headline text-base font-semibold">{t("pointsHistory")}</h2>
        {rows === null ? (
          <div className="h-24 animate-pulse rounded-lg bg-surface-container" />
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-outline-variant bg-surface-container-low p-5 text-center">
            <Smartphone className="mx-auto mb-2 size-6 text-on-surface-variant" />
            <p className="text-sm text-on-surface-variant">{t("noRidesYet")}</p>
          </div>
        ) : (
          <div className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest">
            {rows.slice(0, 20).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 p-3">
                <div>
                  <p className="text-sm font-medium">{label(r.type)}</p>
                  <p className="text-xs text-on-surface-variant">{new Date(r.created_at).toLocaleString()}</p>
                </div>
                <span className={`font-label text-sm font-semibold tabular-nums ${r.amount >= 0 ? "text-success" : "text-error"}`}>
                  {r.amount > 0 ? "+" : ""}{r.amount} PTS
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
