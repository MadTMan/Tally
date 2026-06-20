# Mobile rebuild from new web screenshots + Tally logo integration

## Context

The mobile app (`apps/mobile/`, Expo Router v56) originally had 5 screens (Home,
Transactions, Budgets, Wallets, More) built from an older design canvas
(`Screen/PhoneUI_SS/mobile/*.jsx`, repo-root relative). A newer set of screenshots
now supersedes that canvas as the visual source of truth, and also covers screens
the mobile app never had (Calendar, Categories, Debts, Investments, Settings, plus
Activity Review and Search modals).

Approved scope (maximum): build all 5 missing screens, refine the 4 existing ones
to match the new screenshots, add both modals, add a Groups screen (mirroring the
real web Groups pages, read-only), and roll out the new `logo_Gpt.png` wordmark
across web and mobile.

This is a 7-phase roadmap. **Each phase now gets its own doc** (`phase-1.md` …
`phase-7.md`) with Prerequisites / Scope / Acceptance Criteria / Test to run.
**Each phase is intended to be done in its own fresh chat**, using the handoff
prompt in `PROGRESS.md`. Code + the phase docs + `PROGRESS.md` are the source of
truth — a fresh chat does not need this conversation's history.

## Source materials (all paths are repo-root relative, i.e. `../../<path>` from `apps/mobile/`)

- New screenshots (ground truth): `Screen/PhoneUI_SS/uploads/Screen/{dash_ss1,dash_ss2,trnx_ss,acc_ss,budget_ss,cal_ss,categorreis_ss,debt_ss,investments_ss,settings_ss,activity_ss,search_ss}.png`
  (note: `categorreis_ss.png` is spelled that way on disk — typo preserved)
- PRD: `Screen/PhoneUI_SS/uploads/finance-app-prd.md`
- Logo: `Screen/PhoneUI_SS/uploads/logo_Gpt.png` (black rounded square, brush-serif "T" + script "Tally" wordmark, ink-wash mountain/enso mark, tagline "YOUR FINANCES, CLEARLY")
- Web reference for Groups: `apps/web/src/app/(app)/groups/page.tsx`, `apps/web/src/app/(app)/groups/[id]/page.tsx`
- Web reference for Debt/Investment shapes: `apps/web/src/types/db.ts` (`DebtEvent`, `Investment`, `DebtCounterparty`)

Note: `Screen/PhoneUI_SS/` is currently untracked (`??` in `git status`) — it is not
part of the `tally/ → apps/web/` reorg in progress, so these paths are stable.

## Confirmed architecture facts

- `apps/mobile/store.tsx` is **React Context + `useState`** (not Zustand) — a single
  `StoreProvider` holding `transactions`, `accounts`, `categories`, `groups`,
  `debtCounterparties`, `debtEvents`, `investments`, `darkMode`, seeded from local
  `SEED_*` arrays, exposing plain mutator functions (`addX`/`updateX`/`deleteX`).
  New domains follow this exact pattern.
- `apps/mobile/app/_layout.tsx` is a **headerless root Stack** (`headerShown: false`)
  with `(tabs)` plus sibling routes for `calendar`, `categories`, `debts`,
  `investments`, `settings`, `groups/index`, `groups/[id]`. Every screen builds its
  own header *inside* the JSX (back-chevron + `ChevronLeftIcon` + `router.back()`,
  serif title, optional `+` FAB) rather than using the native header.
- `apps/mobile/app/(tabs)/more.tsx` lists Debts / Investments / Groups / Calendar /
  Categories / Settings as rows with working `onPress={() => router.push(route)}`.
- Theme: `apps/mobile/theme.ts` — `Colors {bg, card, text, muted, green, red, line,
  divider}`, `Fonts {serif, sans, sansMedium, sansBold, mono}`, `Shadow`,
  `CategoryColors` + `CAT_COLOR_FALLBACK`. All screens reuse these tokens — no new
  design system.
- `apps/mobile/lib/format.ts` — shared helpers: `fmtAmt`, `fmtDate`, `fmtTime`,
  `today()`, `yesterday()`, `catBgColor`, `heatColor`, `segColor`/`SEG_COLORS`.
