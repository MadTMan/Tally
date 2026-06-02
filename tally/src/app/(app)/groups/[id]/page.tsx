'use client'
import { useState, Suspense, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { X, Copy, Check, ArrowLeft, ChevronRight } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO, addDays } from 'date-fns'
import { useUser } from '@/hooks/useUser'
import { useAccounts } from '@/hooks/useAccounts'
import {
  useGroupMembers, useGroupExpenses, useGroupExpenseSplitsForGroup,
  createGroupExpense, updateGroupMember, settleGroupSplit, computeGroupBalances,
} from '@/hooks/useGroups'
import { CategoryPicker } from '@/components/categories/CategoryPicker'
import { minimizeDebts } from '@/lib/utils/groupSettlement'
import { createClient } from '@/lib/supabase/client'
import { db } from '@/lib/db'
import { nanoid } from 'nanoid'
import { toast } from 'sonner'
import { evaluateMath } from '@/lib/math'
import type { GroupExpense, GroupExpenseSplit, GroupMembership, SplitMethod } from '@/types'

type Tab = 'expenses' | 'members' | 'settle'

const PURPOSE_LABELS: Record<string, string> = {
  trip: 'Trip', household: 'Household', event: 'Event', other: 'Other',
}

const SPLIT_METHOD_LABELS: Record<SplitMethod, string> = {
  equal: 'Equal', exact: 'Exact', percentage: '%', shares: 'Shares',
}

