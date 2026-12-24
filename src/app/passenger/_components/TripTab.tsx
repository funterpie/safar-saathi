"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CheckCircle2, Share2, Siren } from "lucide-react";
import { endTrip, fileComplaint, getStopSafety, listBuses, onTableChange, rateStopSafety, triggerSos, updateTripLocation } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import type { Bus, ComplaintCategory, Route, Stop, Trip } from "@/lib/supabase/types";
import type { MapMarker } from "@/components/ui/MapView";

const MapView = dynamic(() => import("@/components/ui/MapView"), { ssr: false });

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
  const [pickup, setPickup] = useState<Stop | null>(null);
  const [routeStops, setRouteStops] = useState<Stop[]>([]);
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
      listBuses(), supabase.from("routes").select("*"), getStopSafety().catch(() => []),
    ]);
    const cur = ((tr ?? [])[0] as Trip | undefined) ?? null;
    setTrip(cur); setBuses(bs); setRoutes((rs ?? []) as Route[]);
    setSafety(Object.fromEntries(ss.map((x) => [x.stop_id, { avg: Number(x.avg_rating), votes: x.votes }])));
    const stopIds = [cur?.pickup_stop_id, cur?.destination_stop_id].filter(Boolean) as string[];
    if (stopIds.length) {
      const { data: sd } = await supabase.from("stops").select("*").in("id", stopIds);
      const stops = (sd ?? []) as Stop[];
      setPickup(stops.find((s) => s.id === cur?.pickup_stop_id) ?? null);
      setDest(stops.find((s) => s.id === cur?.destination_stop_id) ?? null);
      const rid = stops[0]?.route_id;
      if (rid) {
        const { data: rr } = await supabase.from("stops").select("*").eq("route_id", rid).order("seq");
        setRouteStops((rr ?? []) as Stop[]);
      }
    } else { setPickup(null); setDest(null); setRouteStops([]); }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const offs = [onTableChange("trips", load), onTableChange("buses", load)];
    return () => { clearTimeout(first); offs.forEach((f) => f()); };
  }, [load]);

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
  const route = routes.find((r) => r.id === bus?.route_id);

  function startHold() {
    if (!trip || trip.sos_at) return;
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

  if (trip === undefined) return <div className="h-48 animate-pulse rounded-xl bg-surface-container" />;

  // crowd meter per route: highlight the emptiest bus
  const pct = (b: Bus) => Math.round((100 * b.rider_count) / b.capacity);
  const level = (p: number) => p >= 90 ? { c: "bg-error", l: t("crowdFull") } : p >= 40 ? { c: "bg-warning", l: t("crowdFilling") } : { c: "bg-success", l: t("crowdEmpty") };

  // progress: route stops between pickup and drop-off
  const leg = routeStops.filter((s) => {
    if (!pickup || !dest) return true;
    return s.seq >= pickup.seq && s.seq <= dest.seq;
  });
  const curSeq = bus?.current_stop_seq ?? 0;
  const passed = leg.filter((s) => s.seq < curSeq).length;
  const markers: MapMarker[] = bus?.lat != null && bus?.lng != null
    ? [{ id: "bus", lat: bus.lat, lng: bus.lng, color: "#AC3400", label: bus.number },
       ...leg.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, color: s.id === dest?.id ? "#00504A" : "#77767B", label: s.name }))]
    : [];

  return (
    <div className="flex flex-col gap-4">
      {msg && <p role="status" className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container"}`}>{msg.text}</p>}

      {!trip ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-8 text-center">
          <p className="text-on-surface-variant">{t("noActiveTrip")}</p>
        </div>
      ) : (
        <>
          {/* SOS banner */}
          {trip.sos_at && (
            <div role="alert" className="rounded-xl bg-error p-4 text-on-error">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Siren className="size-6" />
                  <div>
                    <p className="font-headline font-bold">{t("sosActive")}</p>
                    <p className="text-xs">{t("sosBannerHint")}</p>
                  </div>
                </div>
                <span className="rounded bg-surface-container-lowest px-2 py-0.5 font-label text-[10px] font-bold text-error">LIVE</span>
              </div>
            </div>
          )}

          {/* Fare paid card */}
          <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <p className="font-label text-xs uppercase text-on-surface-variant">{t("farePaid")}</p>
            <p className="text-sm text-on-surface-variant">{pickup?.name ?? "—"} → {dest?.name ?? "—"}</p>
            <p className="text-xs text-on-surface-variant">{leg.length} {t("stops")} · {trip.distance_km != null ? `${trip.distance_km} ${t("km")} ` : ""}{t("corridor")}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold">{Number(trip.fare).toFixed(2)} PTS</span>
              {trip.fare_pkr != null && <span className="font-label text-sm text-secondary">{t("rs")} {trip.fare_pkr}</span>}
            </div>
          </section>

          {/* Live map + progress */}
          <section className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest">
            <div className="h-44">
              {markers.length ? <MapView height={176} markers={markers} /> : (
                <div className="grid h-full place-items-center bg-surface-container-low text-sm text-on-surface-variant">{t("waitingLocation")}</div>
              )}
            </div>
            <div className="border-t border-outline-variant p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-label text-xs uppercase text-on-surface-variant">{route?.code} · {bus?.number}</p>
                <span className="font-label text-xs text-on-surface-variant">{passed} {t("of")} {leg.length} {t("stops")}</span>
              </div>
              <ol className="flex flex-col gap-1.5">
                {leg.map((s) => {
                  const done = s.seq < curSeq;
                  const isNext = s.seq === curSeq || (!done && s.seq > curSeq && !leg.some((x) => x.seq > curSeq && x.seq < s.seq));
                  const isDest = s.id === dest?.id;
                  return (
                    <li key={s.id} className={`flex items-center gap-2 text-sm ${isDest ? "font-bold" : done || isNext ? "text-on-surface" : "text-on-surface-variant"}`}>
                      {done ? <CheckCircle2 className="size-4 text-success" /> : isNext ? <span className="size-4 rounded-full border-2 border-secondary" /> : <span className="size-4 rounded-full border border-outline" />}
                      {s.name}
                      {s.id === pickup?.id && <span className="font-label text-[10px] text-on-surface-variant">({t("pickup")})</span>}
                      {isDest && <span className="font-label text-[10px] text-secondary">({t("dropoff")})</span>}
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>

          {/* Share + SOS + actions */}
          <div className="flex flex-col gap-2">
            <button onClick={whatsapp} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-success font-semibold text-white">
              <Share2 className="size-5" />{t("shareOnWhatsapp")}
            </button>
            <label className="flex min-h-11 items-center gap-3 rounded-xl bg-surface-container-lowest px-4">
              <input type="checkbox" className="size-5" checked={sharing} onChange={(e) => setSharing(e.target.checked)} />
              <span className="text-sm">{sharing ? t("sharingOn") : t("shareLive")}</span>
            </label>
            <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="rounded-lg bg-surface-container-lowest p-2 font-mono text-xs" aria-label={t("familyLink")} />
          </div>

          {trip.sos_at ? null : (
            <button
              onPointerDown={startHold} onPointerUp={cancelHold} onPointerLeave={cancelHold} onContextMenu={(e) => e.preventDefault()}
              className={`flex min-h-16 select-none items-center justify-center gap-2 rounded-xl font-bold text-white transition ${holding ? "scale-[0.98] bg-error/80" : "bg-error"}`}
            >
              <span className={`inline-block size-3 rounded-full ${holding ? "animate-ping bg-white" : "bg-white/70"}`} />
              {t("sos")} · {t("holdSos")}
            </button>
          )}

          <button onClick={leave} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-surface-container-high font-semibold">
            <CheckCircle2 className="size-5" />{t("gotOff")}
          </button>

          {/* Complaint + rating */}
          {dest && (
            <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
              <p className="mb-2 text-sm font-medium">{t("rateDestination")} {safety[dest.id] && <span className="text-on-surface-variant">(★ {safety[dest.id].avg}, {safety[dest.id].votes})</span>}</p>
              <div className="mb-3 flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => rate(n)} className="min-h-11 flex-1 rounded-lg bg-surface-container-low text-lg shadow-sm active:scale-95">{n}★</button>)}</div>
              <button onClick={() => setShowComplaint(!showComplaint)} className="w-full rounded-lg border border-outline-variant py-2.5 font-semibold">{t("complaint")}</button>
              {showComplaint && (
                <div className="mt-3 flex flex-col gap-2 rounded-lg bg-warning-container p-3">
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((c) => (
                      <button key={c.id} onClick={() => setCat(c.id)} className={`min-h-10 rounded-full border px-3 text-xs ${cat === c.id ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface"}`}>{c.key ? t(c.key) : c.label}</button>
                    ))}
                  </div>
                  <textarea className="rounded-lg border border-outline-variant bg-surface p-2 text-sm" rows={2} value={ctext} onChange={(e) => setCtext(e.target.value)} placeholder="Optional details" />
                  <button onClick={submitComplaint} className="rounded-lg bg-primary py-2.5 font-semibold text-on-primary">{t("send")}</button>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Crowd meter */}
      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-base font-semibold">{t("busesNow")}</h2>
        {routes.map((r) => {
          const rb = buses.filter((b) => b.route_id === r.id);
          const emptiest = rb.length > 1 ? rb.reduce((a, b) => (pct(b) < pct(a) ? b : a)) : null;
          return (
            <div key={r.id} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
              <p className="mb-2 text-sm font-medium text-on-surface-variant">{r.code} · {r.name}</p>
              <div className="flex flex-col gap-3">
                {rb.map((b) => {
                  const p = pct(b); const lv = level(p);
                  return (
                    <div key={b.id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold">{b.number}</span>
                        <span>{lv.l} · {b.rider_count}/{b.capacity}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-container-high"><div className={`h-full ${lv.c}`} style={{ width: `${Math.min(p, 100)}%` }} /></div>
                      <p className="mt-1 text-xs text-on-surface-variant">♀ {b.ladies_capacity - b.ladies_count} {t("seatsFree")}</p>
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
