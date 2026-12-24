"use client";
// Manager live map: real road line of every route coloured by traffic (green flowing / amber slow / red jam),
// stations, buses with load + speed, road cuts and SOS. Traffic = live speeds from our own buses, or a labelled time-of-day estimate.
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { getTraffic } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Bus, RoadReport, Route, Stop, TrafficPoint, Trip } from "@/lib/supabase/types";
import type { MapLine, MapMarker } from "@/components/ui/MapView";

const MapView = dynamic(() => import("@/components/ui/MapView"), { ssr: false, loading: () => <div className="h-[460px] animate-pulse rounded-xl bg-surface-container" /> });
const COLOR = { free: "#16a34a", slow: "#f59e0b", jam: "#dc2626" } as const;
type Geo = { geometry: [number, number][] }; // [lng, lat] pairs as stored in public/routes/<code>.json

interface Props {
  buses: Bus[]; routes: Route[]; stops: Stop[]; roads: RoadReport[]; sosTrips: Trip[];
  profiles: Record<string, string>; busOf: (id: string) => Bus | undefined;
}

/** Split a route line into runs coloured by the traffic level of the nearest station. */
function colourRuns(geometry: [number, number][], stops: Stop[], level: (stopId: string) => keyof typeof COLOR): MapLine[] {
  if (!geometry.length || !stops.length) return [];
  const near = (lng: number, lat: number) => { let best = stops[0], d = Infinity; for (const s of stops) { const dd = (s.lat - lat) ** 2 + (s.lng - lng) ** 2; if (dd < d) { d = dd; best = s; } } return best; };
  const runs: MapLine[] = []; let cur: MapLine | null = null;
  geometry.forEach(([lng, lat], i) => {
    const lv = level(near(lng, lat).id);
    if (!cur || cur.color !== COLOR[lv]) {
      const prev: [number, number] | null = cur ? cur.coords[cur.coords.length - 1] : null; // overlap one point so the line stays continuous
      cur = { id: `run-${runs.length}-${i}`, coords: prev ? [prev] : [], color: COLOR[lv] }; runs.push(cur);
    }
    cur.coords.push([lat, lng]);
  });
  return runs;
}

