// Glue between the database and the pure planner (src/lib/planner.ts): loads routes/stops, live traffic and the next real bus.
import { supabase } from "./supabase/client";
import { getEta, getFareConfig, getTrafficAll } from "./api";
import { buildNetwork, nearestStops, planJourney, type Endpoint, type Itinerary, type Network, type PRoute, type PStop } from "./planner";
import type { Route, Stop } from "./supabase/types";

let base: { routes: PRoute[]; stops: PStop[]; at: number } | null = null;

/** Routes + stops (cached 5 minutes in memory). */
export async function loadPlannerBase() {
  if (base && Date.now() - base.at < 5 * 60e3) return base;
  const [{ data: rs, error: e1 }, { data: ss, error: e2 }] = await Promise.all([supabase.from("routes").select("*"), supabase.from("stops").select("*").order("seq")]);
  if (e1 || e2) throw new Error((e1 ?? e2)!.message);
  base = {
    routes: (rs as Route[]).map((r) => ({ id: r.id, code: r.code, name: r.name, color: r.color, pink: !!r.pink_service })),
    stops: (ss as Stop[]).map((s) => ({ id: s.id, routeId: s.route_id, name: s.name, lat: s.lat, lng: s.lng, seq: s.seq, km: s.km == null ? null : Number(s.km), legSeconds: (s as Stop & { leg_seconds?: number | null }).leg_seconds ?? null })),
    at: Date.now(),
  };
  return base;
}

/** A network without live data: good enough for place search / autocomplete. */
export async function plainNetwork(): Promise<Network> { const b = await loadPlannerBase(); return buildNetwork(b.routes, b.stops); }

/** Plan a trip with live traffic (slows legs through jams) and the real next-bus wait at the boarding stop where we have buses. */
export async function planTrip(from: Endpoint, to: Endpoint): Promise<{ options: Itinerary[]; net: Network; liveRoutes: string[] }> {
  const b = await loadPlannerBase();
  const [cfg, traffic] = await Promise.all([getFareConfig(), getTrafficAll().catch(() => [])]);
  const factor = new Map(traffic.map((t) => [t.stop_id, Math.min(3, Math.max(1, 28 / Math.max(5, Number(t.avg_kmh))))]));
  const opts = { fare: { pkrPerPoint: Number(cfg.pkr_per_point), shortKm: Number(cfg.short_km), shortFarePkr: Number(cfg.short_fare_pkr), longFarePkr: Number(cfg.long_fare_pkr) }, trafficFactor: (s: PStop) => factor.get(s.id) ?? 1 };
  const net0 = buildNetwork(b.routes, b.stops, opts);
  const originStops: PStop[] = "lat" in from ? nearestStops(net0, from.lat, from.lng).map((x) => x.stop)
    : ("placeKey" in from ? net0.places.get(from.placeKey)?.stopIds ?? [] : from.stopIds).map((id) => net0.stops.get(id)!).filter(Boolean);
  const live: Record<string, number> = {};
  await Promise.all(originStops.slice(0, 6).map(async (s) => {
    try {
      const rows = (await getEta(s.id)).filter((r) => r.status !== "idle");   // only buses that are really driving
      if (rows.length) live[s.routeId] = Math.min(live[s.routeId] ?? Infinity, Math.max(1, Math.round(rows[0].minutes)));
    } catch { /* no live data for this stop: the planner falls back to the typical wait */ }
  }));
  const net = buildNetwork(b.routes, b.stops, { ...opts, liveWaitMin: live });
  return { options: planJourney(net, from, to), net, liveRoutes: Object.keys(live) };
}
