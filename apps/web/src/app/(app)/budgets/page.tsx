'use client'
import { useState, type Dispatch, type SetStateAction } from 'react'
import { X, Pencil, Trash2 } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useBudgetsWithSpend, createBudget, softDeleteBudget, updateBudget } from '@/hooks/useBudgets'
import { useCategories } from '@/hooks/useCategories'
import { format, endOfMonth, differenceInDays, parseISO } from 'date-fns'
import type { Budget } from '@/types'

type BudgetEntry = { budget: Budget; spent: number; effective: number }

export default function BudgetsPage() {
  const { user } = useUser()
  const budgetsData = useBudgetsWithSpend(user?.id)
  const categories = useCategories(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'

  // New budget form
  const [showNew, setShowNew] = useState(false)
  const [budgetName, setBudgetName] = useState('')
  const [budgetAmount, setBudgetAmount] = useState('')
  const [budgetType, setBudgetType] = useState<'recurring' | 'temporary'>('recurring')
  const [budgetCats, setBudgetCats] = useState<string[]>([])
  const [budgetRollover, setBudgetRollover] = useState(false)
  const [budgetStart, setBudgetStart] = useState('')
  const [budgetEnd, setBudgetEnd] = useState('')
  const [saving, setSaving] = useState(false)

  // Edit budget form
  const [editingBudget, setEditingBudget] = useState<BudgetEntry | null>(null)
  const [editName, setEditName] = useState('')
  const [editAmount, setEditAmount] = useState('')
  const [editCats, setEditCats] = useState<string[]>([])
  const [editRollover, setEditRollover] = useState(false)
  const [confirmBudgetSave, setConfirmBudgetSave] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)

  if (!user) return null

  const now = new Date()
  const recurring = (budgetsData ?? []).filter(d => d.budget.type === 'recurring')
  const temporary = (budgetsData ?? []).filter(d => d.budget.type === 'temporary')
  const daysLeft = Math.max(differenceInDays(endOfMonth(now), now), 0)

  const categoryMap = Object.fromEntries((categories ?? []).map(c => [c.id, c]))

  function toggleId(setter: Dispatch<SetStateAction<string[]>>, id: string) {
    setter(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])
  }

  function openEdit(entry: BudgetEntry) {
    setEditingBudget(entry)
    setEditName(entry.budget.name)
    setEditAmount(String(entry.budget.amount))
    setEditCats(entry.budget.category_ids)
    setEditRollover(entry.budget.rollover_enabled)
    setConfirmBudgetSave(false)
  }

  function closeEdit() {
    setEditingBudget(null)
    setConfirmBudgetSave(false)
  }

  async function handleCreate() {
    if (!budgetName.trim() || !budgetAmount || !user) return
    setSaving(true)
    await createBudget({
      user_id: user.id,
      name: budgetName.trim(),
      type: budgetType,
      amount: Math.abs(parseFloat(budgetAmount)),
      category_ids: budgetCats,
      rollover_enabled: budgetRollover,
      rollover_balance: 0,
      last_rollover_month: null,
      start_date: budgetType === 'temporary' ? (budgetStart || format(now, 'yyyy-MM-dd')) : format(now, 'yyyy-MM-dd'),
      end_date: budgetType === 'temporary' ? budgetEnd || null : null,
      group_id: null,
    })
    setBudgetName('')
    setBudgetAmount('')
    setBudgetCats([])
    setBudgetRollover(false)
    setBudgetStart('')
    setBudgetEnd('')
    setShowNew(false)
    setSaving(false)
  }

  async function handleUpdate() {
    if (!editingBudget || !editName.trim() || !editAmount) return
    setSavingEdit(true)
    await updateBudget(editingBudget.budget.id, {
      name: editName.trim(),
      amount: Math.abs(parseFloat(editAmount)),
      category_ids: editCats,
      rollover_enabled: editRollover,
    })
    setSavingEdit(false)
    closeEdit()
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Budgets</h1>
          <p className="page-sub">{format(now, 'MMMM yyyy')} · Track your spending limits</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" style={{ gap: 6 }} onClick={() => setShowNew(true)}>
            <span style={{ fontSize: 15, lineHeight: 1 }}>+</span> New budget
          </button>
        </div>
      </div>

      {/* Recurring */}
      {recurring.length > 0 && (
        <>
          <div className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 12 }}>
            Monthly · resets {format(endOfMonth(now), 'MMM d')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12, marginBottom: 28 }}>
            {recurring.map(({ budget, spent, effective }) => {
              const pct = Math.min(effective > 0 ? spent / effective : 0, 1.2)
              const over = pct > 1
              const remaining = effective - spent
              return (
                <div key={budget.id} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span style={{ fontSize: 14, fontWeight: 500 }}>{budget.name}</span>
                        {over && <span className="tag solid">Over</span>}
                        {budget.rollover_enabled && !over && <span className="tag">Rollover</span>}
                      </div>
                      {budget.category_ids.length > 0 && (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {budget.category_ids.slice(0, 3).map(cid => {
                            const cat = categoryMap[cid]
                            return cat ? (
                              <span key={cid} className="tag" style={{ fontSize: 10 }}>{cat.icon} {cat.name}</span>
                            ) : null
                          })}
                          {budget.category_ids.length > 3 && (
                            <span className="tag" style={{ fontSize: 10 }}>+{budget.category_ids.length - 3}</span>
                          )}
                        </div>
                      )}
                    </div>
                    <div style={{
                      width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
                      background: `conic-gradient(${over ? 'var(--neg)' : 'var(--ink)'} ${Math.min(pct * 100, 100)}%, var(--line) 0)`,
                      display: 'grid', placeItems: 'center',
                    }}>
                      <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--surface)', display: 'grid', placeItems: 'center', fontSize: 9, fontWeight: 600, color: over ? 'var(--neg)' : 'var(--ink)' }}>
                        {Math.round(Math.min(pct * 100, 100))}%
                      </div>
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                      <span className={`amt ${remaining >= 0 ? 'pos' : 'neg'}`} style={{ fontSize: 22, fontFamily: 'var(--font-geist-mono)', letterSpacing: '-0.02em' }}>
                        {remaining >= 0 ? '' : '−'}{Math.abs(remaining).toLocaleString()}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                        {remaining >= 0 ? `left for ${daysLeft}d` : 'over'}
                      </span>
                    </div>
                    <div className="bar">
                      <div className="bar-fill" style={{ width: `${Math.min(pct * 100, 100)}%`, background: over ? 'var(--neg)' : 'var(--ink)' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 10.5, color: 'var(--muted)', fontFamily: 'var(--font-geist-mono)' }}>
                      <span>{currency} {spent.toLocaleString()} spent</span>
                      <span>of {currency} {effective.toLocaleString()}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                    <button
                      className="btn btn-ghost btn-icon"
                      title="Edit"
                      aria-label="Edit"
                      onClick={() => openEdit({ budget, spent, effective })}>
                      <Pencil size={13} />
                    </button>
                    <button
                      className="btn btn-ghost btn-icon"
                      title="Delete"
                      aria-label="Delete"
                      style={{ color: 'var(--neg)' }}
                      onClick={() => softDeleteBudget(budget.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Temporary */}
      {temporary.length > 0 && (
        <>
          <div className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 12 }}>
            Temporary · trips & one-offs
          </div>
          <div className="surface" style={{ marginBottom: 24 }}>
            {temporary.map(({ budget, spent, effective }) => {
              const pct = effective > 0 ? spent / effective : 0
              const over = pct > 1
              const remaining = effective - spent
              const startDate = budget.start_date ? parseISO(budget.start_date) : now
              const endDate = budget.end_date ? parseISO(budget.end_date) : endOfMonth(now)
              return (
                <div key={budget.id} style={{ padding: '16px 20px', borderBottom: '1px solid var(--line)', display: 'flex', gap: 18, alignItems: 'center' }}>
                  <div style={{ minWidth: 200 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 2 }}>
                      <span style={{ fontSize: 13, fontWeight: 500 }}>{budget.name}</span>
                      {over && <span className="tag solid">Over</span>}
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                      {format(startDate, 'MMM d')} – {format(endDate, 'MMM d, yyyy')}
                    </span>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="bar" style={{ marginBottom: 6 }}>
                      <div className="bar-fill" style={{ width: `${Math.min(pct * 100, 100)}%`, background: over ? 'var(--neg)' : 'var(--ink)' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--muted)', fontFamily: 'var(--font-geist-mono)' }}>
                      <span>{currency} {spent.toLocaleString()}</span>
                      <span>{currency} {effective.toLocaleString()} cap</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', minWidth: 100 }}>
                    <div className={`amt ${remaining >= 0 ? 'pos' : 'neg'}`} style={{ fontSize: 16, fontFamily: 'var(--font-geist-mono)' }}>
                      {remaining >= 0 ? '' : '−'}{Math.abs(remaining).toLocaleString()}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>{remaining >= 0 ? 'remaining' : 'over'}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      className="btn btn-ghost btn-icon"
                      title="Edit"
                      aria-label="Edit"
                      onClick={() => openEdit({ budget, spent, effective })}>
                      <Pencil size={13} />
                    </button>
                    <button
                      className="btn btn-ghost btn-icon"
                      title="Delete"
                      aria-label="Delete"
                      style={{ color: 'var(--neg)' }}
                      onClick={() => softDeleteBudget(budget.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Empty state */}
      {(budgetsData ?? []).length === 0 && (
        <div className="surface">
          <div className="empty">
            <div className="empty-glyph" />
            <p style={{ fontSize: 13.5, marginBottom: 4 }}>No budgets yet</p>
            <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>Create monthly limits or trip budgets to track spending.</p>
          </div>
        </div>
      )}

      {/* New budget modal */}
      {showNew && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowNew(false) }}>
          <div className="modal">
            <div className="modal-head">
              <span className="modal-title">New budget</span>
              <button onClick={() => setShowNew(false)} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <label className="field-label">Type</label>
                <div className="seg">
                  <button className={budgetType === 'recurring' ? 'on' : ''} onClick={() => setBudgetType('recurring')}>Monthly</button>
                  <button className={budgetType === 'temporary' ? 'on' : ''} onClick={() => setBudgetType('temporary')}>One-off</button>
                </div>
              </div>
              <div className="field">
                <label className="field-label">Name</label>
                <input
                  className="input"
                  placeholder="e.g. Food & Dining"
                  value={budgetName}
                  onChange={e => setBudgetName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="field">
                <label className="field-label">Cap ({currency})</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={budgetAmount}
                  onChange={e => setBudgetAmount(e.target.value)}
                />
              </div>
              {(categories ?? []).length > 0 && (
                <div className="field">
                  <label className="field-label">Categories (leave empty for all)</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(categories ?? []).filter(c => c.parent_id === null).map(cat => (
                      <button
                        key={cat.id}
                        className={`chip${budgetCats.includes(cat.id) ? ' on' : ''}`}
                        onClick={() => toggleId(setBudgetCats, cat.id)}>
                        {cat.icon} {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {budgetType === 'recurring' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input
                    type="checkbox"
                    id="rollover"
                    checked={budgetRollover}
                    onChange={e => setBudgetRollover(e.target.checked)}
                    style={{ width: 14, height: 14, cursor: 'pointer' }}
                  />
                  <label htmlFor="rollover" style={{ fontSize: 13, cursor: 'pointer' }}>
                    Roll unused amount into next month
                  </label>
                </div>
              )}
              {budgetType === 'temporary' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="field">
                    <label className="field-label">Start date</label>
                    <input className="input" type="date" value={budgetStart} onChange={e => setBudgetStart(e.target.value)} />
                  </div>
                  <div className="field">
                    <label className="field-label">End date</label>
                    <input className="input" type="date" value={budgetEnd} onChange={e => setBudgetEnd(e.target.value)} />
                  </div>
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setShowNew(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleCreate}
                disabled={!budgetName.trim() || !budgetAmount || saving}>
                {saving ? 'Saving…' : 'Create budget'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit budget modal */}
      {editingBudget && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) closeEdit() }}>
          <div className="modal">
            <div className="modal-head">
              <span className="modal-title">Edit budget</span>
              <button onClick={closeEdit} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <label className="field-label">Name</label>
                <input
                  className="input"
                  placeholder="e.g. Food & Dining"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="field">
                <label className="field-label">Cap ({currency})</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={editAmount}
                  onChange={e => setEditAmount(e.target.value)}
                />
              </div>
              {(categories ?? []).length > 0 && (
                <div className="field">
                  <label className="field-label">Categories (leave empty for all)</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(categories ?? []).filter(c => c.parent_id === null).map(cat => (
                      <button
                        key={cat.id}
                        className={`chip${editCats.includes(cat.id) ? ' on' : ''}`}
                        onClick={() => toggleId(setEditCats, cat.id)}>
                        {cat.icon} {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {editingBudget.budget.type === 'recurring' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input
                    type="checkbox"
                    id="edit-rollover"
                    checked={editRollover}
                    onChange={e => setEditRollover(e.target.checked)}
                    style={{ width: 14, height: 14, cursor: 'pointer' }}
                  />
                  <label htmlFor="edit-rollover" style={{ fontSize: 13, cursor: 'pointer' }}>
                    Roll unused amount into next month
                  </label>
                </div>
              )}
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={closeEdit}>Cancel</button>
              {confirmBudgetSave ? (
                <button
                  className="btn btn-primary"
                  onClick={handleUpdate}
                  disabled={!editName.trim() || !editAmount || savingEdit}>
                  {savingEdit ? 'Saving…' : 'Confirm update'}
                </button>
              ) : (
                <button
                  className="btn btn-primary"
                  onClick={() => setConfirmBudgetSave(true)}
                  disabled={!editName.trim() || !editAmount}>
                  Update
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
