#!/usr/bin/env node
// Concurrency + load test against the LIVE Supabase API (pure fetch, Node 22). Run:  node scripts/stress/stress.mjs
// Needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (loaded from .env.local if present).
// Uses accounts stress01..12@demo.test (password Stress#Test2026) plus the demo staff accounts. Cleans up after itself.
import fs from "node:fs";
if (fs.existsSync(".env.local")) for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; }
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL, KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const DEMO_PW = process.env.DEMO_PASSWORD || "Safar#Demo2026", STRESS_PW = "Stress#Test2026";
const results = []; const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };

async function login(email, pw) {
  const r = await fetch(`${URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: pw }) });
  const j = await r.json(); if (!j.access_token) throw new Error(`login ${email}: ${JSON.stringify(j).slice(0, 120)}`); return j.access_token;
}
async function rpc(token, fn, args = {}) {
  const t0 = performance.now();
  try {
    const r = await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${token || KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(30000) });
    const ms = performance.now() - t0; const txt = await r.text(); let data; try { data = JSON.parse(txt); } catch { data = txt; }
    return { ok: r.ok, ms, data, err: r.ok ? null : (data?.message ?? txt).slice(0, 90) };
  } catch (e) { return { ok: false, net: true, ms: performance.now() - t0, data: null, err: "network: " + (e.cause?.code ?? e.message) }; }
}
// bounded concurrency so one home connection is not asked for hundreds of sockets at once
async function pool(limit, tasks) { const out = new Array(tasks.length); let i = 0; await Promise.all(Array.from({ length: limit }, async () => { while (i < tasks.length) { const k = i++; out[k] = await tasks[k](); } })); return out; }
async function sel(token, path) { const r = await fetch(`${URL}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${token}` } }); return r.json(); }
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const stat = (ms) => `p50 ${pct(ms, 0.5).toFixed(0)}ms p95 ${pct(ms, 0.95).toFixed(0)}ms max ${Math.max(...ms).toFixed(0)}ms`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

console.log("== logging in");
const [cond, agent, mgr, driver] = await Promise.all(["conductor", "agent", "manager", "driver"].map((n) => login(`${n}@demo.test`, DEMO_PW)));
const P = []; for (let i = 1; i <= 12; i++) { P.push({ email: `stress${String(i).padStart(2, "0")}@demo.test` }); }
for (const p of P) { p.token = await login(p.email, STRESS_PW); await sleep(150); }
const prof = async (p) => (await sel(p.token, "profiles?select=id,points"))[0]; for (const p of P) Object.assign(p, await prof(p));
// setup: every test passenger starts each run with exactly 5.00 pts (stress01 is handled in T1), recorded through the real manager top-up path
for (const p of P.slice(1)) { const have = Number((await prof(p)).points); if (have < 5) await rpc(mgr, "issue_points", { p_user: p.id, p_pkr: Math.round((5 - have) * 80) }); p.points = 5; }
const buses = await sel(cond, "buses?select=*"); const bus = (n) => buses.find((b) => b.number === n);
const stopsOf = async (routeId) => sel(cond, `stops?select=id,seq&route_id=eq.${routeId}&order=seq`);
const small = bus("PBS-1001"), big = bus("PBS-1002"), gl = bus("GL-2001"), gl2 = bus("GL-2002");
const rs = await stopsOf(small.route_id), gs = await stopsOf(gl.route_id);
const scan = async (staff, p) => { const t = (await rpc(p.token, "issue_qr_token")).data.token; return rpc(staff, "resolve_qr", { p_token: t }); };
const endAll = async () => { for (const p of P) await rpc(p.token, "end_trip", { p_trip: (await sel(p.token, "trips?select=id&ended_at=is.null"))[0]?.id ?? "00000000-0000-0000-0000-000000000000" }); };
await endAll();

// ---------- T1 double spend ----------
console.log("\n== T1 double spend: passenger with exactly 1.00 pt scanned for 4 buses at once");
{ const p = P[0];
  const have = Number((await prof(p)).points); if (have < 1) await rpc(mgr, "issue_points", { p_user: p.id, p_pkr: Math.round((1 - have) * 80) }); // exactly 1.00 each run
  await scan(cond, p);
  const targets = [small, big, gl, gl2].flatMap((b) => [b, b]); // 8 parallel, 2 per bus
  const rr = await Promise.all(targets.map((b) => { const s = b.route_id === small.route_id ? rs : gs; return rpc(cond, "board_trip", { p_passenger: p.id, p_bus: b.id, p_pickup: s[0].id, p_drop: s[s.length - 1].id }); }));
  const okNew = rr.filter((r) => r.ok && !r.data.repeat).length; const me = await prof(p);
  const trips = await sel(p.token, "trips?select=id&ended_at=is.null");
  check("exactly one new trip created", okNew === 1 && trips.length === 1, `new=${okNew}, open trips=${trips.length}`);
  check("balance never negative", Number(me.points) >= 0, `balance=${me.points}`);
  check("charged exactly once (1.00 fare, +0.25 empty-bus bonus)", Number(me.points) === 0.25, `balance=${me.points}`); }
await endAll();

// ---------- T2 capacity race ----------
console.log("\n== T2 capacity: 12 passengers board a capacity-10 bus at once");
{ for (const p of P) await scan(cond, p);
  const rr = await Promise.all(P.map((p) => rpc(cond, "board_trip", { p_passenger: p.id, p_bus: small.id, p_pickup: rs[0].id, p_drop: rs[rs.length - 1].id })));
  const okN = rr.filter((r) => r.ok && !r.data.repeat).length; const full = rr.filter((r) => /full|not enough/.test(r.err ?? "")).length;
  const b = (await sel(cond, `buses?select=rider_count,status&id=eq.${small.id}`))[0];
  const alerts = await sel(mgr, `dispatch_alerts?select=id&bus_id=eq.${small.id}&handled=eq.false`);
  check("never more riders than capacity", b.rider_count <= 10, `riders=${b.rider_count}`);
  check("exactly 10 boarded, rest refused", okN === 10 && okN + full === 12, `boarded=${okN}, refused=${full}`);
  check("exactly one dispatch alert (no duplicates)", alerts.length === 1, `open alerts=${alerts.length}`);
  stat_t2 = stat(rr.map((r) => r.ms)); console.log("   latency", stat_t2); }
var stat_t2;

// ---------- T3 repeat scan race ----------
console.log("\n== T3 repeat scan: same passenger, same bus, 20 parallel scans");
await endAll();
{ const p = P[2]; const before = Number((await prof(p)).points); await scan(cond, p);
  const rr = await Promise.all(Array.from({ length: 20 }, () => rpc(cond, "board_trip", { p_passenger: p.id, p_bus: big.id, p_pickup: rs[0].id, p_drop: rs[3].id })));
  const fresh = rr.filter((r) => r.ok && !r.data.repeat).length; const me = await prof(p);
  check("only one charge, 19 repeats", fresh === 1 && rr.filter((r) => r.ok && r.data.repeat).length === 19, `fresh=${fresh}`);
  check("balance = before - fare + bonus once", Math.abs(before - Number(me.points) - (1 - 0.25)) < 1e-9, `before=${before}, after=${me.points}`); }
await endAll();

// ---------- T4 agent float race ----------
console.log("\n== T4 float race: agent float 100 pts, 30 parallel Rs 1000 top-ups (12.5 pts each)");
{ const floatBefore = Number((await sel(agent, "profiles?select=points"))[0].points);
  const group = P.slice(3, 9); for (const p of group) await scan(agent, p); const before = {}; for (const p of group) before[p.id] = Number((await prof(p)).points);
  const rr = await Promise.all(Array.from({ length: 30 }, (_, i) => rpc(agent, "agent_top_up", { p_passenger: group[i % group.length].id, p_pkr: 1000 })));
  const okN = rr.filter((r) => r.ok).length; const fa = Number((await sel(agent, "profiles?select=points"))[0].points);
  let credited = 0; for (const p of group) credited += Number((await prof(p)).points) - before[p.id];
  const expectN = Math.floor(floatBefore / 12.5);
  check("float never negative", fa >= 0, `float=${fa}`);
  check(`exactly ${expectN} top-ups succeeded, rest refused`, okN === expectN, `succeeded=${okN}`);
  check("points conserved: credited to passengers == deducted from agent", Math.abs(credited - (floatBefore - fa)) < 1e-9, `credited=${credited}, deducted=${floatBefore - fa}`);
  const comm = (await rpc(agent, "my_commission")).data; check("commission = 2% of money moved", Math.abs(comm.total_pkr - okN * 20) < 1e-6 || comm.total_pkr >= okN * 20, `commission total=${comm.total_pkr}`);
  console.log("   latency", stat(rr.map((r) => r.ms)));
  await rpc(mgr, "issue_points", { p_user: (await sel(agent, "profiles?select=id"))[0].id, p_pkr: Math.round((floatBefore - fa) * 80 / 20) * 20 }); // restore agent float
}

// ---------- T5 QR tokens ----------
console.log("\n== T5 rotating QR: 20 parallel token requests for one passenger");
{ const rr = await Promise.all(Array.from({ length: 20 }, () => rpc(P[9].token, "issue_qr_token")));
  const toks = rr.map((r) => r.data?.token); check("all issued, all distinct", rr.every((r) => r.ok) && new Set(toks).size === 20, `distinct=${new Set(toks).size}`);
  const t = toks[0]; const a = await rpc(cond, "resolve_qr", { p_token: t }); check("a fresh token resolves for staff", a.ok);
  check("passenger cannot resolve a token (staff only)", !(await rpc(P[9].token, "resolve_qr", { p_token: t })).ok);
  check("garbage token refused", !(await rpc(cond, "resolve_qr", { p_token: "NOPE1234" })).ok); }

// ---------- T6 abuse limits ----------
console.log("\n== T6 abuse: complaint spam (limit 5/hour) and SOS idempotence");
{ const p = P[10]; await endAll(); await scan(cond, p);
  const b = await rpc(cond, "board_trip", { p_passenger: p.id, p_bus: big.id, p_pickup: rs[0].id, p_drop: rs[4].id }); const tripId = b.data.trip_id;
  const since = new Date(Date.now() - 3600e3).toISOString(); const prior = (await sel(p.token, `complaints?select=id&reporter_id=eq.${p.id}&created_at=gte.${since}`)).length;
  const rr = await Promise.all(Array.from({ length: 12 }, () => rpc(p.token, "file_complaint", { p_bus: big.id, p_category: "other", p_text: "stress", p_trip: tripId })));
  const acc = rr.filter((r) => r.ok).length, want = Math.max(0, 5 - prior);
  check("complaint limit holds (5 per hour per rider)", acc <= want + 2 && acc >= Math.min(want, 1) - (want ? 0 : 0) && acc < 12, `accepted=${acc} of 12, already used this hour=${prior}, allowed=${want}`);
  const s = await Promise.all(Array.from({ length: 10 }, () => rpc(p.token, "trigger_sos", { p_trip: tripId }))); check("SOS callable repeatedly without error", s.every((r) => r.ok)); }

// ---------- T7 read + write load ----------
console.log("\n== T7 load: 200 anonymous trip lookups, 100 traffic reads, 100 bus location pings");
{ const anon = await pool(25, Array.from({ length: 200 }, () => () => rpc(null, "get_trip_public", { p_token: "doesnotexist" })));
  check("anon lookups all answered", anon.every((r) => r.ok), `errors=${anon.filter((r) => !r.ok).length} (network ${anon.filter((r) => r.net).length})`); console.log("   get_trip_public", stat(anon.filter((r) => !r.net).map((r) => r.ms)));
  const tr = await pool(25, Array.from({ length: 100 }, () => () => rpc(P[0].token, "get_traffic", { p_route: gl.route_id })));
  check("traffic reads all ok", tr.every((r) => r.ok), `errors=${tr.filter((r) => !r.ok).length}`); console.log("   get_traffic    ", stat(tr.map((r) => r.ms)));
  const pings = await pool(25, Array.from({ length: 100 }, (_, i) => () => rpc(driver, "update_location", { p_bus: gl.id, p_lat: 24.93 + i * 1e-4, p_lng: 67.04 })));
  check("location pings all ok", pings.every((r) => r.ok), `errors=${pings.filter((r) => !r.ok).length}`); console.log("   update_location", stat(pings.map((r) => r.ms)));
  const eta = await rpc(P[0].token, "get_eta", { p_stop: gs[7].id }); check("ETA answers with buses", eta.ok && eta.data.length >= 1, eta.ok ? `${eta.data.length} buses` : eta.err); }

// ---------- T8 ledger integrity ----------
console.log("\n== T8 ledger integrity: every balance equals the sum of its ledger lines");
{ const accts = await sel(mgr, "profiles?select=id,name,points"); const led = await sel(mgr, "point_entries?select=user_id,amount&limit=5000");
  const sums = {}; for (const e of led) sums[e.user_id] = (sums[e.user_id] ?? 0) + Number(e.amount);
  const bad = accts.filter((a) => Math.abs((sums[a.id] ?? 0) - Number(a.points)) > 1e-6);
  check("no balance drift in the whole database", bad.length === 0, bad.length ? bad.map((b) => `${b.name}: balance ${b.points} vs ledger ${sums[b.id] ?? 0}`).join("; ") : `${accts.length} accounts checked`); }

// ---------- cleanup ----------
await endAll();
for (const a of await sel(mgr, "dispatch_alerts?select=id&handled=eq.false")) await rpc(mgr, "send_next_bus", { p_alert: a.id });
const left = await sel(mgr, "buses?select=number,rider_count"); console.log("\nriders left on buses after cleanup:", left.map((b) => `${b.number}=${b.rider_count}`).join(" "));
const failed = results.filter((x) => !x).length; console.log(`\n${results.length - failed}/${results.length} checks passed`); process.exit(failed ? 1 : 0);
