# Personal Finance App — Product Requirements Document (v0.2)

**Status:** Exploratory draft — open questions resolved
**Owner:** [You]
**Last updated:** 13 May 2026
**Working name:** TBD (placeholder: *Ledger* / *Tally* / *Khata*)

**Changes since v0.1:** All seven §9 open questions resolved. Wallet model updated to include Liability type. Subcategory model added. Budget rollover model added. Debt model expanded with due dates and notifications. Group member lifecycle added. Sync architecture locked. Notifications scope narrowed.

---

## 1. The One-Liner

A personal finance tracker that handles your money the way you actually live with it — across multiple wallets, with occasional shared expenses and informal lending — without forcing you online, into a bank integration, or onto someone else's app.

## 2. Why This Exists

**The gap in the market.** Today's apps force a trade-off:

| App category | Strength | Weakness |
|---|---|---|
| Money Manager / Wallet / 1Money | Strong personal tracking | Shared expenses are an afterthought |
| Splitwise / Tricount | Strong group expenses | No personal finance tracking at all |
| Mint / YNAB | Strong budgeting + bank sync | Region-locked, online-only, no group features |

Nobody owns the middle. A typical user logs personal expenses every day, splits a dinner once a week, takes a trip with friends twice a year, and lends money to a sibling occasionally. They currently juggle two or three apps — or, more often, give up and use a notes file.

**The wedge.** Be the best at personal tracking *first*, and make groups and debts feel native rather than bolted on.

## 3. Target User

**Primary persona — "The Manual Tracker"**
- 22–40 years old, general consumer
- Already tries to track money but does it in spreadsheets, notes, or an app they're frustrated with
- Distrusts bank integrations (privacy, region, or both) OR doesn't have access to one
- Travels occasionally, eats out with friends, occasionally lends/borrows money
- Wants offline access — phone signal drops, they're on a trip, they're on a plane

**Anti-personas (who this is NOT for, in v1)**
- Heavy investors who want portfolio tracking
- Small business owners with invoicing needs
- Bank-sync purists who want zero manual entry

## 4. Product Principles

These are the tie-breakers when a design decision is hard.

1. **Speed of entry beats depth of data.** A logged transaction with 70% of the fields filled in beats an unlogged "perfect" transaction. Default everything.
2. **Offline is the source of truth.** Sync is a convenience layer, not the foundation. The app must work fully with airplane mode on.
3. **Personal first, social second.** Every feature is designed for the solo user first; group capability layers on top.
4. **Manual is a feature, not a fallback.** Don't apologize for not having bank sync. The user chose manual.
5. **No moralizing.** The app records reality. It does not lecture, gamify guilt, or push savings advice.

## 5. Scope: What's In, What's Out

### In Scope (v1 — MVP)

| Feature | Why it's in |
|---|---|
| Multiple wallets | Core mental model — users think in pockets (Cash, Bank, bKash, Card) |
| Income recording | Half of personal finance |
| Expense recording | The other half — most-used feature |
| Transfer between wallets | Without it, transfers double-count as income+expense |
| Categories (customizable) | Required for any meaningful insight |
| Debt & lending tracking | Core differentiator |
| Group expense recording | Core differentiator |
| Long-term budgets (monthly recurring) | Standard table-stakes |
| Temporary budgets (one-off, e.g., a trip) | Core differentiator |
| Calendar view of transactions | Requested feature, also useful for verification |
| Offline-first with sync | Non-negotiable per your input |
| Account-based sync (single user, multi-device) | Required for sync to work |
| Invite to shared groups | Required for group features |

### Out of Scope (v1)

