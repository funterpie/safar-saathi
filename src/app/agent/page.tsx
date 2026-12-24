"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { CheckCircle2, ScanLine, Wallet } from "lucide-react";
import { agentTopUp, passengerLookup, signOut } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useRequireRole } from "@/lib/useProfile";
import { useT } from "@/lib/i18n";
import type { AgentTopUpResult, PassengerLookup } from "@/lib/supabase/types";
import LanguageToggle from "@/components/ui/LanguageToggle";

const QrScanner = dynamic(() => import("@/components/ui/QrScanner"), { ssr: false });
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const AMOUNTS = [80, 160, 400];
const RATE = 80;

interface Nearby { id: string; name: string; points: number }

export default function AgentPage() {
  const router = useRouter();
  const { t, lang } = useT();
  const { profile, ready, refresh } = useRequireRole(["agent", "manager"]);
  const [scanning, setScanning] = useState(false);
  const [typed, setTyped] = useState("");
  const [who, setWho] = useState<PassengerLookup | null>(null);
  const [pkr, setPkr] = useState(160);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [done, setDone] = useState<AgentTopUpResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [nearby, setNearby] = useState<Nearby[] | null>(null);
  const [today, setToday] = useState<{ pkr: number; pts: number } | null>(null);
  const last = useRef("");

  const load = useCallback(async () => {
    // today's cash top-ups from this agent's float deductions
    const day = new Date(); day.setHours(0, 0, 0, 0);
    const { data: entries } = await supabase.from("point_entries").select("pkr,amount")
      .eq("type", "transfer").eq("method", "cash_agent").gte("created_at", day.toISOString());
    const rows = (entries ?? []) as { pkr: number | null; amount: number }[];
    setToday({
      pkr: rows.reduce((a, r) => a + Math.abs(Number(r.pkr ?? 0)), 0),
      pts: rows.reduce((a, r) => a + Math.abs(Number(r.amount)), 0),
    });
    const { data: ps } = await supabase.from("profiles").select("id,name,points").eq("role", "passenger").limit(10);
    setNearby(((ps ?? []) as { id: string; name: string; points: number }[]));
  }, []);

  useEffect(() => {
    if (!profile) return;
    const first = setTimeout(load, 0);
    return () => clearTimeout(first);
  }, [profile, load]);

  async function found(text: string) {
    if (text === last.current) return;
    last.current = text; setTimeout(() => { last.current = ""; }, 3000);
    const id = text.match(UUID)?.[0];
    if (!id) return setMsg({ ok: false, text: "Not a Safar Saathi QR" });
    setScanning(false); setDone(null); setMsg(null);
    try { setWho(await passengerLookup(id)); } catch (e) { setWho(null); setMsg({ ok: false, text: (e as Error).message }); }
  }

  async function pickNear(n: Nearby) {
    setDone(null); setMsg(null);
    try { setWho(await passengerLookup(n.id)); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }

  async function confirm() {
    if (!who) return;
    setBusy(true); setMsg(null);
    try { setDone(await agentTopUp(who.id, pkr)); setWho(null); setTyped(""); refresh(); load(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(false); }
  }

  if (!ready || !profile) return <main className="p-6">{t("loading")}</main>;
  const pts = pkr / RATE;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background p-4 pb-28 font-body text-on-surface" dir={lang === "ur" ? "rtl" : "ltr"}>
      <header className="flex items-center justify-between pb-2 pt-5">
        <div>
          <p className="font-label text-xs uppercase tracking-wide text-on-surface-variant">{t("agentKiosk")} · {profile.name}</p>
          <h1 className="font-headline text-xl font-semibold">{t("agentTitle")}</h1>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <button onClick={async () => { await signOut(); router.replace("/login"); }} className="grid size-10 place-items-center rounded-full bg-surface-container-lowest"><ScanLine className="hidden" /><span className="text-xs">⎋</span></button>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-4">
        {/* Summary */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-primary-container p-4 text-on-primary-container">
            <p className="font-label text-xs uppercase text-inverse-primary">{t("todaysTopups")}</p>
            <p className="font-display text-2xl font-bold">{t("rs")} {today?.pkr.toLocaleString() ?? "—"}</p>
            <p className="font-label text-xs text-inverse-primary">{today?.pts.toFixed(0) ?? "—"} PTS</p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <p className="font-label text-xs uppercase text-on-surface-variant">{t("commission")}</p>
            <p className="font-display text-2xl font-bold">{t("rs")} {today ? (today.pkr * 0.02).toFixed(0) : "—"}</p>
            <p className="font-label text-xs text-on-surface-variant">{t("commissionHint")}</p>
          </div>
        </section>

        {/* Float */}
        <section className="flex items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
          <div>
            <p className="font-label text-xs uppercase text-on-surface-variant">{t("floatLabel")}</p>
            <p className="font-display text-xl font-bold">{Number(profile.points).toFixed(2)} PTS</p>
          </div>
          <Wallet className="size-6 text-secondary" />
        </section>

        {msg && <p role="status" className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container"}`}>{msg.text}</p>}

        {/* Receipt */}
        {done && (
          <section className="rounded-xl border border-success/40 bg-success-container p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-6 text-success" />
              <div>
                <p className="font-headline font-semibold">{t("topUpSuccess")}</p>
                <p className="font-label text-xs text-on-surface-variant">#{done.passenger.slice(0, 8).toUpperCase()}</p>
              </div>
            </div>
            <p className="mt-2 text-sm">+{done.points_added} PTS ({t("rs")} {done.pkr}) → {done.passenger}. {t("newBalance")}: {done.balance}</p>
            <p className="mt-1 font-label text-xs text-on-surface-variant">{t("commissionEarned")} {t("rs")} {(done.pkr * 0.02).toFixed(2)}</p>
          </section>
        )}

        {/* Scan */}
        <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
          <button onClick={() => setScanning(!scanning)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-on-primary">
            <ScanLine className="size-5" />{scanning ? t("stopScan") : t("scanToTopUp")}
          </button>
          {scanning && <div className="mt-3"><QrScanner onResult={found} /></div>}
          <div className="mt-3 flex gap-2">
            <input className="min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface p-3 text-sm" placeholder={t("typeCode")} value={typed} onChange={(e) => setTyped(e.target.value.trim())} />
            <button onClick={() => typed && found(typed)} className="rounded-lg bg-surface-container-high px-4 font-semibold">OK</button>
          </div>
        </section>

        {/* Top-up form */}
        {who && (
          <section className="rounded-xl border-2 border-secondary bg-surface-container-lowest p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="font-headline text-lg font-semibold">{who.name}</p>
                <p className="font-label text-xs text-on-surface-variant">{t("balance")}: {Number(who.points).toFixed(2)} PTS</p>
              </div>
            </div>
            <p className="mb-1 font-label text-xs uppercase text-on-surface-variant">{t("amountPkr")}</p>
            <div className="mb-2 grid grid-cols-3 gap-2">
              {AMOUNTS.map((a) => (
                <button key={a} onClick={() => setPkr(a)} className={`min-h-11 rounded-lg border font-semibold ${pkr === a ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface"}`}>
                  {t("rs")} {a}
                </button>
              ))}
            </div>
            <input type="number" min={20} max={5000} step={20} className="mb-2 w-full rounded-lg border border-outline-variant bg-surface p-3 text-sm" value={pkr} onChange={(e) => setPkr(Number(e.target.value))} />
            <div className="mb-3 flex justify-between rounded-lg bg-surface-container-low p-3 text-sm">
              <span className="text-on-surface-variant">{t("pointsToCredit")}</span>
              <span className="font-bold">{pts.toFixed(1)} PTS</span>
            </div>
            <button disabled={busy || pkr < 20 || pkr % 20 !== 0 || pkr > Number(profile.points) * RATE} onClick={confirm}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-success font-semibold text-on-success disabled:opacity-40">
              <CheckCircle2 className="size-5" />{t("confirmTopUp")}
            </button>
          </section>
        )}

        {/* Passengers */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-headline text-base font-semibold">{t("assignedPassengers")}</h2>
            <button onClick={load} className="font-label text-xs text-secondary">{t("refresh")}</button>
          </div>
          {nearby === null ? (
            <div className="h-24 animate-pulse rounded-lg bg-surface-container" />
          ) : nearby.length === 0 ? (
            <div className="rounded-lg border border-outline-variant bg-surface-container-low p-5 text-center">
              <p className="text-sm text-on-surface-variant">{t("noPassengers")}</p>
            </div>
          ) : (
            <div className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest">
              {nearby.map((n) => (
                <button key={n.id} onClick={() => pickNear(n)} className="flex w-full items-center justify-between p-3 text-start">
                  <div>
                    <p className="font-semibold">{n.name}</p>
                    <p className="font-label text-xs text-on-surface-variant">{n.id.slice(0, 8).toUpperCase()}</p>
                  </div>
                  <span className="font-label text-sm font-semibold tabular-nums">{Number(n.points).toFixed(1)} PTS</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
