'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useUser } from '@/hooks/useUser'
import { useGroups, createGroup, computeGroupBalances } from '@/hooks/useGroups'
import { db } from '@/lib/db'
import type { GroupPurpose } from '@/types'

const PURPOSE_LABELS: Record<GroupPurpose, string> = {
  trip: 'Trip',
  household: 'Household',
  event: 'Event',
  other: 'Other',
}

export default function GroupsPage() {
  const router = useRouter()
  const { user } = useUser()
  const groups = useGroups(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'

  // Load all memberships + expenses + splits for summary data
  const summaryData = useLiveQuery(async () => {
    if (!groups || groups.length === 0) return { memberCounts: {}, balances: {} }
    const groupIds = groups.map(g => g.id)

    const [memberships, expenses] = await Promise.all([
      db.group_memberships.where('group_id').anyOf(groupIds).and(m => m.deleted_at === null && m.status === 'active').toArray(),
      db.group_expenses.where('group_id').anyOf(groupIds).and(e => e.deleted_at === null).toArray(),
    ])

    const expenseIds = expenses.map(e => e.id)
    const splits = expenseIds.length > 0
      ? await db.group_expense_splits.where('group_expense_id').anyOf(expenseIds).and(s => s.deleted_at === null).toArray()
      : []

    const memberCounts: Record<string, number> = {}
    for (const m of memberships) {
      memberCounts[m.group_id] = (memberCounts[m.group_id] ?? 0) + 1
    }

    const balances: Record<string, number> = {}
    for (const g of groups) {
      const gExpenses = expenses.filter(e => e.group_id === g.id)
      const gSplits = splits.filter(s => gExpenses.some(e => e.id === s.group_expense_id))
      const raw = computeGroupBalances(gExpenses, gSplits)
      balances[g.id] = raw[user?.id ?? ''] ?? 0
    }

    return { memberCounts, balances }
  }, [groups, user?.id])

  // New group modal
  const [showNew, setShowNew] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [purpose, setPurpose] = useState<GroupPurpose>('other')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [saving, setSaving] = useState(false)

  if (!user) return null

  async function handleCreate() {
    if (!groupName.trim() || !user) return
    setSaving(true)
    const displayName = (user.user_metadata?.full_name as string | undefined) ?? user.email ?? 'You'
    const g = await createGroup({
      user_id: user.id,
      name: groupName.trim(),
      purpose,
      start_date: startDate || null,
      end_date: endDate || null,
      creator_display_name: displayName,
      creator_email: user.email ?? '',
    })
    setGroupName('')
    setPurpose('other')
    setStartDate('')
    setEndDate('')
    setShowNew(false)
    setSaving(false)
    router.push(`/groups/${g.id}`)
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Groups</h1>
          <p className="page-sub">Split expenses with friends and family</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setShowNew(true)}>
            <span style={{ fontSize: 15, lineHeight: 1 }}>+</span> New group
          </button>
        </div>
      </div>

      {(!groups || groups.length === 0) ? (
        <div className="surface">
          <div className="empty">
            <div className="empty-glyph" />
            <p style={{ fontSize: 13.5, marginBottom: 4 }}>No groups yet</p>
            <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>Create a group to split bills, track who owes what, and settle up.</p>
          </div>
        </div>
      ) : (
        <div className="surface">
          <table className="tbl">
            <thead>
              <tr>
                <th>Group</th>
                <th>Purpose</th>
                <th style={{ width: 90, textAlign: 'center' }}>Members</th>
                <th className="tbl-amount">Your balance</th>
              </tr>
            </thead>
            <tbody>
              {groups.map(g => {
                const bal = summaryData?.balances[g.id] ?? 0
                const count = summaryData?.memberCounts[g.id] ?? 0
                return (
                  <tr
                    key={g.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => router.push(`/groups/${g.id}`)}>
                    <td style={{ fontWeight: 500 }}>{g.name}</td>
                    <td>
                      <span className="tag">{PURPOSE_LABELS[g.purpose]}</span>
                    </td>
                    <td style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 12.5 }}>
                      {count}
                    </td>
                    <td className={`tbl-amount amt ${bal > 0.01 ? 'pos' : bal < -0.01 ? 'neg' : 'zero'}`}>
                      {bal > 0.01 ? '+' : bal < -0.01 ? '−' : ''}
                      {Math.abs(bal) > 0.01 ? Math.abs(bal).toLocaleString() : '—'}
                      {Math.abs(bal) > 0.01 && <span style={{ fontSize: 10, opacity: 0.6, marginLeft: 3 }}>{currency}</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* New Group modal */}
      {showNew && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowNew(false) }}>
          <div className="modal">
            <div className="modal-head">
              <span className="modal-title">New group</span>
              <button onClick={() => setShowNew(false)} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <label className="field-label">Name</label>
                <input
                  className="input"
                  placeholder="e.g. Bali Trip 2026"
                  value={groupName}
                  onChange={e => setGroupName(e.target.value)}
                  autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') handleCreate() }}
                />
              </div>
              <div className="field">
                <label className="field-label">Purpose</label>
                <div className="seg">
                  {(Object.keys(PURPOSE_LABELS) as GroupPurpose[]).map(p => (
                    <button key={p} className={purpose === p ? 'on' : ''} onClick={() => setPurpose(p)}>
                      {PURPOSE_LABELS[p]}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label className="field-label">Start date (optional)</label>
                  <input className="input" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">End date (optional)</label>
                  <input className="input" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setShowNew(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleCreate}
                disabled={!groupName.trim() || saving}>
                {saving ? 'Creating…' : 'Create group'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
