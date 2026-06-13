# Phase 6 — Refine Dashboard, Transactions, Wallets, Budgets

**Status: pending (not started).**

See `PLAN.md` for the global Decisions and architecture facts.

## Prerequisites

- Phases 1-5 done (Settings/modals/Groups exist and work — Phase 6 adds a
  Dashboard "Budget pulse" section that links conceptually to budgets, and touches
  the same `(tabs)` screens those phases may have referenced).
- Current budget data lives **only** in `apps/mobile/app/(tabs)/budgets.tsx:6-16`
  as local `MONTHLY`/`TEMPORARY` arrays (not in `store.tsx`). Each entry:
  `{ emoji, name, spent, limit, rollover }`. This must be lifted into `store.tsx`
  as new state (e.g. `budgets: Budget[]`) so Dashboard and Budgets read the same
  data.
- Screenshots (repo-root paths):
  - Dashboard: `Screen/PhoneUI_SS/uploads/Screen/dash_ss1.png`,
    `Screen/PhoneUI_SS/uploads/Screen/dash_ss2.png` (the "Budget pulse" section is
    in `dash_ss2.png`)
  - Transactions: `Screen/PhoneUI_SS/uploads/Screen/trnx_ss.png`
  - Wallets: `Screen/PhoneUI_SS/uploads/Screen/acc_ss.png`
  - Budgets: `Screen/PhoneUI_SS/uploads/Screen/budget_ss.png`

## Scope

- `store.tsx`: add a `Budget` type (`{ id, emoji, name, spent, limit, rollover,
  kind: 'monthly' | 'temporary' }` or similar — match what `dash_ss2.png` and
  `budget_ss.png` actually need) and `budgets: Budget[]` state seeded from the
  current `MONTHLY`/`TEMPORARY` arrays. Add `updateBudget`/`addBudget` mutators if
  the budget screen needs to edit them (check `budget_ss.png` for edit affordances
  before adding mutators you won't use).
- `apps/mobile/app/(tabs)/index.tsx` (Dashboard): add a "Budget pulse" section per
  `dash_ss2.png`, reading from `store.budgets`.
- `apps/mobile/app/(tabs)/transactions.tsx`: align filters/grouping/row layout with
  `trnx_ss.png`. Preserve existing add/edit/delete transaction flows.
- `apps/mobile/app/(tabs)/wallets.tsx`: align with `acc_ss.png`. Preserve account
  balances summing correctly into the Dashboard net-worth hero.
- `apps/mobile/app/(tabs)/budgets.tsx`: align with `budget_ss.png`, switch from
  local `MONTHLY`/`TEMPORARY` to `store.budgets`.

## Acceptance criteria

- [ ] Dashboard "Budget pulse" section appears per `dash_ss2.png` and shows live
      data from `store.budgets`.
- [ ] Budgets screen reads from `store.budgets` (same lifted data as Dashboard) and
      matches `budget_ss.png`; editing a budget on this screen updates the
      Dashboard pulse too (if edit is in scope per the screenshot).
- [ ] Transactions screen filters/grouping/row layout match `trnx_ss.png`; existing
      add/edit/delete transaction flows still work.
- [ ] Wallets screen matches `acc_ss.png`; account balances still sum correctly
      into the Dashboard net-worth hero.
- [ ] `npx tsc --noEmit` clean.

## Test to run

```
cd apps/mobile
npx tsc --noEmit
npx expo export --platform web --output-dir <tmp-dir>   # bundle smoke test
```

If a browser/simulator is available, run `npx expo start --web` and click through
all 4 refined tabs, plus create/edit/delete a transaction and confirm it ripples
into Dashboard stats, Wallets balances, and the Budget pulse. If interactive
testing isn't possible, say so explicitly in `PROGRESS.md` rather than marking
those boxes checked.

## After this phase

Update `PROGRESS.md` and `PLAN.md`'s phase index row for Phase 6. Commit. Then
start a new chat for Phase 7 using the handoff prompt in `PROGRESS.md`.
