'use client'
import { useState } from 'react'
import { X, Pencil, Trash2, CheckCircle, Plus } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useInvestmentsWithStats, createInvestment, updateInvestment, markPurchased, softDeleteInvestment } from '@/hooks/useInvestments'
import { useCategories } from '@/hooks/useCategories'
import { useWallets } from '@/hooks/useAccounts'
import { CategoryForm } from '@/components/categories/CategoryForm'
import { format, parseISO } from 'date-fns'
import type { Investment } from '@/types'

export default function InvestmentsPage() {
  const { user } = useUser()
  const data = useInvestmentsWithStats(user?.id)
  const categories = useCategories(user?.id)
  const wallets = useWallets(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'

  const [activeTab, setActiveTab] = useState<'planned' | 'purchased'>('planned')

  // New form
  const [showNew, setShowNew] = useState(false)
  const [newName, setNewName] = useState('')
  const [newAmount, setNewAmount] = useState('')
  const [newStatus, setNewStatus] = useState<'planned' | 'purchased'>('planned')
  const [newDate, setNewDate] = useState('')
  const [newCat, setNewCat] = useState<string | null>(null)
  const [newWallet, setNewWallet] = useState<string | null>(null)
  const [newNote, setNewNote] = useState('')
  const [saving, setSaving] = useState(false)

  // Edit form
  const [editingInv, setEditingInv] = useState<Investment | null>(null)
  const [editName, setEditName] = useState('')
  const [editAmount, setEditAmount] = useState('')
  const [editStatus, setEditStatus] = useState<'planned' | 'purchased'>('planned')
  const [editDate, setEditDate] = useState('')
  const [editCat, setEditCat] = useState<string | null>(null)
  const [editWallet, setEditWallet] = useState<string | null>(null)
  const [editNote, setEditNote] = useState('')
  const [confirmEdit, setConfirmEdit] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)

  // Delete confirmation
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  // Inline category creator — 'new' | 'edit' | null tracks which form triggered it
  const [showCatForm, setShowCatForm] = useState<'new' | 'edit' | null>(null)

  if (!user) return null

  const investments = data?.investments ?? []
  const totalPlanned = data?.totalPlanned ?? 0
  const totalInvestedThisYear = data?.totalInvestedThisYear ?? 0

  const planned = investments.filter(i => i.status === 'planned')
  const purchased = investments.filter(i => i.status === 'purchased')
  const list = activeTab === 'planned' ? planned : purchased

  const categoryMap = Object.fromEntries((categories ?? []).map(c => [c.id, c]))
  const walletMap = Object.fromEntries((wallets ?? []).map(w => [w.id, w]))

  function openEdit(inv: Investment, asPurchased = false) {
    setEditingInv(inv)
    setEditName(inv.name)
    setEditAmount(String(inv.amount))
    setEditStatus(asPurchased ? 'purchased' : inv.status)
    setEditDate(inv.purchase_date ?? (asPurchased ? format(new Date(), 'yyyy-MM-dd') : ''))
    setEditCat(inv.category_id)
    setEditWallet(inv.account_id)
    setEditNote(inv.note ?? '')
    setConfirmEdit(false)
  }

  function closeEdit() {
    setEditingInv(null)
    setConfirmEdit(false)
  }

  function resetNew() {
    setNewName('')
    setNewAmount('')
    setNewStatus('planned')
    setNewDate('')
    setNewCat(null)
    setNewWallet(null)
    setNewNote('')
  }

  async function handleCreate() {
    if (!newName.trim() || !newAmount || !user) return
    setSaving(true)
    await createInvestment({
      user_id: user.id,
      name: newName.trim(),
      amount: Math.abs(parseFloat(newAmount)),
      status: newStatus,
      purchase_date: newStatus === 'purchased' ? (newDate || format(new Date(), 'yyyy-MM-dd')) : null,
      category_id: newCat,
      account_id: newWallet,
      note: newNote.trim() || null,
    })
    resetNew()
    setShowNew(false)
    setSaving(false)
  }

  async function handleUpdate() {
    if (!editingInv || !editName.trim() || !editAmount) return
    setSavingEdit(true)
    await updateInvestment(editingInv.id, {
      name: editName.trim(),
      amount: Math.abs(parseFloat(editAmount)),
      status: editStatus,
      purchase_date: editStatus === 'purchased' ? (editDate || format(new Date(), 'yyyy-MM-dd')) : null,
      category_id: editCat,
      account_id: editWallet,
      note: editNote.trim() || null,
    })
    setSavingEdit(false)
    closeEdit()
  }

  async function handleDelete(id: string) {
    await softDeleteInvestment(id)
    setConfirmDelete(null)
  }

  const expenseCategories = (categories ?? []).filter(c => c.parent_id === null)

  function CategoryChips({
    selected,
    onSelect,
    context,
  }: {
    selected: string | null
    onSelect: (id: string | null) => void
    context: 'new' | 'edit'
  }) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {expenseCategories.map(cat => (
          <button
            key={cat.id}
            className={`chip${selected === cat.id ? ' on' : ''}`}
            onClick={() => onSelect(selected === cat.id ? null : cat.id)}>
            {cat.icon} {cat.name}
          </button>
        ))}
        <button
          className="chip"
          title="New category"
          aria-label="Create new category"
          onClick={() => setShowCatForm(context)}
          style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <Plus size={11} /> New
        </button>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Investments</h1>
          <p className="page-sub">Big purchases &amp; assets · {new Date().getFullYear()}</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" style={{ gap: 6 }} onClick={() => { resetNew(); setShowNew(true) }}>
            <span style={{ fontSize: 15, lineHeight: 1 }}>+</span> New investment
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
        <div className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 11.5, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Planned</span>
          <span style={{ fontSize: 22, fontFamily: 'var(--font-geist-mono)', letterSpacing: '-0.02em', fontWeight: 500 }}>
            {currency} {totalPlanned.toLocaleString()}
          </span>
          <span style={{ fontSize: 11.5, color: 'var(--muted-2)' }}>{planned.length} item{planned.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 11.5, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Invested {new Date().getFullYear()}</span>
          <span style={{ fontSize: 22, fontFamily: 'var(--font-geist-mono)', letterSpacing: '-0.02em', fontWeight: 500 }}>
            {currency} {totalInvestedThisYear.toLocaleString()}
          </span>
          <span style={{ fontSize: 11.5, color: 'var(--muted-2)' }}>{purchased.length} purchase{purchased.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {/* Tab strip */}
      <div className="seg" style={{ marginBottom: 20, width: 'fit-content' }}>
        <button className={activeTab === 'planned' ? 'on' : ''} onClick={() => setActiveTab('planned')}>
          Planned {planned.length > 0 && `(${planned.length})`}
        </button>
        <button className={activeTab === 'purchased' ? 'on' : ''} onClick={() => setActiveTab('purchased')}>
          Purchased {purchased.length > 0 && `(${purchased.length})`}
        </button>
      </div>

      {/* List */}
      {list.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {list.map(inv => {
            const cat = inv.category_id ? categoryMap[inv.category_id] : null
            const wallet = inv.account_id ? walletMap[inv.account_id] : null
            return (
              <div key={inv.id} className="surface surface-pad" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 14, fontWeight: 500 }}>{inv.name}</span>
                    {cat && <span className="tag" style={{ fontSize: 10 }}>{cat.icon} {cat.name}</span>}
                    {wallet && <span className="tag" style={{ fontSize: 10 }}>{wallet.name}</span>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                    <span style={{ fontSize: 18, fontFamily: 'var(--font-geist-mono)', letterSpacing: '-0.02em', fontWeight: 500 }}>
                      {currency} {inv.amount.toLocaleString()}
                    </span>
                    {inv.purchase_date && (
                      <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {format(parseISO(inv.purchase_date), 'MMM d, yyyy')}
                      </span>
                    )}
                  </div>
                  {inv.note && (
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {inv.note}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
                  {inv.status === 'planned' && (
                    <button
                      className="btn btn-ghost btn-icon"
                      title="Mark as purchased"
                      aria-label="Mark as purchased"
                      style={{ color: 'var(--pos)' }}
                      onClick={() => openEdit(inv, true)}>
                      <CheckCircle size={13} />
                    </button>
                  )}
                  <button
                    className="btn btn-ghost btn-icon"
                    title="Edit"
                    aria-label="Edit"
                    onClick={() => openEdit(inv)}>
                    <Pencil size={13} />
                  </button>
                  {confirmDelete === inv.id ? (
                    <>
                      <button
                        className="btn btn-ghost btn-icon"
                        style={{ color: 'var(--neg)', fontSize: 11 }}
                        onClick={() => handleDelete(inv.id)}>
                        Yes
                      </button>
                      <button
                        className="btn btn-ghost btn-icon"
                        style={{ fontSize: 11 }}
                        onClick={() => setConfirmDelete(null)}>
                        No
                      </button>
                    </>
                  ) : (
                    <button
                      className="btn btn-ghost btn-icon"
                      title="Delete"
                      aria-label="Delete"
                      style={{ color: 'var(--neg)' }}
                      onClick={() => setConfirmDelete(inv.id)}>
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="surface">
          <div className="empty">
            <div className="empty-glyph" />
            {activeTab === 'planned' ? (
              <>
                <p style={{ fontSize: 13.5, marginBottom: 4 }}>No planned investments</p>
                <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>Add a laptop, membership, or gear you&apos;re saving up for.</p>
              </>
            ) : (
              <>
                <p style={{ fontSize: 13.5, marginBottom: 4 }}>No purchases yet</p>
                <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>Mark planned items as purchased when you buy them.</p>
              </>
            )}
          </div>
        </div>
      )}

      {/* New investment modal */}
      {showNew && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowNew(false) }}>
          <div className="modal">
            <div className="modal-head">
              <span className="modal-title">New investment</span>
              <button onClick={() => setShowNew(false)} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <label className="field-label">Status</label>
                <div className="seg">
                  <button className={newStatus === 'planned' ? 'on' : ''} onClick={() => setNewStatus('planned')}>Planned</button>
                  <button className={newStatus === 'purchased' ? 'on' : ''} onClick={() => setNewStatus('purchased')}>Purchased</button>
                </div>
              </div>
              <div className="field">
                <label className="field-label">Name</label>
                <input
                  className="input"
                  placeholder="e.g. MacBook Pro, Gym membership"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="field">
                <label className="field-label">Amount ({currency})</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={newAmount}
                  onChange={e => setNewAmount(e.target.value)}
                />
              </div>
              {newStatus === 'purchased' && (
                <div className="field">
                  <label className="field-label">Purchase date</label>
                  <input
                    className="input"
                    type="date"
                    value={newDate}
                    onChange={e => setNewDate(e.target.value)}
                  />
                </div>
              )}
              <div className="field">
                <label className="field-label">Category</label>
                <CategoryChips selected={newCat} onSelect={setNewCat} context="new" />
              </div>
              {(wallets ?? []).length > 0 && (
                <div className="field">
                  <label className="field-label">
                    Account
                    {newStatus === 'purchased' && newWallet && (
                      <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 400, marginLeft: 6 }}>
                        · amount will be deducted
                      </span>
                    )}
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(wallets ?? []).map(w => (
                      <button
                        key={w.id}
                        className={`chip${newWallet === w.id ? ' on' : ''}`}
                        onClick={() => setNewWallet(prev => prev === w.id ? null : w.id)}>
                        {w.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="field">
                <label className="field-label">Note</label>
                <textarea
                  className="input"
                  placeholder="Optional note…"
                  rows={2}
                  value={newNote}
                  onChange={e => setNewNote(e.target.value)}
                  style={{ resize: 'vertical' }}
                />
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setShowNew(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleCreate}
                disabled={!newName.trim() || !newAmount || saving}>
                {saving ? 'Saving…' : 'Create investment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit investment modal */}
      {editingInv && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) closeEdit() }}>
          <div className="modal">
            <div className="modal-head">
              <span className="modal-title">Edit investment</span>
              <button onClick={closeEdit} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <label className="field-label">Status</label>
                <div className="seg">
                  <button className={editStatus === 'planned' ? 'on' : ''} onClick={() => setEditStatus('planned')}>Planned</button>
                  <button className={editStatus === 'purchased' ? 'on' : ''} onClick={() => setEditStatus('purchased')}>Purchased</button>
                </div>
              </div>
              <div className="field">
                <label className="field-label">Name</label>
                <input
                  className="input"
                  placeholder="e.g. MacBook Pro, Gym membership"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="field">
                <label className="field-label">Amount ({currency})</label>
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
              {editStatus === 'purchased' && (
                <div className="field">
                  <label className="field-label">Purchase date</label>
                  <input
                    className="input"
                    type="date"
                    value={editDate}
                    onChange={e => setEditDate(e.target.value)}
                  />
                </div>
              )}
              <div className="field">
                <label className="field-label">Category</label>
                <CategoryChips selected={editCat} onSelect={setEditCat} context="edit" />
              </div>
              {(wallets ?? []).length > 0 && (
                <div className="field">
                  <label className="field-label">
                    Account
                    {editStatus === 'purchased' && editWallet && (
                      <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 400, marginLeft: 6 }}>
                        · amount will be deducted
                      </span>
                    )}
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(wallets ?? []).map(w => (
                      <button
                        key={w.id}
                        className={`chip${editWallet === w.id ? ' on' : ''}`}
                        onClick={() => setEditWallet(prev => prev === w.id ? null : w.id)}>
                        {w.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="field">
                <label className="field-label">Note</label>
                <textarea
                  className="input"
                  placeholder="Optional note…"
                  rows={2}
                  value={editNote}
                  onChange={e => setEditNote(e.target.value)}
                  style={{ resize: 'vertical' }}
                />
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={closeEdit}>Cancel</button>
              {confirmEdit ? (
                <button
                  className="btn btn-primary"
                  onClick={handleUpdate}
                  disabled={!editName.trim() || !editAmount || savingEdit}>
                  {savingEdit ? 'Saving…' : 'Confirm update'}
                </button>
              ) : (
                <button
                  className="btn btn-primary"
                  onClick={() => setConfirmEdit(true)}
                  disabled={!editName.trim() || !editAmount}>
                  Update
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline category creator — opens on top of whichever modal triggered it */}
      {showCatForm && (
        <CategoryForm
          userId={user.id}
          onClose={() => setShowCatForm(null)}
          onCreated={catId => {
            if (showCatForm === 'new') setNewCat(catId)
            else setEditCat(catId)
            setShowCatForm(null)
          }}
        />
      )}
    </div>
  )
}
