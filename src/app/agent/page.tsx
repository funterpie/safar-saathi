"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Landmark, Loader2, QrCode, ScanLine } from "lucide-react";
import { agentTopUp, myCommission, passengerLookup, signOut } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useRequireRole } from "@/lib/useProfile";
import { useT } from "@/lib/i18n";
import type { CommissionSummary } from "@/lib/supabase/types";
import LanguageToggle from "@/components/ui/LanguageToggle";
import QrScanner from "@/components/ui/QrScanner";

interface AgentPassenger { id: string; name: string; points: number }

export default function AgentPage() {
  const router = useRouter();
  const { t, lang } = useT();
  const { profile, ready } = useRequireRole(["agent", "manager"]);
  const [passengers, setPassengers] = useState<AgentPassenger[]>([]);
  const [assignedError, setAssignedError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState<{ id: string; name: string; points: number } | null>(null);
  const [code, setCode] = useState("");
  const [pkr, setPkr] = useState(160);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [receipt, setReceipt] = useState<{ no: string; name: string; id: string; pts: number; pkr: number; bal: number; comm: number } | null>(null);
  const [comm, setComm] = useState<CommissionSummary | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setAssignedError(false);
    try {
      const { data, error } = await supabase.from("profiles").select("id,name,points").eq("role", "passenger").order("name").limit(50);
      if (error) throw error;
      setPassengers((data ?? []).map((p) => ({ id: p.id as string, name: (p.name as string) ?? "—", points: Number(p.points ?? 0) })));
    } catch { setAssignedError(true); } finally { setLoading(false); }
  }, []);
  const loadComm = useCallback(() => { myCommission().then(setComm).catch(() => {}); }, []);
  useEffect(() => { if (profile) { setTimeout(load, 0); setTimeout(loadComm, 0); } }, [profile, load, loadComm]);

  async function select(p: { id: string; name: string; points: number }) { setSel(p); setMsg(null); }
  async function scan(text: string) {
    try { const p = await passengerLookup(text); if (p) select(p); else setMsg({ ok: false, text: "Not found" }); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }
  async function doTopUp() {
    if (!sel) return;
    setBusy(true); setMsg(null); setReceipt(null);
    try {
      const r = await agentTopUp(sel.id, pkr);
      setReceipt({ no: `#AGT-${Date.now().toString(36).toUpperCase()}`, name: r.passenger, id: sel.id.slice(0, 8).toUpperCase(), pts: r.points_added, pkr: r.pkr, bal: r.balance, comm: r.commission_pkr });
      setMsg({ ok: true, text: `${r.passenger}: +${r.points_added} PTS` }); load(); loadComm();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }

  if (!ready || !profile) return <main className="p-6">{t("loading")}</main>;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background p-4 pb-8 font-body text-on-surface" dir={lang === "ur" ? "rtl" : "ltr"}>
      <header className="flex items-center justify-between pb-3 pt-5">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-lg bg-secondary-container text-on-secondary-container"><Landmark className="size-5" /></div>
          <div>
            <p className="font-label text-[10px] uppercase text-on-surface-variant">{t("kioskAgent")} · {profile.name}</p>
            <h1 className="font-headline text-xl font-semibold">{t("agentPortal")}</h1>
          </div>
        </div>
        <div className="flex items-center gap-2"><LanguageToggle />
          <button onClick={async () => { await signOut(); router.replace("/login"); }} className="grid size-10 place-items-center rounded-full bg-surface-container-lowest">⎋</button>
        </div>
      </header>

      {msg && <p role="status" className={`mb-3 rounded-xl p-3 text-sm font-medium ${msg.ok ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container"}`}>{msg.text}</p>}

      {assignedError && (
        <div className="mb-3 flex items-center justify-between rounded-xl bg-error-container p-3 text-sm text-on-error-container">
          {t("cantLoadPassengers")}<button className="font-semibold underline" onClick={load}>{t("retry")}</button>
        </div>
      )}

      {/* Float + commission summary */}
      {comm && (
        <div className="mb-3 grid grid-cols-3 gap-2">
          <div className="col-span-1 rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
            <p className="font-label text-[10px] uppercase text-on-surface-variant">{t("agentFloat")}</p>
            <p className="font-display text-lg font-bold">{Number(profile.points).toFixed(1)} PTS</p>
            <p className="font-label text-xs text-on-surface-variant">{t("rs")} {Math.round(profile.points * 80)}</p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
            <p className="font-label text-[10px] uppercase text-on-surface-variant">{t("todayCommission")}</p>
            <p className="font-headline text-lg font-bold text-secondary">{t("rs")} {comm.today_pkr}</p>
            <p className="font-label text-[10px] text-on-surface-variant">{comm.today_count} {t("topups")}</p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
            <p className="font-label text-[10px] uppercase text-on-surface-variant">{t("pendingPayout")}</p>
            <p className="font-headline text-lg font-bold">{t("rs")} {comm.pending_pkr}</p>
            <p className="font-label text-[10px] text-on-surface-variant">{t("settledNightly")}</p>
          </div>
        </div>
      )}

      {/* Success receipt */}
      {receipt && (
        <section className="mb-3 rounded-xl border border-success/40 bg-success-container p-4">
          <div className="mb-1 flex items-center justify-between">
            <div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-full bg-success text-on-success">✓</span>
              <h2 className="font-headline font-semibold text-on-success-container">{t("topupSuccess")}</h2></div>
            <span className="font-label text-xs text-on-success-container">{receipt.no}</span>
          </div>
          <p className="text-sm text-on-success-container">`+${receipt.pts} PTS (Rs ${receipt.pkr}) → ${receipt.name} (${receipt.id}) · ${t("balance")} ${receipt.bal}`</p>
          <p className="mt-1 font-label text-xs text-on-success-container">{t("commissionEarned")}: {t("rs")} {receipt.comm} ({t("kioskFee")})</p>
        </section>
      )}

      {/* Scan + top-up flow */}
      <section className="mb-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <h2 className="mb-2 font-headline text-base font-semibold">{t("topupPassenger")}</h2>
        <QrScanner onResult={scan} />
        <div className="mt-2 flex gap-2">
          <input className="w-full rounded-lg border border-outline-variant bg-surface p-3 text-sm" placeholder={t("typeCode")} value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="grid w-11 place-items-center rounded-lg bg-surface-container-high" onClick={() => code.trim() && scan(code.trim())} aria-label={t("verify")}>Go</button>
        </div>

        {sel && (
          <div className="mt-3 flex flex-col gap-2 rounded-lg bg-surface-container-low p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">{sel.name}</p>
                <p className="font-label text-xs text-on-surface-variant">ID: {sel.id.slice(0, 8).toUpperCase()}</p>
              </div>
              <p className="font-display text-lg font-bold">{Number(sel.points).toFixed(1)} PTS</p>
            </div>
            <p className="font-label text-[10px] uppercase text-on-surface-variant">{t("amountPkr")}</p>
            <div className="grid grid-cols-3 gap-2">
              {[80, 160, 400].map((a) => (
                <button key={a} onClick={() => setPkr(a)} className={`min-h-11 rounded-lg border font-semibold ${pkr === a ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface"}`}>{t("rs")} {a}</button>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-lg bg-surface p-2">
              <span className="text-xs">{t("pointsPreview")}</span>
              <span className="font-bold">{(pkr / 80).toFixed(1)} PTS</span>
            </div>
            <button onClick={doTopUp} disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-on-primary disabled:opacity-50">
              {busy ? <Loader2 className="size-5 animate-spin" /> : <QrCode className="size-5" />}
              {t("confirmCashTopup")}
            </button>
          </div>
        )}
      </section>

      {/* Assigned passengers */}
      <section className="flex-1 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-headline text-base font-semibold">{t("assignedPassengers")} ({passengers.length})</h2>
          <span className="font-label text-xs text-on-surface-variant">{t("tapToSelect")}</span>
        </div>
        {loading ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-surface-container-high" />)}</div>
        ) : passengers.length === 0 ? (
          <div className="py-8 text-center">
            <ScanLine className="mx-auto mb-2 size-8 text-on-surface-variant" />
            <p className="font-headline font-semibold">{t("noPassengers")}</p>
            <p className="mt-1 text-sm text-on-surface-variant">{t("noPassengersHint")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-outline-variant/60">
            {passengers.map((p) => (
              <li key={p.id}>
                <button onClick={() => select({ id: p.id, name: p.name, points: p.points })} className="flex w-full items-center justify-between py-2.5 text-start">
                  <div><p className="text-sm font-medium">{p.name}</p><p className="font-label text-[10px] text-on-surface-variant">ID: {p.id.slice(0, 8).toUpperCase()}</p></div>
                  <span className="font-headline text-sm font-bold">{p.points.toFixed(1)} PTS</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
