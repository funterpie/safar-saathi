#!/usr/bin/env node
// DEMO SIMULATOR (not real data): drives a bus along the real road line of a route and sends location pings as the driver,
// through the same API a real phone uses. Speeds are computed by the server from the pings, so traffic/ETA/map react for real.
// SAY "simulated bus" in the pitch. Usage:
//   node scripts/simulate-bus.mjs --bus GL-2001 --route GL --start-km 4 --speed 32 --jam 6:9 --interval 4
// --jam A:B  = a slow stretch between route km A and B (about 5 km/h) so the map shows a jam there.
import fs from "node:fs";
if (fs.existsSync(".env.local")) for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; }
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const BUS = arg("bus", "GL-2001"), ROUTE = arg("route", "GL"), START = Number(arg("start-km", 0)), SPEED = Number(arg("speed", 30)), INTERVAL = Number(arg("interval", 4));
const [JA, JB] = arg("jam", "").split(":").map(Number); const DURATION = Number(arg("seconds", 0)); // 0 = until the end of the route
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL, KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, PW = process.env.DEMO_PASSWORD || "Safar#Demo2026";

const geo = JSON.parse(fs.readFileSync(`public/routes/${ROUTE}.json`, "utf8"));
const pts = geo.geometry.map(([lng, lat]) => ({ lat, lng }));
const hav = (a, b) => { const R = 6371, p1 = a.lat * Math.PI / 180, p2 = b.lat * Math.PI / 180, dp = p2 - p1, dl = (b.lng - a.lng) * Math.PI / 180; const x = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hav(pts[i - 1], pts[i]));
const total = cum[cum.length - 1], scale = geo.total_km / total; // geometry km -> fare km (route km)
const at = (km) => { const g = km / scale; let i = cum.findIndex((c) => c >= g); if (i <= 0) return pts[0]; const f = (g - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return { lat: pts[i - 1].lat + f * (pts[i].lat - pts[i - 1].lat), lng: pts[i - 1].lng + f * (pts[i].lng - pts[i - 1].lng) }; };

const login = async () => { const r = await fetch(`${URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: "driver@demo.test", password: PW }) }); const j = await r.json(); if (!j.access_token) throw new Error("driver login failed"); return j.access_token; };
let token = await login();
const call = async (fn, args) => { const r = await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(args) }); return r.ok ? r.json().catch(() => null) : (await r.text()).slice(0, 100); };
const get = async (p) => (await fetch(`${URL}/rest/v1/${p}`, { headers: { apikey: KEY, Authorization: `Bearer ${token}` } })).json();
const bus = (await get(`buses?select=id,route_id&number=eq.${BUS}`))[0]; if (!bus) throw new Error("bus not found: " + BUS);
const stops = (await get(`stops?select=id,name,km,seq&route_id=eq.${bus.route_id}&order=seq`));

console.log(`SIMULATING ${BUS} on ${ROUTE} (${geo.total_km} km) from km ${START} at ~${SPEED} km/h${JA != null ? `, jam km ${JA}-${JB}` : ""}. Ctrl+C to stop.`);
let km = START, last = -1, t = 0; const t0 = Date.now();
while (km <= geo.total_km && (!DURATION || (Date.now() - t0) / 1000 < DURATION)) {
  const jam = JA != null && km >= JA && km <= JB; const v = (jam ? 5 : SPEED) * (0.9 + Math.random() * 0.2);
  const p = at(km); const res = await call("update_location", { p_bus: bus.id, p_lat: p.lat, p_lng: p.lng });
  const st = stops.findLast((s) => Number(s.km) <= km + 0.05);
  if (st && st.seq !== last) { await call("update_bus_stop", { p_bus: bus.id, p_stop: st.id, p_event: "reached" }); await call("update_bus_stop", { p_bus: bus.id, p_stop: st.id, p_event: "departed" }); last = st.seq; console.log(`  passed ${st.seq}. ${st.name} (km ${st.km})`); }
  process.stdout.write(`\r  km ${km.toFixed(2)}  ~${v.toFixed(0)} km/h ${jam ? "JAM " : "    "} ${typeof res === "string" ? res : ""}   `);
  km += v * INTERVAL / 3600; t += INTERVAL; await new Promise((r) => setTimeout(r, INTERVAL * 1000));
  if (t % 600 < INTERVAL) token = await login(); // keep the session fresh
}
console.log("\nrun finished");
