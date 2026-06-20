import React, { createContext, useContext, useState, ReactNode } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────────

export type TxType = 'expense' | 'income' | 'transfer'

export interface Account {
  id: string; name: string; emoji: string; type: string; balance: number; isDefault: boolean
}
export interface Category {
  id: string; name: string; icon: string; type: 'expense' | 'income'; parentId: string | null
  color?: string
}
export interface GroupMember {
  id: string; name: string; balance: number
}
export interface Group {
  id: string; name: string; purpose: string
  members: GroupMember[]; balance: number
}
export interface Transaction {
  id: string; type: TxType; amount: number; accountId: string; toAccountId?: string
  categoryId: string | null; groupId: string | null; note: string; date: string; time: string
}

export type DebtEventType = 'lend' | 'borrow' | 'repayment_received' | 'repayment_made' | 'adjustment'
export interface DebtCounterparty {
  id: string; name: string; notes: string
}
export interface DebtEvent {
  id: string; counterpartyId: string; type: DebtEventType; amount: number
  accountId: string; date: string; note: string
}

export type InvestmentStatus = 'planned' | 'purchased'
export interface Investment {
  id: string; name: string; amount: number; currentValue: number; status: InvestmentStatus
  categoryId: string | null; accountId: string | null; note: string; date: string
}

export type BudgetKind = 'monthly' | 'temporary'
export interface Budget {
  id: string; name: string; emoji: string; categoryId: string | null
  kind: BudgetKind; limit: number; spent: number; rollover: boolean
  startDate?: string; endDate?: string // ISO yyyy-mm-dd, temporary only
}

// ── Seed data ──────────────────────────────────────────────────────────────────

const SEED_ACCOUNTS: Account[] = [
  { id: 'a1', name: 'City Bank',    emoji: '🏦', type: 'Bank',           balance: 142000, isDefault: true },
  { id: 'a2', name: 'bKash',        emoji: '💳', type: 'Mobile Banking', balance: 8550,   isDefault: false },
  { id: 'a3', name: 'Cash',         emoji: '💵', type: 'Cash',           balance: 5200,   isDefault: false },
  { id: 'a4', name: 'Dutch-Bangla',          emoji: '🏦', type: 'Bank',        balance: 47800,    isDefault: false },
  { id: 'a5', name: 'Standard Chartered CC', emoji: '💳', type: 'Credit Card', balance: -87000,   isDefault: false },
  { id: 'a6', name: 'Home Loan',             emoji: '🏠', type: 'Loan',        balance: -2340000, isDefault: false },
]

const SEED_CATEGORIES: Category[] = [
  // Expense parents
  { id: 'c1',  name: 'Food & Drink',  icon: '🍴', type: 'expense', parentId: null },
  { id: 'c2',  name: 'Transport',     icon: '🚗', type: 'expense', parentId: null },
  { id: 'c3',  name: 'Shopping',      icon: '🛍️', type: 'expense', parentId: null },
  { id: 'c4',  name: 'Bills',         icon: '📋', type: 'expense', parentId: null },
  { id: 'c5',  name: 'Fun',           icon: '🎮', type: 'expense', parentId: null },
  { id: 'c6',  name: 'Health',        icon: '💊', type: 'expense', parentId: null },
  // Food & Drink children
  { id: 'c1a', name: 'Dining Out',    icon: '🍜', type: 'expense', parentId: 'c1' },
  { id: 'c1b', name: 'Coffee',        icon: '☕', type: 'expense', parentId: 'c1' },
  { id: 'c1c', name: 'Groceries',     icon: '🛒', type: 'expense', parentId: 'c1' },
  // Transport children
  { id: 'c2a', name: 'Ride Share',    icon: '🛺', type: 'expense', parentId: 'c2' },
  { id: 'c2b', name: 'Fuel',          icon: '⛽', type: 'expense', parentId: 'c2' },
  // Income
  { id: 'i1',  name: 'Salary',        icon: '💼', type: 'income',  parentId: null },
  { id: 'i2',  name: 'Freelance',     icon: '💻', type: 'income',  parentId: null },
  { id: 'i3',  name: 'Investment',    icon: '📈', type: 'income',  parentId: null },
]

