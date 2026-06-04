# Tally Finance App

Offline-first personal finance PWA. Stack: **Next.js App Router + TypeScript + Tailwind + shadcn/ui + Dexie 4 (IndexedDB) + Supabase + date-fns + nanoid + sonner**

All app code lives in the **`tally/`** subdirectory. Run every dev command from there.

## Dev commands

```
cd tally
npm run dev      # start dev server
npm run build    # production build
npm run lint     # lint
```

## Key directories

| Path | Purpose |
|------|---------|
| `tally/src/app/(app)/` | Page routes (dashboard, transactions, wallets, calendar, budgets, debts, settings, groups) |
| `tally/src/app/(auth)/` | Auth screens (login, signup, forgot-password) |
| `tally/src/components/` | Shared UI components |
| `tally/src/hooks/` | All `use*` hooks (useTransactions, useBudgets, useWallets, etc.) |
| `tally/src/lib/db/` | Dexie schema (`index.ts`) + default category seeds |
| `tally/src/lib/sync/` | Push/pull/sync engine (last-write-wins, SyncProvider) |
| `tally/src/lib/utils/` | Balance, budget rollover, debt minimization, split-expense helpers |
| `tally/src/types/` | TypeScript types (db.ts, app.ts, index.ts) |
| `tally/src/lib/supabase/` | Supabase client helpers (browser + server) |
| `tally/supabase/migrations/` | SQL schema with RLS |

## Pages status

<!-- PAGES:AUTO-START -->
- **Built & functional:** budgets, calendar, categories, dashboard, debts, groups, settings, transactions, wallets
<!-- PAGES:AUTO-END -->

## Design system

All CSS custom properties and utility classes are in `tally/src/app/globals.css` — this is the single source of truth for design tokens, component classes (`.tbl`, `.bar`, `.cal`, `.toggle`, `.av`, `.ring-wrap`, `.spark`, `.hero-amt`, etc.), and layout utilities. Always match these before adding new styles.

## Next.js gotcha

This Next.js version has breaking changes from common training data. Read `tally/node_modules/next/dist/docs/` before writing new Next.js-specific code. Heed deprecation notices.
