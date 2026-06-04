'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { X, Copy, Check, Trash2, Pencil, UserPlus } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays } from 'date-fns'
import { useUser } from '@/hooks/useUser'
import { useGroups, createGroup, updateGroup, softDeleteGroup, computeGroupBalances } from '@/hooks/useGroups'
import { createClient } from '@/lib/supabase/client'
import { db } from '@/lib/db'
import { nanoid } from 'nanoid'
import { toast } from 'sonner'
import type { Group, GroupPurpose } from '@/types'

const PURPOSE_LABELS: Record<GroupPurpose, string> = {
  trip: 'Trip',
  household: 'Household',
  event: 'Event',
  other: 'Other',
}

interface InviteResult {
  label: string
  url: string
  copied: boolean
}

export default function GroupsPage() {
  const router = useRouter()
  const { user } = useUser()
  const groups = useGroups(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'

  // Load memberships + balances for the list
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
    for (const m of memberships) memberCounts[m.group_id] = (memberCounts[m.group_id] ?? 0) + 1

    const balances: Record<string, number> = {}
    for (const g of groups) {
      const gExpenses = expenses.filter(e => e.group_id === g.id)
      const gSplits = splits.filter(s => gExpenses.some(e => e.id === s.group_expense_id))
      balances[g.id] = (computeGroupBalances(gExpenses, gSplits))[user?.id ?? ''] ?? 0
    }

    return { memberCounts, balances }
  }, [groups, user?.id])

  // ── Admin row action state ─────────────────────────────────────────────────
  const [editingGroup, setEditingGroup] = useState<Group | null>(null)
  const [editName, setEditName] = useState('')
  const [editPurpose, setEditPurpose] = useState<GroupPurpose>('other')
  const [editStartDate, setEditStartDate] = useState('')
  const [editEndDate, setEditEndDate] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<Group | null>(null)
  const [addMembersGroup, setAddMembersGroup] = useState<Group | null>(null)
  const [addMemberInviteUrl, setAddMemberInviteUrl] = useState('')
  const [addMemberCopied, setAddMemberCopied] = useState(false)
  const [addMemberGenerating, setAddMemberGenerating] = useState(false)

  // ── New group modal state ──────────────────────────────────────────────────
  const [showNew, setShowNew] = useState(false)
  // Step 1: group details
  const [groupName, setGroupName] = useState('')
  const [purpose, setPurpose] = useState<GroupPurpose>('other')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  // Step 1: invite list
  const [inviteInput, setInviteInput] = useState('')
  const [inviteLabels, setInviteLabels] = useState<string[]>([])
  // Step 2: generated links
  const [modalStep, setModalStep] = useState<'form' | 'links'>('form')
  const [inviteResults, setInviteResults] = useState<InviteResult[]>([])
  const [createdGroupId, setCreatedGroupId] = useState('')
  const [saving, setSaving] = useState(false)

  if (!user) return null

  async function handleEditGroup() {
    if (!editingGroup || !editName.trim()) return
    setEditSaving(true)
    await updateGroup(editingGroup.id, {
      name: editName.trim(),
      purpose: editPurpose,
      start_date: editStartDate || null,
      end_date: editEndDate || null,
    })
    toast('Group updated')
    setEditingGroup(null)
    setEditSaving(false)
  }

  async function handleDeleteGroup(g: Group) {
    await softDeleteGroup(g.id)
    toast(`"${g.name}" deleted`)
    setConfirmDeleteGroup(null)
  }

  async function handleGenerateAddMemberInvite() {
    if (!addMembersGroup) return
    setAddMemberGenerating(true)
    const supabase = createClient()
    const token = nanoid()
    const expiresAt = addDays(new Date(), 7).toISOString()
    const { error } = await supabase.from('group_invitations').insert({
      token,
      group_id: addMembersGroup.id,
      created_by: user!.id,
      expires_at: expiresAt,
    })
    if (error) {
      toast.error('Failed to generate invite link')
    } else {
      setAddMemberInviteUrl(`${window.location.origin}/invite/${token}?g=${encodeURIComponent(addMembersGroup.name)}`)
    }
    setAddMemberGenerating(false)
  }

  async function copyAddMemberLink() {
    await navigator.clipboard.writeText(addMemberInviteUrl)
    setAddMemberCopied(true)
    setTimeout(() => setAddMemberCopied(false), 2000)
  }

  function resetModal() {
    setGroupName('')
    setPurpose('other')
    setStartDate('')
    setEndDate('')
    setInviteInput('')
    setInviteLabels([])
    setInviteResults([])
    setModalStep('form')
    setCreatedGroupId('')
  }

  function closeModal() {
    setShowNew(false)
    resetModal()
  }

  function addInviteLabel() {
    const label = inviteInput.trim()
    if (!label || inviteLabels.includes(label)) return
    setInviteLabels(prev => [...prev, label])
    setInviteInput('')
  }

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

    setCreatedGroupId(g.id)

    // Generate invite tokens for each label
    if (inviteLabels.length > 0) {
      const supabase = createClient()
      const results: InviteResult[] = []
      const expiresAt = addDays(new Date(), 7).toISOString()

      for (const label of inviteLabels) {
        const token = nanoid()
        const { error } = await supabase.from('group_invitations').insert({
          token,
          group_id: g.id,
          created_by: user.id,
          expires_at: expiresAt,
        })
        results.push({
          label,
          url: error ? '' : `${window.location.origin}/invite/${token}?g=${encodeURIComponent(g.name)}`,
          copied: false,
        })
      }

      setInviteResults(results)
      setSaving(false)
      setModalStep('links')
    } else {
      // No invites — go straight to the group
      setSaving(false)
      closeModal()
      router.push(`/groups/${g.id}`)
    }
  }

  async function copyLink(idx: number) {
    const result = inviteResults[idx]
    if (!result.url) return
    await navigator.clipboard.writeText(result.url)
    setInviteResults(prev => prev.map((r, i) => i === idx ? { ...r, copied: true } : r))
    setTimeout(() => {
      setInviteResults(prev => prev.map((r, i) => i === idx ? { ...r, copied: false } : r))
    }, 2000)
  }

  async function copyAll() {
    const text = inviteResults
      .filter(r => r.url)
      .map(r => `${r.label}: ${r.url}`)
      .join('\n')
    await navigator.clipboard.writeText(text)
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Groups</h1>
          <p className="page-sub">Split expenses with friends and family</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => { resetModal(); setShowNew(true) }}>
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
                <th style={{ width: 1 }} />
              </tr>
            </thead>
            <tbody>
              {groups.map(g => {
                const bal = summaryData?.balances[g.id] ?? 0
                const count = summaryData?.memberCounts[g.id] ?? 0
                const isAdmin = g.admin_user_id === user.id
                return (
                  <tr key={g.id}>
                    <td style={{ fontWeight: 500, cursor: 'pointer' }} onClick={() => router.push(`/groups/${g.id}`)}>{g.name}</td>
                    <td style={{ cursor: 'pointer' }} onClick={() => router.push(`/groups/${g.id}`)}><span className="tag">{PURPOSE_LABELS[g.purpose]}</span></td>
                    <td style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 12.5, cursor: 'pointer' }} onClick={() => router.push(`/groups/${g.id}`)}>{count}</td>
                    <td className={`tbl-amount amt ${bal > 0.01 ? 'pos' : bal < -0.01 ? 'neg' : 'zero'}`} style={{ cursor: 'pointer' }} onClick={() => router.push(`/groups/${g.id}`)}>
                      {bal > 0.01 ? '+' : bal < -0.01 ? '−' : ''}
                      {Math.abs(bal) > 0.01 ? Math.abs(bal).toLocaleString() : '—'}
                      {Math.abs(bal) > 0.01 && <span style={{ fontSize: 10, opacity: 0.6, marginLeft: 3 }}>{currency}</span>}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {isAdmin && (
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                          <button
                            className="btn btn-ghost btn-icon"
                            title="Add Members"
                            aria-label="Add Members"
                            onClick={() => { setAddMembersGroup(g); setAddMemberInviteUrl('') }}>
                            <UserPlus size={13} />
                          </button>
                          <button
                            className="btn btn-ghost btn-icon"
                            title="Edit"
                            aria-label="Edit"
                            onClick={() => { setEditingGroup(g); setEditName(g.name); setEditPurpose(g.purpose); setEditStartDate(g.start_date ?? ''); setEditEndDate(g.end_date ?? '') }}>
                            <Pencil size={13} />
                          </button>
                          <button
                            className="btn btn-ghost btn-icon"
                            title="Delete"
                            aria-label="Delete"
                            style={{ color: 'var(--neg)' }}
                            onClick={() => setConfirmDeleteGroup(g)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── New Group modal ───────────────────────────────────────────────────── */}
      {showNew && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) closeModal() }}>
          <div className="modal">

            {/* ── Step 1: Group details ─────────────────────────────────────── */}
            {modalStep === 'form' && (
              <>
                <div className="modal-head">
                  <span className="modal-title">New group</span>
                  <button onClick={closeModal} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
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

                  {/* Invite members section */}
                  <div className="field">
                    <label className="field-label">
                      Invite members
                      <span style={{ color: 'var(--muted-2)', fontWeight: 400, marginLeft: 4 }}>(optional)</span>
                    </label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        className="input"
                        placeholder="Name or email…"
                        value={inviteInput}
                        onChange={e => setInviteInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addInviteLabel() } }}
                        style={{ flex: 1 }}
                      />
                      <button
                        className="btn"
                        type="button"
                        onClick={addInviteLabel}
                        disabled={!inviteInput.trim()}>
                        Add
                      </button>
                    </div>
                    {inviteLabels.length > 0 && (
                      <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {inviteLabels.map((label, i) => (
                          <div key={i} style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '6px 10px',
                            background: 'var(--surface-2)',
                            borderRadius: 'var(--r-md)',
                            fontSize: 13,
                          }}>
                            <div style={{
                              width: 24, height: 24, borderRadius: '50%',
                              background: 'var(--ink)', color: '#fff',
                              display: 'grid', placeItems: 'center',
                              fontSize: 9, fontWeight: 600, flexShrink: 0,
                            }}>
                              {label.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                            </div>
                            <span style={{ flex: 1 }}>{label}</span>
                            <button
                              className="btn btn-ghost btn-icon"
                              onClick={() => setInviteLabels(prev => prev.filter((_, j) => j !== i))}
                              style={{ color: 'var(--muted)', padding: 2 }}>
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {inviteLabels.length > 0 && (
                      <p style={{ fontSize: 11.5, color: 'var(--muted-2)', marginTop: 6 }}>
                        Invite links (valid 7 days) will be generated after the group is created.
                      </p>
                    )}
                  </div>
                </div>
                <div className="modal-foot">
                  <button className="btn btn-ghost" onClick={closeModal}>Cancel</button>
                  <button
                    className="btn btn-primary"
                    onClick={handleCreate}
                    disabled={!groupName.trim() || saving}>
                    {saving ? 'Creating…' : inviteLabels.length > 0 ? 'Create & get invite links' : 'Create group'}
                  </button>
                </div>
              </>
            )}

            {/* ── Step 2: Invite links ──────────────────────────────────────── */}
            {modalStep === 'links' && (
              <>
                <div className="modal-head">
                  <span className="modal-title">Share invite links</span>
                  <button onClick={() => { closeModal(); router.push(`/groups/${createdGroupId}`) }} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                    Group <strong>{groupName}</strong> created. Share these links — each expires in 7 days.
                  </p>
                  {inviteResults.map((r, i) => (
                    <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--ink)' }}>{r.label}</span>
                      {r.url ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            className="input"
                            value={r.url}
                            readOnly
                            style={{ flex: 1, fontSize: 11, fontFamily: 'var(--font-geist-mono)' }}
                            onClick={e => (e.target as HTMLInputElement).select()}
                          />
                          <button
                            className="btn btn-ghost"
                            onClick={() => copyLink(i)}
                            style={{ flexShrink: 0, minWidth: 36 }}
                            title="Copy link">
                            {r.copied ? <Check size={13} style={{ color: 'var(--pos)' }} /> : <Copy size={13} />}
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: 'var(--neg)' }}>Failed to generate link</span>
                      )}
                    </div>
                  ))}
                  {inviteResults.length > 1 && (
                    <button className="btn btn-ghost" onClick={copyAll} style={{ alignSelf: 'flex-start', fontSize: 12 }}>
                      Copy all links
                    </button>
                  )}
                </div>
                <div className="modal-foot">
                  <button
                    className="btn btn-primary"
                    onClick={() => { closeModal(); router.push(`/groups/${createdGroupId}`) }}>
                    Go to group
                  </button>
                </div>
              </>
            )}

          </div>
        </div>
      )}

      {/* ── Edit group modal ─────────────────────────────────────────────────── */}
      {editingGroup && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setEditingGroup(null) }}>
          <div className="modal" style={{ width: 420 }}>
            <div className="modal-head">
              <span className="modal-title">Edit group</span>
              <button onClick={() => setEditingGroup(null)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <label className="field-label">Name</label>
                <input
                  className="input"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') handleEditGroup() }}
                />
              </div>
              <div className="field">
                <label className="field-label">Purpose</label>
                <div className="seg">
                  {(Object.keys(PURPOSE_LABELS) as GroupPurpose[]).map(p => (
                    <button key={p} className={editPurpose === p ? 'on' : ''} onClick={() => setEditPurpose(p)}>
                      {PURPOSE_LABELS[p]}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label className="field-label">Start date</label>
                  <input className="input" type="date" value={editStartDate} onChange={e => setEditStartDate(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">End date</label>
                  <input className="input" type="date" value={editEndDate} onChange={e => setEditEndDate(e.target.value)} />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setEditingGroup(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleEditGroup} disabled={!editName.trim() || editSaving}>
                {editSaving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete confirm modal ─────────────────────────────────────────────── */}
      {confirmDeleteGroup && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setConfirmDeleteGroup(null) }}>
          <div className="modal" style={{ width: 360 }}>
            <div className="modal-head">
              <span className="modal-title">Delete group?</span>
              <button onClick={() => setConfirmDeleteGroup(null)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                Delete <strong>{confirmDeleteGroup.name}</strong>? Members and expense history are preserved locally.
              </p>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setConfirmDeleteGroup(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ background: 'var(--neg)', borderColor: 'var(--neg)' }}
                onClick={() => handleDeleteGroup(confirmDeleteGroup)}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add members modal ────────────────────────────────────────────────── */}
      {addMembersGroup && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setAddMembersGroup(null) }}>
          <div className="modal" style={{ width: 420 }}>
            <div className="modal-head">
              <span className="modal-title">Add members — {addMembersGroup.name}</span>
              <button onClick={() => setAddMembersGroup(null)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                Generate a share link (valid 7 days). Anyone with the link can join after signing in.
              </p>
              {!addMemberInviteUrl ? (
                <button className="btn btn-primary" onClick={handleGenerateAddMemberInvite} disabled={addMemberGenerating}>
                  {addMemberGenerating ? 'Generating…' : 'Generate invite link'}
                </button>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input"
                    value={addMemberInviteUrl}
                    readOnly
                    style={{ flex: 1, fontSize: 12, fontFamily: 'var(--font-geist-mono)' }}
                    onClick={e => (e.target as HTMLInputElement).select()}
                  />
                  <button className="btn btn-ghost" onClick={copyAddMemberLink} style={{ flexShrink: 0 }}>
                    {addMemberCopied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setAddMembersGroup(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
