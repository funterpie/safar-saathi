# Taha: Backend, Infra, Integration (heaviest load; teammates on free accounts)

## Sprint 0 (8-9 PM): unblock everyone FIRST
- [ ] Create Supabase project (new, in your org: 1 free slot; do NOT restore lms.alphaorbit)
- [ ] Push `safar-saathi` to GitHub, add Hunain + Abdullah as collaborators
- [ ] Connect repo to Vercel, add env vars, first deploy of empty app
- [ ] `.env.example` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`; share real keys privately (not in git)
- [ ] Supabase Auth (email+password), `users` row auto-created by trigger, `role` in profile
- [ ] Login page + role redirect: passenger -> /passenger, conductor/driver -> /crew, manager -> /manager
- [ ] Create 4 demo accounts: passenger, conductor, driver, manager

## Sprint 1 (9 PM-12 AM): database + points
- [ ] Migration: all tables in 00-overview.md, RLS on every table
- [ ] RPCs `top_up_points`, `board_trip` (idempotent, fare rule, atomic with rider_count++), `end_trip`
- [ ] `src/lib/api.ts` typed wrappers + `src/lib/supabase/types.ts` (generate types)
- [ ] Seed script: 1 route (6-8 stops in Karachi), 3 buses, stop planned times, 5 passengers with points

## Sprint 2 (12-2 AM)
- [ ] RPCs `add_cash_rider`, `remove_rider`, `mark_bus_full`, `update_bus_stop`, `send_next_bus`, `report_problem`
- [ ] Trigger: rider_count >= 90% capacity creates ONE open dispatch_alert (no duplicates)
- [ ] Enable Realtime on `buses`, `dispatch_alerts`, `problems`, `trips`

## Sprint 3 (2-4 AM)
- [ ] RPCs `update_location`, `update_trip_location`, `get_trip_public` (anon-safe, only returns bus number + location + times, never user info; blocked once trip ended)
- [ ] Share token = random 24+ chars

## Sprint 4 (4-6 AM)
- [ ] Gemini Urdu voice problem report: `/api/problem-voice` route takes audio, Gemini returns `{tag, text}`; hook to Abdullah's report button (only after core flow works)
- [ ] Agent role v2 (transfer points) only if everything passes
- [ ] End-to-end test of the demo script on a real phone

## Sprint 5 (6-8 AM)
- [ ] Feature freeze, final seed data, production deploy check
- [ ] Pitch deck + backup demo video (screen record the demo script)
- [ ] Security check: anon cannot read users/points; client cannot write points

## Also
- Review teammates' PRs, keep `main` green.
- Ask organisers in writing that bus project is OK (approved already, note who said yes).

---
## v1.1 additions
- [ ] Sprint 1: run `supabase/migrations/0001_init.sql` + `supabase/seed.sql` (already written, review then apply). Create demo users in Auth, then set roles with the SQL snippet at the bottom of the seed file (roles are never taken from client metadata).
- [ ] Sprint 1: `src/lib/i18n.ts` skeleton (en/ur dictionary, `useT()` hook, `dir="rtl"` for Urdu) and a language toggle component in `src/components/ui/`
- [ ] Sprint 3: `/api/problem-voice` Gemini route also returns road-cut hints (kind + place) when the driver describes one
- [ ] Sprint 4: stretch, Urdu "which bus?" question using route data
- [ ] Verify seed coordinates against a real map; credit Think Transportation in the pitch
- [ ] Pitch: use the updated 3-minute demo script in `docs/FEATURES-v1.1.md`, close on the dig-permit platform slide

---
## Status (24 Dec, late night)
- Supabase project `safar-saathi` (ref `dqgxowqslrsepgberibe`, ap-south-1) is created. `0001_init.sql`, `0002_lock_internal_helpers.sql` and the seed are APPLIED.
- Still to do: create demo users in Auth and set roles (snippet at bottom of `supabase/seed.sql`), Vercel deploy, share keys with teammates privately, end-to-end test of the RPCs with real users.

## Update (24 Dec night)
DONE: Supabase project + migrations 0001-0003 applied, demo users + roles, backend tested end to end, login + role redirect, `api.ts`, `useProfile`, `i18n.ts`, `LanguageToggle`.
NEXT (me + Claude): Vercel deploy, Gemini voice route, then help Hunain/Abdullah where they are behind (take screens off their list in this file when you do).
