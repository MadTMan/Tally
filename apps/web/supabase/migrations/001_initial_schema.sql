-- Enable extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ─── ACCOUNTS ────────────────────────────────────────────────────────────────
create table accounts (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  name text not null,
  account_class text not null check (account_class in ('wallet','liability')),
  type text not null check (type in ('cash','bank','mobile_money','debit_card','credit_card','loan','other')),
  initial_balance numeric not null default 0,
  currency text not null default 'BDT',
  is_default boolean not null default false,
  "order" integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- ─── CATEGORIES ──────────────────────────────────────────────────────────────
create table categories (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  name text not null,
  icon text not null default '📦',
  color text not null default '#94a3b8',
  parent_id uuid references categories(id),
  "order" integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- ─── TRANSACTIONS ────────────────────────────────────────────────────────────
-- group_expense_id is a soft reference — no FK because group_expense also
-- references transactions, creating a circular dependency. App inserts
-- transaction first, then group_expense, then patches group_expense_id.
create table transactions (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  type text not null check (type in ('expense','income','transfer','debt_event')),
  amount numeric not null check (amount > 0),
  account_id uuid references accounts(id) not null,
  to_account_id uuid references accounts(id),
  category_id uuid references categories(id),
  note text,
  date date not null default current_date,
  group_expense_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- ─── DEBT COUNTERPARTIES ─────────────────────────────────────────────────────
-- Counterparties are named freely — they do NOT need to be app users.
create table debt_counterparties (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  name text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- ─── DEBT EVENTS ─────────────────────────────────────────────────────────────
create table debt_events (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  counterparty_id uuid references debt_counterparties(id) not null,
  type text not null check (type in ('lend','borrow','repayment_received','repayment_made','adjustment')),
  amount numeric not null check (amount > 0),
  account_id uuid references accounts(id) not null,
  due_date date,
  notification_enabled boolean not null default false,
  notification_fired_at timestamptz,
  linked_event_ids uuid[],
  transaction_id uuid references transactions(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- ─── GROUPS ──────────────────────────────────────────────────────────────────
-- budget_id is a soft reference — no FK because budgets also reference groups
-- (circular dependency). Use budgets.group_id to find a group's budget.
-- groups.budget_id is a convenience pointer enforced at the application layer.
create table groups (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  name text not null,
  purpose text not null default 'other' check (purpose in ('trip','household','event','other')),
  start_date date,
  end_date date,
  admin_user_id uuid references auth.users not null,
  budget_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- ─── GROUP INVITATIONS ───────────────────────────────────────────────────────
-- Share-link invite flow: admin inserts a row (token = nanoid()), shares the
-- URL. Invitee calls claim_invitation(token) RPC after signing up.
create table group_invitations (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  group_id uuid references groups(id) not null,
  created_by uuid references auth.users not null,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  accepted_by uuid references auth.users,
  created_at timestamptz not null default now()
);

-- ─── GROUP MEMBERSHIPS ───────────────────────────────────────────────────────
-- user_id = the admin who created this row (for admin-level management).
-- member_user_id = the actual group member.
create table group_memberships (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  group_id uuid references groups(id) not null,
  member_user_id uuid references auth.users not null,
  display_name text not null,
  email text not null,
  status text not null default 'active' check (status in ('active','inactive')),
  deactivated_at timestamptz,
  deactivated_by uuid references auth.users,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1,
  unique (group_id, member_user_id)
);

-- ─── GROUP EXPENSES ──────────────────────────────────────────────────────────
create table group_expenses (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  transaction_id uuid references transactions(id) not null,
  group_id uuid references groups(id) not null,
  paid_by_user_id uuid references auth.users not null,
  split_method text not null check (split_method in ('equal','exact','percentage','shares')),
  total_amount numeric not null check (total_amount > 0),
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- ─── GROUP EXPENSE SPLITS ────────────────────────────────────────────────────
-- user_id = expense creator who created all splits.
-- member_user_id = the person who owes this share.
create table group_expense_splits (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  group_expense_id uuid references group_expenses(id) not null,
  member_user_id uuid references auth.users not null,
  amount numeric not null check (amount > 0),
  share_value numeric,
  is_settled boolean not null default false,
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- ─── BUDGETS ─────────────────────────────────────────────────────────────────
-- last_rollover_month (YYYY-MM) prevents double-rollover across devices.
create table budgets (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  name text not null,
  type text not null check (type in ('recurring','temporary')),
  category_ids uuid[] not null default '{}',
  amount numeric not null check (amount > 0),
  start_date date not null,
  end_date date,
  rollover_enabled boolean not null default false,
  rollover_balance numeric not null default 0,
  last_rollover_month text,
  group_id uuid references groups(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- ─── INDEXES ─────────────────────────────────────────────────────────────────
create index idx_accounts_user on accounts (user_id) where deleted_at is null;
create index idx_categories_user on categories (user_id) where deleted_at is null;
create index idx_categories_parent on categories (parent_id) where deleted_at is null;
create index idx_transactions_user_date on transactions (user_id, date desc) where deleted_at is null;
create index idx_transactions_account on transactions (account_id) where deleted_at is null;
create index idx_transactions_to_account on transactions (to_account_id) where to_account_id is not null and deleted_at is null;
create index idx_transactions_category on transactions (category_id) where category_id is not null and deleted_at is null;
create index idx_debt_events_counterparty on debt_events (counterparty_id) where deleted_at is null;
create index idx_debt_events_due_date on debt_events (due_date) where due_date is not null and deleted_at is null;
create index idx_group_invitations_token on group_invitations (token);
create index idx_memberships_group on group_memberships (group_id) where deleted_at is null;
create index idx_memberships_member on group_memberships (member_user_id) where deleted_at is null;
create index idx_group_expenses_group on group_expenses (group_id) where deleted_at is null;
create index idx_splits_expense on group_expense_splits (group_expense_id) where deleted_at is null;
create index idx_splits_member on group_expense_splits (member_user_id) where deleted_at is null;
create index idx_budgets_user on budgets (user_id) where deleted_at is null;

-- ─── ROW LEVEL SECURITY ──────────────────────────────────────────────────────
alter table accounts enable row level security;
alter table categories enable row level security;
alter table transactions enable row level security;
alter table debt_counterparties enable row level security;
alter table debt_events enable row level security;
alter table groups enable row level security;
alter table group_invitations enable row level security;
alter table group_memberships enable row level security;
alter table group_expenses enable row level security;
alter table group_expense_splits enable row level security;
alter table budgets enable row level security;

-- ─── MEMBERSHIP HELPER (security definer avoids recursive RLS) ───────────────
create or replace function is_group_member(p_group_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from group_memberships
    where group_id = p_group_id
      and member_user_id = auth.uid()
      and deleted_at is null
  );
$$;

-- ─── RLS POLICIES ────────────────────────────────────────────────────────────

-- Personal tables: each user owns their own rows entirely
create policy "accounts_owner" on accounts for all using (auth.uid() = user_id);
create policy "categories_owner" on categories for all using (auth.uid() = user_id);
create policy "transactions_owner" on transactions for all using (auth.uid() = user_id);
create policy "debt_counterparties_owner" on debt_counterparties for all using (auth.uid() = user_id);
create policy "debt_events_owner" on debt_events for all using (auth.uid() = user_id);
create policy "budgets_owner" on budgets for all using (auth.uid() = user_id);

-- Groups: creator manages; members can SELECT (read-only for non-admins)
create policy "groups_owner" on groups
  for all using (auth.uid() = user_id);
create policy "groups_member_select" on groups
  for select using (is_group_member(id));

-- Group invitations: creator manages; claiming is done via RPC (security definer)
-- so no additional SELECT policy needed — tokens stay private to the link holder
create policy "invitations_creator" on group_invitations
  for all using (auth.uid() = created_by);

-- Group memberships:
--   admin (user_id) manages all rows they created
--   any group member can SELECT all memberships for that group (to show the member list)
--   a member can UPDATE their own row (self-deactivation / reactivation)
create policy "memberships_admin" on group_memberships
  for all using (auth.uid() = user_id);
create policy "memberships_group_select" on group_memberships
  for select using (is_group_member(group_id));
create policy "memberships_self_update" on group_memberships
  for update using (auth.uid() = member_user_id)
  with check (auth.uid() = member_user_id);

-- Group expenses:
--   creator manages their own rows
--   all group members can SELECT any expense in the group
create policy "group_expenses_creator" on group_expenses
  for all using (auth.uid() = user_id);
create policy "group_expenses_member_select" on group_expenses
  for select using (is_group_member(group_id));

-- Group expense splits:
--   creator manages rows they created
--   all group members can SELECT splits for expenses in their groups
--   the owed member can UPDATE their own split to mark it settled
create policy "splits_creator" on group_expense_splits
  for all using (auth.uid() = user_id);
create policy "splits_group_member_select" on group_expense_splits
  for select using (
    is_group_member(
      (select group_id from group_expenses
       where id = group_expense_splits.group_expense_id
         and deleted_at is null)
    )
  );
create policy "splits_self_settle" on group_expense_splits
  for update using (auth.uid() = member_user_id)
  with check (auth.uid() = member_user_id);

-- ─── CLAIM INVITATION RPC ────────────────────────────────────────────────────
-- Called by the client with the share-link token after the invitee has signed up.
-- Uses security definer to bypass RLS for the invitation lookup.
create or replace function claim_invitation(p_token text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv group_invitations;
  v_uid uuid := auth.uid();
  v_display_name text;
  v_email text;
begin
  if v_uid is null then
    return json_build_object('error', 'not_authenticated');
  end if;

  select * into v_inv
  from group_invitations
  where token = p_token
    and accepted_at is null
    and expires_at > now();

  if not found then
    return json_build_object('error', 'invalid_or_expired');
  end if;

  if exists (
    select 1 from group_memberships
    where group_id = v_inv.group_id
      and member_user_id = v_uid
      and deleted_at is null
  ) then
    return json_build_object('error', 'already_member', 'group_id', v_inv.group_id);
  end if;

  select
    coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', email),
    email
  into v_display_name, v_email
  from auth.users where id = v_uid;

  -- user_id = group admin so the admin can manage this membership row
  insert into group_memberships (id, user_id, group_id, member_user_id, display_name, email, status)
  values (gen_random_uuid(), v_inv.created_by, v_inv.group_id, v_uid, v_display_name, v_email, 'active');

  update group_invitations
  set accepted_at = now(), accepted_by = v_uid
  where id = v_inv.id;

  return json_build_object('ok', true, 'group_id', v_inv.group_id);
end;
$$;

-- ─── ACCOUNT DELETION RPC ────────────────────────────────────────────────────
-- Deletes all data for the current user then removes the auth.users row.
-- Runs as security definer so it can delete from auth schema.
create or replace function delete_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- Clear self-referential FK in categories before mass delete
  update categories set parent_id = null where user_id = v_uid;

  -- Group data this user created: clean up dependents first
  delete from group_expense_splits
  where group_expense_id in (
    select ge.id from group_expenses ge
    join groups g on g.id = ge.group_id
    where g.user_id = v_uid
  );
  delete from group_expenses
  where group_id in (select id from groups where user_id = v_uid);
  delete from group_memberships
  where group_id in (select id from groups where user_id = v_uid);
  delete from group_invitations
  where group_id in (select id from groups where user_id = v_uid);
  delete from groups where user_id = v_uid;

  -- Group data where this user was a participant (created by others)
  delete from group_expense_splits where member_user_id = v_uid;
  delete from group_expense_splits where user_id = v_uid;
  delete from group_expenses where user_id = v_uid;
  delete from group_memberships where member_user_id = v_uid;
  delete from group_memberships where user_id = v_uid;
  delete from group_invitations where created_by = v_uid;

  -- Personal data (in FK dependency order)
  delete from budgets where user_id = v_uid;
  delete from debt_events where user_id = v_uid;
  delete from debt_counterparties where user_id = v_uid;
  delete from transactions where user_id = v_uid;
  delete from categories where user_id = v_uid;
  delete from accounts where user_id = v_uid;

  -- Finally remove the auth user itself
  delete from auth.users where id = v_uid;
end;
$$;

-- ─── AUTO UPDATED_AT TRIGGER ─────────────────────────────────────────────────
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger accounts_updated_at before update on accounts for each row execute function update_updated_at();
create trigger categories_updated_at before update on categories for each row execute function update_updated_at();
create trigger transactions_updated_at before update on transactions for each row execute function update_updated_at();
create trigger debt_counterparties_updated_at before update on debt_counterparties for each row execute function update_updated_at();
create trigger debt_events_updated_at before update on debt_events for each row execute function update_updated_at();
create trigger groups_updated_at before update on groups for each row execute function update_updated_at();
create trigger group_memberships_updated_at before update on group_memberships for each row execute function update_updated_at();
create trigger group_expenses_updated_at before update on group_expenses for each row execute function update_updated_at();
create trigger group_expense_splits_updated_at before update on group_expense_splits for each row execute function update_updated_at();
create trigger budgets_updated_at before update on budgets for each row execute function update_updated_at();
