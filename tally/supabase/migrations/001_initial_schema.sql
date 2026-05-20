-- Enable UUID generation
create extension if not exists "uuid-ossp";

create table accounts (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  name text not null,
  account_class text not null check (account_class in ('wallet','liability')),
  type text not null,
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

create table transactions (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  type text not null check (type in ('expense','income','transfer','debt_event')),
  amount numeric not null,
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

create table debt_events (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  counterparty_id uuid references debt_counterparties(id) not null,
  type text not null check (type in ('lend','borrow','repayment_received','repayment_made','adjustment')),
  amount numeric not null,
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
  version integer not null default 1
);

create table group_expenses (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  transaction_id uuid references transactions(id) not null,
  group_id uuid references groups(id) not null,
  paid_by_user_id uuid references auth.users not null,
  split_method text not null check (split_method in ('equal','exact','percentage','shares')),
  total_amount numeric not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

create table group_expense_splits (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  group_expense_id uuid references group_expenses(id) not null,
  member_user_id uuid references auth.users not null,
  amount numeric not null,
  share_value numeric,
  is_settled boolean not null default false,
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

create table budgets (
  id uuid primary key default gen_random_uuid(),
  client_id text,
  user_id uuid references auth.users not null,
  name text not null,
  type text not null check (type in ('recurring','temporary')),
  category_ids uuid[] not null default '{}',
  amount numeric not null,
  start_date date not null,
  end_date date,
  rollover_enabled boolean not null default false,
  rollover_balance numeric not null default 0,
  group_id uuid references groups(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  version integer not null default 1
);

-- Row Level Security
alter table accounts enable row level security;
alter table categories enable row level security;
alter table transactions enable row level security;
alter table debt_counterparties enable row level security;
alter table debt_events enable row level security;
alter table groups enable row level security;
alter table group_memberships enable row level security;
alter table group_expenses enable row level security;
alter table group_expense_splits enable row level security;
alter table budgets enable row level security;

-- RLS policies
create policy "users_own_accounts" on accounts for all using (auth.uid() = user_id);
create policy "users_own_categories" on categories for all using (auth.uid() = user_id);
create policy "users_own_transactions" on transactions for all using (auth.uid() = user_id);
create policy "users_own_debt_counterparties" on debt_counterparties for all using (auth.uid() = user_id);
create policy "users_own_debt_events" on debt_events for all using (auth.uid() = user_id);
create policy "users_own_groups" on groups for all using (auth.uid() = user_id);
create policy "users_own_group_memberships" on group_memberships for all using (auth.uid() = user_id);
create policy "users_own_group_expenses" on group_expenses for all using (auth.uid() = user_id);
create policy "users_own_group_expense_splits" on group_expense_splits for all using (auth.uid() = user_id);
create policy "users_own_budgets" on budgets for all using (auth.uid() = user_id);

-- Group members can see shared group expenses
create policy "group_members_see_group_expenses" on group_expenses for select
  using (exists (
    select 1 from group_memberships gm
    where gm.group_id = group_expenses.group_id
    and gm.member_user_id = auth.uid()
    and gm.deleted_at is null
  ));

-- auto updated_at trigger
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
