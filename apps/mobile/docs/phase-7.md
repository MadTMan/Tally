# Phase 7 — Logo integration (web + mobile)

**Status: pending (not started).**

See `PLAN.md` for the global Decisions and architecture facts.

## Prerequisites

- Logo asset (repo-root path): `Screen/PhoneUI_SS/uploads/logo_Gpt.png` — black
  rounded square, brush-serif "T" + script "Tally" wordmark, ink-wash
  mountain/enso mark, tagline "YOUR FINANCES, CLEARLY".
- Mobile splash/icon config currently in `apps/mobile/app.json` — **no `splash` key
  exists yet** (only `icon`, `android.adaptiveIcon`, `web.favicon`). Confirm the
  current Expo SDK 56 splash-screen config shape against
  https://docs.expo.dev/versions/v56.0.0/ before adding one (per `AGENTS.md` —
  Expo config shapes have changed from common training data; likely via the
  `expo-splash-screen` plugin config block, not a top-level `splash` key).
- Current text-only "Tally" branding exists in (at least):
  `apps/web/src/components/layout/Sidebar.tsx`,
  `apps/web/src/components/layout/Topbar.tsx`,
  `apps/web/src/app/(auth)/layout.tsx`,
  `apps/web/src/app/layout.tsx` — check each for exactly how "Tally" is rendered
  before replacing/augmenting with the wordmark image.
- Mobile in-app icons (`EnsoIcon`/`MountainIcon` in
  `apps/mobile/components/icons/`) are **separate SVG components** from the raster
  logo — they stay as-is (see Out of scope below).

## Scope

- **Mobile**: add `logo_Gpt.png` as the splash-screen asset
  (`apps/mobile/assets/`), update `app.json` (or the `expo-splash-screen` plugin
  config, per Expo v56 docs) to use it. Keep `EnsoIcon`/`MountainIcon` for in-app
  headers/decoration — the ink-brush PNG can't be reproduced by those SVG
  components.
- **Web**: add the wordmark image to the app shell (`Sidebar.tsx`/`Topbar.tsx`) and
  auth screens (`apps/web/src/app/(auth)/`), replacing or augmenting the current
  text-only "Tally" branding. Check current branding usage in each file first
  (listed above) — don't duplicate, replace cleanly.

## Out of scope

- Regenerating `icon.png`/adaptive-icon raster assets from the logo (requires
  image-processing tooling beyond editing code).

## Acceptance criteria

- [ ] Cold start shows the new `logo_Gpt.png` splash screen on mobile (verify on at
      least one of iOS/Android/web simulator, or document that this couldn't be
      visually confirmed and why).
- [ ] Web app shell (Sidebar/Topbar) and auth pages (login/signup/forgot-password)
      display the wordmark; no layout breakage at mobile/desktop widths.
- [ ] In-app mobile headers/decoration still use `EnsoIcon`/`MountainIcon`
      (unchanged).
- [ ] `npx tsc --noEmit` (mobile) and `npm run lint` (web, from `apps/web/`) pass.

## Test to run

```
# mobile
cd apps/mobile
npx tsc --noEmit
npx expo export --platform web --output-dir <tmp-dir>

# web
cd apps/web
npm run lint
npm run build
```

If a browser/simulator is available, visually confirm the splash screen (mobile)
and the wordmark placement on web Sidebar/Topbar/auth pages at both mobile and
desktop widths. If interactive/visual testing isn't possible, say so explicitly in
`PROGRESS.md` rather than marking those boxes checked.

## After this phase

Update `PROGRESS.md` and `PLAN.md`'s phase index row for Phase 7 to completed.
Run the **Final regression pass** checklist in `PLAN.md`. Commit.
