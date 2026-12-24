#!/usr/bin/env node
// Loads data/pbs/network_import.json into the live database through the manager-only RPC admin_import_routes (skips existing route codes).
// Usage: node scripts/import-network.mjs        (needs .env.local; logs in as manager@demo.test)
import fs from "node:fs";
if (fs.existsSync(".env.local")) for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; }
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL, KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, PW = process.env.DEMO_PASSWORD || "Safar#Demo2026";
const tok = (await (await fetch(`${URL}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: "manager@demo.test", password: PW }) })).json()).access_token;
const routes = JSON.parse(fs.readFileSync("data/pbs/network_import.json", "utf8"));
const r = await fetch(`${URL}/rest/v1/rpc/admin_import_routes`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${tok}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_routes: routes }) });
console.log(r.status, await r.text());
