This repository holds the InvestiQ student app. The waitlist website is a separate repository.

- The public waitlist site (investiq.study) lives in its own repo, `MACEAZY/investiq-Website`, and is not in this repository. Change it there, through its pull request and preview flow.
- `mobile/` — the Expo student app for iOS, Android and web. Read `mobile/AGENTS.md` before touching it.

## Branches and release rule (required)

There are exactly two branches, and each has one fixed link (the Expo app's web build, project `investiq-app` on Vercel):

| Branch | Site |
| --- | --- |
| `main` | **Live app:** https://investiq-app-xi.vercel.app |
| `test` | **Test app:** https://investiq-app-test.vercel.app |

1. Every change goes straight to `test`. Commit and push to `test` directly; no pull request and no approval needed. Post the test link when done.
2. Never push to `main`, and never merge anything yourself.
3. When Israel says **"merge"**, open one pull request from `test` into `main` and give him the link. Israel merges it.
4. Don't create other branches. Delete any temporary branch once its work is on `test`.
5. To try the test version in Expo Go: `git checkout test && git pull`, then from `mobile/` run `npm install` and `npx expo start -c`.

Both branches use the same Supabase project (see `docs/BACKEND.md`), so test accounts and test money land in the same database. Clean them up before launch.

## PM sync (required on every change, in either folder)

The product manager follows this project through `docs/`:

- **Before starting any task:** read `docs/PM_DECISIONS.md` and act on items with `Status: New`. Set each to `Done` or `Question` with a one-line note.
- **With every change you push:** add a dated entry at the top of the Log in `docs/PM_UPDATES.md`, in the same commit. Say what changed, which project and screens it affects, and any decision it raises.

Wallet rules for the app are in `docs/WALLET.md`.