// Member balance convention: 'You' (u1) balance equals the group's overall
// `balance` (your net position), and every group's member balances sum to zero
// (each debt nets out against the members who owe it).
const SEED_GROUPS: Group[] = [
  {
    id: 'g1', name: "Cox's Bazar Trip", purpose: 'trip', balance: 4500,
    members: [
      { id: 'u1', name: 'You', balance: 4500 },
      { id: 'u2', name: 'Rafiq', balance: -2250 },
      { id: 'u3', name: 'Sadia', balance: -2250 },
    ],
  },
  {
    id: 'g2', name: 'Household', purpose: 'household', balance: -1200,
    members: [
      { id: 'u1', name: 'You', balance: -1200 },
      { id: 'u4', name: 'Tanvir', balance: 1200 },
    ],
  },
]

const SEED_TRANSACTIONS: Transaction[] = [
  { id: 't1',  type: 'expense', amount: 180,    accountId: 'a1', categoryId: 'c1b', groupId: null, note: '',               date: '2026-06-05', time: '09:42' },
  { id: 't2',  type: 'expense', amount: 340,    accountId: 'a1', categoryId: 'c2a', groupId: null, note: 'Pathao ride',    date: '2026-06-05', time: '08:10' },
  { id: 't3',  type: 'expense', amount: 1820,   accountId: 'a1', categoryId: 'c1c', groupId: null, note: 'Agora weekly',   date: '2026-06-05', time: '07:30' },
  { id: 't4',  type: 'income',  amount: 145000, accountId: 'a1', categoryId: 'i1',  groupId: null, note: 'Monthly salary', date: '2026-06-04', time: '09:00' },
  { id: 't5',  type: 'expense', amount: 3200,   accountId: 'a1', categoryId: 'c4',  groupId: null, note: 'DESCO bill',     date: '2026-06-03', time: '14:00' },
  { id: 't6',  type: 'expense', amount: 5550,   accountId: 'a2', categoryId: 'c5',  groupId: null, note: 'Steam games',    date: '2026-06-03', time: '11:00' },
  { id: 't7',  type: 'expense', amount: 2400,   accountId: 'a1', categoryId: 'c1',  groupId: null, note: 'Lunch meeting',  date: '2026-06-02', time: '13:00' },
  { id: 't8',  type: 'expense', amount: 680,    accountId: 'a3', categoryId: 'c2a', groupId: null, note: 'CNG',            date: '2026-06-01', time: '10:00' },
  { id: 't9',  type: 'expense', amount: 4200,   accountId: 'a1', categoryId: 'c3',  groupId: null, note: 'Daraz order',    date: '2026-05-30', time: '16:00' },
  { id: 't10', type: 'expense', amount: 890,    accountId: 'a2', categoryId: 'c1b', groupId: null, note: 'Coffee week',    date: '2026-05-28', time: '09:00' },
  { id: 't11', type: 'expense', amount: 12000,  accountId: 'a1', categoryId: 'c6',  groupId: null, note: 'Doctor visit',   date: '2026-05-25', time: '11:30' },
  { id: 't12', type: 'expense', amount: 3100,   accountId: 'a1', categoryId: 'c4',  groupId: null, note: 'Internet bill',  date: '2026-05-20', time: '09:00' },
  { id: 't13', type: 'expense', amount: 760,    accountId: 'a3', categoryId: 'c2',  groupId: null, note: 'Bus fare',       date: '2026-06-06', time: '08:30' },
  { id: 't14', type: 'expense', amount: 2800,   accountId: 'a1', categoryId: 'c1',  groupId: null, note: 'Family dinner',  date: '2026-06-07', time: '20:00' },
  { id: 't15', type: 'expense', amount: 1500,   accountId: 'a1', categoryId: 'c5',  groupId: null, note: 'Movie tickets',  date: '2026-06-08', time: '19:00' },
  { id: 't16', type: 'expense', amount: 6000,   accountId: 'a1', categoryId: 'c1a', groupId: 'g1', note: 'Beach BBQ dinner',     date: '2026-05-22', time: '19:30' },
  { id: 't17', type: 'expense', amount: 3500,   accountId: 'a3', categoryId: 'c2a', groupId: 'g1', note: "Cox's Bazar bus",      date: '2026-05-21', time: '06:00' },
  { id: 't18', type: 'expense', amount: 4800,   accountId: 'a1', categoryId: 'c1c', groupId: 'g2', note: 'Weekly groceries',     date: '2026-06-09', time: '18:00' },
  { id: 't19', type: 'expense', amount: 2200,   accountId: 'a4', categoryId: 'c4',  groupId: 'g2', note: 'Shared internet bill', date: '2026-06-08', time: '10:00' },
]

