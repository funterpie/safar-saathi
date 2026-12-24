"use client";
// Family view: NO login. Anyone with the link sees the bus number and live location until the trip ends.
import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { Siren } from "lucide-react";
import { getTripPublic } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { PublicTrip } from "@/lib/supabase/types";
import LanguageToggle from "@/components/ui/LanguageToggle";
import type { MapMarker } from "@/components/ui/MapView";

const MapView = dynamic(() => import("@/components/ui/MapView"), { ssr: false, loading: () => <div className="h-80 animate-pulse rounded-xl bg-surface-container" /> });

function FamilyTrip() {
  const { token } = useParams<{ token: string }>();
  const { t, lang } = useT();
  const [trip, setTrip] = useState<PublicTrip | null | undefined>(undefined);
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
    if (trip.rider_lat != null && trip.rider_lng != null) markers.push({ id: "rider", lat: trip.rider_lat, lng: trip.rider_lng, color: trip.sos ? "#BF0715" : "#AC3400", label: t("riderLocation") });
    if (trip.bus_lat != null && trip.bus_lng != null) markers.push({ id: "bus", lat: trip.bus_lat, lng: trip.bus_lng, color: "#77767B", label: `${t("busLocation")} ${trip.bus_number}` });
  }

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
              <Siren className="size-6" />{t("sosAlert")}
            </div>
          )}
          <section className="flex items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <div>
              <p className="font-label text-xs uppercase text-on-surface-variant">{t("bus")}</p>
              <p className="font-display text-2xl font-bold">{trip.bus_number}</p>
            </div>
            <div className="text-end">
              <p className="font-label text-xs uppercase text-on-surface-variant">{t("route")}</p>
              <p className="font-display text-2xl font-bold">{trip.route_code}</p>
            </div>
          </section>

          {trip.ended ? (
            <p className="rounded-xl bg-surface-container-lowest p-5 font-medium">{t("tripEnded")}</p>
          ) : (
            <>
              {markers.length ? <MapView markers={markers} height={320} /> : <p className="rounded-xl bg-warning-container p-4 text-on-warning-container">{t("waitingLocation")}</p>}
              <p className="text-sm text-on-surface-variant">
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
    <Suspense fallback={<main className="mx-auto max-w-md p-4"><div className="h-40 animate-pulse rounded-xl bg-surface-container" /></main>}>
      <FamilyTrip />
    </Suspense>
  );
}
