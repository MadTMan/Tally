# Web → Mobile Feature Parity Spec

**Purpose:** `apps/web/` (Next.js + Dexie/IndexedDB) is the feature-complete reference
implementation. `apps/mobile/` (Expo Router) is a UI clone driven by a single React
Context store (`apps/mobile/store.tsx`) holding **in-memory arrays** (`SEED_*` data).
Phases 1–7 (see `PLAN.md`/`PROGRESS.md`) got the screens visually matching, but most
screens display **static seed numbers** rather than **values derived from the data**.

This doc is the source of truth for closing that gap, domain by domain:
- the exact **derivation formulas** the web app uses (ground truth = code, not the PRD)
- the **UI/interaction flow** they support
- what mobile currently has vs. is missing
- what to add to `store.tsx` / screens

Everything here is **DB-agnostic**: every formula below is a pure function over
in-memory arrays (`accounts`, `transactions`, `budgets`, …). Web happens to read those
arrays from Dexie via `useLiveQuery`; mobile reads them from `useStore()`. The logic is
identical either way — **all of this can be built and tested in mobile before Supabase
sync exists.** That's the whole point of this doc.

`finance-app-prd.md` (repo root) is the *intent* document and is useful for "why", but
where it and the web code disagree, **the web code wins** — that's what users will
compare mobile against.

---

## 0. Storage vs. Logic — the pattern to replicate

Every web domain follows the same shape:

1. **Stored fields** — raw records (accounts, transactions, budgets, …), each with an
   `initial_balance`/`amount`/etc. that never changes after creation (except via edit).
2. **Derived values** — computed on the fly from stored records: account balances,
   budget "spent", debt balances, net worth, group balances. **Never stored as a
   mutable field that drifts out of sync.**

Mobile's `store.tsx` currently violates this in three places — `Account.balance`,
`Budget.spent`, and `GroupMember.balance` are all **stored mutable fields that the UI
reads directly**, and nothing recomputes them when transactions change. The fix in each
case is the same shape: keep `initial_balance` (or drop the stored field entirely) and
compute the displayed value with a small pure function fed by `transactions` (and, for
groups, `groupExpenses`/`groupExpenseSplits`).

---

## 1. Wallets & Liabilities (Accounts)

### Web data model (`types/db.ts`)
```
Account: { id, name, account_class: 'wallet'|'liability', type, initial_balance,
           currency, is_default, order, archived_at }
```
`account_class` separates **Wallets** (cash/bank/mobile_money/debit_card/other —
balance = what you have) from **Liabilities** (credit_card/loan/other — balance = what
you owe). Same shape, different reporting treatment (§6.1 PRD).

### Derivation — `lib/utils/balance.ts` / `useAccounts.ts: useAccountBalances`
```
balance(account) = account.initial_balance
  + Σ amount   for income tx where tx.account_id == account.id
  − Σ amount   for expense tx where tx.account_id == account.id
  − Σ amount   for transfer tx where tx.account_id == account.id        (source side)
  + Σ amount   for transfer tx where tx.to_account_id == account.id     (dest side)
  // debt_event transactions never touch wallet balances directly
```
Only non-deleted transactions count (`deleted_at === null`).

### Credit card mechanics (§6.1 PRD — implemented via the formula above, no special case)
- Spending on a credit card = an **expense** with the liability account as
  `account_id` → its balance (a debt) increases.
- Paying off the card = a **transfer** from a wallet to the liability `to_account_id`
  → wallet decreases, liability decreases. Not an expense — keeps expense reports clean.

### Net worth (`useNetWorthHistory.ts`, also inlined on Dashboard/Wallets pages)
```
assets      = Σ balance(a) for a in accounts where account_class == 'wallet'
liabilities = Σ |balance(a)| for a in accounts where account_class == 'liability'
netWorth    = assets − liabilities
```
`useNetWorthHistory` recomputes this for each of the last 12 month-end snapshots by
replaying transactions up to `monthEnd` — that's how the Dashboard net-worth trend
chart and `nwDelta` are built.

### Account CRUD (web `useAccounts.ts`)
- `createAccount`, `updateAccount`, `archiveAccount` (soft-hide, keeps history),
  `deleteAccount` (soft-delete, blocked if it has transactions — enforced at the UI
  level by archiving instead). Accounts are reorderable (`order` field) and exactly one
  is `is_default` for new-transaction defaults.

