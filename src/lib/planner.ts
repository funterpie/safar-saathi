// Journey planner: "I am at A, I want to go to B": which buses, where to switch, how long, how much.
// Pure TypeScript, no framework imports, so it runs in the browser, in a server route and in plain node tests.
//
// Model
//  - A "stop" is one stop of ONE route (the database stores a physical stop once per route).
//  - A "place" groups stops that are the same physical place: same normalised name, or closer than mergeRadiusM.
//    Transfers happen between stops of the same place.
//  - Search = Dijkstra over states (stop, riding?, boardedBefore?). Boarding costs a wait; boarding again after a ride costs the wait
//    PLUS a transfer penalty (people prefer fewer changes). Riding a leg costs its travel time x traffic factor + dwell.
//  - Fare: every boarding is a separate ticket, priced by the distance travelled on that bus (<= shortKm: short fare, else long fare).
//    (Assumption: no through-ticketing between buses.)

export interface PRoute { id: string; code: string; name: string; color: string; pink?: boolean }   // pink: route also runs women-only Pink Buses
export interface PStop { id: string; routeId: string; name: string; lat: number; lng: number; seq: number; km: number | null; legSeconds: number | null }
export interface FareConfig { pkrPerPoint: number; shortKm: number; shortFarePkr: number; longFarePkr: number }

export interface PlannerOptions {
  headwayMin?: number;                       // typical gap between buses of a route when we have no live data (default 12)
  headwayByRoute?: Record<string, number>;   // route id -> headway minutes
  liveWaitMin?: Record<string, number>;      // route id -> minutes until the next real bus reaches the FIRST boarding stop
  trafficFactor?: (stop: PStop) => number;   // >= 1 slows the leg that ends at this stop (1 = free flow)
  walkMetersPerMin?: number;                 // default 75 (4.5 km/h)
  maxWalkM?: number;                         // max walk to the first stop / between stops of one place (default 900)
  mergeRadiusM?: number;                     // stops closer than this are the same place (default 150)
  dwellSeconds?: number;                     // time lost at every stop (default 30)
  fare?: FareConfig;
}

export type Leg =
  | { kind: "walk"; fromName: string; toName: string; meters: number; minutes: number; why: "start" | "transfer" | "end" }
  | { kind: "wait"; minutes: number; routeCode: string; atName: string; live: boolean }
  | { kind: "ride"; routeId: string; routeCode: string; routeName: string; color: string; pink?: boolean; fromStop: PStop; toStop: PStop; stops: string[]; stopsCount: number; minutes: number; km: number; farePkr: number; points: number };

export interface Itinerary {
  legs: Leg[]; totalMinutes: number; rideMinutes: number; waitMinutes: number; walkMinutes: number;
  transfers: number; farePkr: number; points: number; labels: ("fastest" | "fewest transfers" | "cheapest")[]; signature: string;
}

const DEFAULT_FARE: FareConfig = { pkrPerPoint: 80, shortKm: 15, shortFarePkr: 80, longFarePkr: 120 };

export function normName(s: string): string {
  return s.toLowerCase().replace(/[().,'’/-]/g, " ").replace(/\b(chowrangi|chowk|mor|more|stop|station|bus)\b/g, " ").replace(/\s+/g, "").trim();
}
function hav(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000, p1 = (aLat * Math.PI) / 180, p2 = (bLat * Math.PI) / 180, dp = p2 - p1, dl = ((bLng - aLng) * Math.PI) / 180;
  const x = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x));
}

export interface Place { key: string; name: string; lat: number; lng: number; stopIds: string[]; routeCodes: string[] }
export interface Network {
  routes: Map<string, PRoute>; stops: Map<string, PStop>; byRoute: Map<string, PStop[]>; placeOf: Map<string, string>; places: Map<string, Place>; opts: Required<Omit<PlannerOptions, "headwayByRoute" | "liveWaitMin" | "trafficFactor" | "fare">> & PlannerOptions;
}

