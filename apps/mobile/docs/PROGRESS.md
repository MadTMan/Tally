# Progress — Mobile rebuild from new web screenshots + logo integration

Tracks live status for the 7-phase plan in `PLAN.md`. Code + this file +
`phase-N.md` are the source of truth — a fresh chat does not need prior
conversation history.

## How to hand off to the next phase

When a phase is complete (implementation done, its Test to run section executed,
this file updated, changes committed), **open a new chat** and send:

```
Read apps/mobile/docs/phase-N.md + apps/mobile/docs/PROGRESS.md, implement, test, commit, update PROGRESS.md.
```

(replace `N` with the next phase number). Within a phase, if it has independent
screens, that chat can fan out subagents in parallel for the independent pieces.

## Status

| Phase | Status | Verification level |
|---|---|---|
| 1 — Store/nav scaffolding | ✅ completed | `tsc --noEmit` clean + `expo export --platform web` bundled clean. Not interactively tested. |
| 2 — Categories + Calendar | ✅ completed | `tsc --noEmit` clean + `expo export --platform web` bundled clean. Not interactively tested. |
| 3 — Debts + Investments | ✅ completed | `tsc --noEmit` clean + `expo export --platform web` bundled clean (1.3MB bundle, 861 modules, no errors). Debt-balance math hand-traced against seed data. Settle up / Log event / add / edit / delete were **not** click-tested. |
| 4 — Settings + modals | ✅ completed | `tsc --noEmit` clean + `expo export --platform web` bundled clean (1.3MB bundle, no errors). Not interactively tested. |
| 5 — Groups | ✅ completed | `tsc --noEmit` clean + `expo export --platform web` bundled clean (1.3MB bundle, no errors). Not interactively tested (no browser/simulator available in this environment). |
| 6 — Refine Dashboard/Transactions/Wallets/Budgets | pending | not started |
| 7 — Logo integration | pending | not started |

## Cross-cutting notes for future phases

- **No phase so far has been interactively tested in a browser/simulator.**
  Every "matches `*_ss.png`" acceptance box is currently satisfied by code review
  against the screenshot, not a running-app comparison. If the environment running
  a future phase *can* run `npx expo start --web` (or a simulator), prefer that for
  verification and say so in this file. If it can't, `tsc --noEmit` + `expo export
  --platform web` (bundle smoke test) is the floor — do both, and state the
  limitation explicitly rather than silently checking boxes.
- The big `tally/ → apps/web/` repo reorg was in progress (uncommitted) when this
  doc set was created. `Screen/PhoneUI_SS/` (where all screenshots/PRD/logo live)
  is untracked and unaffected by that reorg — paths in `PLAN.md`/`phase-N.md` are
  stable regardless.
- Be surgical with git: `git add` only the files you intentionally changed for your
  phase. Do not `git add -A`/`.` — there may be unrelated in-progress changes in the
  working tree.

## Phase 4 notes

- `ActivityReviewModal` diverges from `activity_ss.png`: the screenshot shows a
  real audit log (CREATE/UPDATE badges, Details/Restore links), which doesn't
  exist in `store.tsx`. Mobile instead shows a unified list of
  `transactions`/`debtEvents`/`investments` sorted by recency, each row tagged
  by type (Transaction / Debt event / Investment), with an "`<N>` entries"
  footer for fidelity to the screenshot's footer line.
- Dark-mode toggle on Settings is a Light/Dark segmented control (matching the
  existing chip pattern) bound to `darkMode`/`toggleDarkMode()` — cosmetic only
  per Decision 1, no other screen re-skins.

## Phase 5 notes

- `GroupMember.balance` was added (additive) and seeded per a documented
  convention in `store.tsx`: `'You'` (u1) balance equals the group's overall
  `balance`, and every group's member balances sum to zero. g1: You +4500,
  Rafiq -2250, Sadia -2250. g2: You -1200, Tanvir +1200.
- Added 4 `SEED_TRANSACTIONS` rows (`t16`-`t19`, 2 per group) with non-null
  `groupId`, reusing existing `accountId`/`categoryId` values.
- `app/groups/[id].tsx` now shows per-member balances (green/red, same convention
  as elsewhere) and a "RECENT TRANSACTIONS" section filtered by `groupId`, using
  the `transactions.tsx` row pattern minus the edit/delete action buttons
  (read-only per Decision 3). `app/groups/index.tsx` needed no changes.
- Not interactively tested — no browser/simulator available in this environment.
  `tsc --noEmit` and `expo export --platform web` are clean.

## Phase 6 starter context (for the next chat)

- Phase 6 (Refine Dashboard/Transactions/Wallets/Budgets) is next. Full detail:
  `apps/mobile/docs/phase-6.md`.
- Key task: lift `MONTHLY`/`TEMPORARY` budget arrays from
  `apps/mobile/app/(tabs)/budgets.tsx:6-16` into `store.tsx` as `budgets:
  Budget[]` so Dashboard's new "Budget pulse" section and the Budgets screen read
  the same data.
