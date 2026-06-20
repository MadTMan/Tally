-- Allow any group member to UPDATE splits in their group.
--
-- The original "splits_creator" policy only lets the expense creator (user_id)
-- do all operations. When User B settles or marks-received a split that was
-- created by User A, the push used upsert which checks INSERT policies first —
-- failing because User B ≠ the creator. Switching the push to .update() for
-- update operations (engine.ts) evaluates only UPDATE policies, so this
-- explicit UPDATE policy is what now permits cross-user settlement writes.
create policy "splits_group_member_update" on group_expense_splits
  for update using (
    is_group_member(
      (select group_id from group_expenses
       where id = group_expense_splits.group_expense_id
       limit 1)
    )
  ) with check (
    is_group_member(
      (select group_id from group_expenses
       where id = group_expense_splits.group_expense_id
       limit 1)
    )
  );