const SEED_DEBT_COUNTERPARTIES: DebtCounterparty[] = [
  { id: 'cp1', name: 'Rafiq', notes: 'Friend from work' },
  { id: 'cp2', name: 'Sadia', notes: 'Roommate' },
]

const SEED_DEBT_EVENTS: DebtEvent[] = [
  { id: 'd1', counterpartyId: 'cp1', type: 'lend',               amount: 8000, accountId: 'a1', date: '2026-05-15', note: 'Emergency loan' },
  { id: 'd2', counterpartyId: 'cp2', type: 'lend',               amount: 5000, accountId: 'a1', date: '2026-05-20', note: 'Concert tickets' },
  { id: 'd3', counterpartyId: 'cp2', type: 'repayment_received', amount: 600,  accountId: 'a1', date: '2026-06-01', note: 'Partial repayment' },
]

const SEED_INVESTMENTS: Investment[] = [
  { id: 'inv1', name: 'Index Fund - DSE30', amount: 100000, currentValue: 62000, status: 'purchased', categoryId: 'i3', accountId: 'a1', note: '', date: '2026-06-05' },
  { id: 'inv2', name: 'Gold (5 tola)',      amount: 75000,  currentValue: 75000, status: 'purchased', categoryId: 'i3', accountId: null, note: '', date: '2026-06-04' },
  { id: 'inv3', name: 'Tech Startup Seed',  amount: 28550,  currentValue: 0,     status: 'planned',   categoryId: 'i3', accountId: null, note: 'Pending due diligence', date: '2026-06-08' },
]

const SEED_BUDGETS: Budget[] = [
  { id: 'b1', name: 'Food & Drink',  emoji: '🍴', categoryId: 'c1', kind: 'monthly', limit: 12000, spent: 6660,  rollover: true },
  { id: 'b2', name: 'Bills',         emoji: '📋', categoryId: 'c4', kind: 'monthly', limit: 35000, spent: 31640, rollover: false },
  { id: 'b3', name: 'Transport',     emoji: '🚗', categoryId: 'c2', kind: 'monthly', limit: 4500,  spent: 1540,  rollover: false },
  { id: 'b4', name: 'Entertainment', emoji: '🎮', categoryId: 'c5', kind: 'monthly', limit: 3000,  spent: 3400,  rollover: false },
  { id: 'b5', name: "Cox's Bazar Trip", emoji: '✈️', categoryId: null, kind: 'temporary', limit: 45000, spent: 18000, rollover: false, startDate: '2026-06-01', endDate: '2026-06-30' },
  { id: 'b6', name: 'Eid Gifts',     emoji: '🎁', categoryId: null, kind: 'temporary', limit: 8000,  spent: 5200,  rollover: false, startDate: '2026-06-01', endDate: '2026-06-30' },
]

// ── Context ────────────────────────────────────────────────────────────────────

interface StoreCtx {
  transactions: Transaction[]
  accounts:     Account[]
  categories:   Category[]
  groups:        Group[]
  debtCounterparties: DebtCounterparty[]
  debtEvents:         DebtEvent[]
  investments:        Investment[]
  budgets:            Budget[]
  darkMode: boolean
  addTransaction:    (t: Omit<Transaction, 'id'>) => void
  updateTransaction: (t: Transaction) => void
  deleteTransaction: (id: string) => void
  addCategory:    (c: Omit<Category, 'id'>) => void
  updateCategory: (c: Category) => void
  deleteCategory: (id: string) => void
  addDebtCounterparty: (c: Omit<DebtCounterparty, 'id'>) => DebtCounterparty
  addDebtEvent: (e: Omit<DebtEvent, 'id'>) => void
  addInvestment:    (i: Omit<Investment, 'id'>) => void
  updateInvestment: (i: Investment) => void
  deleteInvestment: (id: string) => void
  addBudget:    (b: Omit<Budget, 'id'>) => void
  updateBudget: (b: Budget) => void
  deleteBudget: (id: string) => void
  toggleDarkMode: () => void
  resetAllData: () => void
}