export function buildNetwork(routes: PRoute[], stops: PStop[], options: PlannerOptions = {}): Network {
  const opts = { headwayMin: 12, walkMetersPerMin: 75, maxWalkM: 900, mergeRadiusM: 150, dwellSeconds: 30, ...options };
  const rmap = new Map(routes.map((r) => [r.id, r])); const smap = new Map(stops.map((s) => [s.id, s]));
  const byRoute = new Map<string, PStop[]>();
  for (const s of stops) { if (!rmap.has(s.routeId)) continue; (byRoute.get(s.routeId) ?? byRoute.set(s.routeId, []).get(s.routeId)!).push(s); }
  for (const list of byRoute.values()) list.sort((a, b) => a.seq - b.seq);

  // union-find over stops: same normalised name, or within mergeRadiusM, and on different routes
  const parent = new Map<string, string>(stops.map((s) => [s.id, s.id]));
  const find = (x: string): string => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x)!)!); x = parent.get(x)!; } return x; };
  const union = (a: string, b: string) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const byName = new Map<string, PStop[]>();
  for (const s of stops) { const k = normName(s.name); (byName.get(k) ?? byName.set(k, []).get(k)!).push(s); }
  for (const group of byName.values()) for (let i = 1; i < group.length; i++) if (group[i].routeId !== group[0].routeId || hav(group[i].lat, group[i].lng, group[0].lat, group[0].lng) < 1500) union(group[0].id, group[i].id);
  for (let i = 0; i < stops.length; i++) for (let j = i + 1; j < stops.length; j++) {
    const a = stops[i], b = stops[j]; if (a.routeId === b.routeId) continue;
    if (Math.abs(a.lat - b.lat) > 0.003 || Math.abs(a.lng - b.lng) > 0.003) continue; // cheap prefilter (~300 m)
    if (hav(a.lat, a.lng, b.lat, b.lng) <= opts.mergeRadiusM) union(a.id, b.id);
  }
  const placeOf = new Map<string, string>(); const places = new Map<string, Place>();
  for (const s of stops) {
    const k = find(s.id); placeOf.set(s.id, k);
    const p = places.get(k) ?? { key: k, name: s.name, lat: 0, lng: 0, stopIds: [], routeCodes: [] };
    p.stopIds.push(s.id); const code = rmap.get(s.routeId)?.code; if (code && !p.routeCodes.includes(code)) p.routeCodes.push(code); places.set(k, p);
  }
  for (const p of places.values()) { const ss = p.stopIds.map((id) => smap.get(id)!); p.lat = ss.reduce((a, s) => a + s.lat, 0) / ss.length; p.lng = ss.reduce((a, s) => a + s.lng, 0) / ss.length; p.name = ss.slice().sort((a, b) => a.name.length - b.name.length)[0].name; }
  return { routes: rmap, stops: smap, byRoute, placeOf, places, opts };
}

/** Autocomplete: places whose name contains the query (ignoring spaces/case), best matches first. */
export function findPlaces(net: Network, query: string, limit = 8): Place[] {
  const q = normName(query); if (!q) return [];
  const hits = [...net.places.values()].filter((p) => p.stopIds.some((id) => normName(net.stops.get(id)!.name).includes(q)));
  return hits.sort((a, b) => Number(normName(b.name).startsWith(q)) - Number(normName(a.name).startsWith(q)) || b.routeCodes.length - a.routeCodes.length || a.name.localeCompare(b.name)).slice(0, limit);
}
/** Stops close to a GPS point, nearest first (for "from my location"). */
export function nearestStops(net: Network, lat: number, lng: number, maxM = net.opts.maxWalkM, limit = 6): { stop: PStop; meters: number }[] {
  const all = [...net.stops.values()].map((s) => ({ stop: s, meters: hav(lat, lng, s.lat, s.lng) })).filter((x) => x.meters <= maxM).sort((a, b) => a.meters - b.meters);
  const seenPlace = new Set<string>(); const out: { stop: PStop; meters: number }[] = [];
  for (const x of all) { const key = net.placeOf.get(x.stop.id)! + "|" + x.stop.routeId; if (seenPlace.has(key)) continue; seenPlace.add(key); out.push(x); if (out.length >= limit) break; }
  return out;
}

class MinHeap<T> {
  private a: { k: number; v: T }[] = [];
  push(k: number, v: T) { const a = this.a; a.push({ k, v }); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].k <= a[i].k) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop(): { k: number; v: T } | undefined {
    const a = this.a; if (!a.length) return undefined; const top = a[0]; const last = a.pop()!;
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l].k < a[m].k) m = l; if (r < a.length && a[r].k < a[m].k) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top;
  }
  get size() { return this.a.length; }
}

type Edge = { type: "start" | "board" | "ride" | "alight" | "walk"; seconds: number; from?: string; to?: string; meters?: number };
interface Sol { cost: number; path: { state: string; edge: Edge }[] }

