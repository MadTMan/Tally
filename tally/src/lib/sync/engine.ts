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

const MAX_ATTEMPTS = 5
const PAGE_SIZE = 500

export class SyncEngine {
  private _supabase: ReturnType<typeof createClient> | null = null
  private get supabase() {
    if (!this._supabase) this._supabase = createClient()
    return this._supabase
  }
  private isPushing = false
  private isPulling = false

  async push() {
    if (this.isPushing) return
    this.isPushing = true

    try {
      const queue = await db.sync_queue.orderBy('created_at').toArray()
      // Skip items that have exceeded the retry limit
      const eligible = queue.filter(item => item.attempts < MAX_ATTEMPTS)

      for (const item of eligible) {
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
      this.isPushing = false
    }
  }

  async pull() {
    if (this.isPulling) return
    this.isPulling = true

    try {
      const { data: { user } } = await this.supabase.auth.getUser()
      if (!user) return

      for (const tableName of SYNCABLE_TABLES) {
        const watermark = await db.watermarks.get(tableName)
        const since = watermark?.last_pulled_at ?? '1970-01-01T00:00:00.000Z'

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const table = (db as any)[tableName]
        let from = 0

        while (true) {
          const { data, error } = await this.supabase
            .from(tableName)
            .select('*')
            .gt('updated_at', since)
            .order('updated_at', { ascending: true })
            .range(from, from + PAGE_SIZE - 1)

          if (error || !data || data.length === 0) break

          for (const row of data) {
            const local = await table.get(row.id)
            if (!local) {
              // Don't resurrect rows the server has already soft-deleted
              if (!row.deleted_at) await table.add(row)
            } else if (row.updated_at > local.updated_at) {
              await table.put(row)
            }
          }

          if (data.length < PAGE_SIZE) break
          from += PAGE_SIZE
        }

        await db.watermarks.put({
          table_name: tableName,
          last_pulled_at: new Date().toISOString(),
        })
      }
    } finally {
      this.isPulling = false
    }
  }

  async sync() {
    await this.push()
    await this.pull()
  }
}

export const syncEngine = new SyncEngine()
