# Phase 4 — Settings + Activity Review / Search modals

**Status: ⏳ next up (not started — implementation has not begun).**

See `PLAN.md` for the global Decisions and architecture facts, especially:
- Decision 1 (dark mode is **cosmetic only** — toggle the existing `darkMode`/
  `toggleDarkMode()` in `store.tsx`, do not attempt to re-skin other screens)
- Decision 4 (`resetAllData()` already exists in `store.tsx` and re-seeds
  transactions/categories/debtCounterparties/debtEvents/investments)
- Decision 5 (modal entry points)

## Prerequisites

- `apps/mobile/app/settings.tsx` exists as a 33-line placeholder (same shape as the
  pre-Phase-3 `debts.tsx`/`investments.tsx` placeholders — back-chevron header +
  "coming soon" text). Replace it fully.
- `apps/mobile/components/modals/` does **not** exist yet — create it.
- `store.tsx` already has everything needed: `darkMode`, `toggleDarkMode()`,
  `resetAllData()`, plus all the data arrays the Activity/Search modals will read
  (`transactions`, `debtEvents`, `investments`, etc.).
- Dead `SearchIcon` buttons to wire up:
  - `app/(tabs)/index.tsx:124` — `<TouchableOpacity style={s.iconBtn}><SearchIcon size={20} color={MUTED} /></TouchableOpacity>`
  - `app/(tabs)/transactions.tsx:55` — same pattern
- Profile-row pattern to reuse for Settings (from `app/(tabs)/more.tsx:56-68`):
  avatar circle with "M" initial, name "Maverick", email
  `maverick.x000@gmail.com`, "Sign out" text button (no-op is fine — no auth
  wired on mobile).

## Scope

- `apps/mobile/app/settings.tsx`: per `settings_ss.png`
  (repo-root: `Screen/PhoneUI_SS/uploads/Screen/settings_ss.png`) —
  - Profile row (reuse `more.tsx` pattern).
  - Preferences list including a dark-mode toggle row bound to
    `darkMode`/`toggleDarkMode()` (cosmetic only, per Decision 1 — say so in a
    one-line comment if it'd otherwise be surprising).
  - "Activity" row that opens `ActivityReviewModal`.
  - "Reset all data" row wired to `resetAllData()`, with a confirm step (modal or
    `Alert`-style confirmation) before calling it.
- `apps/mobile/components/modals/ActivityReviewModal.tsx`: per `activity_ss.png`
  (repo-root: `Screen/PhoneUI_SS/uploads/Screen/activity_ss.png`) — full-screen or
  large `Modal`, listing recent items across `transactions`, `debtEvents`,
  `investments` (sorted by date/recency), opened from the Settings "Activity" row.
- `apps/mobile/components/modals/SearchModal.tsx`: per `search_ss.png`
  (repo-root: `Screen/PhoneUI_SS/uploads/Screen/search_ss.png`) — search input +
  live-filtered transaction list (filter `transactions` by note/category
  name/amount as the user types). Wire both dead `SearchIcon` buttons listed above
  to open this modal.

## Acceptance criteria

- [ ] Settings screen layout matches `settings_ss.png` (profile row, preferences
      list, dark-mode toggle, Activity row, Reset row).
- [ ] Dark-mode toggle flips `store.darkMode` and persists across navigation within
      the app session; confirm no other screen visually changes as a result
      (cosmetic-only, per Decision 1).
- [ ] "Activity" row opens `ActivityReviewModal`, matching `activity_ss.png`,
      listing recent transaction/debt/investment changes.
- [ ] `SearchModal` opens from the Dashboard search icon
      (`app/(tabs)/index.tsx:124`) and the Transactions search icon
      (`app/(tabs)/transactions.tsx:55`), matching `search_ss.png`.
- [ ] Typing in `SearchModal` live-filters transactions by note/category/amount.
- [ ] "Reset all data": after confirming, `transactions`, `categories`,
      `debtCounterparties`, `debtEvents`, `investments` all return to their
      `SEED_*` values, and every screen reflects the reset without restarting the
      app.

## Test to run

```
cd apps/mobile
npx tsc --noEmit
npx expo export --platform web --output-dir <tmp-dir>   # bundle smoke test
```

If a browser/simulator is available in the environment, additionally run
`npx expo start --web` and click through: Settings → toggle dark mode → open
Activity → close → open Search from Dashboard and from Transactions → type a query
→ Reset all data → confirm → verify lists return to seed state. If interactive
testing isn't possible, say so explicitly in `PROGRESS.md` rather than marking
those boxes checked.

## After this phase

Update `PROGRESS.md`: mark Phase 4 status, note verification level achieved
(tsc/export vs. interactive), then update `PLAN.md`'s phase index row for Phase 4.
Commit with a message describing the Settings screen + both modals. Then start a
new chat for Phase 5 using the handoff prompt in `PROGRESS.md`.
