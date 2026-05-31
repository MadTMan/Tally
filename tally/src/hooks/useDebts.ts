import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { logAudit } from '@/lib/audit'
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

export function computeCounterpartyBalance(events: DebtEvent[]): Record<string, number> {
  const balances: Record<string, number> = {}
  for (const e of events) {
    const delta = e.type === 'lend' ? +e.amount
      : e.type === 'repayment_received' ? -e.amount
      : e.type === 'borrow' ? -e.amount
      : e.type === 'repayment_made' ? +e.amount : 0
    const cur = e.currency ?? 'BDT'
    balances[cur] = (balances[cur] ?? 0) + delta
  }
  return balances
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
  await logAudit({ userId: record.user_id, entity: 'debt_events', entityId: record.id, action: 'create', after: record as unknown as Record<string, unknown> })
  return record
}

export async function updateDebtEvent(id: string, changes: Partial<DebtEvent>) {
  const now = new Date().toISOString()
  const before = await db.debt_events.get(id)
  await db.debt_events.update(id, { ...changes, updated_at: now })
  const full = await db.debt_events.get(id)
  if (full) {
    await enqueue('debt_events', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'debt_events', entityId: id, action: 'update', before: before as unknown as Record<string, unknown>, after: full as unknown as Record<string, unknown> })
  }
}

export async function softDeleteDebtEvent(id: string) {
  const now = new Date().toISOString()
  await db.debt_events.update(id, { deleted_at: now, updated_at: now })
  const full = await db.debt_events.get(id)
  if (full) await enqueue('debt_events', id, 'update', full as unknown as Record<string, unknown>)
}

export async function deleteDebtEvent(id: string) {
  const now = new Date().toISOString()
  const before = await db.debt_events.get(id)
  await db.debt_events.update(id, { deleted_at: now, updated_at: now })
  const full = await db.debt_events.get(id)
  if (full) {
    await enqueue('debt_events', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'debt_events', entityId: id, action: 'delete', before: before as unknown as Record<string, unknown> })
  }
}
