# Phase 3 — Debts + Investments screens

**Status: ✅ completed.** This file is kept for the record and as a reference for
what already exists — a fresh chat should not need to redo it, only verify if
something looks missing.

See `PLAN.md` for the global Decisions and architecture facts.

## Prerequisites

- Phase 1 done: `store.tsx` has `debtCounterparties`, `debtEvents`, `investments`
  state + `addDebtCounterparty`/`addDebtEvent`/`addInvestment`/`updateInvestment`/
  `deleteInvestment` mutators; routes `app/debts.tsx` and `app/investments.tsx`
  exist and are reachable from More.

## Scope

- `apps/mobile/app/debts.tsx`: per `debt_ss.png`
  (repo-root: `Screen/PhoneUI_SS/uploads/Screen/debt_ss.png`) — list of
  `DebtCounterparty` cards with net owed/owing (mono amounts, green/red via
  `eventDelta(type, amount)`: `lend +`, `borrow -`, `repayment_received -`,
  `repayment_made +`, `adjustment +`), each expandable to its `DebtEvent` history
  with running balance; "Settle up" and "Log event" actions append `DebtEvent`s via
  `addDebtEvent`; "+New person" flow via `addDebtCounterparty`.
- `apps/mobile/app/investments.tsx`: per `investments_ss.png`
  (repo-root: `Screen/PhoneUI_SS/uploads/Screen/investments_ss.png`) — Planned/
  Purchased tabs (defaults to **Purchased**), stat cluster (PLANNED total/count,
  INVESTED `<currentYear>` total/count), list of `Investment` cards with
  category/account tags, progress bar for purchased items (`pct =
  currentValue/amount`, green if `currentValue >= amount` else red, delta =
  `currentValue - amount`), add/edit/delete via `addInvestment`/`updateInvestment`/
  `deleteInvestment`.

## Acceptance criteria

- [x] Debts screen lists counterparties with correct net owed/owing amounts
      (green/red), matching `debt_ss.png`.
- [x] Expanding a counterparty shows its `DebtEvent` history in chronological
      order (newest first, with running balance).
- [x] "Settle up" / "Log event" actions create a new `DebtEvent` and update the
      counterparty's net total immediately.
- [x] Investments screen lists each `Investment` with current value, target, and
      progress bar, matching `investments_ss.png`.
- [x] Adding/updating/deleting an investment updates its progress bar and totals.

## Test to run

```
cd apps/mobile
npx tsc --noEmit
npx expo export --platform web --output-dir <tmp-dir>   # bundle smoke test
```

**Verification level actually achieved:** `tsc --noEmit` clean + `expo export
--platform web` bundled cleanly (1.3MB web bundle, 861 modules, no errors). Debt
net-balance math was traced by hand against seed data (nets to ৳12,400 owed,
matching the `more.tsx` subtitle "2 people · ৳12,400 owed to you"). **Not**
interactively tested in a browser/simulator — Settle up / Log event / add / edit /
delete were not click-tested.
