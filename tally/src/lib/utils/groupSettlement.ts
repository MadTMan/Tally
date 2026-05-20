import type { GroupSettlement } from '@/types'

interface Balance {
  userId: string
  amount: number
}

export function minimizeDebts(balances: Balance[]): GroupSettlement[] {
  const creditors = balances
    .filter(b => b.amount > 0.01)
    .map(b => ({ ...b }))
    .sort((a, b) => b.amount - a.amount)

  const debtors = balances
    .filter(b => b.amount < -0.01)
    .map(b => ({ ...b }))
    .sort((a, b) => a.amount - b.amount)

  const settlements: GroupSettlement[] = []
  let ci = 0
  let di = 0

  while (ci < creditors.length && di < debtors.length) {
    const credit = creditors[ci]
    const debt = debtors[di]
    const amount = Math.min(credit.amount, Math.abs(debt.amount))

    settlements.push({
      from_user_id: debt.userId,
      to_user_id: credit.userId,
      amount: parseFloat(amount.toFixed(2)),
    })

    credit.amount -= amount
    debt.amount += amount

    if (credit.amount < 0.01) ci++
    if (Math.abs(debt.amount) < 0.01) di++
  }

  return settlements
}
