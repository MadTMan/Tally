import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { logAudit } from '@/lib/audit'
import { nanoid } from 'nanoid'
import type { Account } from '@/types'

export function useAccountBalances(userId: string | null | undefined): Record<string, number> | undefined {
  return useLiveQuery(async () => {
    if (!userId) return {}
    const [accounts, transactions] = await Promise.all([
      db.accounts
        .where('user_id').equals(userId)
        .and(a => a.deleted_at === null && a.archived_at === null)
        .toArray(),
      db.transactions
        .where('user_id').equals(userId)
        .and(t => t.deleted_at === null)
        .toArray(),
    ])
    const balances: Record<string, number> = {}
    for (const acc of accounts) balances[acc.id] = acc.initial_balance
    for (const tx of transactions) {
      if (tx.type === 'income') {
        if (balances[tx.account_id] !== undefined) balances[tx.account_id] += tx.amount
      } else if (tx.type === 'expense') {
        if (balances[tx.account_id] !== undefined) balances[tx.account_id] -= tx.amount
      } else if (tx.type === 'transfer') {
        if (balances[tx.account_id] !== undefined) balances[tx.account_id] -= tx.amount
        if (tx.to_account_id && balances[tx.to_account_id] !== undefined)
          balances[tx.to_account_id] += tx.amount
      }
    }
    return balances
  }, [userId])
}

export function useAccounts(userId: string | null | undefined) {
  return useLiveQuery<Account[]>(
    () => userId
      ? db.accounts
          .where('user_id').equals(userId)
          .and(a => a.deleted_at === null && a.archived_at === null)
          .sortBy('order')
      : Promise.resolve([]),
    [userId]
  )
}

export function useWallets(userId: string | null | undefined) {
  return useLiveQuery<Account[]>(
    () => userId
      ? db.accounts
          .where('user_id').equals(userId)
          .and(a => a.deleted_at === null && a.archived_at === null && a.account_class === 'wallet')
          .sortBy('order')
      : Promise.resolve([]),
    [userId]
  )
}

export function useLiabilities(userId: string | null | undefined) {
  return useLiveQuery<Account[]>(
    () => userId
      ? db.accounts
          .where('user_id').equals(userId)
          .and(a => a.deleted_at === null && a.archived_at === null && a.account_class === 'liability')
          .sortBy('order')
      : Promise.resolve([]),
    [userId]
  )
}

export async function createAccount(
  data: Omit<Account, 'id' | 'client_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'version'>
): Promise<Account> {
  const now = new Date().toISOString()
  const record: Account = {
    ...data,
    id: crypto.randomUUID(),
    client_id: nanoid(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.accounts.add(record)
  await enqueue('accounts', record.id, 'insert', record as unknown as Record<string, unknown>)
  await logAudit({ userId: record.user_id, entity: 'accounts', entityId: record.id, action: 'create', after: record as unknown as Record<string, unknown> })
  return record
}

export async function updateAccount(id: string, changes: Partial<Account>) {
  const now = new Date().toISOString()
  const before = await db.accounts.get(id)
  await db.accounts.update(id, { ...changes, updated_at: now })
  const full = await db.accounts.get(id)
  if (full) {
    await enqueue('accounts', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'accounts', entityId: id, action: 'update', before: before as unknown as Record<string, unknown>, after: full as unknown as Record<string, unknown> })
  }
}

export async function archiveAccount(id: string) {
  const now = new Date().toISOString()
  await db.accounts.update(id, { archived_at: now, updated_at: now })
  const full = await db.accounts.get(id)
  if (full) await enqueue('accounts', id, 'update', full as unknown as Record<string, unknown>)
}

export async function deleteAccount(id: string) {
  const now = new Date().toISOString()
  const before = await db.accounts.get(id)
  await db.accounts.update(id, { deleted_at: now, updated_at: now })
  const full = await db.accounts.get(id)
  if (full) {
    await enqueue('accounts', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'accounts', entityId: id, action: 'delete', before: before as unknown as Record<string, unknown> })
  }
}
