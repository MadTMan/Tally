'use client'
import { useState } from 'react'
import { X, Pencil, Trash2 } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useTransactions, softDeleteTransaction } from '@/hooks/useTransactions'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { TransactionForm } from '@/components/transactions/TransactionForm'
import { format, parseISO } from 'date-fns'
import { useTimeFormat } from '@/hooks/useTimeFormat'
import { formatTime } from '@/lib/time'
import type { Transaction } from '@/types'

type Filter = 'all' | 'expense' | 'income' | 'transfer'

const FILTER_OPTS: { value: Filter; label: string }[] = [
  { value: 'all',      label: 'All' },
  { value: 'expense',  label: 'Expenses' },
  { value: 'income',   label: 'Income' },
  { value: 'transfer', label: 'Transfers' },
]

export default function TransactionsPage() {
  const { user } = useUser()
  const transactions = useTransactions(user?.id, 500)
  const accounts = useAccounts(user?.id)
  const categories = useCategories(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'

  const { timeFormat } = useTimeFormat()
  const [filter, setFilter] = useState<Filter>('all')
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const accountMap = Object.fromEntries((accounts ?? []).map(a => [a.id, a]))
  const categoryMap = Object.fromEntries((categories ?? []).map(c => [c.id, c]))

  const filtered = (transactions ?? []).filter(tx =>
    filter === 'all' || tx.type === filter
  )

  async function handleDelete(id: string) {
    await softDeleteTransaction(id)
    setConfirmDelete(null)
    setEditingTx(null)
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-sub">{filtered.length} entries</p>
        </div>
      </div>

      {/* Type filter */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <div className="seg">
          {FILTER_OPTS.map(opt => (
            <button
              key={opt.value}
              className={filter === opt.value ? 'on' : ''}
              onClick={() => setFilter(opt.value)}>
              {opt.label}
            </button>
          ))}
        </div>
        {filter !== 'all' && (
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            {filtered.length} of {transactions?.length ?? 0} shown
          </span>
        )}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="surface">
          <div className="empty">
            <div className="empty-glyph" />
            <p style={{ fontSize: 13.5, marginBottom: 4 }}>
              {filter === 'all' ? 'No transactions yet' : `No ${filter} transactions`}
            </p>
            <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>
              Press <kbd style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 10.5, padding: '1px 5px', border: '1px solid var(--line-2)', borderRadius: 3, background: 'var(--surface)' }}>N</kbd> to add one
            </p>
          </div>
        </div>
      ) : (
        <div className="surface">
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ width: 100 }}>Date</th>
                <th>Description</th>
                <th>Category</th>
                <th>Account</th>
                <th className="tbl-amount" style={{ width: 140 }}>Amount</th>
                <th style={{ width: 32 }}></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(tx => {
                const cat = tx.category_id ? categoryMap[tx.category_id] : null
                const acct = accountMap[tx.account_id]
                const toAcct = tx.to_account_id ? accountMap[tx.to_account_id] : null
                const isNeg = tx.type === 'expense'
                const isPos = tx.type === 'income'
                const isTransfer = tx.type === 'transfer'

                const description = isTransfer
                  ? `${acct?.name ?? '—'} → ${toAcct?.name ?? '—'}`
                  : tx.note ?? '—'

                return (
                  <tr
                    key={tx.id}
                    onClick={() => setEditingTx(tx)}
                    style={{ cursor: 'pointer' }}>
                    <td style={{ color: 'var(--muted)', whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {format(parseISO(tx.date), 'MMM d, yyyy')}
                      {tx.time && <span style={{ color: 'var(--muted-2)', marginLeft: 4 }}>{formatTime(tx.time, timeFormat)}</span>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {cat && <span className="cat-square">{cat.icon}</span>}
                        <span style={{ fontWeight: isTransfer ? 400 : 500, color: isTransfer ? 'var(--muted)' : 'var(--ink)' }}>
                          {description}
                        </span>
                      </div>
                    </td>
                    <td>
                      {cat
                        ? <span className="tag">{cat.icon} {cat.name}</span>
                        : isTransfer
                          ? <span style={{ color: 'var(--muted-2)', fontSize: 12 }}>Transfer</span>
                          : <span style={{ color: 'var(--muted-2)', fontSize: 12 }}>—</span>
                      }
                    </td>
                    <td style={{ color: 'var(--muted)', fontSize: 12.5 }}>
                      {acct?.name ?? '—'}
                    </td>
                    <td className={`tbl-amount amt ${isNeg ? 'neg' : isPos ? 'pos' : 'zero'}`}>
                      {isNeg ? '−' : isPos ? '+' : ''}{Math.abs(tx.amount).toLocaleString()}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', width: 1 }}>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-ghost btn-icon"
                          title="Edit"
                          aria-label="Edit"
                          onClick={e => { e.stopPropagation(); setEditingTx(tx) }}>
                          <Pencil size={13} />
                        </button>
                        <button
                          className="btn btn-ghost btn-icon"
                          title="Delete"
                          aria-label="Delete"
                          style={{ color: 'var(--neg)' }}
                          onClick={e => { e.stopPropagation(); setConfirmDelete(tx.id) }}>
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

      {/* Edit modal */}
      {editingTx && user && (
        <div
          className="cmd-overlay"
          onClick={e => { if (e.target === e.currentTarget) setEditingTx(null) }}>
          <div className="cmd">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px 0' }}>
              <span style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 500 }}>Edit transaction</span>
              <button onClick={() => setEditingTx(null)} style={{ color: 'var(--muted)', display: 'flex', alignItems: 'center' }}>
                <X size={14} />
              </button>
            </div>
            <TransactionForm
              userId={user.id}
              currency={currency}
              transaction={editingTx}
              onSuccess={() => setEditingTx(null)}
              onCancel={() => setEditingTx(null)}
            />
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {confirmDelete && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setConfirmDelete(null) }}>
          <div className="modal" style={{ width: 360 }}>
            <div className="modal-head">
              <span className="modal-title">Delete transaction?</span>
              <button onClick={() => setConfirmDelete(null)} style={{ color: 'var(--muted)', display: 'flex' }}>
                <X size={14} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px' }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>This will permanently remove the transaction. This action cannot be undone.</p>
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
    </div>
  )
}