function initials(name: string) {
  return name.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

function GroupDetailContent() {
  const params = useParams()
  const groupId = params.id as string
  const router = useRouter()
  const { user } = useUser()
  const userId = user?.id ?? ''
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'
  const accounts = useAccounts(userId)
  const wallets = accounts?.filter(a => a.account_class === 'wallet') ?? []

  // Data hooks
  const group = useLiveQuery(
    () => db.groups.get(groupId),
    [groupId]
  )
  const members = useGroupMembers(groupId)
  const expenses = useGroupExpenses(groupId)
  const allSplits = useGroupExpenseSplitsForGroup(groupId)

  // Tabs
  const [tab, setTab] = useState<Tab>('expenses')

  // ── Add expense modal ──────────────────────────────────────────────────────
  const [showAddExpense, setShowAddExpense] = useState(false)
  const [expDesc, setExpDesc] = useState('')
  const [expAmount, setExpAmount] = useState('')
  const [expDate, setExpDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [expPaidBy, setExpPaidBy] = useState(userId)
  const [expSplitMethod, setExpSplitMethod] = useState<SplitMethod>('equal')
  const [expSelectedMembers, setExpSelectedMembers] = useState<string[]>([])
  const [expPerMember, setExpPerMember] = useState<Record<string, string>>({})
  const [expAccountId, setExpAccountId] = useState('')
  const [expCategoryId, setExpCategoryId] = useState<string | null>(null)
  const [savingExpense, setSavingExpense] = useState(false)

  // Settle split modal
  const [settlingSpilt, setSettlingSplit] = useState<GroupExpenseSplit | null>(null)
  const [settleAccountId, setSettleAccountId] = useState('')
  const [settlingSaving, setSettlingSaving] = useState(false)

  // Invite modal
  const [showInvite, setShowInvite] = useState(false)
  const [inviteUrl, setInviteUrl] = useState('')
  const [inviteCopied, setInviteCopied] = useState(false)
  const [generatingInvite, setGeneratingInvite] = useState(false)

  // Deactivate member confirmation
  const [confirmDeactivate, setConfirmDeactivate] = useState<GroupMembership | null>(null)

  // Init defaults when add expense modal opens
  useEffect(() => {
    if (showAddExpense && members) {
      const activeIds = members.filter(m => m.status === 'active').map(m => m.member_user_id)
      setExpSelectedMembers(activeIds)
      setExpPaidBy(userId)
      setExpAccountId(wallets[0]?.id ?? '')
      setExpSplitMethod('equal')
      setExpPerMember({})
    }
  }, [showAddExpense]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (settlingSpilt) setSettleAccountId(wallets[0]?.id ?? '')
  }, [settlingSpilt]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!group) {
    return (
      <div className="page">
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>Loading…</div>
      </div>
    )
  }

  const isAdmin = group.admin_user_id === userId
  const activeMembers = (members ?? []).filter(m => m.status === 'active')
  const memberMap = Object.fromEntries((members ?? []).map(m => [m.member_user_id, m]))

  function memberName(uid: string) {
    if (uid === userId) return 'You'
    return memberMap[uid]?.display_name ?? uid.slice(0, 8)
  }

  // Compute balances
  const balances = computeGroupBalances(expenses ?? [], allSplits ?? [])
  const myBalance = balances[userId] ?? 0

  // Settlement plan
  const settlementPlan = minimizeDebts(
    Object.entries(balances)
      .filter(([, amt]) => Math.abs(amt) > 0.01)
      .map(([uid, amt]) => ({ userId: uid, amount: amt }))
  )

  // Per-expense: current user's unsettled split
  function myUnsettledSplit(expense: GroupExpense): GroupExpenseSplit | null {
    if (!allSplits) return null
    return allSplits.find(
      s => s.group_expense_id === expense.id &&
        s.member_user_id === userId &&
        !s.is_settled &&
        s.deleted_at === null
    ) ?? null
  }

  // ── Expense creation ───────────────────────────────────────────────────────
  async function handleAddExpense() {
    const total = evaluateMath(expAmount) ?? 0
    if (!expDesc.trim() || total <= 0 || expSelectedMembers.length === 0 || !expAccountId) return
    setSavingExpense(true)

    const participants = expSelectedMembers.map(mid => {
      const val = parseFloat(expPerMember[mid] ?? '0') || 0
      return {
        member_user_id: mid,
        ...(expSplitMethod === 'exact' ? { exactAmount: val }
          : expSplitMethod === 'percentage' ? { percentage: val }
          : expSplitMethod === 'shares' ? { share: val || 1 }
          : {}),
      }
    })

    try {
      await createGroupExpense({
        user_id: userId,
        group_id: groupId,
        paid_by_user_id: expPaidBy,
        split_method: expSplitMethod,
        total_amount: total,
        description: expDesc.trim(),
        account_id: expAccountId,
        category_id: expCategoryId,
        budget_id: null,
        date: expDate,
        time: null,
        note: null,
        participants,
      })
      toast('Group expense added')
      setShowAddExpense(false)
      setExpDesc('')
      setExpAmount('')
      setExpPerMember({})
    } catch {
      toast.error('Failed to save expense')
    }
    setSavingExpense(false)
  }

  function toggleMember(mid: string) {
    setExpSelectedMembers(prev =>
      prev.includes(mid) ? prev.filter(id => id !== mid) : [...prev, mid]
    )
  }

  // ── Settlement ─────────────────────────────────────────────────────────────
  async function handleSettle() {
    if (!settlingSpilt || !settleAccountId) return
    setSettlingSaving(true)
    try {
      await settleGroupSplit({ split_id: settlingSpilt.id, account_id: settleAccountId, user_id: userId })
      toast('Share marked as paid')
      setSettlingSplit(null)
    } catch {
      toast.error('Failed to settle')
    }
    setSettlingSaving(false)
  }

  // ── Invite ─────────────────────────────────────────────────────────────────
  async function handleGenerateInvite() {
    setGeneratingInvite(true)
    const supabase = createClient()
    const token = nanoid()
    const expiresAt = addDays(new Date(), 7).toISOString()
    const { error } = await supabase.from('group_invitations').insert({
      token,
      group_id: groupId,
      created_by: userId,
      expires_at: expiresAt,
    })
    if (error) {
      toast.error('Failed to generate invite link')
    } else {
      const url = `${window.location.origin}/invite/${token}?g=${encodeURIComponent(group!.name)}`
      setInviteUrl(url)
    }
    setGeneratingInvite(false)
  }

  async function handleCopyInvite() {
    await navigator.clipboard.writeText(inviteUrl)
    setInviteCopied(true)
    setTimeout(() => setInviteCopied(false), 2000)
  }

  // ── Member deactivation ────────────────────────────────────────────────────
  async function handleDeactivate(member: GroupMembership) {
    await updateGroupMember(member.id, {
      status: 'inactive',
      deactivated_at: new Date().toISOString(),
      deactivated_by: userId,
    })
    setConfirmDeactivate(null)
    toast(`${member.display_name} deactivated`)
  }

  async function handleReactivate(member: GroupMembership) {
    await updateGroupMember(member.id, {
      status: 'active',
      deactivated_at: null,
      deactivated_by: null,
    })
    toast(`${member.display_name} reactivated`)
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="page">
      {/* Back + header */}
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            className="btn btn-ghost btn-icon"
            onClick={() => router.push('/groups')}
            style={{ color: 'var(--muted)' }}>
            <ArrowLeft size={16} />
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h1 className="page-title" style={{ marginBottom: 0 }}>{group.name}</h1>
              <span className="tag">{PURPOSE_LABELS[group.purpose]}</span>
            </div>
            {(group.start_date || group.end_date) && (
              <p className="page-sub" style={{ marginTop: 2 }}>
                {group.start_date ? format(parseISO(group.start_date), 'MMM d, yyyy') : ''}
                {group.start_date && group.end_date && ' – '}
                {group.end_date ? format(parseISO(group.end_date), 'MMM d, yyyy') : ''}
              </p>
            )}
          </div>
        </div>
        <div className="page-actions">
          {isAdmin && (
            <button className="btn" onClick={() => { setShowInvite(true); setInviteUrl('') }}>
              + Invite member
            </button>
          )}
          {tab === 'expenses' && (
            <button className="btn btn-primary" onClick={() => setShowAddExpense(true)}>
              + Add expense
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="stat-cluster" style={{ marginBottom: 24 }}>
        <div className="stat">
          <span className="stat-label">Total expenses</span>
          <span className="stat-value">{(expenses ?? []).length}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Members</span>
          <span className="stat-value">{activeMembers.length}</span>
        </div>
        <div className="stat" style={{ borderRight: 0 }}>
          <span className="stat-label">Your balance</span>
          <span className={`stat-value amt ${myBalance > 0.01 ? 'pos' : myBalance < -0.01 ? 'neg' : 'zero'}`}>
            {myBalance > 0.01 ? '+' : myBalance < -0.01 ? '−' : ''}
            {Math.abs(myBalance) > 0.01 ? Math.abs(myBalance).toLocaleString() : '0'}
          </span>
          <span className="stat-delta">{currency}</span>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ marginBottom: 16 }}>
        <div className="seg">
          {(['expenses', 'members', 'settle'] as Tab[]).map(t => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
              {t === 'expenses' ? 'Expenses' : t === 'members' ? 'Members' : 'Settle Up'}
            </button>
          ))}
        </div>
      </div>

      {/* ── Expenses tab ─────────────────────────────────────────────────────── */}
      {tab === 'expenses' && (
        <>
          {(!expenses || expenses.length === 0) ? (
            <div className="surface">
              <div className="empty">
                <div className="empty-glyph" />
                <p style={{ fontSize: 13.5, marginBottom: 4 }}>No expenses yet</p>
                <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>Add the first expense to start splitting.</p>
              </div>
            </div>
          ) : (
            <div className="surface">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Paid by</th>
                    <th style={{ width: 90 }}>Split</th>
                    <th style={{ width: 100 }}>Date</th>
                    <th className="tbl-amount">Total</th>
                    <th className="tbl-amount">Your share</th>
                    <th style={{ width: 90 }} />
                  </tr>
                </thead>
                <tbody>
                  {(expenses ?? []).map(exp => {
                    const mySplit = myUnsettledSplit(exp)
                    const mySettledSplit = allSplits?.find(
                      s => s.group_expense_id === exp.id && s.member_user_id === userId && s.is_settled
                    )
                    const shareAmt = mySplit?.amount ?? mySettledSplit?.amount ?? null
                    return (
                      <tr key={exp.id}>
                        <td style={{ fontWeight: 500 }}>{exp.description || '—'}</td>
                        <td style={{ fontSize: 12.5, color: 'var(--muted)' }}>{memberName(exp.paid_by_user_id)}</td>
                        <td>
                          <span className="tag" style={{ fontSize: 10 }}>{SPLIT_METHOD_LABELS[exp.split_method]}</span>
                        </td>
                        <td style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                          {format(parseISO(exp.created_at), 'MMM d')}
                        </td>
                        <td className="tbl-amount" style={{ fontFamily: 'var(--font-geist-mono)', fontVariantNumeric: 'tabular-nums' }}>
                          {exp.total_amount.toLocaleString()}
                        </td>
                        <td className="tbl-amount">
                          {shareAmt !== null ? (
                            <span className={mySettledSplit ? 'amt zero' : ''}>
                              {shareAmt.toLocaleString()}
                              {mySettledSplit && <span style={{ fontSize: 10, marginLeft: 4, color: 'var(--muted-2)' }}>✓</span>}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--muted-2)', fontSize: 12 }}>—</span>
                          )}
                        </td>
                        <td>
                          {mySplit && exp.paid_by_user_id !== userId && (
                            <button
                              className="btn btn-ghost"
                              style={{ fontSize: 11, padding: '3px 8px' }}
                              onClick={() => setSettlingSplit(mySplit)}>
                              Mark paid
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ── Members tab ──────────────────────────────────────────────────────── */}
      {tab === 'members' && (
        <div className="surface">
          {(!members || members.length === 0) ? (
            <div className="empty" style={{ padding: '32px 24px' }}>
              <p style={{ fontSize: 13 }}>No members yet</p>
            </div>
          ) : (
            (members ?? []).map(m => {
              const bal = balances[m.member_user_id] ?? 0
              const isMe = m.member_user_id === userId
              const isGroupAdmin = m.member_user_id === group.admin_user_id
              return (
                <div
                  key={m.id}
                  style={{
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    borderBottom: '1px solid var(--line)',
                    opacity: m.status === 'inactive' ? 0.5 : 1,
                  }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: '50%',
                    background: isMe ? 'var(--ink)' : 'var(--surface-2)',
                    color: isMe ? '#fff' : 'var(--ink)',
                    display: 'grid', placeItems: 'center',
                    fontSize: 11, fontWeight: 600, flex: '0 0 36px',
                    border: '1px solid var(--line)',
                  }}>
                    {initials(m.display_name)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 500 }}>
                        {isMe ? 'You' : m.display_name}
                      </span>
                      {isGroupAdmin && <span className="tag" style={{ fontSize: 9 }}>Admin</span>}
                      {m.status === 'inactive' && <span className="tag" style={{ fontSize: 9, opacity: 0.6 }}>Inactive</span>}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>{m.email}</div>
                  </div>
                  <div style={{ textAlign: 'right', fontFamily: 'var(--font-geist-mono)', fontSize: 12 }}>
                    {Math.abs(bal) < 0.01 ? (
                      <span className="amt zero">settled</span>
                    ) : (
                      <span className={`amt ${bal > 0 ? 'pos' : 'neg'}`}>
                        {bal > 0 ? '+' : '−'}{Math.abs(bal).toLocaleString()}
                        <span style={{ fontSize: 10, opacity: 0.7, marginLeft: 3 }}>{currency}</span>
                      </span>
                    )}
                  </div>
                  {isAdmin && !isMe && (
                    <div style={{ marginLeft: 8 }}>
                      {m.status === 'active' ? (
                        <button
                          className="btn btn-ghost"
                          style={{ fontSize: 11, padding: '3px 8px' }}
                          onClick={() => setConfirmDeactivate(m)}>
                          Deactivate
                        </button>
                      ) : (
                        <button
                          className="btn btn-ghost"
                          style={{ fontSize: 11, padding: '3px 8px' }}
                          onClick={() => handleReactivate(m)}>
                          Reactivate
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}

      {/* ── Settle Up tab ────────────────────────────────────────────────────── */}
      {tab === 'settle' && (
        <div>
          {Object.values(balances).every(v => Math.abs(v) < 0.01) ? (
            <div className="surface">
              <div className="empty" style={{ padding: '40px 24px' }}>
                <div className="empty-glyph" />
                <p style={{ fontSize: 13.5, marginBottom: 4 }}>All settled!</p>
                <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>No outstanding balances in this group.</p>
              </div>
            </div>
          ) : (
            <>
              <div className="surface surface-pad" style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 12 }}>
                  Suggested settlement — simplest way to clear all debts
                </div>
                {settlementPlan.map((s, i) => (
                  <div key={i} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 0',
                    borderBottom: i < settlementPlan.length - 1 ? '1px solid var(--line)' : 'none',
                    fontSize: 13,
                  }}>
                    <span style={{ fontWeight: 500 }}>{memberName(s.from_user_id)}</span>
                    <ChevronRight size={14} style={{ color: 'var(--muted)', flexShrink: 0 }} />
                    <span style={{ fontWeight: 500 }}>{memberName(s.to_user_id)}</span>
                    <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-geist-mono)', fontWeight: 500 }}>
                      {s.amount.toLocaleString()} {currency}
                    </span>
                  </div>
                ))}
              </div>
              <div className="surface surface-pad" style={{ background: 'var(--surface-2)', fontSize: 12.5, color: 'var(--muted)' }}>
                To mark expenses as paid, go to the <strong>Expenses</strong> tab and tap <em>Mark paid</em> on your share of each expense.
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Add Group Expense modal ─────────────────────────────────────────── */}
      {showAddExpense && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowAddExpense(false) }}>
          <div className="modal modal-wide" style={{ maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-head">
              <span className="modal-title">Add group expense</span>
              <button onClick={() => setShowAddExpense(false)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <label className="field-label">Description</label>
                <input className="input" placeholder="e.g. Dinner at Mango Tree" value={expDesc} onChange={e => setExpDesc(e.target.value)} autoFocus />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label className="field-label">Amount ({currency})</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="0"
                    value={expAmount}
                    onChange={e => setExpAmount(e.target.value.replace(/[^0-9+\-*/.]/g, ''))}
                    inputMode="decimal"
                  />
                </div>
                <div className="field">
                  <label className="field-label">Date</label>
                  <input className="input" type="date" value={expDate} onChange={e => setExpDate(e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label className="field-label">Paid by</label>
                <select className="select-field" value={expPaidBy} onChange={e => setExpPaidBy(e.target.value)}>
                  {activeMembers.map(m => (
                    <option key={m.member_user_id} value={m.member_user_id}>
                      {m.member_user_id === userId ? 'You' : m.display_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">Account</label>
                <select className="select-field" value={expAccountId} onChange={e => setExpAccountId(e.target.value)}>
                  <option value="">Select account…</option>
                  {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="field-label">Category (optional)</label>
                <CategoryPicker userId={userId} value={expCategoryId} onChange={setExpCategoryId} type="expense" />
              </div>
              <div className="field">
                <label className="field-label">Split method</label>
                <div className="seg">
                  {(['equal', 'exact', 'percentage', 'shares'] as SplitMethod[]).map(m => (
                    <button key={m} className={expSplitMethod === m ? 'on' : ''} onClick={() => setExpSplitMethod(m)}>
                      {SPLIT_METHOD_LABELS[m]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label className="field-label">Split between</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {activeMembers.map(m => {
                    const mid = m.member_user_id
                    const isSelected = expSelectedMembers.includes(mid)
                    return (
                      <div key={mid} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input
                          type="checkbox"
                          id={`member-${mid}`}
                          checked={isSelected}
                          onChange={() => toggleMember(mid)}
                          style={{ width: 14, height: 14, cursor: 'pointer' }}
                        />
                        <label htmlFor={`member-${mid}`} style={{ flex: 1, fontSize: 13, cursor: 'pointer' }}>
                          {mid === userId ? 'You' : m.display_name}
                        </label>
                        {expSplitMethod !== 'equal' && isSelected && (
                          <input
                            className="input"
                            type="number"
                            min="0"
                            step="any"
                            placeholder={expSplitMethod === 'shares' ? 'Shares' : expSplitMethod === 'percentage' ? '%' : 'Amount'}
                            value={expPerMember[mid] ?? ''}
                            onChange={e => setExpPerMember(prev => ({ ...prev, [mid]: e.target.value }))}
                            style={{ width: 100 }}
                          />
                        )}
                        {expSplitMethod === 'equal' && isSelected && expAmount && (evaluateMath(expAmount) ?? 0) > 0 && expSelectedMembers.length > 0 && (
                          <span style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'var(--font-geist-mono)' }}>
                            {((evaluateMath(expAmount) ?? 0) / expSelectedMembers.length).toFixed(2)}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setShowAddExpense(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleAddExpense}
                disabled={!expDesc.trim() || !expAmount || (evaluateMath(expAmount) ?? 0) <= 0 || expSelectedMembers.length === 0 || !expAccountId || savingExpense}>
                {savingExpense ? 'Saving…' : 'Add expense'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Mark paid modal ─────────────────────────────────────────────────── */}
      {settlingSpilt && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setSettlingSplit(null) }}>
          <div className="modal" style={{ width: 380 }}>
            <div className="modal-head">
              <span className="modal-title">Mark share as paid</span>
              <button onClick={() => setSettlingSplit(null)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ padding: '12px 16px', background: 'var(--surface-2)', borderRadius: 'var(--r-md)', fontSize: 13, color: 'var(--muted)' }}>
                Recording payment of <strong>{settlingSpilt.amount.toLocaleString()} {currency}</strong>
              </div>
              <div className="field">
                <label className="field-label">Pay from account</label>
                <select className="select-field" value={settleAccountId} onChange={e => setSettleAccountId(e.target.value)}>
                  <option value="">Select account…</option>
                  {wallets.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setSettlingSplit(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSettle} disabled={!settleAccountId || settlingSaving}>
                {settlingSaving ? 'Saving…' : 'Confirm payment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Invite modal ─────────────────────────────────────────────────────── */}
      {showInvite && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowInvite(false) }}>
          <div className="modal" style={{ width: 420 }}>
            <div className="modal-head">
              <span className="modal-title">Invite member</span>
              <button onClick={() => setShowInvite(false)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                Generate a share link (valid 7 days). Anyone with the link can join this group after signing in.
              </p>
              {!inviteUrl ? (
                <button className="btn btn-primary" onClick={handleGenerateInvite} disabled={generatingInvite}>
                  {generatingInvite ? 'Generating…' : 'Generate invite link'}
                </button>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input"
                    value={inviteUrl}
                    readOnly
                    style={{ flex: 1, fontSize: 12, fontFamily: 'var(--font-geist-mono)' }}
                    onClick={e => (e.target as HTMLInputElement).select()}
                  />
                  <button className="btn btn-ghost" onClick={handleCopyInvite} style={{ flexShrink: 0 }}>
                    {inviteCopied ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setShowInvite(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm deactivate modal ──────────────────────────────────────────── */}
      {confirmDeactivate && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setConfirmDeactivate(null) }}>
          <div className="modal" style={{ width: 360 }}>
            <div className="modal-head">
              <span className="modal-title">Deactivate {confirmDeactivate.display_name}?</span>
              <button onClick={() => setConfirmDeactivate(null)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                They won&apos;t be added to new expense splits. Existing open balances are not affected.
              </p>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setConfirmDeactivate(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ background: 'var(--neg)', borderColor: 'var(--neg)' }}
                onClick={() => handleDeactivate(confirmDeactivate)}>
                Deactivate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function GroupDetailPage() {
  return (
    <Suspense>
      <GroupDetailContent />
    </Suspense>
  )
}
