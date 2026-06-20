# Tally Web App

Offline-first personal finance PWA built with Next.js 16, TypeScript, and Tailwind CSS.

## Dev Commands

```bash
npm run dev      # start dev server (http://localhost:3000)
npm run build    # production build
npm run lint     # lint
```

## Project Structure

| Directory | Purpose |
|-----------|---------|
| `src/app/(app)/` | Protected pages — dashboard, transactions, wallets, calendar, budgets, debts, settings, groups |
| `src/app/(auth)/` | Auth screens — login, signup, forgot-password |
| `src/components/` | Shared UI components |
| `src/hooks/` | React hooks (useTransactions, useBudgets, useWallets, etc.) |
| `src/lib/db/` | Dexie IndexedDB schema and default category seeds |
| `src/lib/sync/` | Push/pull sync engine (last-write-wins) |
| `src/lib/utils/` | Balance calculations, budget rollover, debt minimization, split-expense helpers |
| `src/lib/supabase/` | Supabase client helpers (browser + server) |
| `src/types/` | TypeScript type definitions |
| `supabase/migrations/` | SQL schema with Row Level Security |

## Environment Variables

Requires `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.

## Design System

All design tokens and utility classes live in `src/app/globals.css` — the single source of truth for colors, spacing, and component styles.
