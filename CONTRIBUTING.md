# Contributing to Safar Saathi Bus

Team: Taha, Hunain, Abdullah. Read `tasks/00-overview.md` and your own task file first.

## Branch flow

```
feature branch  ->  develop  ->  main
 (your work)      (integration)  (production, auto-deploys to Vercel)
```

| Branch | Purpose | Who pushes |
|---|---|---|
| `main` | Always demo-ready. Vercel production. | Only via PR from `develop` (Taha merges) |
| `develop` | Integration. All features meet here and get tested together. | Only via PR from a feature branch |
| `feat/<name>-<thing>` | One feature or screen. | You |
| `fix/<name>-<thing>` | One bug fix. | You |

Never commit directly to `main` or `develop`.

## Release a feature, step by step

1. Start from fresh `develop`:
   ```bash
   git checkout develop && git pull
   git checkout -b feat/hunain-wallet
   ```
2. Work in small commits. Use this style: `feat: add wallet top-up buttons`, `fix: ...`, `chore: ...`, `docs: ...`
3. Before pushing, sync and check it builds:
   ```bash
   git fetch origin && git merge origin/develop
   npm run lint && npm run build
   ```
4. Push and open a PR **into `develop`** (not main):
   ```bash
   git push -u origin feat/hunain-wallet
   gh pr create --base develop --fill
   ```
5. Another teammate glances at it (a quick look is enough during the hackathon). Squash-merge, delete the branch.
6. Taha periodically tests `develop` on a phone. When the demo flow works, open PR `develop` -> `main`. Merging it deploys production.

## Rules

- Branch names: `feat/<yourname>-<thing>`. Keep one feature per branch, merge it within a few hours so branches stay small.
- Stay in your own folders (see ownership table in `tasks/00-overview.md`). If you must touch someone else's file, tell them first.
- Shared UI goes in `src/components/ui/`. Add files, do not rewrite others'.
- **Points change only through server functions (RPC), never from the client.**
- Never commit secrets. `.env.local` is gitignored. Ask Taha for keys privately; update `.env.example` when you add a variable.
- Database changes: only Taha, as a new file in `supabase/migrations/` (never edit an old migration).
- Hotfix on `main` during the demo: branch `fix/...` from `main`, PR to `main`, then merge `main` back into `develop`.

## Merge conflicts

```bash
git fetch origin
git merge origin/develop     # fix conflicts, then
git add . && git commit
```
If unsure, ask in the group chat before choosing "ours" or "theirs".

## Definition of done (per feature)

- Works on a phone-width screen (390px)
- Has loading, empty and error states
- `npm run lint` and `npm run build` pass
- Matches the "Done when" line in your task file
