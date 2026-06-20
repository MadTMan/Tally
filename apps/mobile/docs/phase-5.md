# Phase 5 — Groups

**Status: pending (not started).**

See `PLAN.md` for the global Decisions and architecture facts, especially
Decision 3 (Groups is **list + read-only detail with mock balances** — no
invite/settle/edit flows on mobile).

## Prerequisites

- `apps/mobile/app/groups/index.tsx` (68 lines) and `apps/mobile/app/groups/[id].tsx`
  (61 lines) already exist from Phase 1 and are **functional, not placeholders**:
  - `index.tsx` lists `store.groups` (name, member count, purpose, group-level
    `balance` colored green/red) and navigates to `/groups/[id]`.
  - `[id].tsx` shows the group name and a bare members list (names only, no
    balances, no transactions).
- Current `store.tsx` shapes (as of this writing):
  - `GroupMember { id: string; name: string }` — **no per-member balance field**.
  - `Group { id, name, purpose, members: GroupMember[], balance: number }` — only a
    group-level `balance`, no per-member breakdown.
  - `SEED_TRANSACTIONS`: all entries have `groupId: null` — no transaction is
    currently associated with a group.
- Web reference (read-only structure inspiration, **do not port the edit/invite/
  settle UI** — it's ~1100 lines and out of scope per Decision 3):
  `apps/web/src/app/(app)/groups/[id]/page.tsx`,
  `apps/web/src/app/(app)/groups/page.tsx`,
  `apps/web/src/types/db.ts` (`Group`, `GroupMember`-equivalent shapes).

## Scope

- Extend `store.tsx` types/seed data (additive, keep existing mutators working):
  - Add a mock per-member balance, e.g. `GroupMember { id, name, balance: number }`,
    seeded so each group's member balances are consistent with the group's overall
    `balance` (the web model treats group balance as "your net position in the
    group" — pick a simple split for seed data, document the convention briefly in
    a comment).
  - Add a handful of `SEED_TRANSACTIONS` entries with non-null `groupId` (matching
    `g1`/`g2`) so the detail screen's "recent group transactions" section has real
    data to show, OR filter `transactions` by `groupId` as-is if you add enough seed
    rows — either way, the detail screen must show *something* non-empty for both
    seed groups.
- `apps/mobile/app/groups/index.tsx`: keep existing list behavior; verify it still
  matches the card-list pattern used elsewhere (cardOuter/cardInner/row/rowBorder).
  No screenshot exists for Groups — match the structure/spirit of
  `apps/web/src/app/(app)/groups/page.tsx`'s list (name, members, balance).
- `apps/mobile/app/groups/[id].tsx`: flesh out beyond the bare members list:
  - Members list with **per-member balance** (colored green/red like other
    screens), mirroring the structure (not the editing features) of
    `apps/web/src/app/(app)/groups/[id]/page.tsx`.
  - "Recent transactions" section: `transactions` filtered by `groupId === id`,
    rendered with the existing `TxnRow`-style pattern from
    `app/(tabs)/transactions.tsx` / `app/(tabs)/index.tsx`.
  - Explicitly **no** edit/invite/settle controls, buttons, or forms.

## Acceptance criteria

- [ ] Groups list screen shows all groups with name, member count/purpose, and
      balance (existing behavior — verify still correct after any type changes).
- [ ] Tapping a group opens its detail screen with a members list showing
      per-member balances and a recent-transactions section.
- [ ] No edit/invite/settle controls are present on mobile (read-only, per
      Decision 3).
- [ ] `npx tsc --noEmit` clean — verify no other screen broke from the
      `Group`/`GroupMember`/`SEED_TRANSACTIONS` type changes (search for all usages
      of `group.balance`, `member.id`/`member.name`, and `Transaction.groupId`
      before changing their shapes).

## Test to run

```
cd apps/mobile
npx tsc --noEmit
npx expo export --platform web --output-dir <tmp-dir>   # bundle smoke test
```

If a browser/simulator is available, run `npx expo start --web` and click through:
More → Groups → tap each of the 2 seed groups → verify members + balances +
transactions render, back button returns to Groups list, back again returns to
More. If interactive testing isn't possible, say so explicitly in `PROGRESS.md`
rather than marking those boxes checked.

## After this phase

Update `PROGRESS.md` and `PLAN.md`'s phase index row for Phase 5. Commit. Then
start a new chat for Phase 6 using the handoff prompt in `PROGRESS.md`.