- Bank / wallet auto-import (Plaid, bKash API, etc.)
- Investment / portfolio tracking
- Receipt OCR / photo capture (push to v1.5 — see Roadmap)
- Recurring transaction automation (push to v1.5)
- Currency conversion / multi-currency wallets (push to v1.5 if travel matters)
- Reports / analytics beyond basic monthly summary (push to v2)
- Mobile native apps — web/PWA is v1; native is v2
- Notifications and reminders **— except** debt due-date notifications (in scope for v1)
- Export to CSV / accountant-friendly formats (push to v1.5 — it's cheap, but not MVP)
- Tags (beyond categories), splits across categories, attachments
- Feature gating / paywalls (pricing deferred — build free for v1)

### Explicitly NOT Doing — Ever

- Financial advice or recommendations
- Ads
- Selling user data
- "Streaks" or other engagement-bait gamification

## 6. Feature Specifications

### 6.1 Wallets & Liabilities

The app distinguishes two top-level account types:

**Wallets** — positive-balance accounts holding the user's money
- Types: cash, bank, mobile money, debit card, other
- Balance is what the user has

**Liabilities** — accounts representing money the user owes
- Types: credit card, loan from institution, other
- Balance is what the user owes (always positive number, displayed in liability section)
- Excluded from "total cash on hand" calculations
- Included in "net worth" calculations as a negative

**Shared fields:** name, type, initial balance, currency (v1: single currency per user; multi-currency in v1.5).

**Behaviors:**
- Balance updates automatically with each transaction
- An account (wallet or liability) can be archived (hidden, history preserved) but not deleted if it has transactions
- Accounts can be reordered (drag-and-drop)
- One wallet flagged as "default" for new transactions

**Credit card mechanics (the key flow):**
- Spending on a credit card: an expense transaction with the credit card liability as the source. Liability balance increases.
- Paying off the card: a **transfer** from a wallet (e.g., Bank) to the liability. Wallet decreases, liability decreases. Not an expense.
- This keeps expense reports clean and the mental model consistent: a transfer always moves value between two accounts.

### 6.2 Transactions

The atomic unit of the app. Four types:

**a) Expense**
- Wallet (defaulted), amount, category, date (default: today), optional note
- One-tap entry should be possible from the home screen

**b) Income**
- Same as expense but credits the wallet

**c) Transfer**
- Source wallet, destination wallet, amount, optional fee, date, optional note
- Does NOT count as income or expense in reports
- Fee, if any, is treated as an expense in the source wallet

**d) Debt / Loan event**
- See §6.4

**Entry UX principle:** The new-transaction screen should require ≤3 taps for a typical expense (open → enter amount → save). Category and wallet default to most recently used.

### 6.3 Categories

- System ships with sensible defaults (Food, Transport, Bills, Rent, Entertainment, Health, etc.)
- User can add, rename, reorder, delete (with reassignment of orphaned transactions)
- **Subcategories supported in v1** — one level of nesting (e.g., Food → Groceries, Food → Restaurants, Food → Coffee)
- **Parent-only assignment is valid** — a transaction can be categorized as "Food" without picking a subcategory. The subcategory picker is always optional.
- Reports show parent rollups by default; user can drill into subcategory breakdown
- Each category has an icon and color; subcategories inherit parent color by default but can override
- Categories are personal — even in groups, each member's split goes to their own category

### 6.4 Debt & Lending

**This is one of your two differentiators. It deserves thought.**

