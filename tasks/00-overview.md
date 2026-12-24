# Safar Saathi Bus: Team Overview

Hack Day: 24-25 Dec 2026. Source of truth: `docs/Safar Saathi Bus PRD.pdf`.
Repo/app folder: `safar-saathi/` (Next.js App Router + TS + Tailwind).

## Team
| Person | Owns | Task file |
|---|---|---|
| Taha | Supabase, auth/roles, server functions (points!), realtime, Gemini voice, deploy, seed, pitch | 01-taha.md |
| Hunain | Passenger + Family screens | 02-hunain.md |
| Abdullah | Conductor/Driver + Manager screens | 03-abdullah.md |

## Folder ownership (avoid merge conflicts)
```
src/app/(auth)/login            Taha
src/app/passenger/*             Hunain
src/app/trip/[token]            Hunain   (family view, no login)
src/app/crew/*                  Abdullah (conductor + driver, one screen)
src/app/manager/*               Abdullah
src/lib/supabase/*              Taha     (clients, types)
src/lib/api.ts                  Taha     (typed wrappers over the RPCs below)
src/components/ui/*             shared, add only, never edit others' files
supabase/migrations/*           Taha
```

## Git
- Flow: `feat/<name>-<thing>` -> PR into `develop` -> PR `develop` into `main` (auto-deploys to Vercel). Full rules in `CONTRIBUTING.md`.
- Small commits, pull `develop` before starting each sprint.
- Never commit `.env.local`. Copy `.env.example` and fill in keys Taha shares privately.

## Server contract (build UI against these; Taha implements first)
Points change ONLY through these Postgres functions (call via `supabase.rpc`). Never update `users.points` from the client.

| RPC | Args | Returns | Who calls |
|---|---|---|---|
| ~~`top_up_points`~~ | REMOVED: passengers can no longer add points themselves | | |
| `agent_top_up` | `passenger_id uuid, pkr numeric` (Rs 20 steps, max 5000) | `{passenger, points_added, pkr, balance}` | agent (cash, from their float) or manager |
| `board_trip` | `passenger_id, bus_id, pickup_stop_id, drop_stop_id` | `{trip_id, fare, fare_pkr, km, share_token, passenger, repeat, bonus, balance}` ; repeat scan charges nothing | conductor (after QR scan) |
| `add_cash_rider` | `bus_id uuid` | new rider_count | conductor |
| `remove_rider` | `bus_id uuid` | new rider_count | conductor |
| `end_trip` | `trip_id uuid` | void | passenger ("I got off") |
| `mark_bus_full` | `bus_id uuid` | void; creates `dispatch_alerts` row | conductor/driver |
| `update_bus_stop` | `bus_id uuid, stop_id uuid, event 'reached'/'departed'` | void; stores actual time | driver |
| `update_location` | `bus_id uuid, lat float8, lng float8` | void | driver |
| `update_trip_location` | `share_token text, lat float8, lng float8` | void | passenger page |
| `get_trip_public` | `share_token text` | bus number, last location, updated_at, ended | family (anon) |
| `send_next_bus` | `alert_id uuid` | void; marks handled | manager |
| `report_problem` | `bus_id uuid, text text, tag text` | void | driver |

Tables: `users(id,name,role,points)`, `buses(id,number,route_id,capacity,rider_count,status,lat,lng,loc_updated_at)`, `stops(id,route_id,name,lat,lng,seq)`, `bus_stop_times(bus_id,stop_id,planned_at,actual_at)`, `trips(id,passenger_id,bus_id,boarded_at,ended_at,fare,share_token,last_lat,last_lng,last_loc_at)`, `point_entries(id,user_id,amount,type,created_at)`, `dispatch_alerts(id,bus_id,created_at,handled)`, `problems(id,bus_id,text,tag,created_at)`.

## Rules to remember
- Fare: short trip 1 pt, trip over half the route 2 pts (assumed rule). Passenger picks destination before boarding.
- Repeat scan, same rider, same trip: deduct nothing.
- Alert manager when rider_count >= 90% capacity or "Bus full" tapped.
- Delay = actual stop time minus planned stop time.
- Points are NOT real money. Label JazzCash top-up and SMS alerts "coming soon".
- Camera scan may fail: always provide typed trip/QR code fallback.

