import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { logAudit } from '@/lib/audit'
import { createTransaction, updateTransaction } from '@/hooks/useTransactions'
import { computeSplits } from '@/lib/utils/splitExpense'
import { nanoid } from 'nanoid'
import type {
  Group, GroupMembership, GroupExpense, GroupExpenseSplit,
  GroupPurpose, SplitMethod,
} from '@/types'

// ─── Live queries ────────────────────────────────────────────────────────────

export function useGroups(userId: string | null | undefined) {
  return useLiveQuery(async () => {
    if (!userId) return []
    const [ownedGroups, myMemberships] = await Promise.all([
      db.groups.where('user_id').equals(userId).and(g => g.deleted_at === null).toArray(),
      db.group_memberships.where('member_user_id').equals(userId).and(m => m.deleted_at === null).toArray(),
    ])
    const memberGroupIds = myMemberships.map(m => m.group_id)
    const memberGroups = memberGroupIds.length > 0
      ? await db.groups.where('id').anyOf(memberGroupIds).and(g => g.deleted_at === null).toArray()
      : []
    // Deduplicate: creator is also a member
    const seen = new Set(ownedGroups.map(g => g.id))
    for (const g of memberGroups) {
      if (!seen.has(g.id)) { seen.add(g.id); ownedGroups.push(g) }
    }
    return ownedGroups.sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [userId])
}

export function useGroupMembers(groupId: string | null | undefined) {
  return useLiveQuery<GroupMembership[]>(
    () => groupId
      ? db.group_memberships
          .where('group_id').equals(groupId)
          .and(m => m.deleted_at === null)
          .toArray()
      : Promise.resolve([]),
    [groupId]
  )
}

export function useGroupExpenses(groupId: string | null | undefined) {
  return useLiveQuery<GroupExpense[]>(
    () => groupId
      ? db.group_expenses
          .where('group_id').equals(groupId)
          .and(e => e.deleted_at === null)
          .toArray()
          .then(results => results.sort((a, b) => b.created_at.localeCompare(a.created_at)))
      : Promise.resolve([]),
    [groupId]
  )
}

export function useGroupExpenseSplitsForGroup(groupId: string | null | undefined) {
  return useLiveQuery(async () => {
    if (!groupId) return []
    const expenses = await db.group_expenses
      .where('group_id').equals(groupId)
      .and(e => e.deleted_at === null)
      .toArray()
    if (expenses.length === 0) return []
    const expenseIds = expenses.map(e => e.id)
    return db.group_expense_splits
      .where('group_expense_id').anyOf(expenseIds)
      .and(s => s.deleted_at === null)
      .toArray()
  }, [groupId])
}

// ─── Group CRUD ───────────────────────────────────────────────────────────────

export async function createGroup(params: {
  user_id: string
  name: string
  purpose: GroupPurpose
  start_date: string | null
  end_date: string | null
  creator_display_name: string
  creator_email: string
}): Promise<Group> {
  const now = new Date().toISOString()
  const group: Group = {
    id: crypto.randomUUID(),
    client_id: nanoid(),
    user_id: params.user_id,
    name: params.name,
    purpose: params.purpose,
    start_date: params.start_date,
    end_date: params.end_date,
    admin_user_id: params.user_id,
    budget_id: null,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.groups.add(group)
  await enqueue('groups', group.id, 'insert', group as unknown as Record<string, unknown>)
  await logAudit({ userId: params.user_id, entity: 'groups', entityId: group.id, action: 'create', after: group as unknown as Record<string, unknown> })

  // Auto-add creator as first member
  const membership: GroupMembership = {
    id: crypto.randomUUID(),
    client_id: nanoid(),
    user_id: params.user_id,
    group_id: group.id,
    member_user_id: params.user_id,
    display_name: params.creator_display_name,
    email: params.creator_email,
    status: 'active',
    deactivated_at: null,
    deactivated_by: null,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.group_memberships.add(membership)
  await enqueue('group_memberships', membership.id, 'insert', membership as unknown as Record<string, unknown>)

  return group
}

export async function updateGroup(id: string, changes: Partial<Group>) {
  const now = new Date().toISOString()
  const before = await db.groups.get(id)
  await db.groups.update(id, { ...changes, updated_at: now })
  const full = await db.groups.get(id)
  if (full) {
    await enqueue('groups', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'groups', entityId: id, action: 'update', before: before as unknown as Record<string, unknown>, after: full as unknown as Record<string, unknown> })
  }
}

export async function softDeleteGroup(id: string) {
  const now = new Date().toISOString()
  const before = await db.groups.get(id)
  await db.groups.update(id, { deleted_at: now, updated_at: now })
  const full = await db.groups.get(id)
  if (full) {
    await enqueue('groups', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'groups', entityId: id, action: 'delete', before: before as unknown as Record<string, unknown> })
  }
}

// ─── Membership CRUD ──────────────────────────────────────────────────────────

export async function addGroupMember(params: {
  user_id: string
  group_id: string
  member_user_id: string
  display_name: string
  email: string
}): Promise<GroupMembership> {
  const now = new Date().toISOString()
  const membership: GroupMembership = {
    id: crypto.randomUUID(),
    client_id: nanoid(),
    user_id: params.user_id,
    group_id: params.group_id,
    member_user_id: params.member_user_id,
    display_name: params.display_name,
    email: params.email,
    status: 'active',
    deactivated_at: null,
    deactivated_by: null,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.group_memberships.add(membership)
  await enqueue('group_memberships', membership.id, 'insert', membership as unknown as Record<string, unknown>)
  await logAudit({ userId: params.user_id, entity: 'group_memberships', entityId: membership.id, action: 'create', after: membership as unknown as Record<string, unknown> })
  return membership
}

export async function updateGroupMember(id: string, changes: {
  status?: 'active' | 'inactive'
  deactivated_at?: string | null
  deactivated_by?: string | null
}) {
  const now = new Date().toISOString()
  const before = await db.group_memberships.get(id)
  await db.group_memberships.update(id, { ...changes, updated_at: now })
  const full = await db.group_memberships.get(id)
  if (full) {
    await enqueue('group_memberships', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'group_memberships', entityId: id, action: 'update', before: before as unknown as Record<string, unknown>, after: full as unknown as Record<string, unknown> })
  }
}

// ─── Group expense orchestration ─────────────────────────────────────────────

interface SplitParticipant {
  member_user_id: string
  share?: number
  exactAmount?: number
  percentage?: number
}

export async function createGroupExpense(params: {
  user_id: string
  group_id: string
  paid_by_user_id: string
  split_method: SplitMethod
  total_amount: number
  description: string
  account_id: string
  category_id: string | null
  budget_id: string | null
  date: string
  time: string | null
  note: string | null
  participants: SplitParticipant[]
}): Promise<{ groupExpense: GroupExpense }> {
  const {
    user_id, group_id, paid_by_user_id, split_method, total_amount,
    description, account_id, category_id, budget_id, date, time, note, participants,
  } = params

  // Compute per-member split amounts
  const rawSplits = computeSplits(
    total_amount,
    participants.map(p => ({ userId: p.member_user_id, ...p })),
    split_method,
  )

  // Fix rounding: assign remainder to payer's share so splits sum exactly to total
  const splitSum = rawSplits.reduce((s, r) => s + r.amount, 0)
  const remainder = parseFloat((total_amount - splitSum).toFixed(2))
  if (remainder !== 0) {
    const payerIdx = rawSplits.findIndex(s => s.userId === paid_by_user_id)
    const targetIdx = payerIdx >= 0 ? payerIdx : 0
    rawSplits[targetIdx].amount = parseFloat((rawSplits[targetIdx].amount + remainder).toFixed(2))
  }

  const payerSplitAmount = rawSplits.find(s => s.userId === paid_by_user_id)?.amount ?? total_amount

  // 1. Create transaction for payer's own share only
  const tx = await createTransaction({
    user_id,
    type: 'expense',
    amount: payerSplitAmount,
    account_id,
    to_account_id: null,
    category_id,
    budget_id,
    note: note?.trim() || null,
    date,
    time,
    group_expense_id: null,
    is_settlement: null,
  })

  // 2. Create GroupExpense record
  const now = new Date().toISOString()
  const ge: GroupExpense = {
    id: crypto.randomUUID(),
    client_id: nanoid(),
    user_id,
    transaction_id: tx.id,
    group_id,
    paid_by_user_id,
    split_method,
    total_amount,
    description: description.trim(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.group_expenses.add(ge)
  await enqueue('group_expenses', ge.id, 'insert', ge as unknown as Record<string, unknown>)
  await logAudit({ userId: user_id, entity: 'group_expenses', entityId: ge.id, action: 'create', after: ge as unknown as Record<string, unknown> })

  // 3. Create splits — payer's is immediately settled
  for (const split of rawSplits) {
    const isPayer = split.userId === paid_by_user_id
    const participant = participants.find(p => p.member_user_id === split.userId)
    const shareValue = split_method === 'percentage' ? (participant?.percentage ?? null)
      : split_method === 'shares' ? (participant?.share ?? null)
      : null

    const splitRecord: GroupExpenseSplit = {
      id: crypto.randomUUID(),
      client_id: nanoid(),
      user_id,
      group_expense_id: ge.id,
      member_user_id: split.userId,
      amount: split.amount,
      share_value: shareValue,
      is_settled: isPayer,
      settled_at: isPayer ? now : null,
      created_at: now,
      updated_at: now,
      deleted_at: null,
      version: 1,
    }
    await db.group_expense_splits.add(splitRecord)
    await enqueue('group_expense_splits', splitRecord.id, 'insert', splitRecord as unknown as Record<string, unknown>)
  }

  // 4. Patch transaction to point at the group expense (circular FK resolved)
  await updateTransaction(tx.id, { group_expense_id: ge.id })

  return { groupExpense: ge }
}

// ─── Settlement ───────────────────────────────────────────────────────────────

export async function settleGroupSplit(params: {
  split_id: string
  account_id: string
  user_id: string
}): Promise<void> {
  const { split_id, account_id, user_id } = params
  const now = new Date().toISOString()

  const split = await db.group_expense_splits.get(split_id)
  if (!split || split.is_settled) return

  const groupExpense = await db.group_expenses.get(split.group_expense_id)
  if (!groupExpense) return

  // Get category from the payer's linked transaction
  const linkedTx = await db.transactions.get(groupExpense.transaction_id)
  const category_id = linkedTx?.category_id ?? null

  // 1. Mark split settled
  await db.group_expense_splits.update(split_id, { is_settled: true, settled_at: now, updated_at: now })
  const updatedSplit = await db.group_expense_splits.get(split_id)
  if (updatedSplit) {
    await enqueue('group_expense_splits', split_id, 'update', updatedSplit as unknown as Record<string, unknown>)
    await logAudit({ userId: user_id, entity: 'group_expense_splits', entityId: split_id, action: 'update', after: updatedSplit as unknown as Record<string, unknown> })
  }

  // 2. Create settlement expense transaction on debtor's side (§6.3 category attribution)
  await createTransaction({
    user_id,
    type: 'expense',
    amount: split.amount,
    account_id,
    to_account_id: null,
    category_id,
    budget_id: null,
    note: `Settlement: ${groupExpense.description}`,
    date: now.split('T')[0],
    time: null,
    group_expense_id: groupExpense.id,
    is_settlement: true,
  })
}

// ─── Balance computation helper ───────────────────────────────────────────────

export function computeGroupBalances(
  expenses: GroupExpense[],
  splits: GroupExpenseSplit[],
): Record<string, number> {
  const balances: Record<string, number> = {}
  for (const split of splits) {
    if (split.is_settled || split.deleted_at !== null) continue
    const expense = expenses.find(e => e.id === split.group_expense_id)
    if (!expense) continue
    balances[split.member_user_id] = (balances[split.member_user_id] ?? 0) - split.amount
    balances[expense.paid_by_user_id] = (balances[expense.paid_by_user_id] ?? 0) + split.amount
  }
  return balances
}
