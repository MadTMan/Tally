import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { logAudit } from '@/lib/audit'
import { createTransaction, updateTransaction, softDeleteTransaction } from '@/hooks/useTransactions'
import { computeSplits } from '@/lib/utils/splitExpense'
import { nanoid } from 'nanoid'
import type {
  Group, GroupMembership, GroupExpense, GroupExpenseSplit,
  GroupPurpose, SplitMethod, AuditLog,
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
  // Skip zero-amount splits: they violate the DB check (amount > 0) and
  // represent no obligation, so no record is needed.
  for (const split of rawSplits) {
    if (split.amount <= 0) continue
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

// ─── Group expense edit / delete ─────────────────────────────────────────────

export async function softDeleteGroupExpense(expenseId: string, userId: string): Promise<void> {
  const now = new Date().toISOString()
  const expense = await db.group_expenses.get(expenseId)
  if (!expense) return

  // Guard: block if any non-payer split is already settled
  const splits = await db.group_expense_splits
    .where('group_expense_id').equals(expenseId)
    .and(s => s.deleted_at === null)
    .toArray()
  const blockedBySettlement = splits.some(
    s => s.member_user_id !== expense.paid_by_user_id && s.is_settled
  )
  if (blockedBySettlement) {
    throw new Error('Cannot delete: one or more members have already settled their share of this expense.')
  }

  // Soft-delete all splits
  for (const split of splits) {
    const before = { ...split } as unknown as Record<string, unknown>
    await db.group_expense_splits.update(split.id, { deleted_at: now, updated_at: now })
    const after = await db.group_expense_splits.get(split.id)
    if (after) {
      await enqueue('group_expense_splits', split.id, 'update', after as unknown as Record<string, unknown>)
      await logAudit({ userId, entity: 'group_expense_splits', entityId: split.id, action: 'delete', before })
    }
  }

  // Soft-delete linked payer transaction
  if (expense.transaction_id) {
    await softDeleteTransaction(expense.transaction_id)
  }

  // Soft-delete the expense itself
  const before = { ...expense } as unknown as Record<string, unknown>
  await db.group_expenses.update(expenseId, { deleted_at: now, updated_at: now })
  const after = await db.group_expenses.get(expenseId)
  if (after) {
    await enqueue('group_expenses', expenseId, 'update', after as unknown as Record<string, unknown>)
    await logAudit({ userId, entity: 'group_expenses', entityId: expenseId, action: 'delete', before })
  }
}

export async function updateGroupExpense(params: {
  expense_id: string
  user_id: string
  paid_by_user_id: string
  split_method: SplitMethod
  total_amount: number
  description: string
  account_id: string
  category_id: string | null
  date: string
  participants: SplitParticipant[]
}): Promise<void> {
  const {
    expense_id, user_id, paid_by_user_id, split_method,
    total_amount, description, account_id, category_id, date, participants,
  } = params
  const now = new Date().toISOString()

  const expense = await db.group_expenses.get(expense_id)
  if (!expense) return

  // Guard: block if any non-payer split is already settled
  const currentSplits = await db.group_expense_splits
    .where('group_expense_id').equals(expense_id)
    .and(s => s.deleted_at === null)
    .toArray()
  const blockedBySettlement = currentSplits.some(
    s => s.member_user_id !== expense.paid_by_user_id && s.is_settled
  )
  if (blockedBySettlement) {
    throw new Error('Cannot edit: one or more members have already settled their share of this expense.')
  }

  // Capture before snapshot for audit
  const expenseBefore = { ...expense } as unknown as Record<string, unknown>

  // Compute new splits
  const rawSplits = computeSplits(
    total_amount,
    participants.map(p => ({ userId: p.member_user_id, ...p })),
    split_method,
  )
  const splitSum = rawSplits.reduce((s, r) => s + r.amount, 0)
  const remainder = parseFloat((total_amount - splitSum).toFixed(2))
  if (remainder !== 0) {
    const payerIdx = rawSplits.findIndex(s => s.userId === paid_by_user_id)
    const targetIdx = payerIdx >= 0 ? payerIdx : 0
    rawSplits[targetIdx].amount = parseFloat((rawSplits[targetIdx].amount + remainder).toFixed(2))
  }
  const payerSplitAmount = rawSplits.find(s => s.userId === paid_by_user_id)?.amount ?? total_amount

  // Soft-delete all current splits
  for (const split of currentSplits) {
    const before = { ...split } as unknown as Record<string, unknown>
    await db.group_expense_splits.update(split.id, { deleted_at: now, updated_at: now })
    const after = await db.group_expense_splits.get(split.id)
    if (after) {
      await enqueue('group_expense_splits', split.id, 'update', after as unknown as Record<string, unknown>)
      await logAudit({ userId: user_id, entity: 'group_expense_splits', entityId: split.id, action: 'delete', before })
    }
  }

  // Update the group_expense record
  await db.group_expenses.update(expense_id, {
    paid_by_user_id,
    split_method,
    total_amount,
    description: description.trim(),
    updated_at: now,
  })
  const updatedExpense = await db.group_expenses.get(expense_id)
  if (updatedExpense) {
    await enqueue('group_expenses', expense_id, 'update', updatedExpense as unknown as Record<string, unknown>)
    await logAudit({ userId: user_id, entity: 'group_expenses', entityId: expense_id, action: 'update', before: expenseBefore, after: updatedExpense as unknown as Record<string, unknown> })
  }

  // Update linked payer transaction
  await updateTransaction(expense.transaction_id, {
    amount: payerSplitAmount,
    account_id,
    category_id,
    date,
    note: description.trim() || null,
  })

  // Create new splits — payer's is immediately settled
  // Skip zero-amount splits (same guard as createGroupExpense).
  for (const split of rawSplits) {
    if (split.amount <= 0) continue
    const isPayer = split.userId === paid_by_user_id
    const participant = participants.find(p => p.member_user_id === split.userId)
    const shareValue = split_method === 'percentage' ? (participant?.percentage ?? null)
      : split_method === 'shares' ? (participant?.share ?? null)
      : null

    const splitRecord: GroupExpenseSplit = {
      id: crypto.randomUUID(),
      client_id: nanoid(),
      user_id: user_id,
      group_expense_id: expense_id,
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
  const beforeSplit = await db.group_expense_splits.get(split_id)
  await db.group_expense_splits.update(split_id, { is_settled: true, settled_at: now, updated_at: now })
  const updatedSplit = await db.group_expense_splits.get(split_id)
  if (updatedSplit) {
    await enqueue('group_expense_splits', split_id, 'update', updatedSplit as unknown as Record<string, unknown>)
    await logAudit({ userId: user_id, entity: 'group_expense_splits', entityId: split_id, action: 'update', before: beforeSplit as unknown as Record<string, unknown>, after: updatedSplit as unknown as Record<string, unknown> })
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

// ─── Aggregate settlement ────────────────────────────────────────────────────

export async function settleSplits(params: {
  split_ids: string[]
  user_id: string
  account_id: string | null
  direction: 'pay' | 'receive'
}): Promise<void> {
  const { split_ids, user_id, account_id, direction } = params
  const now = new Date().toISOString()

  // Load splits, skip already-settled or missing
  const loaded: GroupExpenseSplit[] = []
  const beforeSnapshots: Record<string, Record<string, unknown>> = {}
  for (const splitId of split_ids) {
    const split = await db.group_expense_splits.get(splitId)
    if (!split || split.is_settled || split.deleted_at !== null) continue
    loaded.push(split)
    beforeSnapshots[splitId] = split as unknown as Record<string, unknown>
  }
  if (loaded.length === 0) return

  // Mark all splits settled
  for (const split of loaded) {
    await db.group_expense_splits.update(split.id, { is_settled: true, settled_at: now, updated_at: now })
  }

  // Create one aggregated transaction if account provided
  let settlementTxId: string | null = null
  if (account_id !== null) {
    const totalAmount = parseFloat(loaded.reduce((s, sp) => s + sp.amount, 0).toFixed(2))
    const tx = await createTransaction({
      user_id,
      type: direction === 'pay' ? 'expense' : 'income',
      amount: totalAmount,
      account_id,
      to_account_id: null,
      category_id: null,
      budget_id: null,
      note: `Settlement: ${loaded.length} split${loaded.length > 1 ? 's' : ''}`,
      date: now.split('T')[0],
      time: null,
      group_expense_id: null,
      is_settlement: true,
    })
    settlementTxId = tx.id
  }

  // Enqueue and audit each split, embedding settlement_transaction_id in snapshot for undo
  for (const split of loaded) {
    const afterRecord = await db.group_expense_splits.get(split.id)
    if (!afterRecord) continue
    await enqueue('group_expense_splits', split.id, 'update', afterRecord as unknown as Record<string, unknown>)
    const afterSnapshot: Record<string, unknown> = {
      ...(afterRecord as unknown as Record<string, unknown>),
      ...(settlementTxId ? { settlement_transaction_id: settlementTxId } : {}),
    }
    await logAudit({
      userId: user_id,
      entity: 'group_expense_splits',
      entityId: split.id,
      action: 'update',
      before: beforeSnapshots[split.id],
      after: afterSnapshot,
    })
  }
}

// ─── Activity log ─────────────────────────────────────────────────────────────

export function useGroupActivity(
  groupId: string | null | undefined,
  userId: string | null | undefined
) {
  return useLiveQuery(async (): Promise<AuditLog[]> => {
    if (!groupId || !userId) return []

    const [memberships, expenses] = await Promise.all([
      db.group_memberships.where('group_id').equals(groupId).toArray(),
      db.group_expenses.where('group_id').equals(groupId).toArray(),
    ])

    const expenseIds = expenses.map(e => e.id)
    const splits = expenseIds.length > 0
      ? await db.group_expense_splits.where('group_expense_id').anyOf(expenseIds).toArray()
      : []

    const allowSet = new Set<string>()
    allowSet.add(`groups:${groupId}`)
    for (const m of memberships) allowSet.add(`group_memberships:${m.id}`)
    for (const e of expenses) allowSet.add(`group_expenses:${e.id}`)
    for (const s of splits) allowSet.add(`group_expense_splits:${s.id}`)

    const allEntries = await db.audit_log.where('user_id').equals(userId).toArray()
    return allEntries
      .filter(e => allowSet.has(`${e.entity}:${e.entity_id}`))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [groupId, userId])
}

// ─── Undo audit entry ────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function entityTable(entity: string): any | null {
  switch (entity) {
    case 'groups': return db.groups
    case 'group_memberships': return db.group_memberships
    case 'group_expenses': return db.group_expenses
    case 'group_expense_splits': return db.group_expense_splits
    default: return null
  }
}

export async function undoAuditEntry(entry: AuditLog, userId: string): Promise<void> {
  const now = new Date().toISOString()
  const table = entityTable(entry.entity)
  if (!table) return

  if (entry.action === 'create') {
    const current = await table.get(entry.entity_id)
    if (!current) return
    await table.update(entry.entity_id, { deleted_at: now, updated_at: now })
    const after = await table.get(entry.entity_id)
    await enqueue(entry.entity, entry.entity_id, 'update', after as Record<string, unknown>)
    await logAudit({
      userId,
      entity: entry.entity,
      entityId: entry.entity_id,
      action: 'delete',
      before: current as unknown as Record<string, unknown>,
    })

  } else if (entry.action === 'update') {
    if (!entry.before_snapshot) return
    const current = await table.get(entry.entity_id)
    const restored = { ...entry.before_snapshot, updated_at: now }
    await table.put(restored)
    await enqueue(entry.entity, entry.entity_id, 'update', restored as Record<string, unknown>)
    await logAudit({
      userId,
      entity: entry.entity,
      entityId: entry.entity_id,
      action: 'update',
      before: current as unknown as Record<string, unknown>,
      after: restored as Record<string, unknown>,
    })
    // Settlement cascade: reverse linked transaction if this was a split settlement
    if (
      entry.entity === 'group_expense_splits' &&
      entry.after_snapshot?.is_settled === true &&
      entry.after_snapshot?.settlement_transaction_id
    ) {
      await softDeleteTransaction(entry.after_snapshot.settlement_transaction_id as string)
    }

  } else if (entry.action === 'delete') {
    if (!entry.before_snapshot) return
    const restored = { ...entry.before_snapshot, deleted_at: null, updated_at: now }
    await table.put(restored)
    await enqueue(entry.entity, entry.entity_id, 'update', restored as Record<string, unknown>)
    await logAudit({
      userId,
      entity: entry.entity,
      entityId: entry.entity_id,
      action: 'create',
      after: restored as Record<string, unknown>,
    })
  }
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
