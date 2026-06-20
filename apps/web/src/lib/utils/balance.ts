import { db } from '@/lib/db'

export async function computeAccountBalance(accountId: string): Promise<number> {
  const account = await db.accounts.get(accountId)
  if (!account) return 0

  const transactions = await db.transactions
    .where('account_id').equals(accountId)
    .and(t => t.deleted_at === null)
    .toArray()

  const incomingTransfers = await db.transactions
    .where('to_account_id').equals(accountId)
    .and(t => t.deleted_at === null && t.type === 'transfer')
    .toArray()

  let balance = account.initial_balance

  for (const t of transactions) {
    if (t.type === 'income') balance += t.amount
    else if (t.type === 'expense') balance -= t.amount
    else if (t.type === 'transfer') balance -= t.amount
    // debt_event transactions do not affect wallet balance directly
  }

  for (const t of incomingTransfers) {
    balance += t.amount
  }

  return balance
}