**Model:**
- A "debt" is a relationship with a counterparty (a person or entity, named freely — they don't need to be an app user)
- Each counterparty has a running balance: positive = they owe you, negative = you owe them
- Events on a debt: *Lend* (you give money out), *Borrow* (you receive money), *Repayment received*, *Repayment made*, *Adjustment* (write-off, forgiveness, dispute resolution)
- Each event optionally carries a **due date** and a **notification toggle** — when the due date is approaching, the app notifies the user (the only notification type in v1)

**Integration with wallets:**
- When you "Lend Rahim 500 from Cash wallet," the Cash wallet decreases by 500, and Rahim's balance becomes +500 owed to you
- Repayment: when Rahim pays back 200 to your bKash, bKash increases by 200, Rahim's balance becomes +300
- Lending is NOT an expense (it's an asset transfer); borrowing is NOT income (it's a liability)
- This is the conceptual mistake most apps make. Get this right.

**Repayment model — hybrid:**
- **Default behavior:** flat running balance. The app does not ask which loan a repayment applies to. It just decrements the counterparty's total.
- **Optional itemization:** the user can open a "Itemize this repayment" view and assign portions of a repayment to specific prior loan events. The flat balance still updates the same way; itemization is for the user's own records.
- This keeps the common case fast and supports power-users without forcing them.

**No status enum.** Loans don't have "open / partially paid / settled" labels. The remaining amount tells the story. A debt with balance 0 is implicitly settled.

**Views:**
- "Who owes me" / "Who I owe" summary
- Per-person ledger with full history, including any pending due dates highlighted
- Settle-up flow (one tap to mark a debt cleared — creates a final repayment event)

**Out of scope for v1:**
- Interest calculations
- Multiple currencies per counterparty

### 6.5 Group Expenses

**The other differentiator.** Think Splitwise, but designed for trips and dinners, not roommates.

**Model:**
- A **Group** has a name, members (other app users), an optional purpose (trip / household / event), an optional start and end date, an optional budget (links to Temporary Budget — see §6.7)
- The group **creator is the default admin**. Admin role is transferable to another member.
- An **Expense in a group** has: who paid, how much, what for (category), who's in on it (subset of active members), split method
- **Split methods:** Equal, Exact amounts, Percentages, Shares (e.g., 1:1:2)
- After each expense, the app computes who owes whom

**Member lifecycle:**
- Members are either **active** or **inactive**
- Active members can be added to new expense splits
- Inactive members are grayed out, cannot be added to new splits, but can still settle existing debts
- **Admin can deactivate a member.** If the member has open debts within the group, a confirmation dialog warns the admin and lists the open amounts.
- Members can also deactivate themselves (leave the group)
- Reactivation is supported

**Critical UX:**
- Adding an expense should feel like adding any other expense, with an extra "this is a group expense" toggle that reveals the group fields
- A group expense should also affect the payer's personal books (their Cash wallet went down) — don't double-track
- When you settle up within a group, that settlement becomes a debt event (§6.4) or a transfer

**Sync requirement:** Group expenses must sync to all members' devices. See §6.8 for conflict handling.

**Invitation flow:** Email or share-link invite. Invitee must create an account to join.

### 6.6 Calendar View

- Month grid with transaction count + net flow per day
- Tap a day to see all transactions
- Visual indicator for budget overspend days, large transactions, group expense days
- Optional: jump to a specific date for back-dated entry

**This is a verification tool more than a planning tool — users use it to find "where did all my money go on the 14th?"**

### 6.7 Budgets

Two flavors, both in v1:

**a) Long-term Budget (Recurring)**
- A category or set of categories with a monthly cap (e.g., "Food: 8,000 BDT/month")
- Tracks rolling progress with a visual bar
- Resets each month
- **Rollover toggle per budget.** If on, unused amount carries forward to the next month (e.g., spent 7,000 of 10,000 in March → April's effective budget is 13,000).
- **Overspend does NOT carry forward.** If you spent 11,000 of 10,000 in March, April resets cleanly to 10,000. Negative rollover would be punitive and confusing.

**b) Temporary Budget**
- A one-off envelope tied to a date range and/or a tag (e.g., "Cox's Bazar Trip — 1–5 May — 25,000 BDT")
- Can be linked to a Group (so all group expenses count toward it)
- Can be linked to specific categories (so only certain spending counts)
- Shows remaining headroom in real-time
- Rollover does not apply (one-off by definition)

**Visualization:** Both budget types need a clear "you have X left, Y days remaining" framing — the math users care about.

### 6.8 Offline & Sync

**This is the hardest part of the build. Treat it as such.**

**Requirements:**
- Full app function with no internet connection — view, add, edit, delete
- Sync triggered automatically when connection returns
- Sync conflicts: last-write-wins per-record, with a "review conflicts" inbox for cases where it matters (group expenses especially)
- A user's data must sync across their own devices (web + future mobile)
- Group data must sync across all members' devices

**Architecture (locked for v1):**
- **Backend:** Supabase (Postgres) — free tier covers hobby scale (500MB DB, 50K MAU); ~$25/mo Pro tier handles thousands of active users
- **Local store:** Dexie (IndexedDB wrapper) for offline persistence
- **Sync layer:** Custom sync queue. Local writes go to Dexie immediately, then push to Supabase when online. Pull changes via `updated_at` watermarks per table.
- **Conflict resolution:** Last-write-wins by `updated_at` timestamp; soft-delete via `deleted_at`; locally-created records carry a `client_id` until server assigns a UUID.

**Migration path (why this stack):** All data lives in standard Postgres. If sync performance or cost becomes a problem at scale, the same schema can move to PowerSync, ElectricSQL, or a self-hosted CRDT solution without rewriting the data model. No vendor lock-in.

**Trade-off accepted:** You write the sync logic yourself (~2–4 weekends of work). This is §10.1 — build it as a throwaway spike before committing to the full v1 build.

**Conflict resolution rules — still need detail before build:**
- Per-field merge vs. whole-record overwrite?
- What does the "conflict inbox" UI look like?
- Which fields are user-facing critical (require manual resolution) vs. silent overwrite?

Defer to wireframing pass.

### 6.9 Accounts & Auth

- Email + password (v1)
- OAuth (Google) — v1.5 nice-to-have
- Forgot password flow — v1
- Account deletion + data export — v1 (legal hygiene)
- No social profile, no friending — friends are added per-group

## 7. The Hero Flows (User Journeys)

