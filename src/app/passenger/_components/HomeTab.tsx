"use client";
import { useCallback, useEffect, useState } from "react";
import { Bus, QrCode, ShieldAlert, Wallet } from "lucide-react";
import { listBuses, onTableChange } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import type { Bus as BusT, Profile, Route, Trip } from "@/lib/supabase/types";
import StationsPanel from "./StationsPanel";
import JourneyPlanner from "./JourneyPlanner";

export default function HomeTab({ profile, onGoTab }: { profile: Profile; onGoTab: (t: "qr" | "safety" | "trip") => void }) {
  const { t } = useT();
  const [buses, setBuses] = useState<BusT[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [trip, setTrip] = useState<Trip | null>(null);

  const load = useCallback(async () => {
    const [bs, { data: rs }, { data: tr }] = await Promise.all([
      listBuses(), supabase.from("routes").select("*"),
      supabase.from("trips").select("*").eq("passenger_id", profile.id).is("ended_at", null).limit(1),
    ]);
    setBuses(bs); setRoutes((rs ?? []) as Route[]); setTrip(((tr ?? [])[0] as Trip) ?? null);
  }, [profile.id]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const offs = [onTableChange("buses", load), onTableChange("trips", load)];
    return () => { clearTimeout(first); offs.forEach((f) => f()); };
  }, [load]);

  const pct = (b: BusT) => Math.round((100 * b.rider_count) / b.capacity);
  const emptiest = buses.length ? buses.reduce((a, b) => (pct(b) < pct(a) ? b : a)) : null;
  const route = routes.find((r) => r.id === emptiest?.route_id);

  return (
    <div className="flex flex-col gap-4">
      <section className="flex items-center justify-between rounded-xl bg-primary-container p-5 text-on-primary-container">
        <div>
          <p className="font-label text-xs uppercase text-inverse-primary">{t("points")} · {t("rs")} {Math.round(Number(profile.points) * 80)}</p>
          <p className="font-display text-4xl font-bold tabular-nums">{Number(profile.points).toFixed(2)}</p>
        </div>
        <Wallet className="size-7 text-secondary" />
      </section>

      {Number(profile.points) < 1.5 && (
        <div className="flex items-center gap-3 rounded-xl border border-warning/40 bg-warning-container p-4">
          <ShieldAlert className="size-5 shrink-0 text-warning" />
          <div><p className="font-semibold">{t("lowBalanceTitle")}</p><p className="text-sm text-on-surface-variant">{t("lowBalanceHint")}</p></div>
        </div>
      )}

      {trip && (
        <button onClick={() => onGoTab("trip")} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 text-start">
          <p className="font-label text-xs uppercase text-on-surface-variant">{t("activeTrip")}</p>
          <p className="font-headline text-lg font-semibold">{t("onBoard")}</p>
          <p className="text-sm text-on-surface-variant">{t("tripHint")}</p>
        </button>
      )}

      {emptiest && route && (
        <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="font-label text-xs uppercase text-on-surface-variant">{t("busesNow")}</p>
            <span className="rounded bg-success-container px-2 py-0.5 font-label text-xs text-on-success-container">{t("waitForThis")}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-headline text-lg font-semibold">{emptiest.number} · {route.code}</p>
              <p className="text-sm text-on-surface-variant">{pct(emptiest)}% · {route.name}</p>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary-container text-on-secondary-container">
              <Bus className="size-6" />
            </div>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container-high">
            <div className={`h-full rounded-full ${pct(emptiest) < 40 ? "bg-success" : pct(emptiest) < 90 ? "bg-warning" : "bg-error"}`} style={{ width: `${pct(emptiest)}%` }} />
          </div>
          {pct(emptiest) < 40 && <p className="mt-2 font-label text-xs text-success">+0.25 {t("bonusPoint")} · {t("ladiesSeats")}: {emptiest.ladies_capacity - emptiest.ladies_count}</p>}
        </section>
      )}

      <JourneyPlanner />

      <StationsPanel />

      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => onGoTab("qr")} className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 text-start font-semibold">
          <QrCode className="size-6 text-secondary" />{t("myQr")}
        </button>
        <button onClick={() => onGoTab("safety")} className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 text-start font-semibold">
          <ShieldAlert className="size-6 text-error" />{t("complaint")}
        </button>
      </div>
    </div>
  );
}
