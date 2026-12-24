// Plans real trips against the LIVE database (routes + stops). node --experimental-strip-types scripts/planner-live.mts "Baloch Colony" "Dawood Chowrangi"
import fs from "node:fs";
import { buildNetwork, findPlaces, planJourney, type PRoute, type PStop } from "../src/lib/planner.ts";
for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; }
const U = process.env.NEXT_PUBLIC_SUPABASE_URL!, K = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const tok = (await (await fetch(`${U}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: K, "Content-Type": "application/json" }, body: JSON.stringify({ email: "passenger@demo.test", password: process.env.DEMO_PASSWORD || "Safar#Demo2026" }) })).json()).access_token;
const get = async (p: string) => (await fetch(`${U}/rest/v1/${p}`, { headers: { apikey: K, Authorization: `Bearer ${tok}` } })).json();
const rs = await get("routes?select=*"); const ss = await get("stops?select=*&order=seq&limit=5000");
const routes: PRoute[] = rs.map((r: { id: string; code: string; name: string; color: string }) => ({ id: r.id, code: r.code, name: r.name, color: r.color }));
const stops: PStop[] = ss.map((s: { id: string; route_id: string; name: string; lat: number; lng: number; seq: number; km: number | null; leg_seconds: number | null }) => ({ id: s.id, routeId: s.route_id, name: s.name, lat: s.lat, lng: s.lng, seq: s.seq, km: s.km == null ? null : Number(s.km), legSeconds: s.leg_seconds }));
const est = new Set(ss.filter((s: { estimated: boolean }) => s.estimated).map((s: { id: string }) => s.id));
const net = buildNetwork(routes, stops);
console.log(`network: ${routes.length} routes, ${stops.length} stops, ${net.places.size} places, ${[...net.places.values()].filter((p) => p.routeCodes.length > 1).length} interchanges`);
const pairs = process.argv.length > 3 ? [[process.argv[2], process.argv[3]]] : [["Baloch Colony", "Dawood Chowrangi"], ["Baloch Colony", "Landhi Road"], ["Port Qasim Mor", "Dolmen Mall"], ["Karimi Chowrangi", "Tower"], ["Sohrab Goth", "Clifton"]];
for (const [a, b] of pairs) {
  const pa = findPlaces(net, a)[0], pb = findPlaces(net, b)[0];
  console.log(`\n=== ${a} -> ${b}   (${pa ? pa.name + " [" + pa.routeCodes.join(",") + "]" : "NOT FOUND"} -> ${pb ? pb.name + " [" + pb.routeCodes.join(",") + "]" : "NOT FOUND"})`);
  if (!pa || !pb) continue;
  const plans = planJourney(net, { placeKey: pa.key }, { placeKey: pb.key });
  if (!plans.length) console.log("   no way found");
  for (const it of plans) {
    console.log(`  [${it.labels.join(", ") || "option"}] ${it.totalMinutes} min · Rs ${it.farePkr} · ${it.transfers} change(s)`);
    for (const l of it.legs) console.log("     " + (l.kind === "ride" ? `ride ${l.routeCode}: ${l.fromStop.name}${est.has(l.fromStop.id) ? "*" : ""} -> ${l.toStop.name}${est.has(l.toStop.id) ? "*" : ""} (${l.stopsCount} stops, ${l.minutes} min, ${l.km} km, Rs ${l.farePkr})` : l.kind === "wait" ? `wait ~${l.minutes} min for ${l.routeCode}` : `${l.why === "transfer" ? "change at" : "walk"} ${l.meters} m ${l.fromName} -> ${l.toName}`));
  }
}
console.log("\n* = position estimated between neighbouring stops");
