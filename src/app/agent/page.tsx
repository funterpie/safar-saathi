"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { agentTopUp, myCommission, resolveQr, signOut } from "@/lib/api";
import { useRequireRole } from "@/lib/useProfile";
import { useT } from "@/lib/i18n";
import type { AgentTopUpResult, CommissionSummary, PassengerLookup } from "@/lib/supabase/types";
import LanguageToggle from "@/components/ui/LanguageToggle";

const QrScanner = dynamic(() => import("@/components/ui/QrScanner"), { ssr: false });
const AMOUNTS = [100, 200, 500, 1000];

/** Cash counter: scan the passenger's QR, take cash, add points. Agent float (their own points) is deducted. */
export default function AgentPage() {
  const router = useRouter();
  const { t } = useT();
  const { profile, ready, refresh } = useRequireRole(["agent", "manager"]);
  const [scanning, setScanning] = useState(false);
  const [typed, setTyped] = useState("");
  const [who, setWho] = useState<PassengerLookup | null>(null);
  const [pkr, setPkr] = useState(200);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [done, setDone] = useState<AgentTopUpResult | null>(null);
  const [busy, setBusy] = useState(false);
  const last = useRef("");
  const [comm, setComm] = useState<CommissionSummary | null>(null);
  const loadComm = useCallback(() => { myCommission().then(setComm).catch(() => {}); }, []);
  useEffect(() => { const first = setTimeout(loadComm, 0); return () => clearTimeout(first); }, [loadComm]);

  async function found(text: string) {
    if (text === last.current) return;
    last.current = text; setTimeout(() => { last.current = ""; }, 3000);
    setScanning(false); setDone(null); setMsg(null);
    try { setWho(await resolveQr(text)); } catch (e) { setWho(null); setMsg({ ok: false, text: (e as Error).message }); }
  }

  async function confirm() {
    if (!who) return;
    setBusy(true); setMsg(null);
    try { setDone(await agentTopUp(who.id, pkr)); setWho(null); setTyped(""); refresh(); loadComm(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(false); }
  }

  if (!ready || !profile) return <main className="p-6">{t("loading")}</main>;
  const btn = "min-h-12 rounded-xl px-4 py-3 font-semibold active:scale-95 disabled:opacity-40";
  const points = pkr / 80;

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4 pb-24">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{t("agentTitle")}</h1>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <button className="text-sm underline" onClick={async () => { await signOut(); router.replace("/login"); }}>{t("signOut")}</button>
        </div>
      </header>

      <section className="rounded-2xl bg-slate-900 p-4 text-white">
        <p className="text-sm opacity-70">{t("floatLabel")} · {profile.name}</p>
        <p className="text-4xl font-bold">{Number(profile.points).toFixed(2)} <span className="text-lg">{t("pts")}</span></p>
        <p className="opacity-80">{t("worth")} {t("rs")} {Math.round(Number(profile.points) * 80)}</p>
        {comm && <p className="mt-2 rounded-lg bg-white/10 p-2 text-sm">{t("commissionToday")}: {t("rs")} {comm.today_pkr} ({comm.today_count}) · {t("commissionPending")}: {t("rs")} {comm.pending_pkr}</p>}
      </section>

      {msg && <p role="status" className={`rounded-xl p-3 font-medium ${msg.ok ? "bg-green-100 text-green-900" : "bg-red-100 text-red-900"}`}>{msg.text}</p>}
      {done && (
        <p role="status" className="rounded-xl bg-green-100 p-3 font-medium text-green-900">
          ✓ {done.passenger}: +{done.points_added} {t("pointsAdded")} ({t("rs")} {done.pkr}) · {t("balance")} {done.balance} · {t("commissionToday")} +{t("rs")} {done.commission_pkr}
        </p>
      )}

      <section className="rounded-2xl border p-4">
        <p className="mb-2 font-semibold">{t("scanToTopUp")}</p>
        <button className={`${btn} w-full bg-slate-900 text-white`} onClick={() => setScanning(!scanning)}>{scanning ? t("stopScan") : t("scanPassenger")}</button>
        {scanning && <div className="mt-3"><QrScanner onResult={found} /></div>}
        <div className="mt-3 flex gap-2">
          <input className="min-w-0 flex-1 rounded-xl border p-3" placeholder={t("typeCode")} value={typed} onChange={(e) => setTyped(e.target.value.trim())} />
          <button className={`${btn} bg-slate-200`} onClick={() => typed && found(typed)}>OK</button>
        </div>
      </section>

      {who && (
        <section className="flex flex-col gap-3 rounded-2xl border-2 border-blue-500 p-4">
          <p className="text-lg font-bold">{who.name}</p>
          <p className="text-sm text-slate-500">{t("balance")}: {Number(who.points).toFixed(2)} {t("pts")}</p>
          <label className="text-sm font-medium">{t("amountPkr")}</label>
          <div className="grid grid-cols-4 gap-2">
            {AMOUNTS.map((a) => <button key={a} onClick={() => setPkr(a)} className={`min-h-12 rounded-xl border font-semibold ${pkr === a ? "bg-blue-600 text-white" : "bg-white"}`}>{a}</button>)}
          </div>
          <input type="number" min={20} max={5000} step={20} className="rounded-xl border p-3" value={pkr} onChange={(e) => setPkr(Number(e.target.value))} />
          <p className="rounded-lg bg-blue-50 p-2 text-center font-bold">{t("rs")} {pkr} = {points} {t("pts")}</p>
          <button disabled={busy || pkr < 20 || pkr % 20 !== 0} onClick={confirm} className={`${btn} bg-green-600 text-white`}>{t("addPoints")}</button>
        </section>
      )}
    </main>
  );
}