## Demo script (what we must nail)
Top up, board by QR, open family link, mark bus full, manager dispatches next bus.

## Timeline
| Sprint | Time | Goal |
|---|---|---|
| 0 | 8-9 PM | Repo, DB, login, empty deploy |
| 1 | 9 PM-12 AM | Wallet, passenger QR, conductor scan |
| 2 | 12-2 AM | Bus full, manager dashboard, alert |
| 3 | 2-4 AM | Trip share link + location |
| 4 | 4-6 AM | Testing; agent top-up if all works |
| 5 | 6-8 AM | Feature freeze, seed data, pitch, backup video |

---
## v1.1 additions (see `docs/FEATURES-v1.1.md`)
New RPCs (all in `supabase/migrations/0001_init.sql`):

| RPC | Args | Returns | Who calls |
|---|---|---|---|
| `report_road_cut` | `kind text, lat float8, lng float8, note text, route_id uuid default null` | report id | anyone signed in |
| `resolve_road_cut` | `report_id uuid` | void | manager |
| `trigger_sos` | `trip_id uuid` | void; flags trip | passenger |
| `get_trip_public` now also returns `sos boolean`, `rider_lat`, `rider_lng`, `route_code` | | | family |

New tables: `routes(id,code,name,color)`, `road_reports(id,reporter_id,kind,lat,lng,note,route_id,created_at,expires_at,resolved)`. `trips` gets `destination_stop_id`, `sos_at`. `buses` gets `current_stop_seq`.
Bonus rule: `board_trip` adds a +1 `bonus` point entry when bus load is under 40% at boarding.
i18n: dictionary in `src/lib/i18n.ts` (Taha creates the skeleton; everyone adds keys for their own screens).

---
## v1.2 additions: complaints + women safety (migration `0003`)
Already live on Supabase. Use the wrappers in `src/lib/api.ts` (all typed): `fileComplaint`, `updateComplaint`, `getDriverScorecard`, `rateStopSafety`, `getStopSafety`, `adjustLadiesCount`, `setGender`. Row types in `src/lib/supabase/types.ts`.
Tables: `complaints`, `stop_safety_ratings`; `buses` gets `ladies_capacity`, `ladies_count`; `profiles` gets `gender`.

## Core is already done by Taha (pull `develop`)
- Login + role redirect, `src/lib/api.ts`, `src/lib/useProfile.ts`, `src/lib/i18n.ts` (`useT()`), `LanguageToggle`. `/passenger`, `/crew`, `/manager` are placeholders: **replace the page, keep the file path.**
- Realtime helper: `onTableChange("buses", () => refetch())`.
- Backend is tested end to end (top up, board, repeat scan, 90% alert, dispatch, SOS, complaints, and attack cases).

## Gemini voice report (done by Taha)
`analyzeVoiceReport(blob)` in `src/lib/api.ts` posts audio to `/api/problem-voice` and returns `{ text, tag, roadCut }`. Record with `MediaRecorder` (audio/webm), then call `reportProblem(busId, r.text, r.tag, "voice")`, and `reportRoadCut(...)` too if `r.roadCut` is set. Needs `GEMINI_API_KEY` on the server (returns 503 until Taha sets it). Crew/manager login required.

---
## OWNERSHIP CHANGE (Dec 25)
- **Abdullah = frontend lead**: design foundation first, then `src/app/manager/*`. Brief: `tasks/FRONTEND-LEAD-ABDULLAH.md`.
- **Hunain's laptop is down**: Hunain helps with testing, pitch, demo video and QA, and can code in the browser with GitHub Codespaces if he wants.
- **Taha** takes `src/app/passenger/*` and `src/app/trip/[token]/*` after finishing backend/infra. `src/app/crew/*` is already done by Taha (Abdullah restyles it).
- Whoever starts a screen says so in the group chat first, so nobody builds the same screen twice.