function legSeconds(net: Network, a: PStop, b: PStop, trafficFactor?: (s: PStop) => number): number {
  const ahead = a.seq < b.seq ? b : a;   // the leg between consecutive stops is stored on the later stop
  const base = ahead.legSeconds && ahead.legSeconds > 0 ? ahead.legSeconds : (hav(a.lat, a.lng, b.lat, b.lng) * 1.3) / (22 / 3.6);
  const f = trafficFactor ? Math.max(1, trafficFactor(b)) : 1;
  return base * f + net.opts.dwellSeconds;
}

function search(net: Network, origins: { stop: PStop; meters: number }[], destIds: Set<string>, transferPenaltyMin: number, destWalk: Map<string, number> | null, bannedChangePlaces?: Set<string>): Sol | null {
  const o = net.opts; const pen = transferPenaltyMin * 60;
  const key = (id: string, riding: boolean, k: number) => `${id}|${riding ? 1 : 0}|${k}`;
  const dist = new Map<string, number>(); const prev = new Map<string, { state: string; edge: Edge }>(); const heap = new MinHeap<string>();
  const relax = (from: string | null, to: string, cost: number, edge: Edge) => { if (cost < (dist.get(to) ?? Infinity)) { dist.set(to, cost); if (from) prev.set(to, { state: from, edge }); heap.push(cost, to); } };
  for (const x of origins) relax(null, key(x.stop.id, false, 0), (x.meters / o.walkMetersPerMin) * 60, { type: "start", seconds: (x.meters / o.walkMetersPerMin) * 60, meters: x.meters });
  const waitFor = (stop: PStop, first: boolean) => {
    const live = first ? o.liveWaitMin?.[stop.routeId] : undefined; if (live != null) return live * 60;
    return ((o.headwayByRoute?.[stop.routeId] ?? o.headwayMin) / 2) * 60;
  };
  let best: { cost: number; state: string } | null = null;
  while (heap.size) {
    const { k: c, v: st } = heap.pop()!; if (c > (dist.get(st) ?? Infinity)) continue;
    if (best && c >= best.cost) break;
    const [id, ridingS, kS] = st.split("|"); const riding = ridingS === "1", k = Number(kS); const s = net.stops.get(id)!;
    if (riding && destIds.has(id)) { const total = c + (destWalk ? (destWalk.get(id) ?? 0) / o.walkMetersPerMin * 60 : 0); if (!best || total < best.cost) best = { cost: total, state: st }; continue; }
    if (!riding) {
      if (!(k === 1 && bannedChangePlaces?.has(net.placeOf.get(id)!))) relax(st, key(id, true, 1), c + waitFor(s, k === 0) + (k === 1 ? pen : 0), { type: "board", seconds: waitFor(s, k === 0), from: id, to: id });
      for (const t of net.stops.values()) {   // walk to another stop of the same place (a transfer)
        if (t.id === id || t.routeId === s.routeId || net.placeOf.get(t.id) !== net.placeOf.get(id)) continue;
        const m = Math.max(40, hav(s.lat, s.lng, t.lat, t.lng)); if (m > o.maxWalkM) continue;
        relax(st, key(t.id, false, k), c + (m / o.walkMetersPerMin) * 60, { type: "walk", seconds: (m / o.walkMetersPerMin) * 60, from: id, to: t.id, meters: m });
      }
    } else {
      relax(st, key(id, false, k), c, { type: "alight", seconds: 0, from: id, to: id });
      const list = net.byRoute.get(s.routeId)!; const i = list.findIndex((x) => x.id === id);
      for (const j of [i - 1, i + 1]) if (j >= 0 && j < list.length) { const t = list[j]; const sec = legSeconds(net, s, t, o.trafficFactor); relax(st, key(t.id, true, k), c + sec, { type: "ride", seconds: sec, from: id, to: t.id }); }
    }
  }
  if (!best) return null;
  const path: { state: string; edge: Edge }[] = []; let cur: string | undefined = best.state;
  while (cur && prev.has(cur)) { const p: { state: string; edge: Edge } = prev.get(cur)!; path.push({ state: cur, edge: p.edge }); cur = p.state; }
  path.push({ state: cur!, edge: dist.has(cur!) ? { type: "start", seconds: dist.get(cur!)!, meters: 0 } : { type: "start", seconds: 0 } });
  path.reverse(); return { cost: best.cost, path };
}

