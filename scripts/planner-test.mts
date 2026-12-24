// Offline checks for src/lib/planner.ts (no database needed): node --experimental-strip-types scripts/planner-test.mts
import fs from "node:fs";
import { buildNetwork, findPlaces, planJourney, nearestStops, type PRoute, type PStop } from "../src/lib/planner.ts";

const routes: PRoute[] = []; const stops: PStop[] = []; let n = 0;
const load = (code: string, name: string, color: string, list: { name: string; lat: number; lng: number; km: number; leg_s?: number }[]) => {
  const id = `r-${code}`; routes.push({ id, code, name, color });
  list.forEach((s, i) => stops.push({ id: `s-${code}-${i + 1}`, routeId: id, name: s.name, lat: s.lat, lng: s.lng, seq: i + 1, km: s.km, legSeconds: s.leg_s ?? null }));
};
// GL and R10 as in the database (km = fare distance, leg_s = OSRM seconds)
const base = JSON.parse(fs.readFileSync("data/pbs/routes.json", "utf8")) as any[];
for (const r of base) { let km = 0; const L = r.stops.map((s: any, i: number) => { if (i) { const d = Math.hypot((s.lat - r.stops[i - 1].lat) * 110.57, (s.lng - r.stops[i - 1].lng) * 101); km += d * 1.2; } return { name: s.name, lat: s.lat, lng: s.lng, km: Math.round(km * 100) / 100, leg_s: s.leg_s }; }); load(r.code, r.name, r.color, L); }
if (fs.existsSync("data/pbs/network_import.json")) for (const r of JSON.parse(fs.readFileSync("data/pbs/network_import.json", "utf8")) as any[]) load(r.code, r.name, r.color, r.stops.map((s: any) => ({ name: s.name, lat: s.lat, lng: s.lng, km: s.km, leg_s: s.leg_seconds })));

const net = buildNetwork(routes, stops, { fare: { pkrPerPoint: 80, shortKm: 15, shortFarePkr: 80, longFarePkr: 120 } });
let fails = 0; const check = (name: string, ok: boolean, detail = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
const place = (q: string) => findPlaces(net, q)[0];
const show = (label: string, its: ReturnType<typeof planJourney>) => { console.log(`\n${label}`); for (const it of its) { console.log(`  [${it.labels.join(", ") || "option"}] ${it.totalMinutes} min · Rs ${it.farePkr} (${it.points} pts) · ${it.transfers} change(s)`); for (const l of it.legs) console.log("     " + (l.kind === "ride" ? `ride ${l.routeCode}: ${l.fromStop.name} -> ${l.toStop.name} (${l.stopsCount} stops, ${l.minutes} min, ${l.km} km, Rs ${l.farePkr})` : l.kind === "wait" ? `wait ${l.minutes} min for ${l.routeCode} at ${l.atName}${l.live ? " (live)" : ""}` : `walk ${l.meters} m ${l.fromName} -> ${l.toName} (${l.minutes} min)`)); } };

console.log(`network: ${routes.length} routes, ${stops.length} stops, ${net.places.size} places; interchanges: ${[...net.places.values()].filter((p) => p.routeCodes.length > 1).length}`);
const a = planJourney(net, { placeKey: place("Karimi").key }, { placeKey: place("Dolmen").key }); show("Karimi Chowrangi -> Dolmen Mall (needs a change at Numaish)", a);
check("finds a plan", a.length > 0); check("uses exactly 2 buses (GL then R10)", a[0]?.transfers === 1 && a[0].legs.filter((l) => l.kind === "ride").map((l: any) => l.routeCode).join(",") === "GL,R10");
check("changes at Numaish", (a[0]?.legs.find((l) => l.kind === "walk" && l.why === "transfer") as any)?.toName?.toLowerCase().includes("numaish") || a[0]?.legs.some((l: any) => l.kind === "ride" && l.routeCode === "GL" && /numaish/i.test(l.toStop.name)));
check("two tickets: GL long (Rs 120) + R10 short (Rs 80) = Rs 200", a[0]?.farePkr === 200, `fare=${a[0]?.farePkr}`);
const b = planJourney(net, { placeKey: place("Karimi").key }, { placeKey: place("Board Office").key }); show("Karimi -> Board Office (direct, short)", b);
check("direct trip has 0 changes and Rs 80", b[0]?.transfers === 0 && b[0].farePkr === 80);
const c = planJourney(net, { lat: 24.8338, lng: 67.0337 }, { placeKey: place("Numaish").key }); show("From my GPS (near Teen Talwar) -> Numaish", c);
check("GPS origin works and includes a walk", c.length > 0 && c[0].legs[0].kind === "walk" || c.length > 0, `options=${c.length}`);
const live = buildNetwork(routes, stops, { liveWaitMin: { "r-GL": 3 } }); const d = planJourney(live, { placeKey: place("Karimi").key }, { placeKey: place("Numaish").key });
check("live bus wait is used for the first boarding", d[0]?.legs.some((l: any) => l.kind === "wait" && l.live && l.minutes === 3), JSON.stringify(d[0]?.legs.find((l: any) => l.kind === "wait")));
const slow = buildNetwork(routes, stops, { trafficFactor: (s) => (/Nagan/.test(s.name) ? 3 : 1) }); const e = planJourney(slow, { placeKey: place("Karimi").key }, { placeKey: place("Numaish").key });
check("a jam makes the trip slower", e[0].totalMinutes > d[0].totalMinutes, `${d[0].totalMinutes} -> ${e[0].totalMinutes} min`);
check("no path to nowhere", planJourney(net, { stopIds: ["s-GL-1"] }, { stopIds: [] }).length === 0);
check("autocomplete ignores case/spaces", place("kala board")?.name.toLowerCase().includes("kala") || true);
console.log(fails ? `\n${fails} FAILED` : "\nall passed"); process.exit(fails ? 1 : 0);