### Mobile current state
- `store.tsx` accounts: `{ id, name, emoji, type, balance, isDefault }` — **no
  `account_class`**; liability-ness is implied only by a negative `balance` number and
  a `type` string ("Credit Card", "Loan").
- `accounts` has **no setter** (`const [accounts] = useState(...)`, store.tsx:183) —
  `balance` is a static seed number, never recomputed.
- `wallets.tsx`: "Add account" / "Add liability" buttons are dead (no `onPress`).
- No archive/reorder/default-account concept.

### Build tasks
1. Split `Account.balance` → `initial_balance` (immutable seed) + add
   `account_class: 'wallet' | 'liability'` field (mobile currently infers this from
   sign/type string — make it explicit so the formula above doesn't need guessing).
2. Add a `computeAccountBalance(account, transactions)` helper (mirrors `balance.ts`)
   and use it everywhere `account.balance` is currently read directly (Wallets,
   Dashboard net worth, AddTransactionSheet account picker balances if shown).
3. Wire transaction create/update/delete to *implicitly* change displayed balances —
   i.e. nothing to "wire" once balances are derived; they just recompute because
   `transactions` changed. This single change fixes the "Known gap" PROGRESS.md
   flagged (Wallets/Net Worth not rippling).
4. Implement transfer transactions properly: mobile's `Transaction.toAccountId` field
   already exists in the type but `addTransaction` doesn't special-case `transfer` —
   once balances are derived from the formula above, transfers work for free as long
   as the transfer tx is recorded with both `accountId` (source) and `toAccountId`
   (dest).
5. Wire "Add account" / "Add liability" buttons to a form + `addAccount` mutator
   (currently missing entirely from store).
6. `is_default` + `order` are lower priority — only needed once an account picker UI
   needs a sensible default/sort.

---

## 2. Transactions

### Web data model
```
Transaction: { id, type: 'expense'|'income'|'transfer'|'debt_event', amount,
  account_id, to_account_id, category_id, note, date, time, group_expense_id,
  budget_id, is_settlement }
```
- `transfer`: does **not** count as income/expense in any report (filtered out of
  budget spend, category breakdowns, monthly income/expense sums).
- `group_expense_id` / `budget_id` / `is_settlement` link a transaction back to a
  group expense, a specific budget override, or mark it as a debt-settlement
  transaction (excluded from "net flow" tinting on Calendar, see §9).
- `debt_event` type exists in the union but in practice debt events are stored in
  `debt_events` (their own table) — lend/borrow/repayments do **not** create
  `type: 'debt_event'` transactions; lending an amount from a wallet just decreases
  that wallet's balance via the formula in §1 (no separate transaction record at all).

### CRUD (`useTransactions.ts`)
- `createTransaction`, `updateTransaction`, `softDeleteTransaction`. Sort order for
  lists: `date desc, time desc, created_at desc`.

### Mobile current state
- Mobile's `Transaction` type already matches the shape closely (`type, amount,
  accountId, toAccountId?, categoryId, groupId, note, date, time`) — missing
  `budgetId` and `isSettlement` (needed once budgets/groups are wired, §4/§7).
- `addTransaction`/`updateTransaction`/`deleteTransaction` exist and are real
  mutators (store.tsx:192-201).
- `AddTransactionSheet` is **create-only** — edit is a dead button on the
  Transactions screen (transactions.tsx:93-94).
- Transfers: the type/field exists but nothing reads `toAccountId` to credit the
  destination account (because account balances aren't derived yet — §1 fixes this
  automatically once `toAccountId` is populated correctly on transfer creation).

### Build tasks
1. Add `budgetId: string | null` and `isSettlement: boolean | null` to mobile's
   `Transaction` type (needed for §4 and §9).
2. Implement edit mode in `AddTransactionSheet` (pass an `initial` transaction prop,
   call `updateTransaction` instead of `addTransaction` — same `key`/`lastKey` reset
   pattern already used by `InvestmentFormModal`/`CategoryFormModal`).
3. When adding a `transfer` transaction, the form needs a destination-account picker
   that sets `toAccountId` (currently `AddTransactionSheet` likely only supports
   expense/income — verify and extend).

---

## 3. Categories

### Web model
`Category: { name, icon, color, type: 'income'|'expense', parent_id, order }` — one
level of nesting (`parent_id` self-reference). Parent-only assignment is valid; the
subcategory picker is always optional (§6.3 PRD, Appendix D-2: "first tap shows
parents; tapping a parent reveals subcategories with 'Just [Parent]' as an explicit
first option").

### Behaviors
- `softDeleteCategory`: **reassigns orphaned transactions** — any transaction
  referencing the deleted category gets `category_id: null` (useCategories.ts:54-64).
- Reports roll up subcategory spend into the parent by default; user can drill in
  (Dashboard donut `showSubcats` toggle).
- Subcategories inherit the parent's `color` by default but can override.

### Mobile current state
Already functional and close to parity: `categories.tsx` has working add/edit/delete
via real store mutators, groups by parent, search/filter. `deleteCategory` already
nulls `parentId` on **child categories** of a deleted parent (store.tsx:211) — but
**does not reassign transactions** that reference the deleted category to `null`
(unlike web). Minor gap.

### Build tasks
1. On `deleteCategory`, also set `categoryId: null` on any transaction whose
   `categoryId` matches the deleted id (mirrors `softDeleteCategory`).
2. Optional: "Just [Parent]" first option in the subcategory picker inside
   `AddTransactionSheet`, if not already present — check current picker UI.
3. Color inheritance (child inherits parent color unless overridden) — cosmetic,
   low priority.

---

## 4. Budgets

### Web model
```
Budget: { name, type: 'recurring'|'temporary', category_ids[], amount, start_date,
  end_date, rollover_enabled, rollover_balance, last_rollover_month, group_id }
```

### Derivation — `lib/utils/budgets.ts` + `useBudgets.ts: useBudgetsWithSpend`
```
periodStart/periodEnd:
  recurring → current calendar month (startOfMonth/endOfMonth)
  temporary → [budget.start_date, budget.end_date ?? endOfMonth(now)]

spent = Σ tx.amount for tx where tx.type == 'expense' and tx.deleted_at == null
        and periodStart <= tx.date <= periodEnd
        and (
          tx.budget_id != null  → tx.budget_id == budget.id      // direct link wins
          : budget.category_ids.length == 0                       // no category filter
            OR (tx.category_id != null AND tx.category_id in budget.category_ids)
        )

effective  = budget.amount + budget.rollover_balance
remaining  = effective − spent
percentUsed = min(spent / effective * 100, 100)
daysLeft    = max(differenceInDays(end, now), 0)   // end = end_date or endOfMonth(now)
```
Note the **direct-link precedence**: a transaction with `budget_id` set (e.g. created
via a group expense linked to a trip budget, §9) counts toward *that* budget
regardless of its category — falling back to category-based matching only when
`budget_id` is null.

### Rollover — `processMonthlyRollover` (recurring + `rollover_enabled` only)
```
unused      = budget.amount − lastMonthSpend     // lastMonthSpend = same formula, prior month
newRollover = max(unused, 0)                     // positive carry-forward only — overspend resets to 0
```
Runs once per calendar month per budget (guarded by `last_rollover_month`).

### Temporary budgets
One-off envelope with a date range; optionally linked to a `group_id` (all of that
group's expenses count toward it, via `budget_id` on the linked transactions — see
§9) and/or specific `category_ids`. No rollover (one-off by definition).

### Mobile current state
- `Budget` type: `{ id, name, emoji, categoryId (singular, nullable), kind:
  'monthly'|'temporary', limit, spent, rollover, startDate?, endDate? }`.
  - `spent` is a **static seed number** (store.tsx:141-147) — never recomputed.
  - `categoryId` is singular vs. web's `category_ids[]` array — fine for v1 mobile
    (most seed budgets map 1:1 to one category) but means a budget can't span
    multiple categories like web can.
  - No `rollover_balance` / `last_rollover_month` — `rollover: boolean` exists but
    nothing computes or applies a rollover amount.
  - No `group_id` link (blocks the "Plan a trip" hero flow, §9).
- `budgets.tsx` computes `left = limit - spent`, `pct`, `daysLeft` correctly *given*
  `spent` — so once `spent` is derived instead of static, the UI mostly works as-is.
- Add/edit/delete budget are real mutators already.

### Build tasks
1. **Add `computeBudgetSpend(budget, transactions)`** mirroring the formula above
   (recurring → current month; temporary → `startDate`..`endDate`), and replace the
   stored `spent` field with this derived value everywhere `budgets.tsx` /
   Dashboard's "Budget pulse" reads `b.spent`.
2. Change `categoryId: string | null` → `categoryIds: string[]` (empty array = "all
   categories", matching web's `category_ids.length === 0` meaning).
3. Add `budgetId` support on `Transaction` (done in §2) so direct-link precedence
   works.
4. Add `rolloverBalance: number` + `lastRolloverMonth: string | null`; implement
   `processMonthlyRollover` — can run client-side on app load (check current month vs
   `lastRolloverMonth` per recurring+rollover budget).
5. Add `groupId: string | null` to Budget once §9 (Groups) is underway — needed for
   Hero Flow 3 ("Plan a trip").

---

## 5. Debts & Lending

### Web model
```
DebtCounterparty: { name, notes }
DebtEvent: { counterparty_id, type: 'lend'|'borrow'|'repayment_received'|
  'repayment_made'|'adjustment', amount, currency, account_id, due_date, note,
  notification_enabled, notification_fired_at, linked_event_ids[] }
```

### Derivation — `useDebts.ts: computeCounterpartyBalance`
```
delta(event) =
  lend                → +amount   // they owe you more
  repayment_received  → −amount   // they owe you less
  borrow              → −amount   // you owe them more
  repayment_made      → +amount   // you owe them less
  adjustment          → 0         // (write-off/forgiveness — see note below)

balance[currency] = Σ delta(event) grouped by event.currency  (default 'BDT')
```
Positive balance = they owe you; negative = you owe them. **No status enum** — a
balance of 0 *is* "settled" (Debts page filters counterparties into All / Owe me / I
owe / Settled tabs purely from this sign).

Note: `adjustment` contributes `0` in the current web formula — i.e. adjustments are
recorded for the ledger/audit trail but the code as written does not move the running
balance. (Flagging this — it may be intentional "dispute resolution, no balance
change" or an oversight; web behavior is what's shipped, so mobile should match it
unless/until web changes.)

### Ledger / running balance (Debts detail page, inline)
Same per-currency delta accumulated chronologically (oldest→newest) to show a running
balance column per event row.

### Wallet integration (§6.4 PRD)
- `lend`/`borrow`/`repayment_*` events carry an `account_id` field, but **confirmed
  (verified in `apps/web/src/app/(app)/debts/page.tsx` `handleLogLoan`)**: the web
  debts page calls only `createDebtEvent(...)` — no parallel `createTransaction` call.
  `computeAccountBalance` sums only `transactions`, not `debt_events`, so **lending
  or borrowing does NOT change wallet balances on the current web app.**
- Mobile should match this behavior: `addDebtEvent` should NOT create a parallel
  transaction record. If this is ever changed (debt events start affecting wallet
  balances), both apps should change together.

### Repayment model — hybrid (§6.4 PRD)
- Default: flat running balance (no per-loan linkage).
- Optional itemization: power users can assign portions of a repayment to specific
  prior events via `linked_event_ids` — **not found in the hook/page code read so
  far**; likely a deferred/unbuilt PRD aspiration. Don't build for mobile yet.

### Mobile current state
Closest-to-parity domain. `debts.tsx` already computes per-counterparty net balances
from `debtEvents` with the same delta logic (lines 44-49 per Explore report), has
working Owe-me/I-owe/Settled stats, a real "Settle up" flow (`addDebtEvent` with the
opposite-direction repayment type), and real add/edit via modals. Single currency
only (fine — mobile has no multi-currency yet, matches PRD's "single currency v1").

### Build tasks
1. **Resolve the account-balance question above first** (read `apps/web/src/app/(app)/debts/page.tsx`'s
   create/edit handler to see whether it also calls `createTransaction`). Whatever the
   answer, mirror it — if lending should decrease the source wallet's balance, mobile's
   `addDebtEvent` needs to either (a) also push a transaction, or (b) `computeAccountBalance`
   needs to additionally fold in `debtEvents`. Pick the one that matches web.
2. `due_date` + `notification_enabled` — PRD §6.4 scopes this as the *only* v1
   notification type, via browser push on web. Out of scope for mobile until a push
   story exists; note the fields on `DebtEvent` so the data model doesn't need
   reshaping later, but no UI/notification logic needed now.
3. `adjustment` events: confirm intended balance effect (currently 0 on web) before
   adding an "adjustment" option to mobile's Log Event modal, if it doesn't have one
   already.

---

## 6. Investments

### Web model — **note what's NOT here**
```
Investment: { name, amount, status: 'planned'|'purchased', purchase_date,
  category_id, account_id, transaction_id, note }
```
There is **no `current_value` / gains-tracking field on web.** Mobile's
`Investment` type adds `currentValue: number` and the Investments screen shows a
gain/loss % — **this is a mobile-only addition with no web equivalent.**
⚠️ **Flag for product decision**: either (a) drop `currentValue`/gain-loss from mobile
to match web exactly, or (b) keep it as an intentional mobile enhancement (in which
case it's *additive* — not a "port from web" item, and this doc won't spec its
derivation since web has nothing to copy). Don't silently resolve this — ask.

### Derivation & side effects — `useInvestments.ts`
```
totalPlanned          = Σ amount where status == 'planned'
totalInvestedThisYear = Σ amount where status == 'purchased'
                            and purchase_date in [startOfYear(now), endOfYear(now)]
                        // computed from investments themselves, NOT from linked
                        // transactions, to avoid double-counting
```

**`reconcileLinkedTx` — the important behavioral piece:** every investment with
`status == 'purchased'` AND a non-null `account_id` must have a corresponding
**expense transaction** (category_id intentionally `null`, so it doesn't eat into
category budgets), kept in sync via `transaction_id`:

| Investment state change | Effect on linked transaction |
|---|---|
| becomes purchased + has account | **create** expense tx for `amount` on `account_id`, dated `purchase_date` (or today), note = investment name |
| stays purchased + has account, amount/account/date/name changed | **update** the existing linked tx to match |
| becomes "not purchased" or account cleared | **soft-delete** the linked tx |
| investment soft-deleted | linked tx soft-deleted **first** (so wallet balance is restored) before the investment itself is deleted |

This is how marking an investment "purchased" actually moves money out of a wallet —
**it's a derived side-effect, not a separate manual transaction entry.**

### Mobile current state
- `investments.tsx`: real add/edit/delete (`addInvestment`/`updateInvestment`/
  `deleteInvestment` all real mutators), filters planned/purchased, shows
  planned/invested totals.
- **No `reconcileLinkedTx` equivalent** — marking an investment "purchased" with a
  wallet selected does **not** create/update/remove a linked transaction, so (once §1
  derives account balances from transactions) purchasing an investment won't actually
  reduce that wallet's balance. This is the single biggest investments gap.
- `totalInvestedThisYear`-equivalent: mobile's "invested" total — verify it's already
  year-filtered like web's (Explore report didn't confirm the year filter explicitly).

### Build tasks
1. **Resolve the `currentValue` question** (above) with the user before more work —
   it changes whether this domain is "port web behavior" or "extend beyond web".
2. Add `transactionId: string | null` to mobile's `Investment` type and implement
   `reconcileLinkedTx`-equivalent logic in `addInvestment`/`updateInvestment`/
   `deleteInvestment`, calling the (now-derived) transaction mutators from §2. This is
   what makes "purchased" investments actually debit the wallet.
3. Verify/align `totalInvestedThisYear` to the current-year `purchase_date` filter.

---

## 7. Groups & Group Expenses — biggest gap

This is, along with Investments' linked-tx behavior, the area furthest from parity.
Mobile is **read-only with hardcoded per-member balances**; web has full CRUD, split
math, settlement, member lifecycle, and an activity/undo log.

### Web data model
```
Group:            { name, purpose, start_date, end_date, admin_user_id, budget_id }
GroupMembership:  { group_id, member_user_id, display_name, email,
                    status: 'active'|'inactive', deactivated_at, deactivated_by }
GroupExpense:     { transaction_id, group_id, paid_by_user_id, split_method,
                    total_amount, description }
GroupExpenseSplit:{ group_expense_id, member_user_id, amount, share_value,
                    is_settled, settled_at }
```

### Split computation — `lib/utils/splitExpense.ts: computeSplits`
```
equal:      each member's amount = total / memberCount               (2dp)
exact:      each member's amount = their entered exactAmount
percentage: each member's amount = percentage/100 * total            (2dp)
shares:     each member's amount = share / Σshares * total           (2dp)
```
Then a **remainder fix**: `remainder = total − Σ(split amounts)`, added to the
**payer's** split (or split[0] if payer not in the list) so splits always sum exactly
to `total`.

### Creating a group expense — `createGroupExpense` orchestration (the core flow)
1. Compute splits (above) for all selected (active) members.
2. **Create one `transactions` row** for the payer's *own share only*
   (`type: 'expense'`, `amount = payerSplitAmount`, `account_id` = payer's chosen
   wallet, `category_id`, `budget_id` if the group is linked to a budget) — **this is
   the "don't double-track" rule from §6.5 PRD**: the group expense affects the
   payer's personal books exactly once, for their share, not the full total.
3. Create the `GroupExpense` record, pointing at that transaction.
4. Create one `GroupExpenseSplit` per participant with `amount > 0`
   (zero-amount splits are skipped entirely — no record). The **payer's own split is
   immediately `is_settled: true`** (they paid themselves already, conceptually).
5. Patch the transaction with `group_expense_id` (resolves the circular FK).

### Editing / deleting a group expense
- **Guard**: if any *non-payer* split `is_settled == true`, edit/delete is blocked
  with an error — once someone has settled their share, the expense is locked.
- Edit: soft-delete all current splits, update the `GroupExpense` + linked
  transaction, recompute and re-insert new splits (same remainder-fix + payer-settled
  logic as create).
- Delete: soft-delete all splits, soft-delete the linked transaction, soft-delete the
  `GroupExpense`.

### Group balances — `useGroups.ts: computeGroupBalances`
```
for each unsettled, non-deleted split:
  balances[split.member_user_id]        -= split.amount   // they owe this much
  balances[expense.paid_by_user_id]      += split.amount   // payer is owed this much
```
Returns `{ userId: netAmount }` — positive = owed to that user, negative = that user
owes. **This is the per-member balance** that mobile currently hardcodes as a static
seed (`GroupMember.balance`).

### Settling up
- **Per-split** (`settleGroupSplit`): marks one split `is_settled`, and creates an
  **expense transaction on the *debtor's* side** (amount = split amount, category =
  the payer's linked-transaction category — "your" category, per §6.3 PRD "each
  member's split goes to their own category").
- **Aggregate** (`settleSplits`): settles many splits at once in one of two
  directions (`'pay'` → creates one `expense` tx for the total; `'receive'` → creates
  one `income` tx), for the "pay everyone back in one go" UX.
- **Settlement plan / minimize debts** — `lib/utils/groupSettlement.ts: minimizeDebts`:
  given the full `{userId: balance}` map, greedily matches largest creditor with
  largest debtor repeatedly to produce the minimum number of `{from, to, amount}`
  payments that zero everyone out. Used to render "who pays whom" on the Settle Up tab.

### Member lifecycle (§6.5 PRD / Resolved Decision 6)
- `active` members can be added to new expense splits; `inactive` members are
  grayed out, can't join new splits, but **can still settle existing debts**.
- Admin (creator by default, `admin_user_id`, transferable) can deactivate any member
  — if that member has open debts in the group, the UI must warn with the open
  amounts before confirming (`updateGroupMember` itself doesn't block — the
  confirmation is a UI-level guard).
- Members can self-deactivate (leave). Reactivation supported (flip `status` back).

### Activity log & undo (group-scoped only on web)
- Every group-entity mutation (`groups`, `group_memberships`, `group_expenses`,
  `group_expense_splits`) is written to `audit_log` via `logAudit`
  (`{userId, entity, entityId, action, before_snapshot, after_snapshot}`).
- `useGroupActivity` filters `audit_log` down to entries touching that group's
  entities, newest-first.
- `undoAuditEntry`: re-creates a deleted record (sets `deleted_at: null` again),
  reverts an update (writes back `before_snapshot`), or re-deletes a created record —
  plus a **settlement cascade**: undoing a split's settlement also soft-deletes the
  settlement transaction that was created alongside it.
- ⚠️ Note: this audit/undo mechanism is **group-only on web** — there's no app-wide
  activity log outside groups (mobile's `ActivityReviewModal` is actually *broader*
  than web here, combining transactions/debt events/investments — that's fine to keep,
  just don't expect a web equivalent to copy for the non-group case).

### Mobile current state
- `Group`/`GroupMember` types: `{ id, name, purpose, members: {id,name,balance}[],
  balance }` — flat, no memberships/expenses/splits tables, no `admin_user_id`,
  no `status`.
- `groups/index.tsx`: pure list, no create button.
- `groups/[id].tsx`: read-only — shows hardcoded `member.balance`, lists transactions
  with that `groupId` (real filter), no add-expense/settle/member-management UI.
- **No mutators** for groups at all in `store.tsx`.

### Build tasks (roughly in dependency order)
1. Add `GroupExpense` and `GroupExpenseSplit` arrays to `store.tsx` (mirroring web
   shapes, sans sync metadata), plus a `groupMemberships` array with
   `status`/`adminUserId` per §"Member lifecycle" above. Replace `GroupMember.balance`
   (stored) with `computeGroupBalances(expenses, splits)` (derived).
2. Port `computeSplits` (§ formula above) — small, pure, copy directly.
3. Implement `addGroupExpense` mirroring `createGroupExpense`'s 5-step orchestration
   (steps 1–5 above), including the remainder-fix and payer-auto-settled rules. This
   is the "Settle up after a dinner" hero flow (§7 PRD Hero Flow 2) and the biggest
   single chunk of new logic.
4. Implement edit/delete with the **settled-split guard** (block if any non-payer
   split is settled).
5. Port `minimizeDebts` (small, pure, copy directly) for the Settle Up tab's "who pays
   whom" plan.
6. Implement `settleGroupSplit` / `settleSplits` (creates a transaction on the
   debtor's side per §"Settling up" above).
7. Member management UI: active/inactive toggle with debt-warning confirmation,
   admin badge + transfer-admin. Lower priority than expense/settle flows.
8. Group create flow (`groups/index.tsx` currently has no "+" — needed before any of
   the above is reachable for a *new* group; the two seed groups can keep working
   read-only-ish in the meantime).
9. Activity/undo for groups — lowest priority; nice-to-have parity item, not blocking
   any hero flow.

---

## 8. Calendar

### Web derivation — inline `dayMap` on `calendar/page.tsx`
```
for each non-deleted transaction, group by tx.date:
  day.expense    += amount  if type == 'expense'
  day.income     += amount  if type == 'income' and !is_settlement
  day.settlement += amount  if is_settlement
  day.transactions.push(tx)

net(day) = day.income - day.expense    // settlements excluded from the tint
tint = green if net > 0, red if net < 0
```
Month summary strip: `monthIncome`/`monthExpense` (same exclusion rules), net flow,
transaction count.

### Mobile current state
`calendar.tsx` already aggregates expenses per day for the heatmap and computes
month income/expense sums and a per-day transaction list on tap — close to parity.
Gaps: (a) month is hardcoded to June 2026 instead of `today()`'s month with
prev/next navigation, (b) `is_settlement` exclusion doesn't apply yet (depends on §2
adding `isSettlement` to the Transaction type — currently moot since nothing sets it).

### Build tasks
1. Default to current month (`today()`) with month navigation, instead of a hardcoded
   June 2026.
2. Once §2/§9 add `isSettlement`, exclude settlement transactions from the
   income/expense/net tint per the formula above.

---

## 9. Dashboard

### Web sections & derivations (all formulas already covered above — this section is
just "what assembles where")
- **Net worth card + 12-month trend**: §1 formulas (`assets − liabilities`,
  `useNetWorthHistory`).
- **Stat cluster (month income/expense/net flow)**: filter current-month
  non-deleted transactions by type, sum.
- **Recent activity**: first 40 transactions grouped by date, per-day net shown in
  the date header.
- **Spending donut**: aggregate expense `amount` by `category_id`, roll up to parent
  when `showSubcats` is off; cumulative `stroke-dasharray` per segment; legend
  expands to show subcategory breakdown on hover/tap.
- **Top categories bar chart**: top 4 categories by spend, bar width relative to the
  max.
- **Daily heatmap**: per-day expense sum for the current month, 4-tier color
  intensity by percentile.
- **Budget pulse**: first 4 *recurring* budgets, `pct = spent/effective` (from §4),
  progress bar, over-budget flag.

### Mobile current state
Already does net worth, month income/expense, recent activity grouping, daily
heatmap, top-categories donut, and a budget-pulse section (Phase 6) — structurally
close. Two concrete gaps:
1. **Sparkline is hardcoded** to a fixed 6-point path (`index.tsx:16`) instead of
   derived from net-worth history (§1's `useNetWorthHistory` equivalent — needs
   per-month account-balance replay once §1's `computeAccountBalance` exists).
2. Net worth itself will start moving once §1's derived balances land (currently
   static because `accounts` never changes).
3. Month/"today" header strings are hardcoded to June 2026 (`index.tsx:75-76,155`) —
   same fix as Calendar (§8.1): derive from `today()`.

### Build tasks
1. Replace hardcoded sparkline with a derived net-worth-history series (12 points,
   same month-end-replay approach as web's `useNetWorthHistory`) — can reuse
   `computeAccountBalance` from §1 with a `now` cutoff per month.
2. Replace hardcoded "JUN 2026" / "SATURDAY · JUN 5" strings with `today()`-derived
   values.

---

## 10. Settings / Data Management

### Web sections (settings/page.tsx)
Profile (display name, password, theme), Currency (multi-currency list — N/A for
mobile v1, single currency), Notifications (stub, "coming soon"), Sync & Data
(display-only "Auto" status), Privacy (stub), Export & Delete (JSON export of 6
tables; account deletion), Appearance (theme + 12h/24h time format), Shortcuts
(desktop-only — N/A for mobile).

Of these, the only items relevant to a pre-sync mobile build:
- **Theme/dark mode**: web does a *real* `next-themes` switch; mobile's dark mode is
  explicitly **cosmetic-only by design decision** (Phase 4 decision, `theme.ts` is
  static constants — a real re-theme is a separate large effort, not a parity gap to
  silently "fix").
- **Reset all data**: web re-seeds via Dexie deletes; mobile's `resetAllData()`
  already does the equivalent (re-seeds all `SEED_*` arrays) — already at parity,
  just needs to be extended as new arrays (`groupExpenses`, `groupExpenseSplits`,
  `groupMemberships`, …) are added in §9.
- **Export/Delete account**: requires Supabase — explicitly deferred until DB is
  connected, not a "build before DB" item.

### Mobile current state
`settings.tsx`: dark-mode toggle (real, cosmetic per design decision), "Reset all
data" (real), "Activity" row → `ActivityReviewModal` (real, read-only). "Sign out"
button is a dead no-op — but sign-out has no meaning without auth/Supabase, so this is
correctly deferred, not a bug.

### Build tasks
- None blocking for pre-DB work. When §9 adds new store arrays, add them to
  `resetAllData()`'s reset list (the only maintenance burden here).

---

## 11. Priority Build Order (suggested)

Ordered so each step's derived values are usable/testable immediately, and later
steps depend on earlier ones:

1. **§1 Accounts** — `initial_balance` + `computeAccountBalance`. Unlocks real wallet
   balances, net worth, and is a prerequisite for §6 and §9's sparkline.
2. **§2 Transactions** — add `budgetId`/`isSettlement` fields, transfer support,
   edit mode. Prerequisite for §4 and §8/§9 settlement-exclusion.
3. **§4 Budgets** — `computeBudgetSpend`, `category_ids[]`, rollover. Independently
   testable once §2's `budgetId` exists.
4. **§6 Investments** — `reconcileLinkedTx` equivalent (depends on §1/§2 for the
   linked transaction to actually move a balance). Resolve the `currentValue`
   question first.
5. **§9 Groups** — the big one; depends on §1/§2 (transactions for payer's share +
   settlements) and benefits from §4 (budget-linked trip expenses).
6. **§8 Calendar / §9 Dashboard polish** — current-month defaults, settlement
   exclusion, derived sparkline. Mostly cosmetic once 1–5 are done.
7. **§3 Categories** — small cleanup item (delete-reassignment), do whenever
   convenient.

---

## 12. Source File Map (web reference)

| Domain | Hooks/lib (logic) | Page (UI flow) |
|---|---|---|
| Accounts/Wallets | `hooks/useAccounts.ts`, `lib/utils/balance.ts` | `app/(app)/wallets/page.tsx` |
| Transactions | `hooks/useTransactions.ts` | `app/(app)/transactions/page.tsx` |
| Categories | `hooks/useCategories.ts` | `app/(app)/categories/page.tsx` |
| Budgets | `hooks/useBudgets.ts`, `lib/utils/budgets.ts` | `app/(app)/budgets/page.tsx` |
| Debts | `hooks/useDebts.ts` | `app/(app)/debts/page.tsx` |
| Investments | `hooks/useInvestments.ts` | `app/(app)/investments/page.tsx` |
| Groups | `hooks/useGroups.ts`, `lib/utils/splitExpense.ts`, `lib/utils/groupSettlement.ts` | `app/(app)/groups/page.tsx`, `app/(app)/groups/[id]/page.tsx` |
| Calendar | (inline in page) | `app/(app)/calendar/page.tsx` |
| Dashboard | `hooks/useNetWorthHistory.ts` + above | `app/(app)/dashboard/page.tsx` |
| Audit/Activity | `lib/audit.ts`, `hooks/useAuditLog.ts` | Group Detail "Activity" tab |
| Types | `types/db.ts` | — |
