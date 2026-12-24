# Hunain: Passenger + Family screens

Work in: `src/app/passenger/*`, `src/app/trip/[token]`. Branch: `feat/hunain-*`.
Until Taha's RPCs land, mock data inside your components; swap to `src/lib/api.ts` after.
Mobile-first: test at 390px width. Install: `npm i qrcode.react`.

## Sprint 1 (9 PM-12 AM)
- [ ] Passenger layout with bottom nav: Wallet, My QR, Trip, History
- [ ] **Wallet**: balance, "Top up" demo buttons (+5/+10/+20) calling `top_up_points`, list from `point_entries`
- [ ] JazzCash/Easypaisa option shown disabled, label "coming soon"
- [ ] **My QR**: QR encodes passenger id (plus short typed code under it for fallback)
- [ ] Low-balance warning when points < 1

## Sprint 2 (12-2 AM)
- [ ] **Current trip**: bus number, destination, fare paid, status; destination picker shown BEFORE boarding (stored so conductor scan uses it)
- [ ] **Crowd meter** for a bus: Empty (<40%), Filling (40-89%), Full (>=90%), realtime from `buses`
- [ ] "I got off" button calls `end_trip`
- [ ] **Trip history** list

## Sprint 3 (2-4 AM)
- [ ] "Send to trusted contact" opens `https://wa.me/?text=` with prefilled message: bus number + trip link `/trip/<share_token>`
- [ ] While passenger page is open, send location every ~15 s via `update_trip_location` (browser geolocation; handle denied permission)
- [ ] **Family view** `/trip/[token]` (NO login): Leaflet map, bus number, "last updated X ago", stops updating + shows "Trip ended" when ended. Uses `get_trip_public`, refresh every 15 s.

## Sprint 4-5
- [ ] Empty/error/loading states on every screen
- [ ] Fix bugs from Taha's end-to-end test, polish UI for the demo
- [ ] SMS alerts = "coming soon" placeholder only

## Done when
Top up -> show QR -> conductor boards you -> trip shows -> family link opens on another phone without login -> "I got off" ends it and the link stops.

---
## v1.1 additions
- [ ] Sprint 2: crowd meter lists the buses on the chosen route and highlights the emptiest ("wait for this one"); show the **+1 bonus** badge when the bus is under 40% full
- [ ] Sprint 3: **SOS button** on current trip (big, red, confirm with press-and-hold 2 s). Calls `trigger_sos`, then offers a prefilled WhatsApp message to the trusted contact
- [ ] Sprint 3: family view turns red with "SOS" banner and rider's live location when `sos` is true
- [ ] Sprint 3: "Report road cut" button on the passenger screen (kind picker, auto-fill location, note) calling `report_road_cut`
- [ ] Sprint 4: every string through `useT()` and Urdu works with RTL on your screens

---
## v1.2 additions (complaints + women safety) — backend already live, just build UI
- [ ] **Complain** button on current trip: category chips + optional text, calls `fileComplaint` (harassment is auto-priority; show a reassuring message)
- [ ] **Ladies section** meter next to the crowd meter (`ladies_capacity - ladies_count` seats free)
- [ ] **Stop safety**: show avg rating from `getStopSafety()` on stops, warn under 3.0, let rider rate 1-5 via `rateStopSafety`
- [ ] First-time prompt for optional gender (`setGender`), skippable
- [ ] Use `useProfile()` for the logged-in user, `useT()` for all strings. Add Urdu strings to `src/lib/i18n.ts` (your section)

---
## DONE by Taha (Dec 25): passenger + family screens
Built: wallet + demo top-up (JazzCash/Easypaisa shown as coming soon), My QR, Trip tab (bus, fare, destination, WhatsApp share, live-location toggle, SOS press-and-hold, complaint with categories, destination stop safety rating, "I got off"), crowd meter + ladies seats + emptiest-bus hint, history, and the family page `/trip/[token]`. Files: `src/app/passenger/*`, `src/app/trip/[token]/page.tsx`, `src/components/ui/MapView.tsx`.
Still open (small, anyone): gender prompt (`setGender`), road-cut report button for passengers (`reportRoadCut`), destination chosen by the passenger before boarding (needs a small backend change, currently the conductor picks it), restyle with Abdullah's design foundation.
