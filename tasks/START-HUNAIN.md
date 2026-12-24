# Hunain: start here

> **Update (Dec 25):** your laptop is down, so Taha is taking the passenger and family screens. You now help with: (1) testing every screen on a real phone against the demo script, (2) pitch deck and 3-minute demo script, (3) the backup demo video, (4) reporting bugs in the group chat. Want to code anyway? Use GitHub Codespaces (github.com/codespaces, free hours): open the repo there and follow the setup below. Ask Taha before touching a screen.

## 1. Setup (5 min)
1. Accept the GitHub invite (email or github.com/notifications) to `funterpie/safar-saathi`.
2. ```bash
   git clone https://github.com/funterpie/safar-saathi.git && cd safar-saathi
   git checkout develop && npm install
   ```
3. Create `.env.local` (ask Taha for the keys, never commit it):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://dqgxowqslrsepgberibe.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<from Taha>
   ```
4. `npm run dev`, open http://localhost:3000, log in as `passenger@demo.test` (password from Taha). You should land on a placeholder `/passenger` page.

## 2. Your files
`src/app/passenger/*` and `src/app/trip/[token]/*`. Replace `src/app/passenger/page.tsx` (keep the path).

## 3. Build order (details and "done when" in `tasks/02-hunain.md`)
1. Passenger shell with bottom nav (Wallet / My QR / Trip / History) + language toggle + sign out
2. Wallet: balance, top-up buttons (`topUpPoints`), history from `point_entries`
3. My QR (`npm i qrcode.react`): QR encodes `profile.id`, plus a short typed code under it
4. Current trip: pick destination BEFORE boarding, show bus, fare, bonus; "I got off" (`endTrip`)
5. Crowd meter + ladies-seat meter (realtime from `buses`)
6. Family page `/trip/[token]` (no login): Leaflet map, `getTripPublic`, refresh every 15 s, red SOS banner
7. SOS (press and hold 2 s, `triggerSos`) + WhatsApp "send to trusted contact" (`https://wa.me/?text=`)
8. Complain button (`fileComplaint`), stop safety rating (`rateStopSafety`), road-cut report (`reportRoadCut`)

## 4. Paste this to your AI as the FIRST message
```
You are helping me (Hunain) build the passenger and family screens of "Safar Saathi Bus", a hackathon project that must be demo-ready in a few hours.
First read CLAUDE.md (or AGENTS.md), tasks/00-overview.md, tasks/02-hunain.md, tasks/START-HUNAIN.md and docs/FEATURES-v1.1.md, then src/lib/api.ts, src/lib/i18n.ts and src/lib/useProfile.ts.
The backend is finished and tested; do NOT touch supabase/ and do NOT write to tables directly, only use the wrappers in src/lib/api.ts.
I own only src/app/passenger/* and src/app/trip/[token]/*. Work in small steps following the build order in tasks/START-HUNAIN.md. After each step: run npm run lint and npm run build, fix errors, and tell me what to test in the browser at 390px width, logged in as passenger@demo.test.
Mobile-first, all strings through useT() with English and Urdu, Tailwind only. Create a branch feat/hunain-<thing> from develop, commit small, and open PRs into develop. Start with step 1 and 2.
```

## 5. Tips
- Stuck for more than 15 minutes: ask in the group chat, do not rewrite shared files.
- Test with two browsers: you as passenger, Abdullah's screens (or Taha) as conductor, to see the full flow.
- Camera and GPS need HTTPS or localhost. On a phone use the Vercel preview link.
