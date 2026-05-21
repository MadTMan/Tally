import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { nanoid } from 'nanoid'
import type { DebtCounterparty, DebtEvent } from '@/types'

export function useDebtCounterparties(userId: string | null | undefined) {
  return useLiveQuery<DebtCounterparty[]>(
    () => userId
      ? db.debt_counterparties
          .where('user_id').equals(userId)
          .and(c => c.deleted_at === null)
          .sortBy('name')
      : Promise.resolve([]),
    [userId]
  )
}

export function useDebtEvents(userId: string | null | undefined) {
  return useLiveQuery<DebtEvent[]>(
    () => userId
      ? db.debt_events
          .where('user_id').equals(userId)
          .and(e => e.deleted_at === null)
          .toArray()
      : Promise.resolve([]),
    [userId]
  )
}

export function computeCounterpartyBalance(events: DebtEvent[]): number {
  let bal = 0
  for (const e of events) {
    if (e.type === 'lend') bal += e.amount
    else if (e.type === 'repayment_received') bal -= e.amount
    else if (e.type === 'borrow') bal -= e.amount
    else if (e.type === 'repayment_made') bal += e.amount
  }
  return bal
}

export async function createDebtCounterparty(
  data: Omit<DebtCounterparty, 'id' | 'client_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'version'>
): Promise<DebtCounterparty> {
  const now = new Date().toISOString()
  const record: DebtCounterparty = {
    ...data,
    id: crypto.randomUUID(),
    client_id: nanoid(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.debt_counterparties.add(record)
  await enqueue('debt_counterparties', record.id, 'insert', record as unknown as Record<string, unknown>)
  return record
}

export async function createDebtEvent(
  data: Omit<DebtEvent, 'id' | 'client_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'version'>
): Promise<DebtEvent> {
  const now = new Date().toISOString()
  const record: DebtEvent = {
    ...data,
    id: crypto.randomUUID(),
    client_id: nanoid(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.debt_events.add(record)
  await enqueue('debt_events', record.id, 'insert', record as unknown as Record<string, unknown>)
  return record
}

export async function updateDebtEvent(id: string, changes: Partial<DebtEvent>) {
  const now = new Date().toISOString()
  await db.debt_events.update(id, { ...changes, updated_at: now })
  const full = await db.debt_events.get(id)
  if (full) await enqueue('debt_events', id, 'update', full as unknown as Record<string, unknown>)
}

export async function softDeleteDebtEvent(id: string) {
  const now = new Date().toISOString()
  await db.debt_events.update(id, { deleted_at: now, updated_at: now })
  const full = await db.debt_events.get(id)
  if (full) await enqueue('debt_events', id, 'update', full as unknown as Record<string, unknown>)
}
