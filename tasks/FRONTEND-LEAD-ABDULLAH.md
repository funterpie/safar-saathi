# Abdullah: Frontend Lead brief (read this first)

You now lead the whole frontend. Taha is finishing backend/infra, then takes over Hunain's screens (Hunain's laptop is down). Hunain helps with testing, pitch and demo video, and can code in the browser with GitHub Codespaces.

## Stack (decided, do not change)
| Layer | Choice |
|---|---|
| Language | **TypeScript** (strict) |
| Framework | **Next.js 16 (App Router) + React 19** |
| Styling | **Tailwind CSS 4** |
| Components | **shadcn/ui** (Radix) + **lucide-react** icons |
| Feedback / motion | **sonner** toasts, **framer-motion** for small animations |
| Maps | **react-leaflet** + CARTO tiles (load with `dynamic(..., { ssr: false })`) |
| Fonts | **Inter** + **Noto Nastaliq Urdu** (or Noto Sans Arabic), switch with the language |
| Data | `src/lib/api.ts` (already built), `useProfile`, `useT`, `onTableChange` |
| Later (only if time) | PWA manifest (installable app feel), Capacitor wrap |

NOT React Native. Reasons: the family link must open in a browser with no install, judges open a URL, and everything built so far is web. TypeScript is already used everywhere.

## Step 1: Design foundation (about 30 min). One PR into `develop`. Do this BEFORE anyone builds screens.
1. `npx shadcn@latest init`, then add: `button card badge tabs dialog sheet input select progress sonner`
2. `npm i lucide-react framer-motion leaflet react-leaflet && npm i -D @types/leaflet`
3. Brand palette in `src/app/globals.css`: primary blue, safe green (empty bus), amber (filling), danger red (full bus, SOS), soft shadows, large rounded corners
4. Fonts with `next/font`, switch to the Urdu font when language is `ur` (RTL is already handled in `src/lib/i18n.ts`)
5. Shared mobile shell in `src/components/ui/`: top bar (title + `LanguageToggle` + sign out) and a bottom navigation component
6. Restyle `src/app/crew/page.tsx` as the reference screen: icons, cards, toasts instead of the green/red box, animated rider bar
7. Merge, then message the group "design foundation is in develop, pull it"
If shadcn's installer fails on this network or version, tell Taha and fall back to a few hand-written styled components. Do not spend more than 45 minutes on setup.

## Step 2: Manager dashboard (`src/app/manager/*`)
Make it look like a control room: live map, bus cards with fill bar and status, red banner "Bus X is 92% full: Send next bus" (`sendNextBus`), SOS trips in red at the top, road-cut pins (`resolveRoadCut`), Complaints tab with harassment on top (`updateComplaint`), driver scorecard (`getDriverScorecard`), late stops, problem feed. Details: `tasks/03-abdullah.md`.

## Step 3: Passenger + family screens
Taha takes these after finishing his own work (details in `tasks/02-hunain.md`). If you finish the manager first, tell Taha and take them yourself. Whoever starts a screen says so in the group chat.

## Rules
Mobile-first at 390px, 44px+ touch targets, loading / empty / error states, every string through `useT()` with English and Urdu, logical Tailwind classes (`ms-`, `me-`, `ps-`, `pe-`) for RTL, never write to tables directly (only `src/lib/api.ts`), no changes to `supabase/`. Git: branch from `develop`, PR into `develop`, `npm run lint && npm run build` first.

## Paste this to your AI as the first message
```
You are helping me (Abdullah, frontend lead) build the frontend of "Safar Saathi Bus", a hackathon project that must be demo-ready in a few hours.
First read CLAUDE.md (or AGENTS.md), tasks/00-overview.md, tasks/FRONTEND-LEAD-ABDULLAH.md, tasks/03-abdullah.md and docs/FEATURES-v1.1.md, then src/lib/api.ts, src/lib/i18n.ts, src/lib/useProfile.ts and src/app/crew/page.tsx.
Stack is fixed: TypeScript, Next.js 16, React 19, Tailwind 4, shadcn/ui, lucide-react, sonner, framer-motion, react-leaflet. Do NOT suggest React Native or other frameworks. The backend is finished and tested: do not touch supabase/ and never write to tables directly, only use src/lib/api.ts.
Do Step 1 (design foundation) first, in a branch feat/abdullah-design-foundation, run npm run lint and npm run build, and tell me what to check in the browser at 390px width. Then Step 2 (manager dashboard). Small commits, PRs into develop.
```
