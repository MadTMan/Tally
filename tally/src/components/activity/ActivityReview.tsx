'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { useUser } from '@/hooks/useUser'
import { useAuditLog } from '@/hooks/useAuditLog'
import { db } from '@/lib/db'
import type { AuditLog } from '@/types'

interface Props {
  open: boolean
  onClose: () => void
}

const ACTION_COLORS: Record<string, string> = {
  create: 'var(--pos)',
  update: 'var(--ink)',
  delete: 'var(--neg)',
}

const ENTITY_LABELS: Record<string, string> = {
  transactions: 'Transaction',
  budgets: 'Budget',
  accounts: 'Account',
  debt_events: 'Debt event',
  debt_counterparties: 'Person',
  categories: 'Category',
}

async function restoreEntry(entry: AuditLog) {
  const { entity, entity_id, action, before_snapshot } = entry

  if (action === 'delete' && before_snapshot) {
    await db.table(entity).put({ ...before_snapshot, deleted_at: null, updated_at: new Date().toISOString() })
    return
  }

  if (action === 'update' && before_snapshot) {
    await db.table(entity).update(entity_id, { ...before_snapshot, updated_at: new Date().toISOString() })
    return
  }

  if (action === 'create') {
    const record = await db.table(entity).get(entity_id)
    if (record) {
      await db.table(entity).update(entity_id, { deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    }
    return
  }
}

function getEntityName(entry: AuditLog): string {
  const snap = entry.after_snapshot ?? entry.before_snapshot
  if (!snap) return entry.entity_id.slice(0, 8)
  const name = (snap.name ?? snap.note ?? snap.type ?? '') as string
  return name ? String(name).slice(0, 30) : entry.entity_id.slice(0, 8)
}

function DiffPanel({ before, after }: { before: Record<string, unknown> | null; after: Record<string, unknown> | null }) {
  if (!before && !after) return null
  const keys = Array.from(new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]))
    .filter(k => !['updated_at', 'created_at', 'version', 'client_id'].includes(k))

  const changed = before && after ? keys.filter(k => JSON.stringify(before[k]) !== JSON.stringify(after[k])) : keys

  if (!changed.length) return <p style={{ fontSize: 12, color: 'var(--muted-2)', marginTop: 8 }}>No field changes recorded.</p>

  return (
    <div style={{ marginTop: 10, fontSize: 11.5, fontFamily: 'var(--font-geist-mono)', display: 'flex', flexDirection: 'column', gap: 4 }}>
      {changed.map(k => (
        <div key={k} style={{ display: 'grid', gridTemplateColumns: '120px 1fr 1fr', gap: 8, alignItems: 'start' }}>
          <span style={{ color: 'var(--muted-2)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{k}</span>
          {before && <span style={{ color: 'var(--neg)', wordBreak: 'break-all' }}>{JSON.stringify(before[k])}</span>}
          {after && <span style={{ color: 'var(--pos)', wordBreak: 'break-all' }}>{JSON.stringify(after[k])}</span>}
        </div>
      ))}
    </div>
  )
}

export function ActivityReview({ open, onClose }: Props) {
  const { user } = useUser()
  const log = useAuditLog(user?.id)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [restoring, setRestoring] = useState<string | null>(null)

  if (!open) return null

  async function handleRestore(entry: AuditLog) {
    setRestoring(entry.id)
    try {
      await restoreEntry(entry)
    } finally {
      setRestoring(null)
    }
  }

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal wide" style={{ maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-head">
          <span className="modal-title">Activity Review</span>
          <button onClick={onClose} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
        </div>

        {(!log || log.length === 0) ? (
          <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--muted-2)', fontSize: 13 }}>
            No activity recorded yet.
          </div>
        ) : (
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {log.map(entry => {
              const isExpanded = expanded === entry.id
              const entityLabel = ENTITY_LABELS[entry.entity] ?? entry.entity
              const entityName = getEntityName(entry)
              const canRestore = entry.action === 'delete' || entry.action === 'update' || entry.action === 'create'

              return (
                <div key={entry.id} style={{ padding: '12px 20px', borderBottom: '1px solid var(--line)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{
                      fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
                      color: '#fff', background: ACTION_COLORS[entry.action] ?? 'var(--ink)',
                      borderRadius: 3, padding: '1px 6px', flexShrink: 0,
                    }}>
                      {entry.action}
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--muted-2)', flexShrink: 0 }}>{entityLabel}</span>
                    <span style={{ fontSize: 13, fontWeight: 500, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {entityName}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--muted-2)', flexShrink: 0 }}>
                      {format(parseISO(entry.created_at), 'MMM d, h:mm a')}
                    </span>
                    <button
                      className="btn btn-ghost"
                      style={{ fontSize: 11, flexShrink: 0 }}
                      onClick={() => setExpanded(isExpanded ? null : entry.id)}>
                      {isExpanded ? 'Hide' : 'Details'}
                    </button>
                    {canRestore && (
                      <button
                        className="btn btn-ghost"
                        style={{ fontSize: 11, flexShrink: 0 }}
                        disabled={restoring === entry.id}
                        onClick={() => handleRestore(entry)}>
                        {restoring === entry.id ? '…' : 'Restore'}
                      </button>
                    )}
                  </div>
                  {isExpanded && (
                    <div style={{ marginTop: 10, padding: '10px 12px', background: 'var(--surface-2)', borderRadius: 'var(--r-md)' }}>
                      {entry.before_snapshot || entry.after_snapshot ? (
                        <>
                          {(entry.before_snapshot && entry.after_snapshot) && (
                            <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr 1fr', gap: 8, fontSize: 11, color: 'var(--muted-2)', marginBottom: 4 }}>
                              <span>Field</span>
                              <span style={{ color: 'var(--neg)' }}>Before</span>
                              <span style={{ color: 'var(--pos)' }}>After</span>
                            </div>
                          )}
                          <DiffPanel before={entry.before_snapshot} after={entry.after_snapshot} />
                        </>
                      ) : (
                        <p style={{ fontSize: 12, color: 'var(--muted-2)' }}>No snapshot data available.</p>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <div className="modal-foot" style={{ borderTop: '1px solid var(--line)' }}>
          <span style={{ fontSize: 12, color: 'var(--muted-2)' }}>
            {log?.length ?? 0} {(log?.length ?? 0) === 1 ? 'entry' : 'entries'} · last 200 shown
          </span>
          <button className="btn btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
