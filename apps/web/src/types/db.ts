// Sync metadata present on every syncable entity
export interface SyncMeta {
  id: string
  client_id: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
  version: number
  user_id: string
}

export type AccountClass = 'wallet' | 'liability'
export type AccountType = 'cash' | 'bank' | 'mobile_money' | 'debit_card' | 'credit_card' | 'loan' | 'other'
export interface Account extends SyncMeta {
  name: string
  account_class: AccountClass
  type: AccountType
  initial_balance: number
  currency: string
  is_default: boolean
  order: number
  archived_at: string | null
}

export type TransactionType = 'expense' | 'income' | 'transfer' | 'debt_event'
export interface Transaction extends SyncMeta {
  type: TransactionType
  amount: number
  account_id: string
  to_account_id: string | null
  category_id: string | null
  note: string | null
  date: string
  time?: string | null
  group_expense_id: string | null
  budget_id: string | null
  is_settlement: boolean | null
}

export type CategoryType = 'income' | 'expense'

export interface Category extends SyncMeta {
  name: string
  icon: string
  color: string
  type: CategoryType
  parent_id: string | null
  order: number
}

export type DebtEventType = 'lend' | 'borrow' | 'repayment_received' | 'repayment_made' | 'adjustment'
export interface DebtCounterparty extends SyncMeta {
  name: string
  notes: string | null
}
export interface DebtEvent extends SyncMeta {
  counterparty_id: string
  type: DebtEventType
  amount: number
  currency: string
  account_id: string
  due_date: string | null
  note: string | null
  notification_enabled: boolean
  notification_fired_at: string | null
  linked_event_ids: string[] | null
  transaction_id: string | null
}

export type GroupPurpose = 'trip' | 'household' | 'event' | 'other'
export interface Group extends SyncMeta {
  name: string
  purpose: GroupPurpose
  start_date: string | null
  end_date: string | null
  admin_user_id: string
  budget_id: string | null
}

export type MemberStatus = 'active' | 'inactive'
export interface GroupMembership extends SyncMeta {
  group_id: string
  member_user_id: string
  display_name: string
  email: string
  status: MemberStatus
  deactivated_at: string | null
  deactivated_by: string | null
}

export type SplitMethod = 'equal' | 'exact' | 'percentage' | 'shares'
export interface GroupExpense extends SyncMeta {
  transaction_id: string
  group_id: string
  paid_by_user_id: string
  split_method: SplitMethod
  total_amount: number
  description: string
}

export interface GroupExpenseSplit extends SyncMeta {
  group_expense_id: string
  member_user_id: string
  amount: number
  share_value: number | null
  is_settled: boolean
  settled_at: string | null
}

export type BudgetType = 'recurring' | 'temporary'
export interface Budget extends SyncMeta {
  name: string
  type: BudgetType
  category_ids: string[]
  amount: number
  start_date: string
  end_date: string | null
  rollover_enabled: boolean
  rollover_balance: number
  last_rollover_month: string | null
  group_id: string | null
}

export type InvestmentStatus = 'planned' | 'purchased'
export interface Investment extends SyncMeta {
  name: string
  amount: number
  status: InvestmentStatus
  purchase_date: string | null   // ISO "YYYY-MM-DD" or null
  category_id: string | null
  account_id: string | null
  transaction_id: string | null  // soft ref — expense tx auto-created when purchased + wallet set
  note: string | null
}

export interface GroupInvitation {
  id: string
  token: string
  group_id: string
  created_by: string
  expires_at: string
  accepted_at: string | null
  accepted_by: string | null
  created_at: string
}

export interface SyncQueueItem {
  id?: number
  table_name: string
  record_id: string
  operation: 'insert' | 'update' | 'delete'
  payload: string
  created_at: string
  attempts: number
  last_error: string | null
}

export interface Watermark {
  table_name: string
  last_pulled_at: string
}

export interface AuditLog {
  id: string
  user_id: string
  entity: string
  entity_id: string
  action: 'create' | 'update' | 'delete'
  before_snapshot: Record<string, unknown> | null
  after_snapshot: Record<string, unknown> | null
  created_at: string
}
