# Phase 1 — Store extensions, navigation scaffolding, shared helpers

**Status: ✅ completed.** This file is kept for the record and as a reference for
what already exists — a fresh chat should not need to redo it, only verify if
something looks missing.

See `PLAN.md` for the global Decisions and architecture facts.

## Prerequisites

- None (first phase).

## Scope

- `apps/mobile/lib/format.ts` (new): `fmtAmt`, `fmtDate`, `fmtTime`, `today()`,
  `yesterday()`, `catBgColor`, `heatColor`, `segColor`/`SEG_COLORS`, extracted out
  of `app/(tabs)/index.tsx` and re-imported there.
- `apps/mobile/store.tsx`: add types `DebtEvent`, `DebtCounterparty`, `Investment`
  (simplified vs. `apps/web/src/types/db.ts` — no `SyncMeta`/`user_id`);
  `SEED_DEBT_COUNTERPARTIES`, `SEED_DEBT_EVENTS`, `SEED_INVESTMENTS` +
  `debtCounterparties`/`debtEvents`/`investments` state and
  `addDebtCounterparty`/`addDebtEvent`/`addInvestment`/`updateInvestment` mutators;
  `addCategory`/`updateCategory`/`deleteCategory` mutators; `darkMode: boolean` +
  `toggleDarkMode()`; `resetAllData()`.
- New route files (siblings of `(tabs)`, registered in `app/_layout.tsx`):
  `app/calendar.tsx`, `categories.tsx`, `debts.tsx`, `investments.tsx`,
  `settings.tsx`, `groups/index.tsx`, `groups/[id].tsx`. Each keeps
  `headerShown: false` and builds its own in-JSX header with a back-chevron calling
  `router.back()`.
- `app/(tabs)/more.tsx`: wire each row's `onPress` to `router.push(...)` for the
  matching new route.

## Acceptance criteria

- [x] App boots with no console errors after the `store.tsx` additions.
- [x] Each of the 6 More-menu rows (Debts, Investments, Groups, Calendar,
      Categories, Settings) navigates to its screen.
- [x] Each new screen's back control returns to More via `router.back()`.
- [x] `lib/format.ts` extraction: Dashboard (`app/(tabs)/index.tsx`) still renders
      identically (sparkline, heatmap, donut, amounts/dates/times formatted as
      before).

## Test to run

```
cd apps/mobile
npx tsc --noEmit
npx expo export --platform web --output-dir <tmp-dir>   # bundle smoke test
```

**Verification level actually achieved:** `tsc --noEmit` clean + `expo export
--platform web` bundled with no errors. Not interactively tested in a browser/
simulator — visual/navigation checkboxes above are based on code review, not a
running app screenshot comparison.