function toItinerary(net: Network, sol: Sol, origins: { stop: PStop; meters: number }[], destWalk: Map<string, number> | null): Itinerary {
  const o = net.opts; const fare = o.fare ?? DEFAULT_FARE; const legs: Leg[] = []; let boarded = 0;
  let cur: Extract<Leg, { kind: "ride" }> | null = null; let walkRide = 0;
  const flush = () => { if (cur) { legs.push(cur); cur = null; } };
  const first = sol.path[0]; const firstStop = net.stops.get(first.state.split("|")[0])!; const startMeters = origins.find((x) => x.stop.id === firstStop.id)?.meters ?? 0;
  if (startMeters > 30) legs.push({ kind: "walk", fromName: "your location", toName: firstStop.name, meters: Math.round(startMeters), minutes: Math.round(startMeters / o.walkMetersPerMin), why: "start" });
  for (let i = 1; i < sol.path.length; i++) {
    const { state, edge } = sol.path[i]; const [id] = state.split("|"); const s = net.stops.get(id)!; const route = net.routes.get(s.routeId)!;
    if (edge.type === "board") { flush(); boarded++; const live = boarded === 1 && o.liveWaitMin?.[s.routeId] != null; legs.push({ kind: "wait", minutes: Math.max(1, Math.round(edge.seconds / 60)), routeCode: route.code, atName: s.name, live }); cur = { kind: "ride", routeId: route.id, routeCode: route.code, routeName: route.name, color: route.color, pink: route.pink, fromStop: s, toStop: s, stops: [], stopsCount: 0, minutes: 0, km: 0, farePkr: 0, points: 0 }; }
    else if (edge.type === "ride" && cur) { cur.toStop = s; cur.stopsCount++; cur.minutes += edge.seconds / 60; cur.stops.push(s.name); }
    else if (edge.type === "alight") flush();
    else if (edge.type === "walk") { flush(); legs.push({ kind: "walk", fromName: net.stops.get(edge.from!)!.name, toName: s.name, meters: Math.round(edge.meters ?? 0), minutes: Math.max(1, Math.round((edge.seconds ?? 0) / 60)), why: "transfer" }); walkRide += 1; }
  }
  flush();
  let ride = 0, wait = 0, walk = 0, farePkr = 0;
  for (const l of legs) {
    if (l.kind === "ride") {
      l.minutes = Math.round(l.minutes); l.km = Math.abs((l.toStop.km ?? 0) - (l.fromStop.km ?? 0)) || hav(l.fromStop.lat, l.fromStop.lng, l.toStop.lat, l.toStop.lng) / 1000 * 1.2;
      l.km = Math.round(l.km * 10) / 10; l.farePkr = l.km <= fare.shortKm ? fare.shortFarePkr : fare.longFarePkr; l.points = Math.round((l.farePkr / fare.pkrPerPoint) * 100) / 100;
      l.stops = l.stops.slice(0, -1); ride += l.minutes; farePkr += l.farePkr;
    } else if (l.kind === "wait") wait += l.minutes; else walk += l.minutes;
  }
  const lastRide = [...legs].reverse().find((l) => l.kind === "ride") as Extract<Leg, { kind: "ride" }> | undefined;
  const endM = lastRide && destWalk ? destWalk.get(lastRide.toStop.id) ?? 0 : 0;
  if (endM > 30) { legs.push({ kind: "walk", fromName: lastRide!.toStop.name, toName: "your destination", meters: Math.round(endM), minutes: Math.round(endM / o.walkMetersPerMin), why: "end" }); walk += Math.round(endM / o.walkMetersPerMin); }
  void walkRide;
  const rides = legs.filter((l) => l.kind === "ride").length;
  return { legs, totalMinutes: ride + wait + walk, rideMinutes: ride, waitMinutes: wait, walkMinutes: walk, transfers: Math.max(0, rides - 1), farePkr, points: Math.round((farePkr / fare.pkrPerPoint) * 100) / 100, labels: [],
    signature: legs.filter((l) => l.kind === "ride").map((l) => `${(l as Extract<Leg, { kind: "ride" }>).routeCode}:${(l as Extract<Leg, { kind: "ride" }>).fromStop.name}>${(l as Extract<Leg, { kind: "ride" }>).toStop.name}`).join("|") };
}

export type Endpoint = { placeKey: string } | { stopIds: string[] } | { lat: number; lng: number };

