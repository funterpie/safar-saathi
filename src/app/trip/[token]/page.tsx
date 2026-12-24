"use client";
// Family view: NO login. Anyone with the link sees the bus number and live location until the trip ends.
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { Bus, ExternalLink, MapPinned, Navigation, Route, Siren, TriangleAlert } from "lucide-react";
import { getTripPublic } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { PublicTrip } from "@/lib/supabase/types";
import LanguageToggle from "@/components/ui/LanguageToggle";
import type { MapLine, MapMarker } from "@/components/ui/MapView";

type RouteFile = { geometry: [number, number][]; stops: { name: string; lat: number; lng: number }[] };

const MapView = dynamic(() => import("@/components/ui/MapView"), { ssr: false, loading: () => <div className="h-80 animate-pulse rounded-xl bg-surface-container" /> });

function FamilyTrip() {
  const { token } = useParams<{ token: string }>();
  const { t, lang } = useT();
  const [trip, setTrip] = useState<PublicTrip | null | undefined>(undefined);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [route, setRoute] = useState<{ code: string; file: RouteFile } | null>(null);

  const load = useCallback(async () => {
    try { setTrip(await getTripPublic(token)); setError(""); } catch (e) { setError((e as Error).message); }
    setNow(Date.now());
  }, [token]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, 15000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [load]);

  // the real road line of the route (static file), loaded once we know which route the trip is on
  const code = trip && !trip.ended ? trip.route_code : null;
  useEffect(() => {
    if (!code) return;
    let alive = true;
    fetch(`/routes/${code}.json`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (alive && j) setRoute({ code, file: j }); }).catch(() => {});
    return () => { alive = false; };
  }, [code]);

  const ago = (iso?: string | null) => {
    if (!iso || !now) return "";
    const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
    return s < 90 ? `${s} ${t("secondsAgo")}` : `${Math.round(s / 60)} ${t("minutesAgo")}`;
  };

  const markers: MapMarker[] = [];
  if (trip && !trip.ended) {
    if (trip.rider_lat != null && trip.rider_lng != null) markers.push({ id: "rider", lat: trip.rider_lat, lng: trip.rider_lng, color: trip.sos ? "#BF0715" : "#AC3400", label: t("riderLocation") });
    if (trip.bus_lat != null && trip.bus_lng != null) markers.push({ id: "bus", lat: trip.bus_lat, lng: trip.bus_lng, color: "#2563eb", label: `${trip.bus_number}${trip.bus_speed_kmh != null ? ` · ${Math.round(Number(trip.bus_speed_kmh))} ${t("kmh")}` : ""}` });
    const rf = route?.code === trip.route_code ? route.file : null;
    const dest = rf?.stops.find((s) => s.name === trip.destination);
    if (dest) markers.push({ id: "dest", lat: dest.lat, lng: dest.lng, color: "#16a34a", label: dest.name });
    rf?.stops.forEach((s, i) => { if (s.name !== trip.destination) markers.push({ id: `st-${i}`, lat: s.lat, lng: s.lng, color: "#64748b", small: true, hover: s.name }); });
  }
  const lines: MapLine[] = route && trip && !trip.ended && route.code === trip.route_code
    ? [{ id: "route", coords: route.file.geometry.map(([lng, lat]) => [lat, lng] as [number, number]), color: "#94a3b8", weight: 5, opacity: 0.9 }] : [];
  const busStale = !!trip && !trip.ended && (!trip.bus_updated_at || (now > 0 && now - new Date(trip.bus_updated_at).getTime() > 120000));
  const levelText = (l?: string | null) => (l === "jam" ? t("heavyJam") : l === "slow" ? t("slowTraffic") : t("onTimeFree"));
  const levelColor = (l?: string | null) => (l === "jam" ? "bg-error-container text-on-error-container" : l === "slow" ? "bg-warning-container text-on-warning-container" : "bg-success-container text-on-success-container");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col gap-4 bg-background p-4 font-body text-on-surface" dir={lang === "ur" ? "rtl" : "ltr"}>
      <header className="flex items-center justify-between">
        <div>
          <p className="font-label text-xs uppercase tracking-wide text-on-surface-variant">{t("appName")}</p>
          <h1 className="font-headline text-xl font-semibold">{t("tripTracker")}</h1>
        </div>
        <LanguageToggle />
      </header>

      {trip === undefined && !error && <div className="h-40 animate-pulse rounded-xl bg-surface-container" />}
      {error && <p className="rounded-xl bg-error-container p-4 text-on-error-container">{error}</p>}
      {trip === null && <p className="rounded-xl bg-surface-container-lowest p-5 text-on-surface-variant">{t("tripNotFound")}</p>}

      {trip && (
        <>
          {trip.sos && !trip.ended && (
            <div role="alert" className="flex animate-pulse items-center gap-2 rounded-xl bg-error p-4 font-headline text-lg font-bold text-on-error">
              <Siren className="size-6" /><span>{t("sosAlert")}</span><span className="ms-auto rounded bg-on-error/20 px-2 py-0.5 font-label text-[10px] font-bold">LIVE</span>
            </div>
          )}
          <section className="flex items-center justify-between rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-primary text-on-primary"><Bus className="size-5" /></span>
              <div>
                <p className="font-label text-[10px] uppercase text-on-surface-variant">{t("bus")}</p>
                <p className="font-display text-2xl font-bold">{trip.bus_number}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-end">
              <div>
                <p className="font-label text-[10px] uppercase text-on-surface-variant">{t("route")}</p>
                <p className="font-display text-2xl font-bold">{trip.route_code}</p>
              </div>
              <span className="grid size-11 place-items-center rounded-xl bg-secondary-container text-on-secondary-container"><Route className="size-5" /></span>
            </div>
          </section>

          {trip.ended ? (
            <p className="rounded-xl bg-surface-container-lowest p-5 font-medium">{t("tripEnded")}</p>
          ) : (
            <>
              {trip.eta_time && !trip.passed_destination && (
                <section className="rounded-xl bg-primary-container p-5 text-on-primary-container">
                  <p className="font-label text-xs uppercase text-inverse-primary">{t("headingTo")} {trip.destination}</p>
                  <p className="font-display text-4xl font-bold tabular-nums">{t("arrivesAt")} {new Date(trip.eta_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
                  <p className="mt-1 text-lg">{t("arrivesIn")} {Math.round(Number(trip.eta_minutes))} {t("minShort")}</p>
                  <div className="mt-3 flex flex-wrap gap-2 font-label text-xs">
                    <span className={`rounded px-2 py-1 font-semibold ${levelColor(trip.eta_level)}`}>{levelText(trip.eta_level)}</span>
                    <span className="rounded bg-white/15 px-2 py-1">{trip.eta_source === "live" ? t("etaLiveTraffic") : t("etaEstimated")}</span>
                  </div>
                </section>
              )}
              {trip.passed_destination && <p className="rounded-xl bg-warning-container p-4 font-medium text-on-warning-container">{t("passedDest")}: {trip.destination}</p>}
              {busStale && (
                <p className="flex items-start gap-2 rounded-xl bg-warning-container p-3 text-sm text-on-warning-container"><TriangleAlert className="mt-0.5 size-4 shrink-0" />{trip.bus_updated_at ? `${t("busNotUpdating")} ${ago(trip.bus_updated_at)}` : t("waitingLocation")}</p>
              )}
              {markers.length ? <div className="overflow-hidden rounded-xl border border-outline-variant"><MapView markers={markers} lines={lines} height={340} fitKey={`${trip.route_code}|${route?.code ?? ""}|${trip.bus_lat != null}`} /></div> : <p className="rounded-xl bg-warning-container p-4 text-on-warning-container">{t("waitingLocation")}</p>}
              <section className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
                {trip.next_stop && <div className="flex items-center gap-3"><Navigation className="size-5 text-secondary" /><div><p className="font-label text-xs uppercase text-on-surface-variant">{t("nextStopLabel")}</p><p className="font-semibold">{trip.next_stop}</p></div></div>}
                {trip.progress_pct != null && (
                  <div>
                    <div className="mb-1 flex justify-between font-label text-xs text-on-surface-variant"><span>{trip.pickup}</span><span>{t("routeProgress")} {Math.round(trip.progress_pct)}%</span><span>{trip.destination}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-container-high"><div className="h-full rounded-full bg-secondary" style={{ width: `${Math.min(100, trip.progress_pct)}%` }} /></div>
                  </div>
                )}
                <p className="text-sm text-on-surface-variant">
                  {trip.bus_updated_at && <>{t("busLocation")}: {t("lastUpdated")} {ago(trip.bus_updated_at)}{trip.bus_speed_kmh != null && <> · {t("speedNow")} {Math.round(Number(trip.bus_speed_kmh))} {t("kmh")}</>}<br /></>}
                  {trip.rider_updated_at && <>{t("riderSharing")} · {t("lastUpdated")} {ago(trip.rider_updated_at)}</>}
                </p>
                {trip.bus_lat != null && trip.bus_lng != null && (
                  <a href={`https://www.google.com/maps?q=${trip.bus_lat},${trip.bus_lng}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-outline-variant font-label text-sm font-semibold">
                    <MapPinned className="size-4" />{t("openInMaps")}<ExternalLink className="size-3.5" />
                  </a>
                )}
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}

export default function FamilyTripPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md p-4"><div className="h-40 animate-pulse rounded-xl bg-surface-container" /></main>}>
      <FamilyTrip />
    </Suspense>
  );
}
