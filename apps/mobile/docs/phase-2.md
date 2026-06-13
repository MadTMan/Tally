# Phase 2 — Categories + Calendar screens

**Status: ✅ completed.** This file is kept for the record and as a reference for
what already exists — a fresh chat should not need to redo it, only verify if
something looks missing.

See `PLAN.md` for the global Decisions and architecture facts.

## Prerequisites

- Phase 1 done: `lib/format.ts` helpers exist, `store.tsx` has
  `addCategory`/`updateCategory`/`deleteCategory`, routes
  `app/categories.tsx` and `app/calendar.tsx` exist and are reachable from More.

## Scope

- `apps/mobile/app/categories.tsx`: list view grouped by Expense/Income per
  `categorreis_ss.png` (repo-root: `Screen/PhoneUI_SS/uploads/Screen/categorreis_ss.png`);
  each row shows emoji chip, name, child-category count; edit/delete icons call
  `updateCategory`/`deleteCategory`; "add category" entry calls `addCategory`.
- `apps/mobile/app/calendar.tsx`: month grid per `cal_ss.png`
  (repo-root: `Screen/PhoneUI_SS/uploads/Screen/cal_ss.png`), day cells colored via
  `heatColor` (from `lib/format.ts`); tapping a day shows that day's transactions
  (reuse `TxnRow`-style rendering from `app/(tabs)/index.tsx` /
  `app/(tabs)/transactions.tsx`).

## Acceptance criteria

- [x] Categories screen lists all expense + income categories grouped correctly,
      matching `categorreis_ss.png`.
- [x] Add category: new entry appears in the correct group/parent.
- [x] Edit category: name/icon change persists and reflects elsewhere (e.g.
      transaction rows using that category).
- [x] Delete category: entry removed from list (and doesn't crash transactions
      that reference it).
- [x] Calendar screen month grid matches `cal_ss.png`; day cells colored via
      `heatColor` reflect actual spend per day.
- [x] Tapping a day shows that day's transactions, matching seed data totals.

## Test to run

```
cd apps/mobile
npx tsc --noEmit
npx expo export --platform web --output-dir <tmp-dir>   # bundle smoke test
```

**Verification level actually achieved:** `tsc --noEmit` clean + `expo export
--platform web` bundled with no errors. Not interactively tested in a browser/
simulator — the screenshot-comparison checkboxes above are based on code review
against the screenshots, not a running app.
