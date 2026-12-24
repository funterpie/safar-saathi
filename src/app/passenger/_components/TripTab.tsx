"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CheckCircle2, Share2 } from "lucide-react";
import { endTrip, listBuses, onTableChange, triggerSos, updateTripLocation } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import type { Bus, Route, Stop, Trip } from "@/lib/supabase/types";

const MapView = dynamic(() => import("@/components/ui/MapView"), { ssr: false });

export default function TripTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useT();
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [dest, setDest] = useState<Stop | null>(null);
  const [routeStops, setRouteStops] = useState<Stop[]>([]);
  const [busPos, setBusPos] = useState<{ lat: number; lng: number } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [holding, setHolding] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = (ok: boolean, text: string) => setMsg({ ok, text });

  const load = useCallback(async () => {
    const [{ data: tr }, bs, { data: rs }] = await Promise.all([
      supabase.from("trips").select("*").is("ended_at", null).order("boarded_at", { ascending: false }).limit(1),
      listBuses(), supabase.from("routes").select("*"),
    ]);
    const cur = ((tr ?? [])[0] as Trip | undefined) ?? null;
    setTrip(cur); setBuses(bs); setRoutes((rs ?? []) as Route[]);
    if (cur?.bus_id) {
      const { data: b } = await supabase.from("buses").select("lat,lng,route_id").eq("id", cur.bus_id).single();
      if (b?.lat != null) setBusPos({ lat: b.lat, lng: b.lng ?? 0 });
      if (b?.route_id) {
        const { data: ss } = await supabase.from("stops").select("*").eq("route_id", b.route_id).order("seq");
        setRouteStops((ss ?? []) as Stop[]);
      }
    } else { setRouteStops([]); }
    if (cur?.destination_stop_id) {
      const { data } = await supabase.from("stops").select("*").eq("id", cur.destination_stop_id).single();
      setDest((data as Stop) ?? null);
    } else setDest(null);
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
      () => say(false, t("locationDenied")), { enableHighAccuracy: true },
    );
    send();
    const id = setInterval(send, 15000);
    return () => clearInterval(id);
  }, [sharing, trip, t]);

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

  function whatsapp() {
    if (!trip) return;
    setSharing(true);
    const text = `URGENT: SOS on Safar Saathi bus ${bus?.number ?? ""} (${route?.code ?? ""}). Track live: ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  async function leave() {
    if (!trip) return;
    try { await endTrip(trip.id); setSharing(false); say(true, t("saved")); load(); onChanged(); } catch (e) { say(false, (e as Error).message); }
  }

  if (trip === undefined) return <div className="h-48 animate-pulse rounded-xl bg-surface-container" />;

  return (
    <div className="flex flex-col gap-4">
      {msg && <p role="status" className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container"}`}>{msg.text}</p>}

      {trip?.sos_at && (
        <div role="alert" className="rounded-xl bg-error p-4 text-on-error">
          <p className="font-headline text-lg font-bold">{t("sosActive")}</p>
          <p className="text-sm">{t("sosActiveHint")}</p>
        </div>
      )}

      {!trip ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-8 text-center">
          <p className="text-on-surface-variant">{t("noActiveTrip")}</p>
        </div>
      ) : (
        <>
          {/* Live map */}
          <section className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest">
            <div className="h-44">
              {busPos ? (
                <MapView height={176} markers={[
                  { id: "bus", lat: busPos.lat, lng: busPos.lng, color: "#AC3400", label: bus?.number ?? "" },
                  ...(dest ? [{ id: "dest", lat: dest.lat, lng: dest.lng, color: "#18181B", label: dest.name }] : []),
                  ...routeStops.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, color: "#77767B" })),
                ]} />
              ) : (
                <div className="grid h-full place-items-center bg-surface-container-low text-sm text-on-surface-variant">{t("waitingLocation")}</div>
              )}
            </div>
            <div className="border-t border-outline-variant p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-label text-xs uppercase text-on-surface-variant">{t("bus")}</p>
                  <p className="font-headline text-2xl font-bold">{bus?.number ?? "…"}</p>
                </div>
                <div className="text-end">
                  <p className="font-label text-xs uppercase text-on-surface-variant">{route?.code}</p>
                  <p className="text-sm text-on-surface-variant">{dest?.name ?? "—"}</p>
                </div>
              </div>
              {routeStops.length > 0 && (
                <ol className="mt-3 flex flex-col gap-1.5">
                  {routeStops.map((s) => (
                    <li key={s.id} className={`flex items-center gap-2 text-sm ${s.id === dest?.id ? "font-bold text-on-surface" : "text-on-surface-variant"}`}>
                      <span className={`size-2 rounded-full ${s.id === dest?.id ? "bg-secondary" : "bg-outline"}`} />
                      {s.name}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>

          {/* Share + SOS */}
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

          {trip.sos_at ? (
            <p className="rounded-xl bg-error-container p-4 text-center font-bold text-on-error-container">🚨 {t("sos")} · {t("sosActive")}</p>
          ) : (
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
        </>
      )}
    </div>
  );
}
