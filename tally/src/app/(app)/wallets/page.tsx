'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useWallets, useLiabilities, useAccountBalances, archiveAccount } from '@/hooks/useAccounts'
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
  const [confirmEdit, setConfirmEdit] = useState<Account | null>(null)
  const [confirmArchive, setConfirmArchive] = useState<string | null>(null)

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

  function handleRowClick(account: Account) {
    setConfirmEdit(account)
  }

  async function handleArchive(id: string) {
    await archiveAccount(id)
    setConfirmArchive(null)
  }

  const confirmArchiveAccount = confirmArchive
    ? (wallets ?? []).find(a => a.id === confirmArchive) ?? (liabilities ?? []).find(a => a.id === confirmArchive) ?? null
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
                  <th style={{ width: 80 }}></th>
                </tr>
              </thead>
              <tbody>
                {wallets.map(w => {
                  const bal = balances?.[w.id] ?? w.initial_balance
                  return (
                  <tr key={w.id} onClick={() => handleRowClick(w)} style={{ cursor: 'pointer' }}>
                    <td style={{ fontWeight: 500 }}>{w.name}</td>
                    <td>
                      <span className="tag">{w.type.replace('_', ' ')}</span>
                    </td>
                    <td className={`tbl-amount amt ${bal < 0 ? 'neg' : 'zero'}`}>{bal.toLocaleString()}</td>
                    <td>
                      <button
                        className="btn btn-ghost btn-icon"
                        style={{ fontSize: 11, color: 'var(--neg)' }}
                        onClick={e => { e.stopPropagation(); setConfirmArchive(w.id) }}>
                        Archive
                      </button>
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
                  <th style={{ width: 80 }}></th>
                </tr>
              </thead>
              <tbody>
                {liabilities!.map(l => {
                  const bal = balances?.[l.id] ?? l.initial_balance
                  return (
                  <tr key={l.id} onClick={() => handleRowClick(l)} style={{ cursor: 'pointer' }}>
                    <td style={{ fontWeight: 500 }}>{l.name}</td>
                    <td>
                      <span className="tag">{l.type.replace('_', ' ')}</span>
                    </td>
                    <td className="tbl-amount amt neg">−{Math.abs(bal).toLocaleString()}</td>
                    <td>
                      <button
                        className="btn btn-ghost btn-icon"
                        style={{ fontSize: 11, color: 'var(--neg)' }}
                        onClick={e => { e.stopPropagation(); setConfirmArchive(l.id) }}>
                        Archive
                      </button>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit confirm modal */}
      {confirmEdit && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setConfirmEdit(null) }}>
          <div className="modal" style={{ width: 360 }}>
            <div className="modal-head">
              <span className="modal-title">Edit {confirmEdit.name}?</span>
              <button onClick={() => setConfirmEdit(null)} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px' }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>Open the edit form for <strong>{confirmEdit.name}</strong>?</p>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setConfirmEdit(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={() => { openEdit(confirmEdit); setConfirmEdit(null) }}>
                Edit account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Archive confirm modal */}
      {confirmArchive && confirmArchiveAccount && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setConfirmArchive(null) }}>
          <div className="modal" style={{ width: 360 }}>
            <div className="modal-head">
              <span className="modal-title">Archive account?</span>
              <button onClick={() => setConfirmArchive(null)} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px' }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                Archive <strong>{confirmArchiveAccount.name}</strong>? It will be hidden from the app but its transaction history is preserved.
              </p>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setConfirmArchive(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ background: 'var(--neg)', borderColor: 'var(--neg)' }}
                onClick={() => handleArchive(confirmArchive)}>
                Archive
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