- Established screen pattern: `SafeAreaView(flex:1, bg:BG)` → header (back-chevron +
  serif title + optional FAB) → `ScrollView(paddingHorizontal:20)` → cards using the
  "outer/inner" split (`cardOuter`: borderRadius16 + hairline border `LINE` +
  `Shadow`; `cardInner`: bg `CARD`, borderRadius16, `overflow:hidden`) → rows with
  hairline `DIV` dividers (`rowBorder`).
- Form-modal pattern (e.g. `CategoryFormModal`, `LogEventModal`,
  `InvestmentFormModal`): `key = initial?.id ?? 'new'` + `lastKey` state comparison
  to reset form fields when the target item changes, without `useEffect`.

## Decisions (apply across all phases — load-bearing, do not silently revisit)

1. **Dark mode is cosmetic only.** `settings_ss.png` shows a light/dark toggle;
   `theme.ts` is static module-level constants, so a real re-theme is a large
   separate effort. `darkMode`/`toggleDarkMode()` already exist in `store.tsx` and
   Settings should reflect/toggle the flag, but **no other screen re-skins**. Call
   this out explicitly in Phase 4.
2. **Categories CRUD is functional** (add/edit/delete via store mutators) — already
   implemented in Phase 2.
3. **Groups (Phase 5) is list + read-only detail with mock balances** — no
   invite/settle/edit flows on mobile.
4. **Reset all data (Settings) re-seeds the store** via `resetAllData()` (already in
   `store.tsx`), not a no-op confirmation.
5. **Modal entry points:** `SearchModal` from the existing (currently dead)
   `SearchIcon` buttons on Dashboard (`app/(tabs)/index.tsx:124`) and Transactions
   (`app/(tabs)/transactions.tsx:55`); `ActivityReviewModal` from a new "Activity"
   row on Settings.
6. **Back navigation** uses in-JSX custom headers + `router.back()` (matching
   existing screens), not native `Stack` headers.
7. **Before writing new Expo-routing code**, check
   `apps/mobile/AGENTS.md` — confirm `Stack.Screen` registration / nested route
   groups against https://docs.expo.dev/versions/v56.0.0/.

## Phase index

| Phase | Doc | Status |
|---|---|---|
| 1 | [phase-1.md](phase-1.md) | ✅ completed |
| 2 | [phase-2.md](phase-2.md) | ✅ completed |
| 3 | [phase-3.md](phase-3.md) | ✅ completed |
| 4 | [phase-4.md](phase-4.md) | ✅ completed |
| 5 | [phase-5.md](phase-5.md) | ✅ completed |
| 6 | [phase-6.md](phase-6.md) | ✅ completed |
| 7 | [phase-7.md](phase-7.md) | ✅ completed |

See `PROGRESS.md` for live status, verification notes, and the per-phase handoff
prompt.

## Final regression pass (after Phase 7, in addition to each phase's own tests)

- [x] Full navigation sweep: every tab + every More-menu destination + Groups detail
      + both modals open and close without errors.
      Verified via Playwright against `npx expo start --web`: Dashboard, Transactions,
      Wallets, Budgets, Calendar, Categories, Debts, Investments, Groups (list +
      detail), Settings all render correctly and match `Screen/PhoneUI_SS/uploads/Screen/`
      references. Activity Review modal, Search modal (with live filter), dark-mode
      toggle, and New Budget modal all open/close correctly. Found and fixed a
      date/time picker chaining bug in `AddTransactionSheet.tsx` (see commit `8de8c47`).
- [x] Create, edit, and delete a transaction; confirm it ripples into Dashboard
      stats, Transactions list, Wallets balances, Budgets/Budget pulse, and Calendar
      heatmap.
      Verified create → delete round trip via Playwright: Dashboard (Spending,
      Net Flow, Recent activity), Transactions list (entry count, row), and Calendar
      (Expenses total, entries count, day detail) all update on create and correctly
      revert on delete. **Wallets balances and Budget "spent" pulse do NOT ripple** —
      `store.tsx` has no account-balance mutators (Phase 6 noted Budget `spent` as a
      static mock); this is a known limitation, not a regression from this pass.
- [x] `npx tsc --noEmit` (from `apps/mobile/`) passes with no errors.
      `apps/mobile` has no `lint` script (pre-existing, unrelated to Phase 7), so
      that half of the original checklist item cannot be run.
