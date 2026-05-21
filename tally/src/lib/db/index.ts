import Dexie, { type Table } from 'dexie'
import type {
  Account, Transaction, Category, DebtCounterparty, DebtEvent,
  Group, GroupMembership, GroupExpense, GroupExpenseSplit,
  Budget, SyncQueueItem, Watermark
} from '@/types'

export class TallyDB extends Dexie {
  accounts!: Table<Account>
  transactions!: Table<Transaction>
  categories!: Table<Category>
  debt_counterparties!: Table<DebtCounterparty>
  debt_events!: Table<DebtEvent>
  groups!: Table<Group>
  group_memberships!: Table<GroupMembership>
  group_expenses!: Table<GroupExpense>
  group_expense_splits!: Table<GroupExpenseSplit>
  budgets!: Table<Budget>
  sync_queue!: Table<SyncQueueItem, number>
  watermarks!: Table<Watermark, string>

  constructor() {
    super('tally_v1')
    this.version(1).stores({
      accounts:             'id, user_id, updated_at, deleted_at, account_class, is_default',
      transactions:         'id, user_id, updated_at, deleted_at, date, account_id, type, category_id',
      categories:           'id, user_id, updated_at, deleted_at, parent_id',
      debt_counterparties:  'id, user_id, updated_at, deleted_at',
      debt_events:          'id, user_id, updated_at, deleted_at, counterparty_id, due_date',
      groups:               'id, user_id, updated_at, deleted_at',
      group_memberships:    'id, user_id, updated_at, deleted_at, group_id, member_user_id',
      group_expenses:       'id, user_id, updated_at, deleted_at, group_id, transaction_id',
      group_expense_splits: 'id, user_id, updated_at, deleted_at, group_expense_id, member_user_id',
      budgets:              'id, user_id, updated_at, deleted_at, type',
      sync_queue:           '++id, table_name, created_at',
      watermarks:           'table_name',
    })
    this.version(2).stores({
      categories: 'id, user_id, updated_at, deleted_at, parent_id, type',
    }).upgrade(tx =>
      tx.table('categories').toCollection().modify((c: Record<string, unknown>) => {
        if (!c.type) {
          c.type = (c.name as string) === 'Income' ? 'income' : 'expense'
        }
      })
    )
  }
}

export const db = new TallyDB()
