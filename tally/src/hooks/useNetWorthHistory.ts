import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { subMonths, endOfMonth, format } from 'date-fns'

export interface NetWorthPoint {
  date: string
  netWorth: number
  assets: number
  liabilities: number
}

export function useNetWorthHistory(
  userId: string | null | undefined,
  months = 12
): NetWorthPoint[] | undefined {
  return useLiveQuery(async () => {
    if (!userId) return []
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
    const now = new Date()
    return Array.from({ length: months }, (_, i) => {
      const monthEnd = endOfMonth(subMonths(now, months - 1 - i))
      const monthEndStr = format(monthEnd, 'yyyy-MM-dd')
      const balances: Record<string, number> = {}
      for (const acc of accounts) balances[acc.id] = acc.initial_balance
      for (const tx of transactions) {
        if (tx.date > monthEndStr) continue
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
      let assets = 0, liabilities = 0
      for (const acc of accounts) {
        const bal = balances[acc.id] ?? 0
        if (acc.account_class === 'wallet') assets += bal
        else liabilities += Math.abs(bal)
      }
      return { date: monthEndStr, netWorth: assets - liabilities, assets, liabilities }
    })
  }, [userId, months])
}
