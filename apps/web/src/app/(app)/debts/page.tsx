'use client'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { X, Pencil, Trash2 } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useAccounts } from '@/hooks/useAccounts'
import {
  useDebtCounterparties, useDebtEvents,
  computeCounterpartyBalance, createDebtCounterparty, createDebtEvent, updateDebtEvent, deleteDebtEvent,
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

function DebtsContent() {
  const { user } = useUser()
  const counterparties = useDebtCounterparties(user?.id)
  const allEvents = useDebtEvents(user?.id)
  const accounts = useAccounts(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'
  const searchParams = useSearchParams()

  const [tab, setTab] = useState<DebtTab>('all')
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    const id = searchParams.get('counterparty')
    if (id) setActiveId(id)
  }, [searchParams])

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
  const [loanCurrency, setLoanCurrency] = useState('')
  const [loanPerson, setLoanPerson] = useState('')
  const [loanAccount, setLoanAccount] = useState('')
  const [loanDueDate, setLoanDueDate] = useState('')
  const [loanNote, setLoanNote] = useState('')
  const [savingLoan, setSavingLoan] = useState(false)
  const [editingEvent, setEditingEvent] = useState<DebtEvent | null>(null)
  const [confirmEventSave, setConfirmEventSave] = useState(false)

  // Settle form
  const [settleAmount, setSettleAmount] = useState('')
  const [settleCurrency, setSettleCurrency] = useState('')
  const [settleAccount, setSettleAccount] = useState('')
  const [settleNote, setSettleNote] = useState('')
  const [savingSettle, setSavingSettle] = useState(false)
  const [confirmDeleteEvent, setConfirmDeleteEvent] = useState<string | null>(null)

  if (!user) return null

  const availableCurrencies: string[] = (user.user_metadata?.available_currencies as string[] | undefined) ?? [currency]

  // Build per-counterparty, per-currency balance map
  const cpBalances: Record<string, Record<string, number>> = {}
  for (const cp of (counterparties ?? [])) {
    const events = (allEvents ?? []).filter(e => e.counterparty_id === cp.id)
    cpBalances[cp.id] = computeCounterpartyBalance(events)
  }

  function balIsSettled(bal: Record<string, number>): boolean {
    return Object.values(bal).every(v => v === 0)
  }
  function balHasPositive(bal: Record<string, number>): boolean {
    return Object.values(bal).some(v => v > 0)
  }
  function balHasNegative(bal: Record<string, number>): boolean {
    return Object.values(bal).some(v => v < 0)
  }

  const allCPs = counterparties ?? []
  const filtered = allCPs.filter(cp => {
    const bal = cpBalances[cp.id] ?? {}
    if (tab === 'owed') return balHasPositive(bal)
    if (tab === 'owe') return balHasNegative(bal)
    if (tab === 'settled') return balIsSettled(bal)
    return true
  })

  const active = activeId
    ? allCPs.find(cp => cp.id === activeId)
    : filtered[0] ?? null
  const activeBalance: Record<string, number> = active ? (cpBalances[active.id] ?? {}) : {}
  const nonZeroBalances = Object.fromEntries(Object.entries(activeBalance).filter(([, v]) => v !== 0))
  const activeEvents = active
    ? (allEvents ?? []).filter(e => e.counterparty_id === active.id)
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
    : []

  // Stats: sum only primary currency balances across counterparties
  const totalOwed = allCPs.filter(cp => (cpBalances[cp.id]?.[currency] ?? 0) > 0)
    .reduce((s, cp) => s + (cpBalances[cp.id]?.[currency] ?? 0), 0)
  const totalOwe = Math.abs(allCPs.filter(cp => (cpBalances[cp.id]?.[currency] ?? 0) < 0)
    .reduce((s, cp) => s + (cpBalances[cp.id]?.[currency] ?? 0), 0))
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

  function openLogLoan(personId?: string) {
    setEditingEvent(null)
    setLoanAmount('')
    setLoanCurrency(currency)
    setLoanPerson(personId ?? '')
    setLoanDueDate('')
    setLoanNote('')
    setLoanDirection('lend')
    setLoanAccount(accounts?.[0]?.id ?? '')
    setConfirmEventSave(false)
    setShowLogLoan(true)
  }

  function openEditEvent(e: DebtEvent) {
    setEditingEvent(e)
    setLoanAmount(String(e.amount))
    setLoanCurrency(e.currency ?? currency)
    setLoanPerson(e.counterparty_id)
    setLoanAccount(e.account_id)
    setLoanDueDate(e.due_date ?? '')
    setLoanNote(e.note ?? '')
    const dir = e.type === 'lend' || e.type === 'repayment_made' ? 'lend' : 'borrow'
    setLoanDirection(dir)
    setConfirmEventSave(false)
    setShowLogLoan(true)
  }

  function closeLogLoan() {
    setShowLogLoan(false)
    setEditingEvent(null)
    setLoanNote('')
    setConfirmEventSave(false)
  }

  async function handleLogLoan() {
    if (!loanAmount || !loanPerson || !loanAccount || !user) return
    setSavingLoan(true)
    if (editingEvent) {
      await updateDebtEvent(editingEvent.id, {
        type: loanDirection,
        amount: Math.abs(parseFloat(loanAmount)),
        currency: loanCurrency,
        account_id: loanAccount,
        due_date: loanDueDate || null,
        note: loanNote.trim() || null,
      })
    } else {
      await createDebtEvent({
        user_id: user.id,
        counterparty_id: loanPerson,
        type: loanDirection,
        amount: Math.abs(parseFloat(loanAmount)),
        currency: loanCurrency,
        account_id: loanAccount,
        due_date: loanDueDate || null,
        note: loanNote.trim() || null,
        notification_enabled: false,
        notification_fired_at: null,
        linked_event_ids: null,
        transaction_id: null,
      })
    }
    setLoanAmount('')
    setLoanDueDate('')
    closeLogLoan()
    setSavingLoan(false)
  }

  async function handleSettle() {
    if (!settleAmount || !settleAccount || !active || !user) return
    setSavingSettle(true)
    const curBal = activeBalance[settleCurrency] ?? 0
    const type = curBal > 0 ? 'repayment_received' : 'repayment_made'
    await createDebtEvent({
      user_id: user.id,
      counterparty_id: active.id,
      type,
      amount: Math.abs(parseFloat(settleAmount)),
      currency: settleCurrency,
      account_id: settleAccount,
      due_date: null,
      note: settleNote.trim() || null,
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

  function openSettle(cp: DebtCounterparty, balMap: Record<string, number>) {
    setActiveId(cp.id)
    const nonZero = Object.entries(balMap).filter(([, v]) => v !== 0)
    const firstCur = nonZero[0]?.[0] ?? currency
    const firstVal = nonZero[0]?.[1] ?? 0
    setSettleCurrency(firstCur)
    setSettleAmount(Math.abs(firstVal).toString())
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
          <button className="btn btn-primary" onClick={() => openLogLoan()}>+ Log a loan</button>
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
          <span className="stat-value">{allCPs.filter(cp => balIsSettled(cpBalances[cp.id] ?? {})).length}</span>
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
                const balMap = cpBalances[cp.id] ?? {}
                const nonZero = Object.entries(balMap).filter(([, v]) => v !== 0)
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
                    <div style={{ textAlign: 'right', fontFamily: 'var(--font-geist-mono)', fontVariantNumeric: 'tabular-nums' }}>
                      {nonZero.length === 0 ? (
                        <span className="amt zero" style={{ fontSize: 12 }}>settled</span>
                      ) : nonZero.map(([cur, val]) => (
                        <div key={cur} className={`amt ${val > 0 ? 'pos' : 'neg'}`} style={{ fontSize: 12, lineHeight: '18px' }}>
                          {val > 0 ? '+' : '−'}{Math.abs(val).toLocaleString()} <span style={{ fontSize: 10, opacity: 0.7 }}>{cur}</span>
                        </div>
                      ))}
                    </div>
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
                        {Object.keys(nonZeroBalances).length === 0 ? 'Settled'
                          : balHasPositive(nonZeroBalances) && balHasNegative(nonZeroBalances) ? 'Mixed'
                          : balHasPositive(nonZeroBalances) ? 'Owes you' : 'You owe'}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    {Object.keys(nonZeroBalances).length === 0 ? (
                      <div className="amt zero" style={{ fontSize: 28, letterSpacing: '-0.03em', fontFamily: 'var(--font-geist-mono)' }}>0</div>
                    ) : Object.entries(nonZeroBalances).map(([cur, val]) => (
                      <div key={cur} style={{ display: 'flex', alignItems: 'baseline', gap: 6, justifyContent: 'flex-end' }}>
                        <div className={`amt ${val > 0 ? 'pos' : 'neg'}`}
                          style={{ fontSize: 28, letterSpacing: '-0.03em', fontFamily: 'var(--font-geist-mono)' }}>
                          {val > 0 ? '+' : '−'}{Math.abs(val).toLocaleString()}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>{cur}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                  <button
                    className="btn btn-primary"
                    disabled={Object.keys(nonZeroBalances).length === 0}
                    style={{ opacity: Object.keys(nonZeroBalances).length === 0 ? 0.4 : 1 }}
                    onClick={() => openSettle(active, activeBalance)}>
                    Settle up
                  </button>
                  <button
                    className="btn"
                    onClick={() => openLogLoan(active.id)}>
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
                        <th>Note</th>
                        <th style={{ width: 110 }}>Due Date</th>
                        <th className="tbl-amount">Amount</th>
                        <th className="tbl-amount">Running balance</th>
                        <th style={{ width: 80 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const running: Record<string, number> = {}
                        return activeEvents.map(e => {
                          const delta = e.type === 'lend' ? +e.amount
                            : e.type === 'repayment_received' ? -e.amount
                            : e.type === 'borrow' ? -e.amount
                            : e.type === 'repayment_made' ? +e.amount : 0
                          const cur = e.currency ?? currency
                          running[cur] = (running[cur] ?? 0) + delta
                          const curRunning = running[cur]
                          return (
                            <tr key={e.id}>
                              <td style={{ color: 'var(--muted)', fontSize: 12.5 }}>
                                {format(parseISO(e.created_at), 'MMM d')}
                              </td>
                              <td style={{ fontWeight: 500 }}>{EVENT_LABELS[e.type] ?? e.type}</td>
                              <td style={{ fontSize: 12.5, color: 'var(--muted)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={e.note ?? undefined}>
                                {e.note ? e.note : <span style={{ color: 'var(--muted-2)' }}>—</span>}
                              </td>
                              <td style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                                {e.due_date
                                  ? format(parseISO(e.due_date), 'MMM d, yyyy')
                                  : <span style={{ color: 'var(--muted-2)' }}>—</span>}
                              </td>
                              <td className={`tbl-amount amt ${delta > 0 ? 'pos' : delta < 0 ? 'neg' : 'zero'}`}>
                                {delta > 0 ? '+' : '−'}{Math.abs(e.amount).toLocaleString()} <span style={{ fontSize: 10, opacity: 0.7 }}>{cur}</span>
                              </td>
                              <td className={`tbl-amount amt ${curRunning > 0 ? 'pos' : curRunning < 0 ? 'neg' : 'zero'}`}>
                                {curRunning > 0 ? '+' : curRunning < 0 ? '−' : ''}{Math.abs(curRunning).toLocaleString()} <span style={{ fontSize: 10, opacity: 0.7 }}>{cur}</span>
                              </td>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                                  <button
                                    className="btn btn-ghost btn-icon"
                                    title="Edit"
                                    aria-label="Edit"
                                    onClick={() => openEditEvent(e)}>
                                    <Pencil size={13} />
                                  </button>
                                  <button
                                    className="btn btn-ghost btn-icon"
                                    title="Delete"
                                    aria-label="Delete"
                                    style={{ color: 'var(--neg)' }}
                                    onClick={() => setConfirmDeleteEvent(e.id)}>
                                    <Trash2 size={13} />
                                  </button>
                                </div>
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

              {/* Currency — only shown when user has multiple active currencies */}
              {availableCurrencies.length > 1 && (
                <div className="field">
                  <label className="field-label">Currency</label>
                  <select
                    className="select-field"
                    value={loanCurrency}
                    onChange={e => setLoanCurrency(e.target.value)}>
                    {availableCurrencies.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}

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
                <label className="field-label">Note / remark (optional)</label>
                <input
                  className="input"
                  placeholder="e.g. For rent, cash loan"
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

      {/* Confirm delete event modal */}
      {confirmDeleteEvent && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setConfirmDeleteEvent(null) }}>
          <div className="modal" style={{ width: 360 }}>
            <div className="modal-head">
              <span className="modal-title">Delete event?</span>
              <button onClick={() => setConfirmDeleteEvent(null)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px' }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>This event will be removed. The running balance will recalculate.</p>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setConfirmDeleteEvent(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ background: 'var(--neg)', borderColor: 'var(--neg)' }}
                onClick={async () => { await deleteDebtEvent(confirmDeleteEvent); setConfirmDeleteEvent(null) }}>
                Delete
              </button>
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
              {Object.keys(nonZeroBalances).length > 1 && (
                <div className="field">
                  <label className="field-label">Settling currency</label>
                  <select
                    className="select-field"
                    value={settleCurrency}
                    onChange={e => {
                      setSettleCurrency(e.target.value)
                      setSettleAmount(Math.abs(activeBalance[e.target.value] ?? 0).toString())
                    }}>
                    {Object.keys(nonZeroBalances).map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}
              <div style={{ padding: '12px 16px', background: 'var(--surface-2)', borderRadius: 'var(--r-md)', fontSize: 13, color: 'var(--muted)' }}>
                {(activeBalance[settleCurrency] ?? 0) > 0
                  ? `${active.name} owes you ${settleCurrency} ${Math.abs(activeBalance[settleCurrency] ?? 0).toLocaleString()}`
                  : `You owe ${active.name} ${settleCurrency} ${Math.abs(activeBalance[settleCurrency] ?? 0).toLocaleString()}`}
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

export default function DebtsPage() {
  return (
    <Suspense>
      <DebtsContent />
    </Suspense>
  )
}