### Hero Flow 1: Log an expense in <5 seconds
1. Open app (already logged in, defaults to home)
2. Tap "+" or hit Cmd+N
3. Number pad opens with amount field focused
4. Type 250
5. Tap "Save" — wallet defaults to most-recent, category defaults to most-recent
6. Toast: "Saved. Food, Cash. Undo?"

This is the flow that must be perfect. Everything else is secondary.

### Hero Flow 2: Settle up after a dinner
1. Three friends, you paid 3,600 BDT for dinner
2. Tap "+" → toggle "Group" → pick "Dinners with Friends" group → enter 3,600 → category Food
3. Members default to all (3 people) → split equal
4. Save. Each member now sees: "You owe Imran 1,200 BDT"
5. Tomorrow Imran taps "Settle" — picks Cash, marks paid

### Hero Flow 3: Plan a trip
1. Create Temporary Budget "Sundarbans Trip" → 5 days → 30,000 BDT cap
2. Create Group "Sundarbans 2026" → invite 4 friends → link to the budget
3. During the trip, log expenses in the group → budget bar fills in real-time
4. After return, hit "Settle Group" → see who owes whom → mark settlements as completed → debts close

## 8. Non-Functional Requirements

- **Performance:** Adding a transaction must feel instant. UI should never block on network.
- **Accessibility:** Keyboard navigable, screen-reader friendly, color-blind safe palette
- **Localization:** v1 is English. Architecture should not preclude future translation (Bangla, Hindi, etc.)
- **Currency:** Single currency per user in v1 (configured at signup). Multi-currency = v1.5.
- **Data privacy:** No third-party analytics in v1. Server stores encrypted data. No data sales, ever.
- **Browser support:** Latest Chrome, Safari, Firefox, Edge. PWA-installable.

## 9. Resolved Decisions (was: Open Questions)

All seven previously-open questions are now resolved. Recorded here for traceability.

1. **Credit card semantics** → Separate "Liability" account type, distinct from wallets. Spending = expense from liability (balance up). Payment = transfer from wallet to liability (both down).
2. **Subcategories** → In v1. One level of nesting. Parent-only assignment is valid; subcategory is always optional.
3. **Budget rollover** → Per-budget toggle. Positive carry-forward only. Overspend does not roll forward.
4. **Sync architecture** → Supabase (Postgres) + Dexie (IndexedDB) + custom sync queue. Free tier sufficient for hobby scale. Migration path open (PowerSync, ElectricSQL, or self-hosted) without schema rewrite.
5. **Repayment linking** → Hybrid: flat running balance by default, optional itemization for power users. No status enum — remaining amount tells the story. Each debt event supports an optional due date + notification toggle.
6. **Group member leave/remove** → Active/inactive states. Admin role (creator by default, transferable). Admin can deactivate any member with debt-confirmation dialog. Members can self-deactivate. Inactive members can still settle existing debts; cannot be added to new splits. Reactivation supported.
7. **Pricing model** → Deferred. v1 ships free with no feature gating. Revisit when there's evidence of demand worth monetizing.

## 9a. Decisions Still Deferred

These are real questions, deliberately punted:

- **Conflict resolution UX detail** — last-write-wins is the rule, but the conflict inbox UI and which fields require manual resolution need wireframing before build (§6.8)
- **Visual design language** — colors, typography, brand
- **Copy / tone of voice** — every button, empty state, error message
- **Competitive positioning at depth** — marketing concern, not build concern

## 10. Pre-Build Spikes (Things to Prototype Before Committing)

Three areas that could quietly kill the project if you discover problems late:

1. **Offline sync spike** — Build the simplest possible local-first sync proof-of-concept. Two browser tabs, one server, full offline edits with conflict resolution. If this isn't smooth, the project is in trouble.
2. **Group expense math** — Implement the debt-graph minimization algorithm (who pays whom to settle a group) and stress-test it with edge cases (partial settlements, member leaves, currency drift).
3. **Entry speed benchmark** — Build only the home screen + add-expense flow. Time yourself logging 10 transactions. If it's not under 5 seconds each on average, the UX needs more thought before you build the rest.

## 11. Tech Stack (Locked for v1)

- **Frontend:** Next.js (React) + Tailwind + shadcn/ui — PWA-enabled
- **Local DB:** Dexie (IndexedDB wrapper)
- **Backend:** Supabase (Postgres + Auth + Storage)
- **Sync:** Custom sync queue (built on top of Supabase + Dexie). See §6.8.
- **Hosting:** Vercel (frontend) + Supabase (backend)
- **Notifications:** Browser push API for debt due-date notifications (v1 only — no other notification types)
- **Mobile (v2):** Wrap PWA with Capacitor, or rebuild in React Native (defer)

