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
  'investments',
] as const

type SyncableTable = typeof SYNCABLE_TABLES[number]

const MAX_ATTEMPTS = 5
const PAGE_SIZE = 500

// Convert empty-string values to null for date-typed fields before pushing to
// Postgres. Date columns reject "" with "invalid input syntax for type date".
// Scoped to keys named 'date' or ending in '_date' only — avoids nulling text
// fields like description that legitimately store empty strings.
function sanitizeDateFields(payload: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(payload)) {
    out[k] = (v === '' && (k === 'date' || k.endsWith('_date'))) ? null : v
  }
  return out
}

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
      // One-time rescue: items that exhausted MAX_ATTEMPTS before the FK-order,
      // RLS, amount-check, and date-sanitize fixes were deployed are permanently
      // skipped. Run this once per device to give them a clean retry.
      const RESET_KEY = 'sync_queue_reset_v3'
      if (typeof localStorage !== 'undefined' && !localStorage.getItem(RESET_KEY)) {
        const stuck = await db.sync_queue.filter(item => item.attempts >= MAX_ATTEMPTS).toArray()
        for (const item of stuck) {
          await db.sync_queue.update(item.id!, { attempts: 0, last_error: null })
        }
        localStorage.setItem(RESET_KEY, '1')
      }

      // Order by auto-increment id, not created_at — multiple items created within
      // the same millisecond share an identical created_at, making that sort order
      // undefined. The FK chain (transaction → group_expense → splits) must be
      // pushed in insertion order, which ++id guarantees.
      const queue = await db.sync_queue.orderBy('id').toArray()

      const eligible = queue.filter(item => item.attempts < MAX_ATTEMPTS)

      for (const item of eligible) {
        try {
          if (item.operation === 'delete') {
            await this.supabase
              .from(item.table_name)
              .update({ deleted_at: new Date().toISOString() })
              .eq('id', item.record_id)
          } else if (item.operation === 'update') {
            // Use .update() not .upsert() for cross-user rows (e.g. a group
            // member marking someone else's split as settled). upsert compiles
            // to INSERT … ON CONFLICT DO UPDATE which evaluates INSERT-path RLS
            // first — failing when auth.uid() ≠ row.user_id. A plain .update()
            // only evaluates UPDATE policies (splits_self_settle, etc.).
            const payload = sanitizeDateFields(JSON.parse(item.payload))
            const { error } = await this.supabase
              .from(item.table_name)
              .update(payload)
              .eq('id', item.record_id)
            if (error) throw new Error(error.message)
          } else {
            // insert — upsert is safe here: the pushing user created the row,
            // so user_id == auth.uid() and the creator policy allows INSERT.
            const payload = sanitizeDateFields(JSON.parse(item.payload))
            const { error } = await this.supabase
              .from(item.table_name)
              .upsert(payload, { onConflict: 'id' })
            if (error) throw new Error(error.message)
          }

          await db.sync_queue.delete(item.id!)
        } catch (err) {
          console.error('[sync:push] failed', item.table_name, String(err))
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
      // getSession may make a network call to refresh an expired token.
      // Treat fetch failures as transient offline — skip this pull cycle rather
      // than throwing and setting the SyncProvider status to 'error'.
      let session: Awaited<ReturnType<typeof this.supabase.auth.getSession>>['data']['session']
      try {
        const { data } = await this.supabase.auth.getSession()
        session = data.session
      } catch {
        return
      }
      if (!session?.user) return

      for (const tableName of SYNCABLE_TABLES) {
        const watermark = await db.watermarks.get(tableName)
        const since = watermark?.last_pulled_at ?? '1970-01-01T00:00:00.000Z'

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const table = (db as any)[tableName]
        let from = 0
        let tableError = false
        // Track the highest server-side updated_at seen so we advance the
        // watermark to server time, not client time. Using client time as the
        // watermark causes permanent misses when the server clock is behind the
        // client: rows with updated_at between serverNow and clientNow are
        // skipped on every subsequent pull.
        let maxServerUpdatedAt: string | null = null

        while (true) {
          const { data, error } = await this.supabase
            .from(tableName)
            .select('*')
            .gt('updated_at', since)
            .order('updated_at', { ascending: true })
            .range(from, from + PAGE_SIZE - 1)

          if (error) { tableError = true; break }
          if (!data || data.length === 0) break

          for (const row of data) {
            const local = await table.get(row.id)
            if (!local) {
              // Don't resurrect rows the server has already soft-deleted
              if (!row.deleted_at) await table.put(row)
            } else if (row.updated_at > local.updated_at) {
              await table.put(row)
            }
            if (!maxServerUpdatedAt || row.updated_at > maxServerUpdatedAt) {
              maxServerUpdatedAt = row.updated_at
            }
          }

          if (data.length < PAGE_SIZE) break
          from += PAGE_SIZE
        }

        // Only advance the watermark when the pull succeeded AND we actually
        // received rows. Using the max server updated_at (not client time)
        // prevents clock-skew gaps on the next pull.
        if (!tableError && maxServerUpdatedAt) {
          await db.watermarks.put({
            table_name: tableName,
            last_pulled_at: maxServerUpdatedAt,
          })
        }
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
