import type { Account, Category, DebtCounterparty, DebtEvent } from './db'

export interface AccountWithBalance extends Account {
  current_balance: number
}

export interface CategoryWithChildren extends Category {
  children: Category[]
}

export interface DebtSummary {
  counterparty: DebtCounterparty
  balance: number
  events: DebtEvent[]
}

export interface GroupSettlement {
  from_user_id: string
  to_user_id: string
  amount: number
}
