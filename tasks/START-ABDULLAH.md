# Abdullah: start here

> **You are now Frontend Lead. Read `tasks/FRONTEND-LEAD-ABDULLAH.md` FIRST; it replaces the build order and the prompt below.**

> **Update:** the crew screen is already built by Taha (`src/app/crew/page.tsx`). Skip build-order steps 1 to 4 below and focus on the **manager dashboard** (steps 5 to 8). In your AI prompt, say "the crew screen is already done, I only own src/app/manager/*".

## 1. Setup (5 min)
1. Accept the GitHub invite (email or github.com/notifications) to `funterpie/safar-saathi`.
2. ```bash
   git clone https://github.com/funterpie/safar-saathi.git && cd safar-saathi
   git checkout develop && npm install
   npm i leaflet react-leaflet @yudiel/react-qr-scanner && npm i -D @types/leaflet
   ```
3. Create `.env.local` (ask Taha for the keys, never commit it):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://dqgxowqslrsepgberibe.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<from Taha>
   ```
4. `npm run dev`, open http://localhost:3000. Log in as `conductor@demo.test` (lands on `/crew`) and `manager@demo.test` (lands on `/manager`). Password from Taha.

## 2. Your files
`src/app/crew/*` and `src/app/manager/*`. Replace the placeholder `page.tsx` in each (keep the paths).

## 3. Build order (details and "done when" in `tasks/03-abdullah.md`)
**Crew screen**
1. Select bus (default: the bus where `conductor_id` or `driver_id` = my profile id), rider count, `+ cash rider` / `- rider` (`addCashRider`, `removeRider`)
2. QR scan (`@yudiel/react-qr-scanner`) then ask destination then `boardTrip`; show green success with fare/bonus or red error. Typed-code fallback if the camera fails
3. Driver buttons: Reached / Departed (`updateBusStop`), Bus full (`markBusFull`), Report problem (`reportProblem`), Ladies seats +/- (`adjustLadiesCount`)
4. Send location every ~15 s while page is open (`updateLocation`)
**Manager dashboard**
5. Bus list with rider bar and status, realtime (`onTableChange("buses", ...)`)
6. Dispatch alert banner + "Send next bus" (`sendNextBus`)
7. Live Leaflet map: buses, stops, road-cut pins (`resolveRoadCut`), SOS trips in red
8. Complaints tab, priority first (`updateComplaint`), Driver scorecard (`getDriverScorecard`), delays column, problems feed

## 4. Paste this to your AI as the FIRST message
```
You are helping me (Abdullah) build the conductor/driver screen and the manager dashboard of "Safar Saathi Bus", a hackathon project that must be demo-ready in a few hours.
First read CLAUDE.md (or AGENTS.md), tasks/00-overview.md, tasks/03-abdullah.md, tasks/START-ABDULLAH.md and docs/FEATURES-v1.1.md, then src/lib/api.ts, src/lib/i18n.ts and src/lib/useProfile.ts.
The backend is finished and tested; do NOT touch supabase/ and do NOT write to tables directly, only use the wrappers in src/lib/api.ts.
I own only src/app/crew/* and src/app/manager/*. Work in small steps following the build order in tasks/START-ABDULLAH.md. After each step: run npm run lint and npm run build, fix errors, and tell me what to test in the browser, logged in as conductor@demo.test or manager@demo.test.
Leaflet must be loaded with dynamic import and ssr: false. Mobile-first for crew, wide layout allowed for manager. All strings through useT() with English and Urdu, Tailwind only. Create a branch feat/abdullah-<thing> from develop, commit small, and open PRs into develop. Start with steps 1 and 2.
```

## 5. Tips
- Demo flow you must nail: scan passenger, points drop once (second scan deducts nothing), reach 9 riders on bus PBS-1001 (capacity 10), the manager banner appears, tap Send next bus.
- Camera only works on localhost or HTTPS. On a phone use the Vercel preview link.
- Stuck for more than 15 minutes: ask in the group chat, do not rewrite shared files.
