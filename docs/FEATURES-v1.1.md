# Safar Saathi Bus: v1.1 differentiators (addendum to the PRD)

Why: many teams will build a bus tracker. These five features make ours stand out. **Core demo flow still comes first** (top up, board, family link, bus full, dispatch). Cut order if behind: 5, then 4, then 3.

## 1. Real Karachi data (seed)
Routes and stop names come from the Think Transportation Karachi Bus Route Map (KHI-MAP-08). Use the names as data and credit the source. Do NOT embed the map image in the app or pitch (map says no use without permission). Coordinates in the seed are approximate; verify on a map before the demo.

## 2. Road-cut reports (our answer to uncoordinated digging)
- Any signed-in user can drop a pin: kind = water / gas / power / telecom / construction / accident / other, plus a note.
- Manager map shows active reports and which routes they touch. Manager can mark one resolved. Reports expire after 24 h.
- Pitch line: "We cannot stop roads being dug up by five agencies, but we make the cost visible. This data is the evidence for a future central dig-permit platform."

## 3. Points that change behaviour
- **Empty-bus bonus:** boarding a bus under 40% full gives +1 bonus point (type `bonus`).
- Crowd meter on the passenger screen shows which bus to wait for.
- Optional if time: on-time bonus for trips whose bus was on time.

## 4. Safety: SOS on a trip
- Big SOS button on the passenger's current trip. It flags the trip, and the family link turns red with "SOS" and the rider's live location. Manager sees the SOS on the dashboard.
- WhatsApp message to the trusted contact is prefilled with the SOS text. SMS stays "coming soon".

## 5. Urdu everywhere
- Language toggle English / اردو on every screen (simple dictionary in `src/lib/i18n.ts`, RTL for Urdu).
- Gemini Urdu voice: driver speaks a problem, Gemini returns a tag + clean text.
- Stretch: ask "Nazimabad se Tower kaunsi bus?" in Urdu and get a route answer.

## Updated demo script (3 minutes)
1. Top up points (Urdu UI on). 2. Crowd meter says bus B is emptier, board it by QR, bonus point appears. 3. Open the family link on a second phone. 4. Driver reports a road cut (voice, Urdu) and it shows on the manager map. 5. Mark bus full, manager sees the reason and taps Send next bus. 6. Press SOS, family link turns red. 7. Closing slide: city-wide dig-permit platform as the next step.

---
## 6. Driver complaints (added Dec 24, late)
- A passenger can file a complaint against the bus/driver of their trip: rash driving, rude behaviour, overcharging, harassment, late/skipped stop, dirty or unsafe bus, other. Limit 5 per hour per rider.
- Manager sees them live, sets status open / reviewing / resolved with a note, and a **driver scorecard** (total, open, harassment, rash-driving counts per driver).

## 7. Women safety (added Dec 24, late)
- **Harassment reports are automatically priority** and pinned to the top of the manager's list with the location.
- **Ladies section counter:** each bus has ladies seats (default 8). Crew taps +/- and passengers see how many ladies seats are free before the bus arrives.
- **Stop safety ratings:** riders rate a stop 1-5 for safety (lighting, crowd). The app shows the average on the stop and warns "rated unsafe at night" under 3. Output is a women-safety map of Karachi stops.
- **SOS** (feature 4) is the same system: trusted contact + manager see it.
- Optional `gender` on the profile (self-declared) so women see the ladies-section and safety features first. Never shown to other riders.
- Pitch line: "Safety is not an extra: it is the reason many women do not take buses at all."

Demo accounts: passenger@demo.test (female), passenger2@demo.test, conductor@demo.test, driver@demo.test, manager@demo.test. Password is in the team chat, not in git.
