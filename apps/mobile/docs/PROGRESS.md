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
| 6 — Refine Dashboard/Transactions/Wallets/Budgets | ✅ completed | `tsc --noEmit` clean + `expo export --platform web` bundled clean (1.3MB bundle, 863 modules, no errors). Not interactively tested (no browser/simulator available in this environment). |
| 7 — Logo integration | ✅ completed | Mobile: `tsc --noEmit` clean; `expo export --platform web` bundles clean (web export doesn't apply native config plugins, so this doesn't exercise splash); `expo config --type introspect` confirms the `expo-splash-screen` plugin resolves with no errors (image/imageWidth/resizeMode/backgroundColor as configured). Web: `npm run build` succeeds. Not interactively tested (no browser/simulator available in this environment) — native splash cold-start and wordmark placement unconfirmed visually. |

## Cross-cutting notes for future phases

- **Interactive verify-and-fix pass completed** (post-Phase 7) via Playwright
  against `npx expo start --web` — see "Interactive verify-and-fix pass" section
  below. Prior to this, no phase had been interactively tested; every
  "matches `*_ss.png`" acceptance box had been satisfied by code review only.
  If a future phase needs further interactive checks and the environment can run
  `npx expo start --web` (or a simulator), prefer that for verification and say so
  in this file. If it can't, `tsc --noEmit` + `expo export --platform web` (bundle
  smoke test) is the floor — do both, and state the limitation explicitly rather
  than silently checking boxes.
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

## Phase 6 notes

- Lifted the old hardcoded `MONTHLY`/`TEMPORARY` arrays out of `budgets.tsx`
  into `store.tsx` as `Budget`/`BudgetKind` + `SEED_BUDGETS` (b1-b6) with
  `addBudget`/`updateBudget`/`deleteBudget` mutators (same pattern as
  investments), included in `resetAllData()`. `categoryId` was mapped 1:1 to
  existing categories whose emoji already matched: b1 Food & Drink → c1, b2
  Bills → c4, b3 Transport → c2, b4 Entertainment → c5; b5 (Cox's Bazar Trip)
  and b6 (Eid Gifts) are temporary budgets with `categoryId: null`. `spent`
  remains a stored mock field, not derived from transactions.
- Dashboard (`index.tsx`) gained a "Budget pulse" section (2-col grid of
  `BudgetPulseCard`s, monthly budgets only) between the heatmap and the
  spending donut.
- `budgets.tsx` was reworked to read from `store.budgets`: `MonthlyBudgetCard`
  now shows a small SVG circular progress ring (same R/C/strokeDasharray/
  rotate(-90) pattern as the dashboard donut, clamped to 100% so over-budget
  doesn't overflow the ring, turns red when over) plus a category tag and
  linear bar; `TemporaryBudgetCard` shows the date range and remaining/cap.
  Added `BudgetFormModal` (add/edit, mirrors `InvestmentFormModal`'s
  key/lastKey reset pattern) and a delete-confirmation modal, plus a "+ New
  budget" pill button. All `daysLeft`/`resetLabel`/`monthLabel` values are
  computed from real `today()`/`new Date()`, not hardcoded screenshot dates
  (the seeded `startDate`/`endDate` on b5/b6 are mock seed data, per plan).
- `transactions.tsx` was flattened into a single `cardOuter`/`cardInner` list
  per `trnx_ss.png` (no more per-date grouping/subtotals), with an
  "`<N>` entries" subtitle, and each row now shows a category badge pill plus
  the account name alongside the existing date/time column.
- Confirmed `AddTransactionSheet` is create-only (no edit-mode prop), so the
  transactions row's edit pencil remains a pre-existing no-op — not a Phase 6
  regression, and out of scope to wire up.
- `wallets.tsx` changes are cosmetic only: "+ Add account" / "+ Add liability"
  button labels and an `accType` pill/tag style. `store.tsx`'s `accounts` has
  no setter and no mutators were added — no account CRUD in this phase.

## Phase 7 notes

- Logo source: `Screen/PhoneUI_SS/uploads/logo_Gpt.png` (1774×887, opaque white
  background, no alpha). Copied as-is to `apps/mobile/assets/logo_Gpt.png` and
  `apps/web/public/logo_Gpt.png` — no image-processing tooling available, so no
  cropped/resized variants were generated.
- **Mobile splash**: confirmed against the fetched Expo SDK 56 docs that there is
  no top-level `splash` key (that only exists under `web.splash`, which doesn't
  render a native splash). Native splash is configured via the `expo-splash-screen`
  config plugin. Installed `expo-splash-screen@~56.0.10` (`npx expo install` choked
  on a CLI bug in `applyPlugins.js`, but it did add the package.json entry; ran
  plain `npm install` from the repo root afterwards to materialize it — it hoisted
  into the workspace root `node_modules` per the npm-workspaces setup). Added a
  plugin block to `apps/mobile/app.json`: `image: ./assets/logo_Gpt.png`,
  `imageWidth: 280`, `resizeMode: contain`, `backgroundColor: #FFFFFF` (matches the
  logo's white background so there's no visible box/seam).
- **Web wordmark**: replaced text-only "Tally" branding with `next/image`
  `<Image src="/logo_Gpt.png">`:
  - `Sidebar.tsx`: the `.sb-brand-mark` "T" square + `.sb-brand-name` "Tally" text
    were replaced by the logo image (rendered at 28px height), keeping the
    `.sb-brand-sub` "— v1.0" label.
  - `Topbar.tsx`: the "Tally" breadcrumb link text was replaced by the logo image
    (rendered at 16px height), same `Link href="/dashboard"` and breadcrumb
    structure.
  - `(auth)/layout.tsx`: the 40×40 "T" mark + `<h1>Tally</h1>` were replaced by the
    logo image (rendered at 220px width); the existing "Personal finance, offline
    first" subtitle paragraph was kept (distinct message from the logo's baked-in
    "YOUR FINANCES, CLEARLY" tagline, so not a duplicate).
  - `app/layout.tsx`'s "Tally — Finance" is only `<title>` metadata (not a visible
    wordmark) — left as text, per scope.
  - `EnsoIcon`/`MountainIcon` (`apps/mobile/components/icons/`) are unchanged, per
    Out of scope.
