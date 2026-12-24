"use client";
// Family view: NO login. Anyone with the link sees the bus number and live location until the trip ends.
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { getTripPublic } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { PublicTrip } from "@/lib/supabase/types";
import LanguageToggle from "@/components/ui/LanguageToggle";
import type { MapMarker } from "@/components/ui/MapView";

const MapView = dynamic(() => import("@/components/ui/MapView"), { ssr: false, loading: () => <div className="h-80 animate-pulse rounded-2xl bg-slate-200" /> });

function FamilyTrip() {
  const { token } = useParams<{ token: string }>();
  const { t } = useT();
  const [trip, setTrip] = useState<PublicTrip | null | undefined>(undefined); // undefined = loading, null = not found
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try { setTrip(await getTripPublic(token)); setError(""); } catch (e) { setError((e as Error).message); }
    setNow(Date.now());
  }, [token]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, 15000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [load]);

  const ago = (iso?: string | null) => {
    if (!iso || !now) return "";
    const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
    return s < 90 ? `${s} ${t("secondsAgo")}` : `${Math.round(s / 60)} ${t("minutesAgo")}`;
  };

  const markers: MapMarker[] = [];
  if (trip && !trip.ended) {
    if (trip.rider_lat != null && trip.rider_lng != null) markers.push({ id: "rider", lat: trip.rider_lat, lng: trip.rider_lng, color: trip.sos ? "#dc2626" : "#2563eb", label: t("riderLocation") });
    if (trip.bus_lat != null && trip.bus_lng != null) markers.push({ id: "bus", lat: trip.bus_lat, lng: trip.bus_lng, color: "#f59e0b", label: `${t("busLocation")} ${trip.bus_number}` });
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{t("appName")} · {t("tripTracker")}</h1>
        <LanguageToggle />
      </header>

      {trip === undefined && !error && <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />}
      {error && <p className="rounded-xl bg-red-100 p-3 text-red-900">{error}</p>}
      {trip === null && <p className="rounded-xl bg-slate-100 p-4">{t("tripNotFound")}</p>}

      {trip && (
        <>
          {trip.sos && !trip.ended && (
            <div role="alert" className="animate-pulse rounded-2xl bg-red-600 p-4 text-lg font-bold text-white">🚨 {t("sosAlert")}</div>
          )}
          <section className="flex items-center justify-between rounded-2xl border p-4">
            <div>
              <p className="text-sm text-slate-500">{t("bus")}</p>
              <p className="text-2xl font-bold">{trip.bus_number}</p>
            </div>
            <div className="text-end">
              <p className="text-sm text-slate-500">{t("route")}</p>
              <p className="text-2xl font-bold">{trip.route_code}</p>
            </div>
          </section>

          {trip.ended ? (
            <p className="rounded-2xl bg-slate-100 p-4 font-medium">{t("tripEnded")}</p>
          ) : (
            <>
              {markers.length ? <MapView markers={markers} height={340} /> : <p className="rounded-2xl bg-amber-50 p-4">{t("waitingLocation")}</p>}
              <p className="text-sm text-slate-500">
                {trip.rider_updated_at && <>{t("riderLocation")}: {t("lastUpdated")} {ago(trip.rider_updated_at)}<br /></>}
                {trip.bus_updated_at && <>{t("busLocation")}: {t("lastUpdated")} {ago(trip.bus_updated_at)}</>}
              </p>
            </>
          )}
        </>
      )}
    </main>
  );
}

export default function FamilyTripPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md p-4"><div className="h-40 animate-pulse rounded-2xl bg-slate-200" /></main>}>
      <FamilyTrip />
    </Suspense>
  );
}
