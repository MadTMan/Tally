'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useBudgetsWithSpend, createBudget, softDeleteBudget } from '@/hooks/useBudgets'
import { useCategories } from '@/hooks/useCategories'
import { format, endOfMonth, differenceInDays, parseISO } from 'date-fns'

export default function BudgetsPage() {
  const { user } = useUser()
  const budgetsData = useBudgetsWithSpend(user?.id)
  const categories = useCategories(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'

  const [showNew, setShowNew] = useState(false)
  const [budgetName, setBudgetName] = useState('')
  const [budgetAmount, setBudgetAmount] = useState('')
  const [budgetType, setBudgetType] = useState<'recurring' | 'temporary'>('recurring')
  const [budgetCats, setBudgetCats] = useState<string[]>([])
  const [budgetRollover, setBudgetRollover] = useState(false)
  const [budgetStart, setBudgetStart] = useState('')
  const [budgetEnd, setBudgetEnd] = useState('')
  const [saving, setSaving] = useState(false)

  if (!user) return null

  const now = new Date()
  const recurring = (budgetsData ?? []).filter(d => d.budget.type === 'recurring')
  const temporary = (budgetsData ?? []).filter(d => d.budget.type === 'temporary')

  const categoryMap = Object.fromEntries((categories ?? []).map(c => [c.id, c]))

  function toggleCat(id: string) {
    setBudgetCats(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])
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
      start_date: budgetType === 'temporary' ? budgetStart : format(now, 'yyyy-MM-dd'),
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
              const daysLeft = Math.max(differenceInDays(endOfMonth(now), now), 0)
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
                    {/* Progress ring via CSS */}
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

                  <button
                    className="btn btn-ghost"
                    style={{ alignSelf: 'flex-end', fontSize: 11, color: 'var(--neg)', padding: '3px 6px' }}
                    onClick={() => softDeleteBudget(budget.id)}>
                    Remove
                  </button>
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
                  <button
                    className="btn btn-ghost btn-icon"
                    style={{ color: 'var(--neg)', fontSize: 11 }}
                    onClick={() => softDeleteBudget(budget.id)}
                    title="Remove budget">
                    ×
                  </button>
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
              {/* Type */}
              <div className="field">
                <label className="field-label">Type</label>
                <div className="seg">
                  <button className={budgetType === 'recurring' ? 'on' : ''} onClick={() => setBudgetType('recurring')}>Monthly</button>
                  <button className={budgetType === 'temporary' ? 'on' : ''} onClick={() => setBudgetType('temporary')}>One-off</button>
                </div>
              </div>

              {/* Name */}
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

              {/* Amount */}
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

              {/* Categories */}
              {(categories ?? []).length > 0 && (
                <div className="field">
                  <label className="field-label">Categories (leave empty for all)</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(categories ?? []).filter(c => c.parent_id === null).map(cat => (
                      <button
                        key={cat.id}
                        className={`chip${budgetCats.includes(cat.id) ? ' on' : ''}`}
                        onClick={() => toggleCat(cat.id)}>
                        {cat.icon} {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Rollover (recurring only) */}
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

              {/* Date range (temporary only) */}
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
    </div>
  )
}
