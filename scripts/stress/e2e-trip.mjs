#!/usr/bin/env node
// End-to-end story against the LIVE API: cash top-up -> rotating QR -> scan -> board -> bus drives -> what the family link shows -> end trip.
// Uses passenger2@demo.test (leaves a small ledger trail, fine for the demo DB). Run: node scripts/stress/e2e-trip.mjs
import fs from "node:fs";
if (fs.existsSync(".env.local")) for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; }
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL, KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, PW = process.env.DEMO_PASSWORD || "Safar#Demo2026";
const login = async (e) => (await (await fetch(`${URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: e, password: PW }) })).json()).access_token;
const rpc = async (tok, fn, a = {}) => { const r = await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${tok || KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(a) }); const j = await r.json().catch(() => null); if (!r.ok) throw new Error(`${fn}: ${j?.message}`); return j; };
const get = async (tok, p) => (await fetch(`${URL}/rest/v1/${p}`, { headers: { apikey: KEY, Authorization: `Bearer ${tok}` } })).json();
const [pax, agent, cond, driver] = await Promise.all(["passenger2", "agent", "conductor", "driver"].map((n) => login(`${n}@demo.test`)));
const bus = (await get(cond, "buses?select=id,route_id&number=eq.GL-2001"))[0];
const stops = await get(cond, `stops?select=id,name,seq,lat,lng&route_id=eq.${bus.route_id}&order=seq`);
const say = (s) => console.log(s);

say("1. passenger shows a rotating QR; agent scans it and takes Rs 200 cash");
const q1 = await rpc(pax, "issue_qr_token"); const who = await rpc(agent, "resolve_qr", { p_token: "SS:" + q1.token });
const topup = await rpc(agent, "agent_top_up", { p_passenger: who.id, p_pkr: 200 }); say(`   ${who.name}: +${topup.points_added} pts, balance ${topup.balance}, agent commission Rs ${topup.commission_pkr}`);

say("2. conductor scans a fresh QR and boards from stop 1 to stop 14 (long trip)");
await rpc(pax, "end_trip", { p_trip: (await get(pax, "trips?select=id&ended_at=is.null"))[0]?.id ?? "00000000-0000-0000-0000-000000000000" }).catch(() => {});
const q2 = await rpc(pax, "issue_qr_token"); await rpc(cond, "resolve_qr", { p_token: q2.token });
const b = await rpc(cond, "board_trip", { p_passenger: who.id, p_bus: bus.id, p_pickup: stops[0].id, p_drop: stops[13].id });
say(`   boarded: Rs ${b.fare_pkr} (${b.fare} pts, ${b.km} km), balance ${b.balance}`);

say("3. the bus is driving: place it between stops 8 and 9 with a few pings (the family link must follow the GPS, not the crew's taps)");
const mid = { lat: (stops[7].lat + stops[8].lat) / 2, lng: (stops[7].lng + stops[8].lng) / 2 };
for (let i = 0; i < 3; i++) { await rpc(driver, "update_location", { p_bus: bus.id, p_lat: mid.lat + i * 1e-4, p_lng: mid.lng }); await new Promise((r) => setTimeout(r, 3500)); }

say("4. what a relative sees at /trip/<link> (no login):");
const fam = await rpc(null, "get_trip_public", { p_token: b.share_token });
console.log(JSON.stringify({ route: fam.route_code, pickup: fam.pickup, destination: fam.destination, next_stop: fam.next_stop, progress_pct: fam.progress_pct,
  eta_minutes: fam.eta_minutes, eta_time: fam.eta_time, eta_level: fam.eta_level, eta_source: fam.eta_source, gps_fresh: fam.gps_fresh, bus_speed_kmh: fam.bus_speed_kmh, sos: fam.sos, passed_destination: fam.passed_destination }, null, 2));
say("   leaks check (must be false): " + JSON.stringify(/passenger|email|name":"Bilal|points/i.test(JSON.stringify(fam))));

say("5. ETA to stop 14 from the passenger app's point of view");
const eta = await rpc(pax, "get_eta", { p_stop: stops[13].id }); console.log(eta.map((r) => `   ${r.bus_number}: ${r.stops_away} stops, ${r.minutes} min (${r.level}, ${r.source})`).join("\n"));

if (process.argv.includes("--keep")) { say(`6. --keep: trip left open. Family link token: ${b.share_token}  (trip id ${b.trip_id}, passenger2)`); process.exit(0); }
say("6. trip ends: the link must stop showing a location");
await rpc(pax, "end_trip", { p_trip: b.trip_id }); const after = await rpc(null, "get_trip_public", { p_token: b.share_token });
say("   after end: " + JSON.stringify(after));
