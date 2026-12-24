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