export default function LiveMap({ buses, routes, stops, roads, sosTrips, profiles, busOf }: Props) {
  const { t } = useT();
  const [geo, setGeo] = useState<Record<string, Geo>>({});
  const [traffic, setTraffic] = useState<Record<string, Record<string, TrafficPoint>>>({}); // routeId -> stopId -> point
  const [only, setOnly] = useState<string>("all");

  useEffect(() => {
    let alive = true;
    routes.forEach((r) => fetch(`/routes/${r.code}.json`).then((x) => (x.ok ? x.json() : null)).then((j) => { if (alive && j) setGeo((g) => ({ ...g, [r.code]: j })); }).catch(() => {}));
    return () => { alive = false; };
  }, [routes]);

  const loadTraffic = useCallback(() => {
    routes.forEach((r) => getTraffic(r.id).then((rows) => setTraffic((tr) => ({ ...tr, [r.id]: Object.fromEntries(rows.map((p) => [p.stop_id, p])) }))).catch(() => {}));
  }, [routes]);
  useEffect(() => { const first = setTimeout(loadTraffic, 0); const iv = setInterval(loadTraffic, 20000); return () => { clearTimeout(first); clearInterval(iv); }; }, [loadTraffic]);

  const shown = routes.filter((r) => only === "all" || r.id === only);
  const lines = useMemo(() => shown.flatMap((r) => {
    const g = geo[r.code]; const rs = stops.filter((s) => s.route_id === r.id);
    return g ? colourRuns(g.geometry, rs, (sid) => traffic[r.id]?.[sid]?.level ?? "free").map((l) => ({ ...l, id: `${r.code}-${l.id}` })) : [];
  }), [shown, geo, stops, traffic]);

  const markers: MapMarker[] = [];
  for (const s of stops) if (shown.some((r) => r.id === s.route_id)) {
    const tp = traffic[s.route_id]?.[s.id];
    markers.push({ id: `st-${s.id}`, lat: s.lat, lng: s.lng, color: "#475569", small: true, hover: `${s.seq}. ${s.name}${tp ? ` · ${tp.avg_kmh} km/h (${tp.source === "live" ? t("live") : t("estimate")})` : ""}` });
  }
  for (const b of buses) if (b.lat != null && b.lng != null && shown.some((r) => r.id === b.route_id)) {
    const p = Math.round((100 * b.rider_count) / b.capacity);
    markers.push({ id: b.id, lat: b.lat, lng: b.lng, color: b.service === "pink" ? "#db2777" : p >= 90 ? "#dc2626" : p >= 40 ? "#f59e0b" : "#16a34a", label: `${b.service === "pink" ? "♀ " : ""}${b.number} · ${p}%${b.speed_kmh != null ? ` · ${Math.round(Number(b.speed_kmh))} km/h` : ""}` });
  }
  for (const r of roads) markers.push({ id: `road-${r.id}`, lat: r.lat, lng: r.lng, color: "#7c3aed", label: `${t("roadCut")}: ${r.kind}` });
  for (const tr of sosTrips) {
    const b = busOf(tr.bus_id); const lat = tr.last_lat ?? b?.lat, lng = tr.last_lng ?? b?.lng;
    if (lat != null && lng != null) markers.push({ id: `sos-${tr.id}`, lat: Number(lat), lng: Number(lng), color: "#dc2626", label: `SOS ${profiles[tr.passenger_id] ?? ""}` });
  }

  // worst stations right now, per shown route
  const worst = shown.flatMap((r) => Object.values(traffic[r.id] ?? {}).map((p) => ({ ...p, code: r.code }))).sort((a, b) => a.avg_kmh - b.avg_kmh).slice(0, 3);
  const anyLive = Object.values(traffic).some((m) => Object.values(m).some((p) => p.samples > 0));
  const liveBuses = buses.filter((b) => b.lat != null).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {[{ id: "all", code: "All" }, ...routes.map((r) => ({ id: r.id, code: r.code }))].map((r) => (
          <button key={r.id} onClick={() => setOnly(r.id)} className={`min-h-9 rounded-full border px-3 font-label text-xs font-semibold ${only === r.id ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-lowest"}`}>{r.code}</button>
        ))}
        <span className="ms-auto font-label text-xs text-on-surface-variant">{liveBuses} {t("bus")} · {roads.length} {t("roadCut")} · {sosTrips.length} SOS</span>
      </div>

      <div className="overflow-hidden rounded-xl border border-outline-variant">
        <MapView markers={markers} lines={lines} height={460} fitKey={`${only}|${Object.keys(geo).length}|${stops.length}`} />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3 font-label text-xs">
        <span className="flex items-center gap-1"><i className="inline-block h-1.5 w-6 rounded bg-[#16a34a]" />{t("free")}</span>
        <span className="flex items-center gap-1"><i className="inline-block h-1.5 w-6 rounded bg-[#f59e0b]" />{t("slow")}</span>
        <span className="flex items-center gap-1"><i className="inline-block h-1.5 w-6 rounded bg-[#dc2626]" />{t("jam")}</span>
        <span className="flex items-center gap-1"><i className="inline-block size-2.5 rounded-full bg-[#7c3aed]" />{t("roadCut")}</span>
        <span className="ms-auto rounded bg-surface-container px-2 py-0.5">{anyLive ? t("live") : t("estimate")}</span>
      </div>

      {worst.length > 0 && (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-sm">
          <p className="mb-1 font-label text-xs uppercase text-on-surface-variant">{t("trafficTitle")}</p>
          {worst.map((p) => (
            <div key={`${p.code}-${p.stop_id}`} className="flex items-center justify-between py-0.5">
              <span>{p.code} · {p.stop_name}</span>
              <span className="font-semibold tabular-nums" style={{ color: COLOR[p.level] }}>{p.avg_kmh} km/h <span className="font-label text-xs font-normal text-on-surface-variant">({p.samples > 0 ? t("live") : t("estimate")})</span></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
