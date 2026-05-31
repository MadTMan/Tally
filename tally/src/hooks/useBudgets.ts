import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { logAudit } from '@/lib/audit'
import { nanoid } from 'nanoid'
import { startOfMonth, endOfMonth } from 'date-fns'
import type { Budget } from '@/types'

export function useBudgets(userId: string | null | undefined) {
  return useLiveQuery<Budget[]>(
    () => userId
      ? db.budgets
          .where('user_id').equals(userId)
          .and(b => b.deleted_at === null)
          .toArray()
      : Promise.resolve([]),
    [userId]
  )
}

export function useBudgetsWithSpend(userId: string | null | undefined) {
  return useLiveQuery(async () => {
    if (!userId) return []
    const now = new Date()
    const monthStart = startOfMonth(now).toISOString().split('T')[0]
    const monthEnd = endOfMonth(now).toISOString().split('T')[0]

    const [budgets, allTxns] = await Promise.all([
      db.budgets.where('user_id').equals(userId).and(b => b.deleted_at === null).toArray(),
      db.transactions.where('user_id').equals(userId).and(t => t.deleted_at === null && t.type === 'expense').toArray(),
    ])

    return budgets.map(b => {
      const periodStart = b.type === 'recurring' ? monthStart : b.start_date
      const periodEnd = b.type === 'recurring' ? monthEnd : (b.end_date ?? monthEnd)
      const spent = allTxns
        .filter(t => {
          if (t.date < periodStart || t.date > periodEnd) return false
          if (t.budget_id !== null && t.budget_id !== undefined) {
            return t.budget_id === b.id
          }
          return b.category_ids.length === 0 || (t.category_id !== null && b.category_ids.includes(t.category_id))
        })
        .reduce((s, t) => s + t.amount, 0)
      const effective = b.amount + b.rollover_balance
      return { budget: b, spent, effective }
    })
  }, [userId])
}

export async function createBudget(
  data: Omit<Budget, 'id' | 'client_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'version'>
): Promise<Budget> {
  const now = new Date().toISOString()
  const record: Budget = {
    ...data,
    id: crypto.randomUUID(),
    client_id: nanoid(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.budgets.add(record)
  await enqueue('budgets', record.id, 'insert', record as unknown as Record<string, unknown>)
  await logAudit({ userId: record.user_id, entity: 'budgets', entityId: record.id, action: 'create', after: record as unknown as Record<string, unknown> })
  return record
}

export async function updateBudget(id: string, changes: Partial<Budget>) {
  const now = new Date().toISOString()
  const before = await db.budgets.get(id)
  await db.budgets.update(id, { ...changes, updated_at: now })
  const full = await db.budgets.get(id)
  if (full) {
    await enqueue('budgets', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'budgets', entityId: id, action: 'update', before: before as unknown as Record<string, unknown>, after: full as unknown as Record<string, unknown> })
  }
}

export async function softDeleteBudget(id: string) {
  const now = new Date().toISOString()
  const before = await db.budgets.get(id)
  await db.budgets.update(id, { deleted_at: now, updated_at: now })
  const full = await db.budgets.get(id)
  if (full) {
    await enqueue('budgets', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'budgets', entityId: id, action: 'delete', before: before as unknown as Record<string, unknown> })
  }
}
