"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  addCashRider, adjustLadiesCount, agentTopUp, boardTrip, listBuses, markBusFull, myEarnings, onTableChange, quoteFare, removeRider, reportProblem, resolveQr, signOut,
  updateBusStop, updateLocation,
} from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useRequireRole } from "@/lib/useProfile";
import { useT } from "@/lib/i18n";
import type { Bus, Earnings, FareQuote, PassengerLookup, Stop } from "@/lib/supabase/types";
import LanguageToggle from "@/components/ui/LanguageToggle";

const QrScanner = dynamic(() => import("@/components/ui/QrScanner"), { ssr: false });
const TAGS = ["breakdown", "accident", "traffic", "road_cut", "harassment", "medical", "overcrowding", "other"];

export default function CrewPage() {
  const router = useRouter();
  const { t } = useT();
  const { profile, ready } = useRequireRole(["conductor", "driver", "manager"]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [busId, setBusId] = useState<string>("");
  const [stops, setStops] = useState<Stop[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [pending, setPending] = useState<string | null>(null); // passenger id waiting for destination
  const [typed, setTyped] = useState("");
  const [dest, setDest] = useState("");
  const [pickup, setPickup] = useState("");
  const [who, setWho] = useState<PassengerLookup | null>(null);
  const [topPkr, setTopPkr] = useState(200);
  const [comm, setComm] = useState<Earnings | null>(null);
  const [quoteRes, setQuoteRes] = useState<{ key: string; q: FareQuote | null; err?: string } | null>(null);
  const [stopSel, setStopSel] = useState("");
  const [problem, setProblem] = useState("");
  const [tag, setTag] = useState("other");
  const [sharing, setSharing] = useState(true); // the bus location is what families and ETA depend on: on by default
  const lastScan = useRef("");

  const bus = buses.find((b) => b.id === busId);
  const say = (ok: boolean, text: string) => setMsg({ ok, text });
  const run = async (fn: () => Promise<unknown>, okText?: string) => {
    try { await fn(); if (okText) say(true, okText); } catch (e) { say(false, (e as Error).message); }
  };

  const refresh = useCallback(async () => {
    const list = await listBuses();
    setBuses(list);
    setBusId((cur) => cur || list.find((b) => b.driver_id === profile?.id || b.conductor_id === profile?.id)?.id || list[0]?.id || "");
  }, [profile?.id]);

  useEffect(() => {
    if (!profile) return;
    const first = setTimeout(refresh, 0);
    const off = onTableChange("buses", refresh);
    return () => { clearTimeout(first); off(); };
  }, [profile, refresh]);

  useEffect(() => {
    if (!bus) return;
    supabase.from("stops").select("*").eq("route_id", bus.route_id).order("seq").then(({ data }) => {
      const s = (data ?? []) as Stop[];
      setStops(s);
      setDest(s[s.length - 1]?.id ?? "");
      setPickup(s.find((x) => x.seq === bus.current_stop_seq)?.id ?? s[0]?.id ?? "");
      setStopSel(s.find((x) => x.seq === bus.current_stop_seq)?.id ?? s[0]?.id ?? "");
    });
  }, [bus?.route_id]); // eslint-disable-line react-hooks/exhaustive-deps

  // live fare preview: distance between pickup and drop-off decides the fare
  const qkey = `${busId}|${pickup}|${dest}`;
  useEffect(() => {
    if (!pending || !busId || !pickup || !dest || pickup === dest) return;
    let alive = true;
    quoteFare(busId, pickup, dest)
      .then((q) => { if (alive) setQuoteRes({ key: qkey, q }); })
      .catch((e) => { if (alive) setQuoteRes({ key: qkey, q: null, err: (e as Error).message }); });
    return () => { alive = false; };
  }, [pending, busId, pickup, dest, qkey]);
  const quote = quoteRes?.key === qkey ? quoteRes.q : null;

  // share bus location every 15 s while the toggle is on and this page is open
  useEffect(() => {
    if (!sharing || !busId) return;
    const send = () => navigator.geolocation.getCurrentPosition(
      (p) => { updateLocation(busId, p.coords.latitude, p.coords.longitude).catch(() => {}); },
      () => say(false, "Location permission denied"), { enableHighAccuracy: true },
    );
    send();
    const id = setInterval(send, 15000);
    return () => clearInterval(id);
  }, [sharing, busId]);

  function onScanned(text: string) {
    if (text === lastScan.current) return;
    lastScan.current = text;
    setTimeout(() => { lastScan.current = ""; }, 3000);
    // the QR is a rotating token: resolving it also opens a 2-minute window to board or top up this passenger
    setScanning(false); setMsg(null); setWho(null); setPending(null);
    resolveQr(text).then((p) => { setWho(p); setPending(p.id); }).catch((e) => say(false, (e as Error).message));
  }

  async function doTopUp() {
    if (!pending) return;
    try {
      const r = await agentTopUp(pending, topPkr);
      say(true, `${r.passenger}: +${r.points_added} ${t("pts")} (${t("rs")} ${r.pkr}) · ${t("balance")} ${r.balance} · ${t("commissionToday")} +${t("rs")} ${r.commission_pkr}`);
      setWho((w) => (w ? { ...w, points: r.balance } : w)); refresh(); loadComm();
    } catch (e) { say(false, (e as Error).message); }
  }
  const loadComm = useCallback(() => { myEarnings().then(setComm).catch(() => {}); }, []);
  useEffect(() => { const first = setTimeout(loadComm, 0); return () => clearTimeout(first); }, [loadComm]);

  async function doBoard() {
    if (!pending || !busId || !dest) return;
    try {
      const r = await boardTrip(pending, busId, pickup, dest);
      say(true, r.repeat ? `${r.passenger}: ${t("alreadyBoarded")}` : `${t("boarded")}: ${r.passenger} · ${t("rs")} ${r.fare_pkr} (${r.fare} ${t("pts")}, ${r.km} ${t("km")})${r.bonus ? ` · +${r.bonus} ${t("bonusPoint")}` : ""} · ${t("balance")} ${r.balance}`);
      setPending(null); setTyped(""); setWho(null);
      refresh();
    } catch (e) { say(false, (e as Error).message); }
  }

  if (!ready || !profile) return <main className="p-6">{t("loading")}</main>;

  const pct = bus ? Math.round((100 * bus.rider_count) / bus.capacity) : 0;
  const btn = "min-h-12 rounded-xl px-4 py-3 font-semibold active:scale-95 disabled:opacity-40";

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-4 pb-24">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{profile.name}</h1>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <button className="text-sm underline" onClick={async () => { await signOut(); router.replace("/login"); }}>{t("signOut")}</button>
        </div>
      </header>

      {msg && <div role="status" className={`rounded-xl p-3 font-medium ${msg.ok ? "bg-green-100 text-green-900" : "bg-red-100 text-red-900"}`}>{msg.text}</div>}

      {comm && (
        <section className="rounded-xl bg-blue-50 p-3 text-sm">
          <p className="text-lg font-bold">{t("earnedToday")}: {t("rs")} {comm.today_pkr}</p>
          <p>{t("fromBoardings")}: {t("rs")} {comm.today_boarding_pkr} ({comm.boardings_today}) · {t("fromTopups")}: {t("rs")} {comm.today_topup_pkr} ({comm.topups_today})</p>
          <p>{t("commissionPending")}: {t("rs")} {comm.pending_pkr} · {t("floatLabel")}: {Number(profile.points).toFixed(2)} {t("pts")}</p>
        </section>
      )}

      <select className="rounded-xl border p-3 text-lg" value={busId} onChange={(e) => setBusId(e.target.value)} aria-label={t("selectBus")}>
        {buses.map((b) => <option key={b.id} value={b.id}>{b.number}</option>)}
      </select>
      {!bus && <p>{t("noBus")}</p>}

      {bus && (<>
        <section className="rounded-2xl border p-4">
          <div className="flex items-end justify-between">
            <span className="text-sm text-slate-500">{t("riders")}</span>
            <span className="text-3xl font-bold">{bus.rider_count}<span className="text-lg text-slate-500"> / {bus.capacity}</span></span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200">
            <div className={`h-full ${pct >= 90 ? "bg-red-500" : pct >= 40 ? "bg-amber-500" : "bg-green-500"}`} style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
          <div className="mt-3 flex gap-2">
            <button className={`${btn} flex-1 bg-slate-200`} onClick={() => run(() => removeRider(bus.id))}>− {t("riders")}</button>
            <button className={`${btn} flex-1 bg-blue-600 text-white`} onClick={() => run(() => addCashRider(bus.id))}>+ {t("cashRider")}</button>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-pink-50 p-2">
            <span>{t("ladiesSeats")}: <b>{bus.ladies_count}</b> / {bus.ladies_capacity}</span>
            <div className="flex gap-2">
              <button className={`${btn} bg-white`} onClick={() => run(() => adjustLadiesCount(bus.id, -1))}>−</button>
              <button className={`${btn} bg-white`} onClick={() => run(() => adjustLadiesCount(bus.id, 1))}>+</button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border p-4">
          <button className={`${btn} w-full bg-slate-900 text-white`} onClick={() => { setScanning(!scanning); setPending(null); }}>
            {scanning ? t("stopScan") : t("scanPassenger")}
          </button>
          {scanning && <div className="mt-3"><QrScanner onResult={onScanned} /></div>}
          <div className="mt-3 flex gap-2">
            <input className="min-w-0 flex-1 rounded-xl border p-3" placeholder={t("typeCode")} value={typed} onChange={(e) => setTyped(e.target.value.trim())} />
            <button className={`${btn} bg-slate-200`} onClick={() => typed && onScanned(typed)}>OK</button>
          </div>
          {pending && (
            <div className="mt-3 flex flex-col gap-2 rounded-xl bg-blue-50 p-3">
              {who && <p className="rounded-lg bg-white p-2 font-semibold">{who.name} · {t("balance")} {who.points} {t("pts")} ({t("rs")} {Math.round(who.points * 80)})</p>}
              <label className="text-sm font-medium">{t("pickup")}</label>
              <select className="rounded-xl border p-3" value={pickup} onChange={(e) => setPickup(e.target.value)}>
                {stops.map((s) => <option key={s.id} value={s.id}>{s.seq}. {s.name}</option>)}
              </select>
              <label className="text-sm font-medium">{t("destination")}</label>
              <select className="rounded-xl border p-3" value={dest} onChange={(e) => setDest(e.target.value)}>
                {stops.filter((s) => s.id !== pickup).map((s) => <option key={s.id} value={s.id}>{s.seq}. {s.name}</option>)}
              </select>
              {quote ? (
                <p className="rounded-lg bg-white p-2 text-lg font-bold">{t("rs")} {quote.pkr} · {quote.points} {t("pts")} · {quote.km} {t("km")}</p>
              ) : quoteRes?.key === qkey && quoteRes.err ? <p className="text-sm text-red-700">{quoteRes.err}</p> : null}
              <button className={`${btn} bg-green-600 text-white`} disabled={!quote} onClick={doBoard}>{t("board")}</button>
              <div className="mt-2 flex flex-col gap-2 rounded-lg bg-white p-2">
                <p className="text-sm font-medium">{t("topupHere")}</p>
                <div className="grid grid-cols-4 gap-2">
                  {[100, 200, 500, 1000].map((a) => <button key={a} onClick={() => setTopPkr(a)} className={`min-h-11 rounded-lg border font-semibold ${topPkr === a ? "bg-blue-600 text-white" : "bg-white"}`}>{a}</button>)}
                </div>
                <button className={`${btn} bg-blue-600 text-white`} onClick={doTopUp}>{t("addPoints")}: {t("rs")} {topPkr} = {topPkr / 80} {t("pts")}</button>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-2xl border p-4">
          <label className="text-sm text-slate-500">{t("currentStop")}</label>
          <select className="mt-1 w-full rounded-xl border p-3" value={stopSel} onChange={(e) => setStopSel(e.target.value)}>
            {stops.map((s) => <option key={s.id} value={s.id}>{s.seq}. {s.name}</option>)}
          </select>
          <div className="mt-2 flex gap-2">
            <button className={`${btn} flex-1 bg-slate-200`} onClick={() => run(() => updateBusStop(bus.id, stopSel, "reached"), t("sent"))}>{t("markReached")}</button>
            <button className={`${btn} flex-1 bg-slate-200`} onClick={() => run(() => updateBusStop(bus.id, stopSel, "departed"), t("sent"))}>{t("markDeparted")}</button>
          </div>
        </section>

        <button className={`${btn} bg-red-600 text-lg text-white`} onClick={() => run(() => markBusFull(bus.id), t("sent"))}>{t("busFull")}</button>

        <section className="rounded-2xl border p-4">
          <select className="mb-2 w-full rounded-xl border p-3" value={tag} onChange={(e) => setTag(e.target.value)}>
            {TAGS.map((x) => <option key={x} value={x}>{x.replace("_", " ")}</option>)}
          </select>
          <textarea className="w-full rounded-xl border p-3" rows={2} placeholder={t("problemText")} value={problem} onChange={(e) => setProblem(e.target.value)} />
          <button className={`${btn} mt-2 w-full bg-amber-500`} disabled={!problem.trim()}
            onClick={() => run(async () => { await reportProblem(bus.id, problem.trim(), tag); setProblem(""); }, t("sent"))}>{t("reportProblem")}</button>
        </section>

        <label className="flex items-center gap-3 rounded-2xl border p-4">
          <input type="checkbox" className="h-6 w-6" checked={sharing} onChange={(e) => setSharing(e.target.checked)} />
          <span>{sharing ? t("locationOn") : t("shareLocation")}</span>
        </label>
      </>)}
    </main>
  );
}
