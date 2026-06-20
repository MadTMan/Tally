import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { logAudit } from '@/lib/audit'
import { nanoid } from 'nanoid'
import type { Transaction } from '@/types'

export function useTransactions(userId: string | null | undefined, limit = 100) {
  return useLiveQuery<Transaction[]>(
    () => userId
      ? db.transactions
          .where('user_id').equals(userId)
          .toArray()
          .then(results =>
            results
              .filter(t => t.deleted_at == null)
              .sort((a, b) =>
                b.date.localeCompare(a.date) ||
                (b.time ?? '').localeCompare(a.time ?? '') ||
                b.created_at.localeCompare(a.created_at)
              )
              .slice(0, limit)
          )
      : Promise.resolve([]),
    [userId, limit]
  )
}

export function useTransactionsByDate(userId: string | null | undefined, date: string) {
  return useLiveQuery<Transaction[]>(
    () => userId
      ? db.transactions
          .where('user_id').equals(userId)
          .and(t => t.deleted_at == null && t.date === date)
          .toArray()
      : Promise.resolve([]),
    [userId, date]
  )
}

export async function createTransaction(
  data: Omit<Transaction, 'id' | 'client_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'version'>
): Promise<Transaction> {
  const now = new Date().toISOString()
  const record: Transaction = {
    ...data,
    id: crypto.randomUUID(),
    client_id: nanoid(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.transactions.add(record)
  await enqueue('transactions', record.id, 'insert', record as unknown as Record<string, unknown>)
  await logAudit({ userId: record.user_id, entity: 'transactions', entityId: record.id, action: 'create', after: record as unknown as Record<string, unknown> })
  return record
}

export async function updateTransaction(id: string, changes: Partial<Omit<Transaction, 'id' | 'client_id' | 'created_at' | 'version'>>) {
  const now = new Date().toISOString()
  const before = await db.transactions.get(id)
  await db.transactions.update(id, { ...changes, updated_at: now })
  const full = await db.transactions.get(id)
  if (full) {
    await enqueue('transactions', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'transactions', entityId: id, action: 'update', before: before as unknown as Record<string, unknown>, after: full as unknown as Record<string, unknown> })
  }
}

export async function softDeleteTransaction(id: string) {
  const now = new Date().toISOString()
  const before = await db.transactions.get(id)
  await db.transactions.update(id, { deleted_at: now, updated_at: now })
  const full = await db.transactions.get(id)
  if (full) {
    await enqueue('transactions', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'transactions', entityId: id, action: 'delete', before: before as unknown as Record<string, unknown> })
  }
}