- **Verification**: `npx tsc --noEmit` (mobile) clean; `npx expo export --platform
  web` bundles successfully (note: web export does not apply native config plugins,
  so this does not exercise the splash config); `npx expo config --type introspect`
  confirms the `expo-splash-screen` plugin entry resolves with the configured
  `image`/`imageWidth`/`resizeMode`/`backgroundColor`, no plugin resolution errors.
  `npm run build` (web) compiles and prerenders all 17 routes
  successfully with the new `<Image>` usages. `npm run lint` (web) reports 13
  pre-existing errors / 4 warnings, all in `TransactionForm.tsx` and
  `lib/sync/engine.ts` (`react-hooks/set-state-in-effect`,
  `@typescript-eslint/no-unused-vars`) — unrelated to this phase (not touched here,
  part of the in-progress `tally/ → apps/web` reorg) and pre-existing before these
  changes; the files edited in this phase have zero lint findings.
  `apps/mobile` has no `lint` script (pre-existing, same as prior phases).
- **Not interactively verified** — no browser/simulator available in this
  environment: splash cold-start image on mobile, and wordmark placement/sizing
  on web Sidebar/Topbar/auth pages at mobile and desktop widths. The acceptance
  boxes for those checks in `phase-7.md` are left unchecked.

## Interactive verify-and-fix pass (post-Phase 7)

Ran `npx expo start --web` and drove the app with Playwright/Chromium at a
390×844 viewport, screenshotting every route and exercising key interactive
flows, comparing against `Screen/PhoneUI_SS/uploads/Screen/*.png`.

- **Screens checked, no visual regressions found**: Dashboard, Transactions,
  Wallets, Budgets, Calendar, Categories, Debts, Investments, Groups (list +
  detail), Settings.
- **Interactive flows checked, all working**: Activity Review modal (unified
  tx/investment/debt-event list), Search modal with live filtering, Calendar
  day-tap (highlights the day + filters that day's transactions), dark-mode
  toggle (cosmetic Light/Dark switch), New Budget modal
  (Name/Emoji/Kind/Category/Limit/Spent/Rollover form).
- **Bug found and fixed**: in `AddTransactionSheet.tsx`, the date/time
  `PickerModal`'s item press handler called both `onSelect(item)` and
  `onClose()` synchronously; `onClose`'s `setPicker(null)` always won over
  `onSelect`'s `setPicker('next')`, so picking a day closed the whole modal
  instead of advancing day→month→year (same for hour→minute→AM/PM). Fixed by
  having only `onSelect` drive `setPicker`, with the terminal pickers (year,
  AM/PM) self-closing. Committed as `8de8c47`.
- **Final regression (create → ripple → delete → revert)**: verified end to
  end. Creating a transaction correctly updates Dashboard (Spending, Net Flow,
  Recent activity), Transactions list (entry count + new row), and Calendar
  (Expenses total, entry count, day detail). Deleting it reverts all three
  exactly to their prior values.
- **Known gap surfaced (not a regression from this pass)**: Wallets account
  balances and Net Worth do **not** change when a transaction is created or
  deleted — `store.tsx` has no account-balance mutator, so `accounts` stays
  static seed data. Likewise Budget `spent` values don't move (Phase 6 already
  documented `spent` as a static mock). Whether to wire real balance/budget
  derivation is a scope decision for the next phase, not addressed here.
- Verification artifacts (Playwright scripts, screenshots) were temporary and
  removed after this pass; not committed.