**Why this stack:** Cheap to start (free tiers), full data ownership (standard Postgres schema), no vendor lock-in on the sync layer, solo-buildable with AI assistance.

## 12. Phased Roadmap

**v0 — Spike phase (weeks, not months)**
- Solo prototype, no sync, no accounts, single-user
- Validates: entry speed, mental model, basic UX

**v1.0 — MVP (the document above)**
- Everything in §5 "In Scope"
- Single-currency
- Web/PWA only

**v1.5 — Polish & breadth**
- Subcategories, budget rollover, recurring transactions
- CSV export, receipt photo attachment
- OAuth login

**v2 — Expansion**
- Native mobile apps
- Multi-currency
- Reports & analytics
- Optional bank/wallet integrations (region-by-region)

**v3 — Possible directions**
- Family / household plans
- Investment tracking
- AI-assisted categorization

## 13. Success Metrics (For When You're Ready to Care)

Skipping these for now since the project is exploratory, but when v1 ships, the questions to answer are:

- **Activation:** Did the user log ≥5 transactions in their first week?
- **Retention:** Are they still logging in week 4?
- **Group attach rate:** What % of users create at least one group?
- **Debt attach rate:** What % of users log at least one debt event?
- **Speed:** Median time from "open app" to "transaction saved"

---

## Appendix A — Things I Deliberately Left Out

These are questions I could have asked but chose to defer so we could ship a coherent draft:

- Visual design language (colors, typography, brand)
- Specific copy / tone of voice
- Pricing model
- Marketing positioning
- Competitive analysis at depth

These should be addressed before v1.0 build, but they don't belong in the foundational PRD.

## Appendix B — Decisions Made

**From pre-PRD scoping (v0.1):**
- Target user: general consumers
- Core wedge: shared expenses + debt tracking + group/trip budgets, on top of solid personal finance
- Sync model: offline-first, multi-device sync — critical
- Bank sync: no, manual only
- Group participation: all members need accounts
- Personal vs group: personal-heavy, groups occasional
- Timeline: exploratory, no deadline
- Team: solo + AI
- Hero feature in v1: personal finance tracking

**From decision-drill round (v0.2):**
- Credit card = Liability account type (separate from Wallets)
- Subcategories in v1, one level deep, parent-only assignment valid
- Budget rollover: per-budget toggle, positive only, no overspend carry
- Sync stack: Supabase + Dexie + custom sync queue (migratable later)
- Debt repayments: hybrid (flat default + optional itemization), no status enum, due dates + notifications supported
- Group members: active/inactive lifecycle, admin role (creator default, transferable), admin can deactivate with debt-confirmation
- Pricing: deferred, no feature gating in v1

## Appendix C — Notes for the Data Model Chat

When you spec the data model in the next chat, carry these constraints forward:

1. Two top-level account types: `wallet` and `liability`. Same shape, different reporting treatment.
2. `category` has optional `parent_id` (self-referential, one level deep). Validate depth at write time.
3. `budget` has fields: `rollover_enabled` (bool), `rollover_balance` (number, computed monthly). Overspend never produces negative rollover.
4. `debt_event` has: `due_date` (nullable), `notification_enabled` (bool), `notification_fired_at` (nullable, for idempotency).
5. `debt_event` has optional `linked_event_ids` (array) for repayment itemization.
6. `group` has `admin_user_id`. `group_membership` has `status` ('active' | 'inactive'), `deactivated_at`, `deactivated_by`.
7. Sync metadata on EVERY syncable entity: `id` (UUID), `client_id` (for offline-created records before server UUID), `created_at`, `updated_at`, `deleted_at` (soft delete), `version` (for conflict detection).

## Appendix D — Notes for the Wireframe Chat

1. **Accounts screen has two sections:** "Wallets" (positive) and "Liabilities" (owed). Net worth shown at top.
2. **Subcategory picker is two-tier.** First tap shows parents; tapping a parent reveals subcategories with "Just [Parent]" as an explicit first option.
3. **Budget creation form** has a "Roll over unused amount" toggle, defaulted off.
4. **Loan detail screen** has: counterparty, running balance, event history, due date field (optional), notification toggle (only enabled if due date is set).
5. **Group settings screen** has: members list with active/inactive toggle, admin badge, "Deactivate member" with debt warning, "Transfer admin" option.
6. **Notification permission prompt** appears only the first time a user enables notifications on a debt — not at signup.
7. **Conflict inbox** is a new screen (deferred detail). Reachable from a badge on the home screen when conflicts exist.
