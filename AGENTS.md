# Safar Saathi Bus: instructions for AI coding assistants

Hackathon project (CodeStorm Hack Day Karachi, 24-25 Dec 2026). Mobile web app: passengers pay with points by QR, share trips with family, managers dispatch buses. Team: Taha, Hunain, Abdullah. Time is short: ship working, simple, good-looking screens. Do not over-engineer.

## Stack
Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 4 + Supabase (auth, Postgres, realtime). Leaflet for maps. Deployed on Vercel. NO Python, NO separate backend: server logic is Postgres functions in Supabase plus Next.js API routes.
Next.js 16 has breaking changes versus older versions: if unsure about an API, read `node_modules/next/dist/docs/` or the existing code before guessing.

## Commands
`npm install` · `npm run dev` · `npm run lint` · `npm run build` (must pass before every PR)

## Read first
1. `tasks/00-overview.md` (contract, rules, folder ownership)  2. your own `tasks/0X-*.md`  3. `docs/FEATURES-v1.1.md`  4. `CONTRIBUTING.md`

## Rules you must follow
- **Only edit files in the owner's folders** (table in `tasks/00-overview.md`). Shared UI: add new files in `src/components/ui/`, never rewrite others'.
- **Backend is DONE and tested. Do not change `supabase/`** and do not write SQL. If something is missing, tell the user to ask Taha.
- **Never update points, roles, riders or trips with `.from(...).update()/insert()`**. All writes go through the typed wrappers in `src/lib/api.ts` (they call Postgres functions). Reads can use `supabase.from(...).select()` (security rules protect data).
- Current user: on role screens use `useRequireRole([...roles])` from `src/lib/useProfile.ts` (it handles login/role redirects safely); `useProfile()` elsewhere. **NEVER call `router.replace/push` while rendering** (causes an infinite redirect loop): only inside effects or event handlers. Realtime: `onTableChange("buses", refetch)` from `src/lib/api.ts`.
- **Every visible string goes through `useT()`** from `src/lib/i18n.ts`. Add English AND Urdu entries to the dictionary (only in your own section, to avoid conflicts). Urdu is RTL: use logical Tailwind classes (`ms-`, `me-`, `ps-`, `pe-`, `text-start`) instead of left/right.
- Mobile first: design for 390px wide, big touch targets (min 44px), clear loading / empty / error states.
- Each page is a client component (`"use client"`). Leaflet maps must be loaded with `dynamic(() => import(...), { ssr: false })`.
- Placeholder pages `src/app/passenger/page.tsx`, `src/app/crew/page.tsx`, `src/app/manager/page.tsx` exist so login works: **replace their content, keep the path**. Sub-pages go in subfolders.
- Never commit `.env.local` or any secret. Never print keys in code.
- Do not add heavy dependencies. Allowed when needed: `qrcode.react`, `@yudiel/react-qr-scanner`, `leaflet`, `react-leaflet`, `@types/leaflet`.
- Keep the demo flow in mind: top up, board by QR, family link, bus full, dispatch, SOS, complaint.

## Git (see CONTRIBUTING.md)
Branch from `develop`: `git checkout develop && git pull && git checkout -b feat/<yourname>-<thing>`. Small commits. When a piece works: `npm run lint && npm run build`, push, `gh pr create --base develop --fill`, then ask a teammate to merge. Never commit to `main` or `develop` directly.

## Demo accounts (password is in the team chat)
passenger@demo.test (female), passenger2@demo.test, conductor@demo.test, driver@demo.test, manager@demo.test. Buses PBS-1001 and GL-2001 have capacity 10 (the 90% alert fires after 9 riders). Routes: R10 and GL.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
