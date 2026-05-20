import { db } from '@/lib/db'
import type { Budget } from '@/types'
import { startOfMonth, endOfMonth, differenceInDays, parseISO } from 'date-fns'

export async function computeBudgetSpend(budget: Budget): Promise<number> {
  const now = new Date()
  const periodStart = budget.type === 'recurring'
    ? startOfMonth(now).toISOString().split('T')[0]
    : budget.start_date
  const periodEnd = budget.type === 'recurring'
    ? endOfMonth(now).toISOString().split('T')[0]
    : (budget.end_date ?? endOfMonth(now).toISOString().split('T')[0])

  const transactions = await db.transactions
    .where('user_id').equals(budget.user_id)
    .and(t =>
      t.deleted_at === null &&
      t.type === 'expense' &&
      t.date >= periodStart &&
      t.date <= periodEnd &&
      (budget.category_ids.length === 0 || (t.category_id !== null && budget.category_ids.includes(t.category_id)))
    )
    .toArray()

  return transactions.reduce((sum, t) => sum + t.amount, 0)
}

export function getRemainingBudget(budget: Budget, spent: number) {
  const effective = budget.amount + budget.rollover_balance
  const remaining = effective - spent
  const percentUsed = Math.min((spent / effective) * 100, 100)

  const now = new Date()
  const end = budget.end_date
    ? parseISO(budget.end_date)
    : endOfMonth(now)
  const daysLeft = Math.max(differenceInDays(end, now), 0)

  return { remaining, percentUsed, daysLeft, effective }
}

export async function processMonthlyRollover(userId: string): Promise<void> {
  const STORAGE_KEY = `tally_rollover_last_run_${userId}`
  const lastRun = localStorage.getItem(STORAGE_KEY)
  const now = new Date()
  const thisMonthKey = `${now.getFullYear()}-${now.getMonth()}`

  if (lastRun === thisMonthKey) return

  const budgets = await db.budgets
    .where('user_id').equals(userId)
    .and(b => b.deleted_at === null && b.type === 'recurring' && b.rollover_enabled)
    .toArray()

  for (const budget of budgets) {
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const lastPeriodStart = startOfMonth(lastMonth).toISOString().split('T')[0]
    const lastPeriodEnd = endOfMonth(lastMonth).toISOString().split('T')[0]

    const lastMonthTransactions = await db.transactions
      .where('user_id').equals(userId)
      .and(t =>
        t.deleted_at === null &&
        t.type === 'expense' &&
        t.date >= lastPeriodStart &&
        t.date <= lastPeriodEnd &&
        (budget.category_ids.length === 0 || (t.category_id !== null && budget.category_ids.includes(t.category_id)))
      )
      .toArray()

    const lastMonthSpend = lastMonthTransactions.reduce((s, t) => s + t.amount, 0)
    const unused = budget.amount - lastMonthSpend

    // Only positive carry-forward — overspend resets to 0
    const newRollover = Math.max(unused, 0)

    await db.budgets.update(budget.id, {
      rollover_balance: newRollover,
      updated_at: now.toISOString(),
    })
  }

  localStorage.setItem(STORAGE_KEY, thisMonthKey)
}
