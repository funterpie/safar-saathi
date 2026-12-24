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
