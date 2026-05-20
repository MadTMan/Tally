import { db } from '@/lib/db'
import { createClient } from '@/lib/supabase/client'

const SYNCABLE_TABLES = [
  'accounts',
  'transactions',
  'categories',
  'debt_counterparties',
  'debt_events',
  'groups',
  'group_memberships',
  'group_expenses',
  'group_expense_splits',
  'budgets',
] as const

type SyncableTable = typeof SYNCABLE_TABLES[number]

export class SyncEngine {
  private _supabase: ReturnType<typeof createClient> | null = null
  private get supabase() {
    if (!this._supabase) this._supabase = createClient()
    return this._supabase
  }
  private isSyncing = false

  async push() {
    if (this.isSyncing) return
    this.isSyncing = true

    try {
      const queue = await db.sync_queue.orderBy('created_at').toArray()

      for (const item of queue) {
        try {
          if (item.operation === 'delete') {
            await this.supabase
              .from(item.table_name)
              .update({ deleted_at: new Date().toISOString() })
              .eq('id', item.record_id)
          } else {
            const payload = JSON.parse(item.payload)
            const { error } = await this.supabase
              .from(item.table_name)
              .upsert(payload, { onConflict: 'id' })
            if (error) throw new Error(error.message)
          }

          await db.sync_queue.delete(item.id!)
        } catch (err) {
          await db.sync_queue.update(item.id!, {
            attempts: item.attempts + 1,
            last_error: String(err),
          })
        }
      }
    } finally {
      this.isSyncing = false
    }
  }

  async pull() {
    const { data: { user } } = await this.supabase.auth.getUser()
    if (!user) return

    for (const tableName of SYNCABLE_TABLES) {
      const watermark = await db.watermarks.get(tableName)
      const since = watermark?.last_pulled_at ?? '1970-01-01T00:00:00.000Z'

      const { data, error } = await this.supabase
        .from(tableName)
        .select('*')
        .gt('updated_at', since)

      if (error || !data) continue

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const table = (db as any)[tableName]

      for (const row of data) {
        const local = await table.get(row.id)
        if (!local) {
          await table.add(row)
        } else if (row.updated_at > local.updated_at) {
          await table.put(row)
        }
      }

      await db.watermarks.put({
        table_name: tableName,
        last_pulled_at: new Date().toISOString(),
      })
    }
  }

  async sync() {
    await this.push()
    await this.pull()
  }
}

export const syncEngine = new SyncEngine()
