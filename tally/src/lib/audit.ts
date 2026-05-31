import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import type { AuditLog } from '@/types'

export async function logAudit(params: {
  userId: string
  entity: string
  entityId: string
  action: 'create' | 'update' | 'delete'
  before?: Record<string, unknown> | null
  after?: Record<string, unknown> | null
}) {
  const record: AuditLog = {
    id: crypto.randomUUID(),
    user_id: params.userId,
    entity: params.entity,
    entity_id: params.entityId,
    action: params.action,
    before_snapshot: params.before ?? null,
    after_snapshot: params.after ?? null,
    created_at: new Date().toISOString(),
  }
  await db.audit_log.add(record)
  await enqueue('audit_log', record.id, 'insert', record as unknown as Record<string, unknown>)
}
