# Abdullah: next tasks (Dec 25, after PR #15)

You now own the whole frontend look (Hunain's laptop is down). Taha is building the manager **Live Map** (route lines coloured by traffic, buses, SOS, road cuts), so **do not edit the "map" tab of the manager page** or `src/components/ui/MapView.tsx`. Everything else is yours.

## 0. First (10 min): sync
`git checkout develop && git pull`, then branch from it. PR #15 touched `HomeTab`, `QrTab`, `TripTab`, `crew/page.tsx`, `agent/page.tsx`, `passenger/page.tsx`, `manager/page.tsx`: merge `develop` into your branch before you restyle, or you will get conflicts again.
New things you can use (all in `src/lib/api.ts`): `issueQrToken`, `resolveQr`, `getEta`, `getTraffic`, `myCommission`, `commissionReport`, `settleCommission`, `agentTopUp`, `quoteFare`.

## 1. Restyle the screens that are still plain Tailwind (highest value for judges)
These work but look like prototypes. Use your design tokens, lucide icons, cards, the same header/bottom-nav feel:
1. **`/crew`** (`src/app/crew/page.tsx`): the conductor's main screen. Big scan button, passenger card (name, balance in points AND Rs), pickup/destination, fare preview, Board, "Add points" panel, ladies seats, Bus full, stop buttons. Must be usable one-handed. Replace the green/red message box with a toast.
2. **`/agent`** (`src/app/agent/page.tsx`): float card, commission card, scan, amount chips, confirm.
3. **Passenger Wallet and Trip tabs** (`WalletTab.tsx`, `TripTab.tsx`): the shell is yours but the insides are plain. Trip: bus, fare in Rs, **ETA to destination**, SOS press-and-hold with a visible progress ring, WhatsApp share, complaint sheet.
4. **`StationsPanel.tsx`** (Home) and **`QrTab.tsx`**: functional, make them match your style. QR tab: the code rotates every 30 s, keep the countdown bar visible.
5. **Manager > Commissions tab** (`manager/_components/CommissionPanel.tsx`): restyle only.

## 2. Check Urdu / RTL on every screen
Switch to اردو and click through all screens. Look for text running off the screen, icons on the wrong side, and numbers. Use logical classes (`ms-`/`me-`/`ps-`/`pe-`, `text-start`). Add missing Urdu strings in `src/lib/i18n.ts` (search for keys whose Urdu value is the English text).

## 3. States and polish
Loading skeletons, empty states ("no buses heading here"), and error messages on: stations panel, wallet, crew scan (camera denied -> show the typed-code box prominently), agent screen. Add the Vercel preview link to your phone's home screen and test everything at 390px.

## 4. Passenger app small gaps (if time)
- Gender prompt on first login (`setGender`), skippable.
- Passenger "report road cut" button (`reportRoadCut`) in the Safety tab already exists: check it works with location denied.

## Definition of done
Every screen looks consistent, works in Urdu, has no console errors, and the demo script in `tasks/QA-CHECKLIST.md` passes on a real phone.

## Your AI prompt (paste first)
```
Read CLAUDE.md, tasks/00-overview.md (especially the v2 and v3 sections at the bottom) and tasks/NEXT-ABDULLAH.md, then src/lib/api.ts.
Do not touch supabase/ or the manager "map" tab or src/components/ui/MapView.tsx. Do not call router.replace while rendering. Points are decimals (1 point = Rs 80): never show raw points as rupees.
Restyle the screens listed in NEXT-ABDULLAH.md section 1, one PR per screen into develop, running npm run lint && npm run build before each push.
```

---
# ROUND 2 (Dec 25, from Taha): journey planner, family view, crew protection
Taha built the LOGIC and plain working screens below. Your job is the frontend: make them look like the rest of the app, fix what feels wrong, and tell Taha about any logic bug (do not change the logic files without asking).
**Do not edit:** `src/lib/planner.ts`, `src/lib/plannerData.ts`, anything in `supabase/`, `scripts/`.

## A. Journey planner ("Where to?", Passenger Home) — `src/app/passenger/_components/JourneyPlanner.tsx`
What it does: you pick where you are (type a place, or the GPS button) and where you want to go. If no bus goes directly, it finds the change: e.g. "Take R9 from Baloch Colony to Kala Board, change buses, take R12 to Dawood Chowrangi", with minutes, distance and the fare of every ticket. Up to 3 options labelled Fastest / Fewest changes / Cheapest.
To do:
1. Restyle the card and the result cards (route-coloured badges, leg timeline with a vertical line, the change step visually obvious).
2. **Show the chosen option on a map**: draw each ride leg in its route colour using the line in `public/routes/<CODE>.json` (`MapView` takes `lines`, see `LiveMap.tsx` for an example) plus the walking parts dashed. Tapping an option selects it.
3. Autocomplete: show route badges per suggestion (already returned), keyboard friendly, clear (x) button, swap From/To button.
4. Loading skeleton, error and "no way found" states; GPS denied message; works in Urdu/RTL.
5. When the result says "Next bus (live)" make that visually different from the "typical wait" guess.
Rules of the logic you must NOT break: each bus is its own ticket (fare is per boarding), points = Rs / 80.

## B. Family page (`/trip/[token]`) — Taha rewrote it with real data: restyle only
It shows destination + arrival time, jam/flowing badge (live vs estimated), next stop, route progress bar, bus speed, "last updated", warning when the bus stops reporting, route line on the map, a Google Maps link. Keep all of that; make it beautiful and check Urdu. It must work with no login on a small phone.

## C. Protect the crew (new, backend done)
Conductors and drivers get abused too. Backend is ready in `src/lib/api.ts`:
- `reportPassenger({ passengerId?, busId, category: "abuse"|"harassment"|"violence"|"fare_evasion"|"other", text? })`. Needs a live scan of that passenger first (the scan card on the crew screen) so only identified passengers can be reported; `passengerId: null` records an unidentified rider (cash rider) with a description. Returns how many reports that passenger has in 30 days.
- Manager: `getFlaggedPassengers()` (3+ reports in 30 days), `updatePassengerReport(id, status, note)`, and `getCrewScorecard()` = drivers AND conductors with complaint counts (replaces the driver-only scorecard).
To do:
1. **Crew screen** (`src/app/crew/page.tsx`): after a scan show a "Report this passenger" button (category chips + optional text). After sending, show "reported" and if `reports_30d >= 3` a warning.
2. **Manager**: a "Passenger reports" tab (list from the `passenger_reports` table: reporter, passenger, category, text, status buttons) and a "Flagged passengers" block on top; switch the "Drivers" tab to `getCrewScorecard()` and show the role (driver / conductor) and bus numbers.
3. Passengers also complain about the crew: complaints now record the conductor too, so the scorecard counts them. No new UI needed except showing the conductor's name where the driver's is shown.

## D. Things Taha's team lead asked you to check ("I saw problems in other stuff")
Open every screen as each demo role on a phone-sized window and list every visual or usability problem in the group chat (screenshot + screen + what is wrong). Fix the frontend ones. Typical things to look for: text cut off, numbers that look wrong (points must show 2 decimals and Rs), buttons too small, Urdu mirrored wrongly, a screen with no loading/empty state, an error message that shows raw database text.

## Planner data notes you need for the UI (from Taha)
- The planner now returns up to **4 options** with different first buses / change points. Labels: `fastest`, `fewest transfers`, `cheapest` (one option can carry several labels). A direct bus with no change is shown even when it is slower, so people can choose. Show the label chips and make "0 changes" feel good.
- Stops marked `estimated` in the database (`stops.estimated = true`) were placed by interpolation between their neighbours because the geocoder could not find them. The planner output marks nothing yet; if you want, show a small "approximate location" hint on the map for those stops.
- Ride times come from road routing between stop positions, so they are *free-flow estimates* and some legs are inflated. Do not present them as a timetable: say "about".
- Live: when a real bus (we only have buses on GL, R10) is heading to the boarding stop, the wait says "live". For every other route the wait is a typical-headway guess (12 min / 2).

## E. Crew incentives (mentor request, Dec 25): make the earnings visible. Backend done, `src/lib/api.ts`: `myEarnings()`, `getRevenueOverview()`, `commissionReport()`
1. **Crew screen**: Taha put a plain "Earned today" card at the top (from boardings + from top-ups, pending payout, float). Restyle it so it feels like a reward, not a form: big Rs number, small breakdown, a subtle count-up when a new boarding arrives. This card is the answer to "why would the conductor use this".
2. Show the same card on the driver's view and the agent screen (agent: top-up commission only).
3. **Manager > Commissions**: already shows From boardings / From top-ups / Earned / Pending. Restyle; add a total for the whole fleet at the top.
4. **Manager > new "Revenue" tab** using `getRevenueOverview()`: one row per bus (crew names, digital boardings, digital Rs, cash riders, cash share %). Rows with `review: true` get a calm amber "please review" chip, NOT a red accusation. Add a one-line explanation under the table: "Cash is allowed. This only highlights buses whose cash share is far above the fleet's."
