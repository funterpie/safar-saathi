"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  addCashRider, adjustLadiesCount, boardTrip, listBuses, markBusFull, onTableChange, removeRider, reportProblem, reportRoadCut, signOut,
  updateBusStop, updateLocation,
} from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useRequireRole } from "@/lib/useProfile";
import { useT } from "@/lib/i18n";
import type { Bus, RoadKind, Stop } from "@/lib/supabase/types";
import LanguageToggle from "@/components/ui/LanguageToggle";

const QrScanner = dynamic(() => import("@/components/ui/QrScanner"), { ssr: false });
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const TAGS = ["breakdown", "accident", "traffic", "road_cut", "harassment", "medical", "overcrowding", "other"];
const ROAD_KINDS: RoadKind[] = ["water", "gas", "power", "telecom", "construction", "accident", "other"];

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
  const [stopSel, setStopSel] = useState("");
  const [problem, setProblem] = useState("");
  const [tag, setTag] = useState("other");
  const [roadKind, setRoadKind] = useState<RoadKind>("water");
  const [roadNote, setRoadNote] = useState("");
  const [sharing, setSharing] = useState(false);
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
      setStopSel(s.find((x) => x.seq === bus.current_stop_seq)?.id ?? s[0]?.id ?? "");
    });
  }, [bus?.route_id]); // eslint-disable-line react-hooks/exhaustive-deps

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
    const id = text.match(UUID)?.[0];
    if (!id) return say(false, "Not a Safar Saathi QR");
    setPending(id); setScanning(false); setMsg(null);
  }

  async function doBoard() {
    if (!pending || !busId || !dest) return;
    try {
      const r = await boardTrip(pending, busId, dest);
      say(true, r.repeat ? `${r.passenger}: ${t("alreadyBoarded")}` : `${t("boarded")}: ${r.passenger} · ${t("fareCharged")} ${r.fare}${r.bonus ? ` · +${r.bonus} ${t("bonusPoint")}` : ""}`);
      setPending(null); setTyped("");
      refresh();
    } catch (e) { say(false, (e as Error).message); }
  }

  if (!ready || !profile) return <main className="p-6">{t("loading")}</main>;

  const pct = bus ? Math.round((100 * bus.rider_count) / bus.capacity) : 0;
  const btn = "min-h-12 rounded-xl px-4 py-3 font-semibold active:scale-95 disabled:opacity-40";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col gap-4 bg-background p-4 pb-28 font-body text-on-surface">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{profile.name}</h1>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <button className="text-sm underline" onClick={async () => { await signOut(); router.replace("/login"); }}>{t("signOut")}</button>
        </div>
      </header>

      {msg && <div role="status" className={`rounded-xl p-3 font-medium ${msg.ok ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container"}`}>{msg.text}</div>}

      <select className="rounded-xl border border-outline-variant bg-surface p-3 text-lg" value={busId} onChange={(e) => setBusId(e.target.value)} aria-label={t("selectBus")}>
        {buses.map((b) => <option key={b.id} value={b.id}>{b.number}</option>)}
      </select>
      {!bus && <p>{t("noBus")}</p>}

      {bus && (<>
        <section className="rounded-2xl border p-4">
          <div className="flex items-end justify-between">
            <span className="text-sm text-on-surface-variant">{t("riders")}</span>
            <span className="text-3xl font-bold">{bus.rider_count}<span className="text-lg text-on-surface-variant"> / {bus.capacity}</span></span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-surface-container-high">
            <div className={`h-full ${pct >= 90 ? "bg-red-500" : pct >= 40 ? "bg-warning text-on-warning" : "bg-green-500"}`} style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
          <div className="mt-3 flex gap-2">
            <button className={`${btn} flex-1 bg-surface-container-high`} onClick={() => run(() => removeRider(bus.id))}>− {t("riders")}</button>
            <button className={`${btn} flex-1 bg-primary text-on-primary`} onClick={() => run(() => addCashRider(bus.id))}>+ {t("cashRider")}</button>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-secondary-container p-2">
            <span>{t("ladiesSeats")}: <b>{bus.ladies_count}</b> / {bus.ladies_capacity}</span>
            <div className="flex gap-2">
              <button className={`${btn} bg-white`} onClick={() => run(() => adjustLadiesCount(bus.id, -1))}>−</button>
              <button className={`${btn} bg-white`} onClick={() => run(() => adjustLadiesCount(bus.id, 1))}>+</button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border p-4">
          <button className={`${btn} w-full bg-primary text-on-primary`} onClick={() => { setScanning(!scanning); setPending(null); }}>
            {scanning ? t("stopScan") : t("scanPassenger")}
          </button>
          {scanning && <div className="mt-3"><QrScanner onResult={onScanned} /></div>}
          <div className="mt-3 flex gap-2">
            <input className="min-w-0 flex-1 rounded-xl border border-outline-variant bg-surface p-3" placeholder={t("typeCode")} value={typed} onChange={(e) => setTyped(e.target.value.trim())} />
            <button className={`${btn} bg-surface-container-high`} onClick={() => typed && onScanned(typed)}>OK</button>
          </div>
          {pending && (
            <div className="mt-3 flex flex-col gap-2 rounded-xl bg-secondary-container p-3">
              <label className="text-sm font-medium">{t("destination")}</label>
              <select className="rounded-xl border border-outline-variant bg-surface p-3" value={dest} onChange={(e) => setDest(e.target.value)}>
                {stops.filter((s) => s.seq !== bus.current_stop_seq).map((s) => <option key={s.id} value={s.id}>{s.seq}. {s.name}</option>)}
              </select>
              <button className={`${btn} bg-success text-on-success`} onClick={doBoard}>{t("board")}</button>
            </div>
          )}
        </section>

        <section className="rounded-2xl border p-4">
          <label className="text-sm text-on-surface-variant">{t("currentStop")}</label>
          <select className="mt-1 w-full rounded-xl border border-outline-variant bg-surface p-3" value={stopSel} onChange={(e) => setStopSel(e.target.value)}>
            {stops.map((s) => <option key={s.id} value={s.id}>{s.seq}. {s.name}</option>)}
          </select>
          <div className="mt-2 flex gap-2">
            <button className={`${btn} flex-1 bg-surface-container-high`} onClick={() => run(() => updateBusStop(bus.id, stopSel, "reached"), t("sent"))}>{t("markReached")}</button>
            <button className={`${btn} flex-1 bg-surface-container-high`} onClick={() => run(() => updateBusStop(bus.id, stopSel, "departed"), t("sent"))}>{t("markDeparted")}</button>
          </div>
        </section>

        <button className={`${btn} bg-error text-lg text-on-error`} onClick={() => run(() => markBusFull(bus.id), t("sent"))}>{t("busFull")}</button>

        <section className="rounded-2xl border p-4">
          <select className="mb-2 w-full rounded-xl border border-outline-variant bg-surface p-3" value={tag} onChange={(e) => setTag(e.target.value)}>
            {TAGS.map((x) => <option key={x} value={x}>{x.replace("_", " ")}</option>)}
          </select>
          <textarea className="w-full rounded-xl border border-outline-variant bg-surface p-3" rows={2} placeholder={t("problemText")} value={problem} onChange={(e) => setProblem(e.target.value)} />
          <button className={`${btn} mt-2 w-full bg-warning text-on-warning`} disabled={!problem.trim()}
            onClick={() => run(async () => { await reportProblem(bus.id, problem.trim(), tag); setProblem(""); }, t("sent"))}>{t("reportProblem")}</button>
        </section>

        <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
          <p className="mb-2 font-label text-xs uppercase text-on-surface-variant">{t("routeHazard")}</p>
          <div className="mb-2 flex flex-wrap gap-2">
            {ROAD_KINDS.map((k) => (
              <button key={k} onClick={() => setRoadKind(k)}
                className={`min-h-10 rounded-full border px-3 text-xs font-medium capitalize ${roadKind === k ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-low"}`}>
                {k}
              </button>
            ))}
          </div>
          <input className="mb-2 w-full rounded-lg border border-outline-variant bg-surface p-3 text-sm" placeholder={t("optionalNote")} value={roadNote} onChange={(e) => setRoadNote(e.target.value)} />
          <button className={`${btn} w-full bg-secondary text-on-secondary`} onClick={() => run(async () => {
            const p = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 6000 }));
            await reportRoadCut({ kind: roadKind, lat: p.coords.latitude, lng: p.coords.longitude, note: roadNote.trim() || undefined, routeId: bus.route_id });
            setRoadNote("");
          }, t("sent"))}>{t("submitRoadCut")}</button>
        </section>

        <label className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
          <input type="checkbox" className="h-6 w-6" checked={sharing} onChange={(e) => setSharing(e.target.checked)} />
          <span>{sharing ? t("locationOn") : t("shareLocation")}</span>
        </label>
      </>)}
    </main>
  );
}
