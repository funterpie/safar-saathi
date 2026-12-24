# Safar Saathi Bus

![Safar Saathi](public/logo.png)

**Live:** https://safar-sathi.muhammadtahasattar.com  (backup: https://safar-saathi-tahas-projects-7bca5b4c.vercel.app)

CodeStorm Hack Day Karachi, 24-25 Dec 2026. Pay by QR with points, share your trip with family, and help managers send the next bus sooner. Prototype for Peoples Bus Service-style routes. Points are not real money.

## Stack
Next.js (App Router, TypeScript, Tailwind), Supabase (auth, Postgres, realtime), Leaflet maps, Vercel.

## Repo structure
```
safar-saathi/
├── CONTRIBUTING.md        branch flow and rules (read first)
├── docs/                  PRDs (Bus + AlphaSend Lite backup)
├── tasks/                 per-person task lists and server contract
├── supabase/
│   ├── migrations/        SQL schema, RLS, RPC functions (Taha only)
│   └── seed.sql           demo route, buses, passengers
├── public/
└── src/
    ├── app/
    │   ├── (auth)/login/  login + role redirect
    │   ├── passenger/     wallet, QR, trip, history
    │   ├── trip/[token]/  family view, no login
    │   ├── crew/          conductor + driver screen
    │   ├── manager/       dashboard, map, dispatch
    │   └── api/           server routes (Gemini voice)
    ├── components/ui/     shared components
    └── lib/
        ├── supabase/      clients and generated types
        └── api.ts         typed wrappers over the RPC functions
```

## Run locally
```bash
npm install
cp .env.example .env.local   # ask Taha for the keys
npm run dev
```

## Branches
`feat/*` -> `develop` -> `main`. See `CONTRIBUTING.md`.
