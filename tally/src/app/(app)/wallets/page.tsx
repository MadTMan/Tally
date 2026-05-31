'use client'
import { useState } from 'react'
import { X, Pencil, Trash2 } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useWallets, useLiabilities, useAccountBalances, deleteAccount } from '@/hooks/useAccounts'
import { AccountForm } from '@/components/accounts/AccountForm'
import type { Account } from '@/types'

export default function WalletsPage() {
  const { user } = useUser()
  const wallets = useWallets(user?.id)
  const liabilities = useLiabilities(user?.id)
  const balances = useAccountBalances(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'
  const [formOpen, setFormOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<Account | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const totalWallets = wallets?.reduce((s, w) => s + (balances?.[w.id] ?? w.initial_balance), 0) ?? 0
  const totalLiabilities = liabilities?.reduce((s, l) => s + (balances?.[l.id] ?? l.initial_balance), 0) ?? 0
  const netWorth = totalWallets + totalLiabilities

  function openEdit(account: Account) {
    setEditingAccount(account)
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setEditingAccount(null)
  }

  async function handleDelete(id: string) {
    await deleteAccount(id)
    setConfirmDelete(null)
  }

  const confirmDeleteAccount = confirmDelete
    ? [...(wallets ?? []), ...(liabilities ?? [])].find(a => a.id === confirmDelete)
    : null

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Accounts</h1>
          <p className="page-sub">Wallets, cards, and liabilities</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" style={{ gap: 6 }} onClick={() => setFormOpen(true)}>
            <span style={{ fontSize: 15, lineHeight: 1 }}>+</span> Add account
          </button>
        </div>
      </div>

      {/* Net worth hero */}
      <div className="surface surface-pad" style={{ marginBottom: 24 }}>
        <p className="stat-label">Net Worth</p>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 6 }}>
          <span className="hero-currency">{currency}</span>
          <span className="hero-amt">{netWorth.toLocaleString()}</span>
        </div>
        <div style={{ marginTop: 12, display: 'flex', gap: 20, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
          <div>
            <span className="stat-label">Assets</span>
            <p className="amt pos" style={{ fontSize: 15, marginTop: 2 }}>{totalWallets.toLocaleString()}</p>
          </div>
          <div>
            <span className="stat-label">Liabilities</span>
            <p className="amt neg" style={{ fontSize: 15, marginTop: 2 }}>−{Math.abs(totalLiabilities).toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Wallets table */}
      <div style={{ marginBottom: 24 }}>
        <div className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 8 }}>Wallets</div>
        {!wallets?.length ? (
          <div className="surface">
            <div className="empty">
              <div className="empty-glyph" />
              <p style={{ fontSize: 13.5 }}>No wallets yet</p>
            </div>
          </div>
        ) : (
          <div className="surface">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th className="tbl-amount">Balance</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {wallets.map(w => {
                  const bal = balances?.[w.id] ?? w.initial_balance
                  return (
                  <tr key={w.id}>
                    <td style={{ fontWeight: 500 }}>{w.name}</td>
                    <td>
                      <span className="tag">{w.type.replace('_', ' ')}</span>
                    </td>
                    <td className={`tbl-amount amt ${bal < 0 ? 'neg' : 'zero'}`}>{bal.toLocaleString()}</td>
                    <td style={{ whiteSpace: 'nowrap', width: 1 }}>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        <button className="btn btn-ghost btn-icon" title="Edit" aria-label="Edit" onClick={() => openEdit(w)}>
                          <Pencil size={13} />
                        </button>
                        <button className="btn btn-ghost btn-icon" title="Delete" aria-label="Delete" style={{ color: 'var(--neg)' }} onClick={e => { e.stopPropagation(); setConfirmDelete(w.id) }}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Liabilities table */}
      {(liabilities?.length ?? 0) > 0 && (
        <div>
          <div className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 8 }}>Liabilities</div>
          <div className="surface">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th className="tbl-amount">Balance</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {liabilities!.map(l => {
                  const bal = balances?.[l.id] ?? l.initial_balance
                  return (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 500 }}>{l.name}</td>
                    <td>
                      <span className="tag">{l.type.replace('_', ' ')}</span>
                    </td>
                    <td className="tbl-amount amt neg">−{Math.abs(bal).toLocaleString()}</td>
                    <td style={{ whiteSpace: 'nowrap', width: 1 }}>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        <button className="btn btn-ghost btn-icon" title="Edit" aria-label="Edit" onClick={() => openEdit(l)}>
                          <Pencil size={13} />
                        </button>
                        <button className="btn btn-ghost btn-icon" title="Delete" aria-label="Delete" style={{ color: 'var(--neg)' }} onClick={e => { e.stopPropagation(); setConfirmDelete(l.id) }}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete confirm modal */}
      {confirmDelete && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setConfirmDelete(null) }}>
          <div className="modal" style={{ width: 360 }}>
            <div className="modal-head">
              <span className="modal-title">Delete account?</span>
              <button onClick={() => setConfirmDelete(null)} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px' }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                Delete <strong>{confirmDeleteAccount?.name}</strong>? This will hide it from the app. Transaction history is preserved.
              </p>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ background: 'var(--neg)', borderColor: 'var(--neg)' }}
                onClick={() => handleDelete(confirmDelete)}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {formOpen && user && (
        <AccountForm
          userId={user.id}
          currency={currency}
          account={editingAccount ?? undefined}
          onClose={closeForm}
        />
      )}
    </div>
  )
}
