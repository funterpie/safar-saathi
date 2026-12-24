# Abdullah: Conductor/Driver + Manager screens

Work in: `src/app/crew/*`, `src/app/manager/*`. Branch: `feat/abdullah-*`.
Until Taha's RPCs land, mock data; swap to `src/lib/api.ts` after.
Install: `npm i leaflet react-leaflet @yudiel/react-qr-scanner` and `npm i -D @types/leaflet`.
Leaflet must be loaded with `dynamic(..., { ssr: false })` in Next.js.

## Sprint 1 (9 PM-12 AM): crew screen
- [ ] Select bus (assigned or dropdown) and remember it
- [ ] **Scan QR** with camera, parse passenger id, call `board_trip`; show green success (name, fare) or red error (not enough points)
- [ ] **Typed code fallback** if camera fails
- [ ] Rider counter display with `+ cash rider` and `- lower count` buttons

## Sprint 2 (12-2 AM)
- [ ] Driver buttons: "Reached", "Departed" (current stop), **"Bus full"**, "Report problem" (text + tag picker now; voice later)
- [ ] Large touch targets, usable one-handed on a moving bus
- [ ] **Manager dashboard** v1: bus list with number, route, rider_count/capacity bar, status, realtime
- [ ] Dispatch alert banner: "Bus 12 is 92% full. Send next bus" with the reason, button **"Send next bus"** calling `send_next_bus`

## Sprint 3 (2-4 AM)
- [ ] Driver "Send location" every ~15 s via `update_location` (geolocation, only while page is open)
- [ ] **Live bus map** (Leaflet) with markers, colour by load, stops of route
- [ ] Manager can **add buses and stops** (simple forms)
- [ ] Route order + total distance (straight-line is fine, label "approx")

## Sprint 4 (4-6 AM)
- [ ] Delays column: actual stop time minus planned stop time, highlight late stops
- [ ] Problems feed with tags (realtime)
- [ ] Hook Taha's Gemini Urdu voice report into driver "Report problem" button when his endpoint is ready

## Sprint 5
- [ ] Polish for demo, fix bugs from end-to-end test

## Done when
Conductor scans passenger -> points drop once (second scan deducts nothing) -> rider bar grows -> hits 90% or Bus full -> manager sees alert with reason -> taps Send next bus -> alert clears.

---
## v1.1 additions
- [ ] Sprint 3: manager map shows **road-cut pins** (icon by kind), list with age, **Resolve** button (`resolve_road_cut`), and flags routes touched by an active report
- [ ] Sprint 3: driver "Report road cut" button on the crew screen (same RPC)
- [ ] Sprint 3: manager dashboard shows **SOS** trips in red at the top with rider location; sound/vibrate on arrival
- [ ] Sprint 4: dashboard shows today's bonus points given and a simple crowd-balance indicator (buses under 40% vs over 90%)
- [ ] Sprint 4: every string through `useT()` and Urdu works with RTL on your screens

---
## v1.2 additions (complaints + women safety) — backend already live, just build UI
- [ ] Crew screen: **Ladies seats +/-** buttons (`adjustLadiesCount`)
- [ ] Manager: **Complaints** tab, priority (harassment) pinned on top with location link, status buttons (`updateComplaint`), realtime via `onTableChange("complaints", ...)`
- [ ] Manager: **Driver scorecard** table (`getDriverScorecard`), highlight drivers with open harassment complaints
- [ ] Manager: **Stop safety map layer** from `getStopSafety()` (red under 3.0)
- [ ] Replace the placeholder `src/app/crew/page.tsx` and `src/app/manager/page.tsx` (keep the paths). Use `useProfile()`, `useT()`, and `src/lib/api.ts`

---
## CHANGE (Dec 25): Taha built the crew screen
`src/app/crew/page.tsx` is DONE (bus select, riders, cash rider, ladies seats, QR scan + destination + board, reached/departed, bus full, problem text, location sharing). **You now only own the manager dashboard** (`src/app/manager/*`). Pull `develop` and use the crew screen as a style reference. Still open for crew: voice problem button (Taha, after Gemini key) and a road-cut button (anyone, small).