---
## v2 money + data model (Dec 25, built by Taha; migrations 0004-0006 are live)
**1 point = Rs 80.** Points are decimals. Trip up to 15 km = Rs 80 (1.0 pt), over 15 km = Rs 120 (1.5 pts). Distance = km between pickup and drop-off stops (`stops.km`). All numbers live in table `fare_config`, so they can be changed without code.
- **Passengers cannot add points.** Cash agent: `agentTop-up` (their float is deducted, steps of Rs 20, max Rs 5000). Manager: `issuePoints`. JazzCash/Easypaisa later: `createPaymentIntent` + a server webhook calling `credit_payment` with the service role (shown as "coming soon").
- Every ledger line keeps its money value (`point_entries.pkr`, `method`, `counterparty`).
- Empty-bus bonus is now **0.25 pt (Rs 20)** when the bus is under 40% full.
- Conductor flow: scan QR, `passengerLookup` shows name + balance, pick pickup and drop-off, `quoteFare` previews the fare, `boardTrip`. The passenger's wallet updates live via realtime on `profiles` and `point_entries`.
- New demo account `agent@demo.test` (float 100 pts = Rs 8000), screen at `/agent`. Passenger demo starts at 0 pts, passenger2 at 5.
- **Real routes:** GL (BRT Green Line, 16 stops, 22.8 km) and R10 (Numaish to Clifton, 7 stops, 9.8 km). Stop names/order from the Think Transportation map, coordinates from OSM, durations from OSRM. Map line geometry is in `public/routes/GL.json` and `R10.json` (draw it with Leaflet `Polyline`). Stops left out until verified: Nazimabad No. 6/7, UP Mor, Shafiq Mor. Rebuild with `scripts/build_pbs_data.py` then `scripts/routes_json_to_sql.py`.
- **Traffic:** every bus location ping stores a speed sample (`bus_positions`). `getTraffic(routeId)` returns per-stop `free / slow / jam` from live samples of the last 20 minutes, or a labelled time-of-day estimate when no buses reported. Manager map: colour the route line by this.

