import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { logAudit } from '@/lib/audit'
import { nanoid } from 'nanoid'
import { startOfYear, endOfYear, format } from 'date-fns'
import { createTransaction, updateTransaction, softDeleteTransaction } from '@/hooks/useTransactions'
import type { Investment } from '@/types'

export function useInvestments(userId: string | null | undefined) {
  return useLiveQuery<Investment[]>(
    () => userId
      ? db.investments
          .where('user_id').equals(userId)
          .and(i => i.deleted_at === null)
          .toArray()
      : Promise.resolve([]),
    [userId]
  )
}

export function useInvestmentsWithStats(userId: string | null | undefined) {
  return useLiveQuery(async () => {
    if (!userId) return { investments: [], totalPlanned: 0, totalInvestedThisYear: 0 }
    const now = new Date()
    const yearStart = startOfYear(now).toISOString().split('T')[0]
    const yearEnd = endOfYear(now).toISOString().split('T')[0]

    const investments = await db.investments
      .where('user_id').equals(userId)
      .and(i => i.deleted_at === null)
      .toArray()

    const totalPlanned = investments
      .filter(i => i.status === 'planned')
      .reduce((s, i) => s + i.amount, 0)

    // Read from investments only — not from linked transactions — to avoid double-counting
    const totalInvestedThisYear = investments
      .filter(i =>
        i.status === 'purchased' &&
        i.purchase_date !== null &&
        i.purchase_date >= yearStart &&
        i.purchase_date <= yearEnd
      )
      .reduce((s, i) => s + i.amount, 0)

    return { investments, totalPlanned, totalInvestedThisYear }
  }, [userId])
}

// When status=purchased and account_id is set, a linked expense transaction must exist.
// This function reconciles the linked transaction against the new state of the investment.
async function reconcileLinkedTx(
  inv: Investment,
  changes: Partial<Investment>
): Promise<string | null> {
  const merged = { ...inv, ...changes }
  const shouldHave = merged.status === 'purchased' && !!merged.account_id
  const hasTx = !!inv.transaction_id

  const txDate = merged.purchase_date ?? format(new Date(), 'yyyy-MM-dd')

  if (shouldHave && !hasTx) {
    const tx = await createTransaction({
      user_id: inv.user_id,
      type: 'expense',
      amount: merged.amount,
      account_id: merged.account_id!,
      to_account_id: null,
      // category_id intentionally null — avoids consuming category budgets
      category_id: null,
      note: merged.name,
      date: txDate,
      time: null,
      group_expense_id: null,
      budget_id: null,
      is_settlement: null,
    })
    return tx.id
  }

  if (shouldHave && hasTx) {
    await updateTransaction(inv.transaction_id!, {
      amount: merged.amount,
      account_id: merged.account_id!,
      date: txDate,
      note: merged.name,
    })
    return inv.transaction_id!
  }

  if (!shouldHave && hasTx) {
    await softDeleteTransaction(inv.transaction_id!)
    return null
  }

  return inv.transaction_id ?? null
}

export async function createInvestment(
  data: Omit<Investment, 'id' | 'client_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'version' | 'transaction_id'>
): Promise<Investment> {
  const now = new Date().toISOString()
  const id = crypto.randomUUID()

  // Build a stub so reconcileLinkedTx can compute the diff
  const stub = { ...data, id, transaction_id: null } as Investment
  const transaction_id = await reconcileLinkedTx(stub, {})

  const record: Investment = {
    ...data,
    transaction_id,
    id,
    client_id: nanoid(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.investments.add(record)
  // transaction enqueue already happened inside createTransaction above (before this insert)
  await enqueue('investments', id, 'insert', record as unknown as Record<string, unknown>)
  await logAudit({ userId: record.user_id, entity: 'investments', entityId: id, action: 'create', after: record as unknown as Record<string, unknown> })
  return record
}

export async function updateInvestment(id: string, changes: Partial<Investment>) {
  const now = new Date().toISOString()
  const before = await db.investments.get(id)
  if (!before) return

  const transaction_id = await reconcileLinkedTx(before, changes)

  await db.investments.update(id, { ...changes, transaction_id, updated_at: now })
  const full = await db.investments.get(id)
  if (full) {
    await enqueue('investments', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'investments', entityId: id, action: 'update', before: before as unknown as Record<string, unknown>, after: full as unknown as Record<string, unknown> })
  }
}

export async function markPurchased(id: string, purchaseDate: string) {
  await updateInvestment(id, { status: 'purchased', purchase_date: purchaseDate })
}

export async function softDeleteInvestment(id: string) {
  const now = new Date().toISOString()
  const before = await db.investments.get(id)
  if (!before) return

  // Delete the linked expense transaction first so the wallet balance is restored
  if (before.transaction_id) {
    await softDeleteTransaction(before.transaction_id)
  }

  await db.investments.update(id, { deleted_at: now, updated_at: now })
  const full = await db.investments.get(id)
  if (full) {
    await enqueue('investments', id, 'update', full as unknown as Record<string, unknown>)
    await logAudit({ userId: full.user_id, entity: 'investments', entityId: id, action: 'delete', before: before as unknown as Record<string, unknown> })
  }
}
