'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useAccounts } from '@/hooks/useAccounts'
import {
  useDebtCounterparties, useDebtEvents,
  computeCounterpartyBalance, createDebtCounterparty, createDebtEvent, updateDebtEvent,
} from '@/hooks/useDebts'
import { format, parseISO } from 'date-fns'
import type { DebtCounterparty, DebtEvent } from '@/types'

type DebtTab = 'all' | 'owed' | 'owe' | 'settled'

const EVENT_LABELS: Record<string, string> = {
  lend: 'Lent',
  borrow: 'Borrowed',
  repayment_received: 'Repayment received',
  repayment_made: 'Repayment made',
  adjustment: 'Adjustment',
}

export default function DebtsPage() {
  const { user } = useUser()
  const counterparties = useDebtCounterparties(user?.id)
  const allEvents = useDebtEvents(user?.id)
  const accounts = useAccounts(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'

  const [tab, setTab] = useState<DebtTab>('all')
  const [activeId, setActiveId] = useState<string | null>(null)

  // Modals
  const [showNewPerson, setShowNewPerson] = useState(false)
  const [showLogLoan, setShowLogLoan] = useState(false)
  const [showSettle, setShowSettle] = useState(false)

  // New person form
  const [personName, setPersonName] = useState('')
  const [personNotes, setPersonNotes] = useState('')
  const [savingPerson, setSavingPerson] = useState(false)

  // Log loan / edit event form
  const [loanDirection, setLoanDirection] = useState<'lend' | 'borrow'>('lend')
  const [loanAmount, setLoanAmount] = useState('')
  const [loanPerson, setLoanPerson] = useState('')
  const [loanAccount, setLoanAccount] = useState('')
  const [loanNote, setLoanNote] = useState('')
  const [loanDueDate, setLoanDueDate] = useState('')
  const [savingLoan, setSavingLoan] = useState(false)
  const [editingEvent, setEditingEvent] = useState<DebtEvent | null>(null)
  const [confirmEventSave, setConfirmEventSave] = useState(false)

  // Settle form
  const [settleAmount, setSettleAmount] = useState('')
  const [settleAccount, setSettleAccount] = useState('')
  const [settleNote, setSettleNote] = useState('')
  const [savingSettle, setSavingSettle] = useState(false)

  if (!user) return null

  // Build per-counterparty balance
  const cpBalances: Record<string, number> = {}
  for (const cp of (counterparties ?? [])) {
    const events = (allEvents ?? []).filter(e => e.counterparty_id === cp.id)
    cpBalances[cp.id] = computeCounterpartyBalance(events)
  }

  const allCPs = counterparties ?? []
  const filtered = allCPs.filter(cp => {
    const bal = cpBalances[cp.id] ?? 0
    if (tab === 'owed') return bal > 0
    if (tab === 'owe') return bal < 0
    if (tab === 'settled') return bal === 0
    return true
  })

  const active = activeId
    ? allCPs.find(cp => cp.id === activeId)
    : filtered[0] ?? null
  const activeBalance = active ? (cpBalances[active.id] ?? 0) : 0
  const activeEvents = active
    ? (allEvents ?? []).filter(e => e.counterparty_id === active.id)
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
    : []

  const totalOwed = allCPs.filter(cp => (cpBalances[cp.id] ?? 0) > 0).reduce((s, cp) => s + (cpBalances[cp.id] ?? 0), 0)
  const totalOwe = Math.abs(allCPs.filter(cp => (cpBalances[cp.id] ?? 0) < 0).reduce((s, cp) => s + (cpBalances[cp.id] ?? 0), 0))
  const net = totalOwed - totalOwe

  async function handleNewPerson() {
    if (!personName.trim() || !user) return
    setSavingPerson(true)
    const cp = await createDebtCounterparty({
      user_id: user.id,
      name: personName.trim(),
      notes: personNotes.trim() || null,
    })
    setActiveId(cp.id)
    setPersonName('')
    setPersonNotes('')
    setShowNewPerson(false)
    setSavingPerson(false)
  }

  function openLogLoan() {
    setEditingEvent(null)
    setLoanAmount('')
    setLoanPerson('')
    setLoanNote('')
    setLoanDueDate('')
    setLoanDirection('lend')
    setLoanAccount(accounts?.[0]?.id ?? '')
    setConfirmEventSave(false)
    setShowLogLoan(true)
  }

  function openEditEvent(e: DebtEvent) {
    setEditingEvent(e)
    setLoanAmount(String(e.amount))
    setLoanPerson(e.counterparty_id)
    setLoanAccount(e.account_id)
    setLoanNote('')
    setLoanDueDate(e.due_date ?? '')
    const dir = e.type === 'lend' || e.type === 'repayment_made' ? 'lend' : 'borrow'
    setLoanDirection(dir)
    setConfirmEventSave(false)
    setShowLogLoan(true)
  }

  function closeLogLoan() {
    setShowLogLoan(false)
    setEditingEvent(null)
    setConfirmEventSave(false)
  }

  async function handleLogLoan() {
    if (!loanAmount || !loanPerson || !loanAccount || !user) return
    setSavingLoan(true)
    if (editingEvent) {
      await updateDebtEvent(editingEvent.id, {
        type: loanDirection,
        amount: Math.abs(parseFloat(loanAmount)),
        account_id: loanAccount,
        due_date: loanDueDate || null,
      })
    } else {
      await createDebtEvent({
        user_id: user.id,
        counterparty_id: loanPerson,
        type: loanDirection,
        amount: Math.abs(parseFloat(loanAmount)),
        account_id: loanAccount,
        due_date: loanDueDate || null,
        notification_enabled: false,
        notification_fired_at: null,
        linked_event_ids: null,
        transaction_id: null,
      })
    }
    setLoanAmount('')
    setLoanNote('')
    setLoanDueDate('')
    closeLogLoan()
    setSavingLoan(false)
  }

  async function handleSettle() {
    if (!settleAmount || !settleAccount || !active || !user) return
    setSavingSettle(true)
    const type = activeBalance > 0 ? 'repayment_received' : 'repayment_made'
    await createDebtEvent({
      user_id: user.id,
      counterparty_id: active.id,
      type,
      amount: Math.abs(parseFloat(settleAmount)),
      account_id: settleAccount,
      due_date: null,
      notification_enabled: false,
      notification_fired_at: null,
      linked_event_ids: null,
      transaction_id: null,
    })
    setSettleAmount('')
    setSettleNote('')
    setShowSettle(false)
    setSavingSettle(false)
  }

  function openSettle(cp: DebtCounterparty, bal: number) {
    setActiveId(cp.id)
    setSettleAmount(Math.abs(bal).toString())
    setSettleAccount(accounts?.[0]?.id ?? '')
    setShowSettle(true)
  }

  const initials = (name: string) => name.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Debts</h1>
          <p className="page-sub">Track lending and borrowing. Zero = settled.</p>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => setShowNewPerson(true)}>+ New person</button>
          <button className="btn btn-primary" onClick={openLogLoan}>+ Log a loan</button>
        </div>
      </div>

      {/* Stats */}
      <div className="stat-cluster" style={{ marginBottom: 24 }}>
        <div className="stat">
          <span className="stat-label">Owed to you</span>
          <span className="stat-value amt pos">{totalOwed.toLocaleString()}</span>
          <span className="stat-delta">{currency}</span>
        </div>
        <div className="stat">
          <span className="stat-label">You owe</span>
          <span className="stat-value amt neg">−{totalOwe.toLocaleString()}</span>
          <span className="stat-delta">{currency}</span>
        </div>
        <div className="stat" style={{ borderRight: 0 }}>
          <span className="stat-label">Net</span>
          <span className={`stat-value amt ${net >= 0 ? 'pos' : 'neg'}`}>
            {net >= 0 ? '+' : '−'}{Math.abs(net).toLocaleString()}
          </span>
          <span className="stat-delta">{allCPs.length} relationships</span>
        </div>
        <div className="stat">
          <span className="stat-label">Settled</span>
          <span className="stat-value">{allCPs.filter(cp => (cpBalances[cp.id] ?? 0) === 0).length}</span>
          <span className="stat-delta">of {allCPs.length} people</span>
        </div>
      </div>

      {allCPs.length === 0 ? (
        <div className="surface">
          <div className="empty">
            <div className="empty-glyph" />
            <p style={{ fontSize: 13.5, marginBottom: 4 }}>No debt relationships yet</p>
            <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>Add a person and log when you lend or borrow money.</p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 20 }}>
          {/* Left: person list */}
          <div>
            <div style={{ marginBottom: 10 }}>
              <div className="seg">
                {(['all', 'owed', 'owe', 'settled'] as DebtTab[]).map(t => (
                  <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
                    {t === 'all' ? 'All' : t === 'owed' ? 'Owe me' : t === 'owe' ? 'I owe' : 'Settled'}
                  </button>
                ))}
              </div>
            </div>
            <div className="surface">
              {filtered.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>No results</div>
              ) : filtered.map(cp => {
                const bal = cpBalances[cp.id] ?? 0
                const isActive = (active?.id ?? filtered[0]?.id) === cp.id
                return (
                  <div
                    key={cp.id}
                    onClick={() => setActiveId(cp.id)}
                    style={{
                      padding: '12px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      borderBottom: '1px solid var(--line)',
                      cursor: 'pointer',
                      background: isActive ? 'var(--hover)' : 'transparent',
                      transition: 'background var(--t-fast)',
                    }}>
                    <div style={{
                      width: 34, height: 34, borderRadius: '50%',
                      background: isActive ? 'var(--ink)' : 'var(--surface-2)',
                      color: isActive ? '#fff' : 'var(--ink)',
                      display: 'grid', placeItems: 'center',
                      fontSize: 11, fontWeight: 600, flex: '0 0 34px',
                      border: '1px solid var(--line)',
                    }}>
                      {initials(cp.name)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: isActive ? 500 : 400 }}>{cp.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {(allEvents ?? []).filter(e => e.counterparty_id === cp.id).length} events
                      </div>
                    </div>
                    <span style={{ fontSize: 13, fontFamily: 'var(--font-geist-mono)', fontVariantNumeric: 'tabular-nums' }}
                      className={`amt ${bal > 0 ? 'pos' : bal < 0 ? 'neg' : 'zero'}`}>
                      {bal === 0 ? 'settled' : `${bal > 0 ? '+' : '−'}${Math.abs(bal).toLocaleString()}`}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Right: person detail + ledger */}
          {active ? (
            <div>
              <div className="surface surface-pad" style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                      width: 44, height: 44, borderRadius: '50%',
                      background: 'var(--ink)', color: '#fff',
                      display: 'grid', placeItems: 'center',
                      fontSize: 14, fontWeight: 600, flex: '0 0 44px',
                    }}>
                      {initials(active.name)}
                    </div>
                    <div>
                      <div style={{ fontSize: 18, fontWeight: 500 }}>{active.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {activeBalance === 0 ? 'Settled' : activeBalance > 0 ? 'Owes you' : 'You owe'}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className={`amt ${activeBalance > 0 ? 'pos' : activeBalance < 0 ? 'neg' : 'zero'}`}
                      style={{ fontSize: 28, letterSpacing: '-0.03em', fontFamily: 'var(--font-geist-mono)' }}>
                      {activeBalance === 0 ? '0' : `${activeBalance > 0 ? '+' : '−'}${Math.abs(activeBalance).toLocaleString()}`}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{currency}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                  <button
                    className="btn btn-primary"
                    disabled={activeBalance === 0}
                    style={{ opacity: activeBalance === 0 ? 0.4 : 1 }}
                    onClick={() => openSettle(active, activeBalance)}>
                    Settle up
                  </button>
                  <button
                    className="btn"
                    onClick={() => { setLoanPerson(active.id); openLogLoan(); setLoanPerson(active.id) }}>
                    Log event
                  </button>
                </div>
              </div>

              <div className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 8 }}>Ledger</div>
              {activeEvents.length === 0 ? (
                <div className="surface">
                  <div className="empty" style={{ padding: '32px 24px' }}>
                    <p style={{ fontSize: 13 }}>No events yet</p>
                  </div>
                </div>
              ) : (
                <div className="surface">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th style={{ width: 100 }}>Date</th>
                        <th>Event</th>
                        <th className="tbl-amount">Amount</th>
                        <th className="tbl-amount">Running balance</th>
                        <th style={{ width: 48 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        let running = 0
                        return activeEvents.map(e => {
                          const delta = e.type === 'lend' ? +e.amount
                            : e.type === 'repayment_received' ? -e.amount
                            : e.type === 'borrow' ? -e.amount
                            : e.type === 'repayment_made' ? +e.amount : 0
                          running += delta
                          return (
                            <tr key={e.id}>
                              <td style={{ color: 'var(--muted)', fontSize: 12.5 }}>
                                {format(parseISO(e.created_at), 'MMM d')}
                              </td>
                              <td style={{ fontWeight: 500 }}>{EVENT_LABELS[e.type] ?? e.type}</td>
                              <td className={`tbl-amount amt ${delta > 0 ? 'pos' : delta < 0 ? 'neg' : 'zero'}`}>
                                {delta > 0 ? '+' : '−'}{Math.abs(e.amount).toLocaleString()}
                              </td>
                              <td className={`tbl-amount amt ${running > 0 ? 'pos' : running < 0 ? 'neg' : 'zero'}`}>
                                {running > 0 ? '+' : running < 0 ? '−' : ''}{Math.abs(running).toLocaleString()}
                              </td>
                              <td>
                                <button
                                  className="btn btn-ghost btn-icon"
                                  style={{ fontSize: 11 }}
                                  onClick={() => openEditEvent(e)}>
                                  Edit
                                </button>
                              </td>
                            </tr>
                          )
                        })
                      })()}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* New person modal */}
      {showNewPerson && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowNewPerson(false) }}>
          <div className="modal">
            <div className="modal-head">
              <span className="modal-title">New person</span>
              <button onClick={() => setShowNewPerson(false)} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <label className="field-label">Name</label>
                <input
                  className="input"
                  placeholder="e.g. Alex"
                  value={personName}
                  onChange={e => setPersonName(e.target.value)}
                  autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') handleNewPerson() }}
                />
              </div>
              <div className="field">
                <label className="field-label">Notes (optional)</label>
                <input
                  className="input"
                  placeholder="Phone, email, or anything else"
                  value={personNotes}
                  onChange={e => setPersonNotes(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setShowNewPerson(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleNewPerson}
                disabled={!personName.trim() || savingPerson}>
                {savingPerson ? 'Saving…' : 'Save person'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log a loan / Edit event modal */}
      {showLogLoan && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) closeLogLoan() }}>
          <div className="modal">
            <div className="modal-head">
              <span className="modal-title">{editingEvent ? 'Edit event' : 'Log a loan'}</span>
              <button onClick={closeLogLoan} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Direction */}
              <div className="field">
                <label className="field-label">Direction</label>
                <div className="seg">
                  <button className={loanDirection === 'lend' ? 'on' : ''} onClick={() => setLoanDirection('lend')}>I lent</button>
                  <button className={loanDirection === 'borrow' ? 'on' : ''} onClick={() => setLoanDirection('borrow')}>I borrowed</button>
                </div>
              </div>

              {/* Amount */}
              <div className="field">
                <label className="field-label">Amount</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={loanAmount}
                  onChange={e => setLoanAmount(e.target.value)}
                  autoFocus
                />
              </div>

              {/* Person */}
              {!editingEvent && (
                <div className="field">
                  <label className="field-label">{loanDirection === 'lend' ? 'Lent to' : 'Borrowed from'}</label>
                  <select
                    className="select-field"
                    value={loanPerson}
                    onChange={e => setLoanPerson(e.target.value)}>
                    <option value="">Select person…</option>
                    {(counterparties ?? []).map(cp => (
                      <option key={cp.id} value={cp.id}>{cp.name}</option>
                    ))}
                  </select>
                  {(counterparties ?? []).length === 0 && (
                    <button className="btn btn-ghost" style={{ alignSelf: 'flex-start', fontSize: 12 }}
                      onClick={() => { closeLogLoan(); setShowNewPerson(true) }}>
                      + Add person first
                    </button>
                  )}
                </div>
              )}

              {/* Account */}
              <div className="field">
                <label className="field-label">From account</label>
                <select
                  className="select-field"
                  value={loanAccount}
                  onChange={e => setLoanAccount(e.target.value)}>
                  <option value="">Select account…</option>
                  {(accounts ?? []).map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>

              {/* Due date */}
              <div className="field">
                <label className="field-label">Due date (optional)</label>
                <input
                  className="input"
                  type="date"
                  value={loanDueDate}
                  onChange={e => setLoanDueDate(e.target.value)}
                />
              </div>

              {/* Note */}
              <div className="field">
                <label className="field-label">Note (optional)</label>
                <input
                  className="input"
                  placeholder="What's it for?"
                  value={loanNote}
                  onChange={e => setLoanNote(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={closeLogLoan}>Cancel</button>
              {editingEvent && confirmEventSave ? (
                <button
                  className="btn btn-primary"
                  onClick={handleLogLoan}
                  disabled={!loanAmount || !loanAccount || savingLoan}>
                  {savingLoan ? 'Saving…' : 'Confirm update'}
                </button>
              ) : editingEvent ? (
                <button
                  className="btn btn-primary"
                  onClick={() => setConfirmEventSave(true)}
                  disabled={!loanAmount || !loanAccount}>
                  Update
                </button>
              ) : (
                <button
                  className="btn btn-primary"
                  onClick={handleLogLoan}
                  disabled={!loanAmount || !loanPerson || !loanAccount || savingLoan}>
                  {savingLoan ? 'Saving…' : 'Save'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Settle up modal */}
      {showSettle && active && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowSettle(false) }}>
          <div className="modal">
            <div className="modal-head">
              <span className="modal-title">Settle up with {active.name}</span>
              <button onClick={() => setShowSettle(false)} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ padding: '12px 16px', background: 'var(--surface-2)', borderRadius: 'var(--r-md)', fontSize: 13, color: 'var(--muted)' }}>
                {activeBalance > 0
                  ? `${active.name} owes you ${currency} ${Math.abs(activeBalance).toLocaleString()}`
                  : `You owe ${active.name} ${currency} ${Math.abs(activeBalance).toLocaleString()}`}
              </div>
              <div className="field">
                <label className="field-label">Amount settled</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="any"
                  value={settleAmount}
                  onChange={e => setSettleAmount(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="field">
                <label className="field-label">Account</label>
                <select
                  className="select-field"
                  value={settleAccount}
                  onChange={e => setSettleAccount(e.target.value)}>
                  <option value="">Select account…</option>
                  {(accounts ?? []).map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">Note (optional)</label>
                <input
                  className="input"
                  placeholder="e.g. Cash, bKash transfer"
                  value={settleNote}
                  onChange={e => setSettleNote(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setShowSettle(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleSettle}
                disabled={!settleAmount || !settleAccount || savingSettle}>
                {savingSettle ? 'Saving…' : 'Record settlement'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
