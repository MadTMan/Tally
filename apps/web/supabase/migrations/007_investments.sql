-- ─── INVESTMENTS ─────────────────────────────────────────────────────────────
-- Tracks big-ticket purchases (laptop, gym membership, etc.) separately from
-- daily transactions. status: 'planned' (intent) | 'purchased' (acquired).
create table investments (
  id              uuid primary key default gen_random_uuid(),
  client_id       text,
  user_id         uuid references auth.users not null,
  name            text not null,
  amount          numeric not null check (amount > 0),
  status          text not null default 'planned'
                    check (status in ('planned','purchased')),
  purchase_date   date,
  category_id     uuid references categories(id),
  account_id      uuid references accounts(id),
  -- Soft reference — no FK so sync push order doesn't matter
  transaction_id  uuid,
  note            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  version         integer not null default 1
);

create index idx_investments_user on investments (user_id) where deleted_at is null;

alter table investments enable row level security;
create policy "investments_owner" on investments
  for all using (auth.uid() = user_id);

create trigger investments_updated_at
  before update on investments
  for each row execute function update_updated_at();

-- ─── PATCH delete_account() ──────────────────────────────────────────────────
-- Add investments delete in FK dependency order: after budgets, before
-- debt_events/transactions/categories/accounts (which investments references).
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
  delete from budgets      where user_id = v_uid;
  delete from investments  where user_id = v_uid;
  delete from debt_events  where user_id = v_uid;
  delete from debt_counterparties where user_id = v_uid;
  delete from transactions where user_id = v_uid;
  delete from categories   where user_id = v_uid;
  delete from accounts     where user_id = v_uid;

  -- Finally remove the auth user itself
  delete from auth.users where id = v_uid;
end;
$$;
