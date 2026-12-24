"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { endTrip, fileComplaint, getEta, getStopSafety, listBuses, onTableChange, rateStopSafety, triggerSos, updateTripLocation } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import type { Bus, ComplaintCategory, Route, Stop, Trip } from "@/lib/supabase/types";

const CATEGORIES: { id: ComplaintCategory; key: "harassment" | "rashDriving" | "rudeBehaviour" | null; label: string }[] = [
  { id: "harassment", key: "harassment", label: "Harassment" }, { id: "rash_driving", key: "rashDriving", label: "Rash driving" },
  { id: "rude_behaviour", key: "rudeBehaviour", label: "Rude behaviour" }, { id: "overcharging", key: null, label: "Overcharging" },
  { id: "late_or_skipped_stop", key: null, label: "Late or skipped stop" }, { id: "dirty_or_unsafe_bus", key: null, label: "Dirty or unsafe bus" },
  { id: "other", key: null, label: "Other" },
];

export default function TripTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useT();
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [dest, setDest] = useState<Stop | null>(null);
  const [eta, setEta] = useState<{ minutes: number; time: string; source: string } | null>(null);
  const [safety, setSafety] = useState<Record<string, { avg: number; votes: number }>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [holding, setHolding] = useState(false);
  const [showComplaint, setShowComplaint] = useState(false);
  const [cat, setCat] = useState<ComplaintCategory>("harassment");
  const [ctext, setCtext] = useState("");
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = (ok: boolean, text: string) => setMsg({ ok, text });

  const load = useCallback(async () => {
    const [{ data: tr }, bs, { data: rs }, ss] = await Promise.all([
      supabase.from("trips").select("*").is("ended_at", null).order("boarded_at", { ascending: false }).limit(1),
      listBuses(),
      supabase.from("routes").select("*"),
      getStopSafety().catch(() => []),
    ]);
    const cur = ((tr ?? [])[0] as Trip | undefined) ?? null;
    setTrip(cur); setBuses(bs); setRoutes((rs ?? []) as Route[]);
    setSafety(Object.fromEntries(ss.map((x) => [x.stop_id, { avg: Number(x.avg_rating), votes: x.votes }])));
    if (cur?.destination_stop_id) {
      const { data } = await supabase.from("stops").select("*").eq("id", cur.destination_stop_id).single();
      setDest((data as Stop) ?? null);
      getEta(cur.destination_stop_id).then((rows) => { const r = rows.find((x) => x.bus_id === cur.bus_id); setEta(r ? { minutes: r.minutes, time: r.eta_time, source: r.source } : null); }).catch(() => setEta(null));
    } else { setDest(null); setEta(null); }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const offs = [onTableChange("trips", load), onTableChange("buses", load)];
    const iv = setInterval(load, 30000);
    return () => { clearTimeout(first); clearInterval(iv); offs.forEach((f) => f()); };
  }, [load]);

  // share rider location with the family link every 15 s while sharing is on and the page is open
  useEffect(() => {
    if (!sharing || !trip) return;
    const send = () => navigator.geolocation.getCurrentPosition(
      (p) => { updateTripLocation(trip.share_token, p.coords.latitude, p.coords.longitude).catch(() => {}); },
      () => say(false, "Location permission denied"), { enableHighAccuracy: true },
    );
    send();
    const id = setInterval(send, 15000);
    return () => clearInterval(id);
  }, [sharing, trip]);

  const link = trip ? `${typeof window !== "undefined" ? window.location.origin : ""}/trip/${trip.share_token}` : "";
  const bus = buses.find((b) => b.id === trip?.bus_id);

  function startHold() {
    if (!trip) return;
    setHolding(true);
    holdTimer.current = setTimeout(async () => {
      setHolding(false);
      try { await triggerSos(trip.id); setSharing(true); say(true, t("sosSent")); navigator.vibrate?.(300); } catch (e) { say(false, (e as Error).message); }
    }, 2000);
  }
  const cancelHold = () => { if (holdTimer.current) clearTimeout(holdTimer.current); setHolding(false); };

  async function whatsapp() {
    if (!trip) return;
    setSharing(true);
    const text = `I'm on bus ${bus?.number ?? ""} (Safar Saathi). Follow my trip live: ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  async function submitComplaint() {
    if (!trip) return;
    try {
      let lat: number | undefined, lng: number | undefined;
      try {
        const p = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 }));
        lat = p.coords.latitude; lng = p.coords.longitude;
      } catch { /* location is optional */ }
      await fileComplaint({ busId: trip.bus_id, tripId: trip.id, category: cat, text: ctext.trim() || undefined, lat, lng });
      say(true, cat === "harassment" ? "Thank you. This is marked priority and the manager has been alerted." : t("saved"));
      setShowComplaint(false); setCtext("");
    } catch (e) { say(false, (e as Error).message); }
  }

  async function rate(n: number) {
    if (!dest) return;
    try { await rateStopSafety(dest.id, n); say(true, t("saved")); load(); } catch (e) { say(false, (e as Error).message); }
  }

  async function leave() {
    if (!trip) return;
    try { await endTrip(trip.id); setSharing(false); say(true, t("saved")); load(); onChanged(); } catch (e) { say(false, (e as Error).message); }
  }

  if (trip === undefined) return <div className="h-48 animate-pulse rounded-2xl bg-surface-container-high" />;

  // crowd meter per route: highlight the emptiest bus
  const pct = (b: Bus) => Math.round((100 * b.rider_count) / b.capacity);
  const level = (p: number) => p >= 90 ? { c: "bg-error", l: t("crowdFull") } : p >= 40 ? { c: "bg-warning text-on-warning", l: t("crowdFilling") } : { c: "bg-success", l: t("crowdEmpty") };

  return (
    <div className="flex flex-col gap-4">
      {msg && <p role="status" className={`rounded-xl p-3 font-medium ${msg.ok ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container"}`}>{msg.text}</p>}

      {trip ? (
        <section className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
          <div className="flex items-center justify-between">
            <div><p className="text-sm text-on-surface-variant">{t("bus")}</p><p className="text-3xl font-bold">{bus?.number ?? "…"}</p></div>
            <div className="text-end"><p className="text-sm text-on-surface-variant">{t("fare")}</p><p className="text-3xl font-bold">{t("rs")} {trip.fare_pkr ?? ""}</p><p className="text-xs text-on-surface-variant">{trip.fare} {t("pts")}{trip.distance_km != null ? ` · ${trip.distance_km} ${t("km")}` : ""}</p></div>
          </div>
          {dest && <p className="text-on-surface-variant">→ {dest.name}</p>}
          {eta && <p className="rounded-lg bg-secondary-container p-2 text-sm font-medium text-on-secondary-container">{t("tripArrival")} {new Date(eta.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ({t("arrivesIn")} {Math.round(eta.minutes)} {t("minShort")}{eta.source === "estimate" ? ", " + t("estimate") : ""})</p>}

          <button onClick={whatsapp} className="min-h-12 rounded-xl bg-success font-semibold text-on-success active:scale-95">{t("sendToContact")}</button>
          <label className="flex items-center gap-3 rounded-xl bg-surface-container-low p-3">
            <input type="checkbox" className="h-5 w-5" checked={sharing} onChange={(e) => setSharing(e.target.checked)} />
            <span>{sharing ? t("sharingOn") : t("shareLive")}</span>
          </label>
          <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="rounded-xl bg-surface-container-low p-2 text-xs" aria-label={t("familyLink")} />

          {trip.sos_at ? (
            <p className="rounded-xl bg-error-container p-3 text-center font-bold text-on-error-container">🚨 SOS</p>
          ) : (
            <button
              onPointerDown={startHold} onPointerUp={cancelHold} onPointerLeave={cancelHold} onContextMenu={(e) => e.preventDefault()}
              className={`min-h-16 select-none rounded-2xl font-bold text-white transition ${holding ? "scale-95 bg-error/80" : "bg-error"}`}
            >
              🚨 {t("sos")} · {t("holdSos")}
            </button>
          )}

          {dest && (
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="mb-2 text-sm font-medium">{t("rateDestination")} {safety[dest.id] && <span className="text-on-surface-variant">(★ {safety[dest.id].avg}, {safety[dest.id].votes})</span>}</p>
              <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => rate(n)} className="min-h-11 flex-1 rounded-lg bg-surface text-lg shadow-sm active:scale-95">{n}★</button>)}</div>
            </div>
          )}

          <button onClick={() => setShowComplaint(!showComplaint)} className="min-h-12 rounded-xl border font-medium">{t("complaint")}</button>
          {showComplaint && (
            <div className="flex flex-col gap-2 rounded-xl bg-warning-container p-3">
              <p className="font-medium">{t("complainTitle")}</p>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button key={c.id} onClick={() => setCat(c.id)} className={`min-h-11 rounded-full border px-3 text-sm ${cat === c.id ? "bg-primary text-on-primary" : "bg-surface"}`}>{c.key ? t(c.key) : c.label}</button>
                ))}
              </div>
              <textarea className="rounded-xl border p-2" rows={2} value={ctext} onChange={(e) => setCtext(e.target.value)} placeholder="Optional details" />
              <button onClick={submitComplaint} className="min-h-12 rounded-xl bg-primary font-semibold text-on-primary">{t("send")}</button>
            </div>
          )}

          <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${t("arrivedMsg")} ${bus?.number ?? ""}`)}`, "_blank")} className="min-h-12 rounded-xl border border-outline-variant font-semibold">{t("tellFamilyArrived")}</button>
          <button onClick={leave} className="min-h-12 rounded-xl bg-surface-container-high font-semibold">{t("gotOff")}</button>
        </section>
      ) : (
        <p className="rounded-xl bg-secondary-container p-4 text-on-secondary-container">{t("noActiveTrip")}</p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t("busesNow")}</h2>
        {routes.map((r) => {
          const rb = buses.filter((b) => b.route_id === r.id);
          const emptiest = rb.length > 1 ? rb.reduce((a, b) => (pct(b) < pct(a) ? b : a)) : null;
          return (
            <div key={r.id} className="rounded-2xl border p-3">
              <p className="mb-2 text-sm font-medium text-on-surface-variant">{r.code} · {r.name}</p>
              <div className="flex flex-col gap-3">
                {rb.map((b) => {
                  const p = pct(b); const lv = level(p);
                  return (
                    <div key={b.id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold">{b.number}{b.service === "pink" && <span className="ms-1 rounded bg-pink-100 px-1 text-[10px] text-pink-800">♀ Pink</span>}</span>
                        <span>{lv.l} · {b.rider_count}/{b.capacity}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-container-high"><div className={`h-full ${lv.c}`} style={{ width: `${Math.min(p, 100)}%` }} /></div>
                      <p className="mt-1 text-xs text-secondary">♀ {b.ladies_capacity - b.ladies_count} {t("seatsFree")}</p>
                      {emptiest?.id === b.id && <p className="mt-1 text-xs font-medium text-success">★ {t("emptiest")}{p < 40 ? ` · ${t("bonusIfBoard")}` : ""}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
