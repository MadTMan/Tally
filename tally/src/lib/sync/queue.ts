import { db } from '@/lib/db'
import type { SyncQueueItem } from '@/types'

export async function enqueue(
  table_name: string,
  record_id: string,
  operation: 'insert' | 'update' | 'delete',
  payload: Record<string, unknown>
) {
  const item: SyncQueueItem = {
    table_name,
    record_id,
    operation,
    payload: JSON.stringify(payload),
    created_at: new Date().toISOString(),
    attempts: 0,
    last_error: null,
  }
  await db.sync_queue.add(item)
}