/** Plan a trip. Returns up to 4 distinct options (different corridors / first buses), labelled fastest / fewest transfers / cheapest. */
export function planJourney(net: Network, from: Endpoint, to: Endpoint): Itinerary[] {
  const resolveOrigins = (e: Endpoint): { stop: PStop; meters: number }[] => {
    if ("lat" in e) return nearestStops(net, e.lat, e.lng);
    const ids = "placeKey" in e ? net.places.get(e.placeKey)?.stopIds ?? [] : e.stopIds; return ids.map((id) => ({ stop: net.stops.get(id)!, meters: 0 })).filter((x) => x.stop);
  };
  const origins = resolveOrigins(from); if (!origins.length) return [];
  let destIds: Set<string>; let destWalk: Map<string, number> | null = null;
  if ("lat" in to) { const ns = nearestStops(net, to.lat, to.lng); destIds = new Set(ns.map((x) => x.stop.id)); destWalk = new Map(ns.map((x) => [x.stop.id, x.meters])); }
  else destIds = new Set(("placeKey" in to ? net.places.get(to.placeKey)?.stopIds ?? [] : to.stopIds));
  if (!destIds.size) return [];
  const results = new Map<string, Itinerary>();
  // two answers that board and leave at the same stops are the same journey (e.g. R3 and EV1 on one corridor): keep the faster
  const corridor = (it: Itinerary) => it.legs.filter((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride").map((l) => `${normName(l.fromStop.name)}>${normName(l.toStop.name)}`).join("|");
  const add = (it: Itinerary) => { if (!it.signature) return; const k = corridor(it); const prevBest = results.get(k); if (!prevBest || it.totalMinutes < prevBest.totalMinutes) results.set(k, it); };
  for (const penalty of [0, 5, 12, 30, 60]) { const sol = search(net, origins, destIds, penalty, destWalk); if (sol) add(toItinerary(net, sol, origins, destWalk)); }   // 60: finds a direct bus even if it is much slower
  // alternatives: the same trip again without each bus route the first answers relied on (so a different corridor / interchange shows up)
  const bannedPlaces = new Set<string>();
  for (let round = 0; round < 6; round++) {
    const sol = search(net, origins, destIds, 5, destWalk, bannedPlaces); if (!sol) break;
    const it = toItinerary(net, sol, origins, destWalk); add(it);
    const rides = it.legs.filter((l): l is Extract<Leg, { kind: "ride" }> => l.kind === "ride");
    if (rides.length < 2) break;                                   // a direct bus: nothing to vary
    bannedPlaces.add(net.placeOf.get(rides[1].fromStop.id)!);       // next round must change buses somewhere else, which surfaces a different corridor
  }
  const list = [...results.values()]; if (!list.length) return [];
  const fastest = list.reduce((a, b) => (b.totalMinutes < a.totalMinutes ? b : a));
  const fewest = list.reduce((a, b) => (b.transfers < a.transfers || (b.transfers === a.transfers && b.totalMinutes < a.totalMinutes) ? b : a));
  const cheapest = list.reduce((a, b) => (b.farePkr < a.farePkr || (b.farePkr === a.farePkr && b.totalMinutes < a.totalMinutes) ? b : a));
  fastest.labels.push("fastest"); if (!fewest.labels.includes("fewest transfers")) fewest.labels.push("fewest transfers"); if (!cheapest.labels.includes("cheapest")) cheapest.labels.push("cheapest");
  // pick for variety: the labelled winners first, then the best option for every other first bus (different corridors), at most 4
  const sorted = list.slice().sort((a, b) => a.totalMinutes - b.totalMinutes);
  const firstRoute = (it: Itinerary) => (it.legs.find((l) => l.kind === "ride") as Extract<Leg, { kind: "ride" }> | undefined)?.routeCode ?? "";
  const picked: Itinerary[] = []; const take = (it: Itinerary) => { if (!picked.includes(it)) picked.push(it); };
  take(fastest); take(fewest); take(cheapest);
  const seenFirst = new Set(picked.map(firstRoute));
  for (const it of sorted) { if (picked.length >= 4) break; if (!seenFirst.has(firstRoute(it))) { seenFirst.add(firstRoute(it)); take(it); } }
  for (const it of sorted) { if (picked.length >= 3) break; take(it); }
  return picked.sort((a, b) => a.totalMinutes - b.totalMinutes).slice(0, 4);
}