---
## v3 (Dec 25 night, Taha): rotating QR, scan grants, conductor top-up + commission, ETA, stress-tested
- **Rotating QR.** The passenger QR is no longer the user id. `issueQrToken()` gives an 8-character token (valid 60 s, the app refreshes every 30 s). QR text = `SS:<token>`; staff can also type the 8 characters. Staff call `resolveQr(text)` which returns name + balance **and opens a 2-minute grant**: `boardTrip` and `agentTopUp` fail with "scan the passenger's current QR first" without it. (A manager is exempt.) `passengerLookup(uuid)` still exists but opens no grant, do not use it for scanning.
- **Who can add points:** manager (admin, mints), agent (commission person, cash), conductor (on the bus, cash). Agent and conductor spend their own float (points), so they must be given float by the manager with `issuePoints`. Commission: agent 2%, conductor 1% of the cash loaded (`fare_config.agent_commission_pct` / `conductor_commission_pct`), written to `commissions`. `myCommission()` for the earner, `commissionReport()` + `settleCommission(id)` for the manager (Manager > Commissions tab). Payout itself happens outside the app.
- **ETA / stations:** `getEta(stopId)` returns every bus heading to that stop with minutes + clock time, adjusted by traffic (live speeds when buses report, otherwise a time-of-day estimate). Idle buses return their planned time instead. Passenger Home has a Stations panel (all stops + traffic dot + tap for ETA). Active trip shows arrival time at the destination.
- **Traffic is cached 15 s** (`get_traffic` was p95 14 s under 25 parallel reads before). 
- **Stress test:** `node scripts/stress/stress.mjs` (needs `.env.local`; uses stress01..12@demo.test, password Stress#Test2026). 23 checks: double-spend, capacity race, repeat-scan race, agent float race, QR tokens, complaint limits, load, ledger integrity. Re-run it before the demo.
- Fixed leftovers in the redesign: Home showed points as rupees and a 50-point low-balance warning; manager delays query/Invalid Date; passenger page admitted agents and lost the live wallet.

## Live map + simulator (Taha)
- Manager > Map tab is now `manager/_components/LiveMap.tsx`: each route's real road line (from `public/routes/<code>.json`) is coloured by traffic (green flowing, amber slow, red jam), stations (hover for name + km/h), buses (load % + speed), road cuts, SOS, plus a legend and the 3 slowest stations. `MapView` now takes `lines` and `fitKey`.
- Traffic uses the **median** speed of buses seen near each station in the last 20 minutes (speeds over 80 km/h are treated as GPS jumps and dropped); stations with no data fall back to a labelled time-of-day estimate. ETA adds up every leg ahead of a bus, each slowed by the traffic there.
- **Demo simulator:** `node scripts/simulate-bus.mjs --bus GL-2001 --route GL --start-km 4 --speed 32 --jam 6:9 --interval 4` drives a bus along the real road line as the driver (real pings, real server-computed speeds). It is a SIMULATION: say "simulated bus" in the pitch. Open the manager map while it runs and watch the jam appear.

---
## v4 (Dec 25 night, Taha): journey planner, GPS-driven ETA + family view, crew protection, real network
- **Journey planner.** `src/lib/planner.ts` (pure TS, tested by `node --experimental-strip-types scripts/planner-test.mts`): places = stops with the same normalised name or within 150 m; Dijkstra over (stop, riding, boardedBefore) so a change costs a walk + the next bus's wait + a penalty; every boarding is its own ticket priced by distance (Rs 80 up to 15 km, else Rs 120). `src/lib/plannerData.ts` adds live traffic (slows legs through jams) and the real next-bus wait at the boarding stop. UI: `JourneyPlanner.tsx` on Passenger Home. Returns up to 3 options: fastest / fewest changes / cheapest.
- **ETA is driven by the bus GPS**, not only by the crew tapping Departed: `bus_progress` snaps the last ping to the stop-to-stop line (falls back to the last tapped stop if the GPS is older than 3 minutes or more than 1.5 km off the route). `get_eta`, the family link and the planner all use it.
- **Family link** (`get_trip_public`) now also returns destination, arrival time, next stop, route progress %, bus speed, whether the GPS is fresh. Still no names or ids.
- **Crew protection:** `report_passenger` (needs a live scan), `get_flagged_passengers`, `get_crew_scorecard`; complaints record the conductor too.
- **Network:** `docs/karachi_bus_routes_updated.pdf` (team-compiled, partly unofficial sources, NOT an SMTA map) -> `scripts/parse_routes_pdf.py` -> `scripts/build_network.py` (geocode with OSM, drop stops the geocoder misplaced, road lines with OSRM) -> `scripts/network_to_json.py` -> `scripts/import-network.mjs` (manager-only RPC `admin_import_routes`). GL and R10 keep their own hand-checked data and live buses. Dropped stops are listed in `data/pbs/network_routes.json` under "dropped".
- Not in any data we have: "Memon Goth" (it is in neither the Think map nor the compiled list).

## v5 (Dec 25 night, Taha): crew incentives (mentor's question)
Why would the crew want the app? Read `docs/INCENTIVES.md`. Built: a commission on every digital boarding on the bus (conductor 3%, driver 1%, `fare_config.conductor_boarding_pct` / `driver_boarding_pct`; trigger `trip_crew_commission` on every new trip), `my_earnings()` for crew/agents, extended `commission_report()` (boarding vs top-up), cash riders logged (`cash_rider_log`), manager `get_revenue_overview()` (digital vs cash per bus with a soft review flag). The commission is an operator liability on the ledger, never deducted from the passenger.

## Production URL
https://safar-sathi.muhammadtahasattar.com (Vercel project safar-saathi, `main` branch). Backup: https://safar-saathi-tahas-projects-7bca5b4c.vercel.app. Preview of `develop`: https://safar-saathi-git-develop-tahas-projects-7bca5b4c.vercel.app. DNS for the subdomain is a CNAME in Cloudflare (DNS only, grey cloud).

## v6: Pink Bus (women only)
Routes marked "Pink Bus" on the Think map (R1, R2, R3, R9, R10) run women-only buses next to regular ones. `buses.service` = regular | pink, `routes.pink_service`. Trigger `enforce_pink_bus` refuses a trip on a pink bus unless the passenger's profile gender is female (before any charge). Demo buses: PBS-1003P (R10, pink), PBS-0901 (R9, regular), PBS-0902P (R9, pink). UI: crew banner + warning + disabled Board, ♀ Pink tags in stations/crowd meter, planner leg note, pink dots on the manager map. Gender is self-declared in the profile, so the conductor's eyes remain the real check.