const Ctx = createContext<StoreCtx | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>(SEED_TRANSACTIONS)
  const [accounts]    = useState<Account[]>(SEED_ACCOUNTS)
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES)
  const [groups]      = useState<Group[]>(SEED_GROUPS)
  const [debtCounterparties, setDebtCounterparties] = useState<DebtCounterparty[]>(SEED_DEBT_COUNTERPARTIES)
  const [debtEvents, setDebtEvents] = useState<DebtEvent[]>(SEED_DEBT_EVENTS)
  const [investments, setInvestments] = useState<Investment[]>(SEED_INVESTMENTS)
  const [budgets, setBudgets] = useState<Budget[]>(SEED_BUDGETS)
  const [darkMode, setDarkMode] = useState(false)

  function addTransaction(t: Omit<Transaction, 'id'>) {
    const id = `t${Date.now()}`
    setTransactions(prev => [{ ...t, id }, ...prev])
  }
  function updateTransaction(t: Transaction) {
    setTransactions(prev => prev.map(x => x.id === t.id ? t : x))
  }
  function deleteTransaction(id: string) {
    setTransactions(prev => prev.filter(x => x.id !== id))
  }

  function addCategory(c: Omit<Category, 'id'>) {
    const id = `cat${Date.now()}`
    setCategories(prev => [...prev, { ...c, id }])
  }
  function updateCategory(c: Category) {
    setCategories(prev => prev.map(x => x.id === c.id ? c : x))
  }
  function deleteCategory(id: string) {
    setCategories(prev => prev.filter(x => x.id !== id && x.parentId !== id))
  }

  function addDebtCounterparty(c: Omit<DebtCounterparty, 'id'>) {
    const counterparty: DebtCounterparty = { ...c, id: `cp${Date.now()}` }
    setDebtCounterparties(prev => [...prev, counterparty])
    return counterparty
  }

  function addDebtEvent(e: Omit<DebtEvent, 'id'>) {
    const id = `d${Date.now()}`
    setDebtEvents(prev => [{ ...e, id }, ...prev])
  }

  function addInvestment(i: Omit<Investment, 'id'>) {
    const id = `inv${Date.now()}`
    setInvestments(prev => [{ ...i, id }, ...prev])
  }
  function updateInvestment(i: Investment) {
    setInvestments(prev => prev.map(x => x.id === i.id ? i : x))
  }
  function deleteInvestment(id: string) {
    setInvestments(prev => prev.filter(x => x.id !== id))
  }

  function addBudget(b: Omit<Budget, 'id'>) {
    const id = `bud${Date.now()}`
    setBudgets(prev => [...prev, { ...b, id }])
  }
  function updateBudget(b: Budget) {
    setBudgets(prev => prev.map(x => x.id === b.id ? b : x))
  }
  function deleteBudget(id: string) {
    setBudgets(prev => prev.filter(x => x.id !== id))
  }

  function toggleDarkMode() {
    setDarkMode(prev => !prev)
  }

  function resetAllData() {
    setTransactions(SEED_TRANSACTIONS)
    setCategories(SEED_CATEGORIES)
    setDebtCounterparties(SEED_DEBT_COUNTERPARTIES)
    setDebtEvents(SEED_DEBT_EVENTS)
    setInvestments(SEED_INVESTMENTS)
    setBudgets(SEED_BUDGETS)
  }

  return (
    <Ctx.Provider value={{
      transactions, accounts, categories, groups,
      debtCounterparties, debtEvents, investments, budgets, darkMode,
      addTransaction, updateTransaction, deleteTransaction,
      addCategory, updateCategory, deleteCategory,
      addDebtCounterparty, addDebtEvent, addInvestment, updateInvestment, deleteInvestment,
      addBudget, updateBudget, deleteBudget,
      toggleDarkMode, resetAllData,
    }}>
      {children}
    </Ctx.Provider>
  )
}

export function useStore() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
