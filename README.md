# Tally

Offline-first personal finance app. Track spending, manage budgets, split expenses with groups, and monitor debts — all with local-first data that syncs when you're online.

## Stack

- **Frontend:** Next.js 16 (App Router) + TypeScript + Tailwind CSS + shadcn/ui
- **Database:** Dexie 4 (IndexedDB) for offline-first local storage
- **Backend:** Supabase (auth, Postgres, real-time sync)
- **Utilities:** date-fns, nanoid, sonner, zod, zustand

## Monorepo Structure

```
apps/
  web/          Next.js PWA (primary app)
  mobile/       React Native (Expo) companion app
packages/
  core/         Shared types and utilities
  supabase/     Shared Supabase config
```

## Getting Started

```bash
# Install dependencies from the repo root
npm install

# Run the web app
cd apps/web
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to use the app.

## Environment Variables

Create `apps/web/.env.local` with:

```
NEXT_PUBLIC_SUPABASE_URL=<your-supabase-project-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

## Deploy to Vercel

1. Import the repo on [vercel.com](https://vercel.com)
2. Set **Root Directory** to `apps/web`
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Environment Variables
4. Deploy

## Features

- Dashboard with spending overview and quick stats
- Transaction tracking with category tagging
- Multiple wallets and accounts
- Monthly budgets with rollover support
- Debt tracking and group expense splitting
- Calendar view for transaction history
- Full offline support — works without internet
- Cloud sync via Supabase when online
