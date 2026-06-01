'use client'
import { useState, useEffect } from 'react'
import { createTransaction, updateTransaction, softDeleteTransaction } from '@/hooks/useTransactions'
import { evaluateMath } from '@/lib/math'
import { useAccounts } from '@/hooks/useAccounts'
import { useBudgets } from '@/hooks/useBudgets'
import { CategoryPicker } from '@/components/categories/CategoryPicker'
import { toast } from 'sonner'
import { format } from 'date-fns'
import type { Transaction, TransactionType } from '@/types'

const TYPES: { value: TransactionType; label: string }[] = [
  { value: 'expense',  label: 'Expense' },
  { value: 'income',   label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
]

const LS_KEY = 'tally_tx_defaults'

function loadDefaults(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(LS_KEY) ?? '{}') }
  catch { return {} }
}

interface Props {
  userId: string
  currency?: string
  transaction?: Transaction
  onSuccess?: () => void
  onCancel?: () => void
}

export function TransactionForm({ userId, currency = 'BDT', transaction, onSuccess, onCancel }: Props) {
  const isEdit = !!transaction
  const defaults = isEdit ? {} : (typeof window !== 'undefined' ? loadDefaults() : {})

  const [type, setType] = useState<TransactionType>(transaction?.type ?? (defaults.type as TransactionType) ?? 'expense')
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '')
  const [categoryId, setCategoryId] = useState<string | null>(transaction?.category_id ?? null)
  const [budgetId, setBudgetId] = useState<string | null>(transaction?.budget_id ?? null)
  const [accountId, setAccountId] = useState<string | null>(transaction?.account_id ?? null)
  const [toAccountId, setToAccountId] = useState<string | null>(transaction?.to_account_id ?? null)
  const [note, setNote] = useState(transaction?.note ?? '')
  const [date, setDate] = useState(transaction?.date ?? format(new Date(), 'yyyy-MM-dd'))
  const [time, setTime] = useState(transaction?.time ?? format(new Date(), 'HH:mm'))
  const [fee, setFee] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const accounts = useAccounts(userId)
  const budgets = useBudgets(userId)
  const wallets = accounts?.filter(a => a.account_class === 'wallet')
  const liabilities = accounts?.filter(a => a.account_class === 'liability')

  // Set default account from localStorage or first wallet
  useEffect(() => {
    if (accounts?.length && !accountId) {
      const savedId = defaults.accountId
      const match = savedId ? accounts.find(a => a.id === savedId) : null
      const fallback = accounts.find(a => a.account_class === 'wallet') ?? accounts[0]
      setAccountId((match ?? fallback).id)
    }
  }, [accounts]) // eslint-disable-line react-hooks/exhaustive-deps

  // Restore last-used category for this type
  useEffect(() => {
    if (!isEdit && !categoryId) {
      const saved = defaults[`categoryId_${type}`]
      if (saved) setCategoryId(saved)
    }
  }, [type]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSave() {
    const evaledAmount = evaluateMath(amount)
    if (!accountId || !amount || (evaledAmount ?? 0) <= 0) return
    if (type === 'transfer' && !toAccountId) return
    setSaving(true)

    const payload = {
      type,
      amount: evaledAmount!,
      account_id: accountId,
      to_account_id: type === 'transfer' ? toAccountId : null,
      category_id: type !== 'transfer' ? categoryId : null,
      budget_id: type === 'expense' ? budgetId : null,
      is_settlement: null,
      note: note.trim() || null,
      date,
      time: time || null,
    }

    if (isEdit) {
      const prev = { ...transaction }
      await updateTransaction(transaction.id, payload)
      setSaving(false)
      onSuccess?.()
      toast('Transaction updated', {
        action: {
          label: 'Undo',
          onClick: () => updateTransaction(transaction.id, {
            type: prev.type, amount: prev.amount, account_id: prev.account_id,
            to_account_id: prev.to_account_id, category_id: prev.category_id,
            budget_id: prev.budget_id, note: prev.note, date: prev.date, time: prev.time,
          }),
        },
      })
    } else {
      const tx = await createTransaction({ ...payload, group_expense_id: null, user_id: userId })

      // If transfer has a fee, create a separate expense transaction
      const feeAmt = evaluateMath(fee) ?? 0
      if (type === 'transfer' && feeAmt > 0) {
        await createTransaction({
          type: 'expense', amount: feeAmt, account_id: accountId,
          to_account_id: null, category_id: null, budget_id: null, is_settlement: null,
          note: 'Transfer fee', date, time: time || null, group_expense_id: null, user_id: userId,
        })
      }

      // Persist last-used defaults
      localStorage.setItem(LS_KEY, JSON.stringify({
        type,
        accountId,
        [`categoryId_${type}`]: categoryId,
      }))

      setSaving(false)
      onSuccess?.()
      const acct = accounts?.find(a => a.id === accountId)?.name ?? 'Account'
      toast('Transaction saved', {
        description: `${acct} · ${format(new Date(date), 'MMM d')}`,
        action: { label: 'Undo', onClick: () => softDeleteTransaction(tx.id) },
      })
    }
  }

  async function handleDelete() {
    if (!transaction) return
    setDeleting(true)
    await softDeleteTransaction(transaction.id)
    setDeleting(false)
    onSuccess?.()
    toast('Transaction deleted')
  }

  return (
    <>
      {/* Type selector */}
      <div className="cmd-type-row">
        {TYPES.map(t => (
          <button key={t.value} type="button" onClick={() => setType(t.value)} className={type === t.value ? 'on' : ''}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Amount */}
      <div className="cmd-amount">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ fontFamily: 'var(--font-instrument-serif), Times New Roman, serif', fontStyle: 'italic', fontSize: 22, color: 'var(--muted)', position: 'relative', top: -8 }}>
            {currency}
          </span>
          <input
            type="text"
            value={amount}
            onChange={e => setAmount(e.target.value.replace(/[^0-9+\-*/.]/g, ''))}
            placeholder="0"
            className="amount-input"
            autoFocus
            inputMode="decimal"
            style={{ flex: 1 }}
          />
        </div>
      </div>

      {/* Category */}
      {type !== 'transfer' && (
        <div className="cmd-row">
          <span className="cmd-row-label">Category</span>
          <div className="cmd-row-val">
            <CategoryPicker userId={userId} value={categoryId} onChange={setCategoryId} type={type === 'expense' || type === 'income' ? type : undefined} />
          </div>
        </div>
      )}

      {/* Budget (expenses only) */}
      {type === 'expense' && budgets && budgets.length > 0 && (
        <div className="cmd-row">
          <span className="cmd-row-label">Budget</span>
          <div className="cmd-row-val">
            <button
              type="button"
              className={`chip${!budgetId ? ' on' : ''}`}
              onClick={() => setBudgetId(null)}>
              None
            </button>
            {budgets.map(b => (
              <button
                key={b.id}
                type="button"
                className={`chip${budgetId === b.id ? ' on' : ''}`}
                onClick={() => setBudgetId(b.id)}>
                {b.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Wallet / From — expenses include liabilities (credit cards) */}
      <div className="cmd-row">
        <span className="cmd-row-label">{type === 'transfer' ? 'From' : 'Wallet'}</span>
        <div className="cmd-row-val">
          {wallets?.map(w => (
            <button key={w.id} type="button" onClick={() => setAccountId(w.id)} className={`chip${accountId === w.id ? ' on' : ''}`}>
              {w.name}
            </button>
          ))}
          {type === 'expense' && liabilities && liabilities.length > 0 && (
            <>
              <span style={{ color: 'var(--muted-2)', fontSize: 11, padding: '0 2px' }}>|</span>
              {liabilities.map(l => (
                <button key={l.id} type="button" onClick={() => setAccountId(l.id)} className={`chip${accountId === l.id ? ' on' : ''}`}>
                  {l.name}
                </button>
              ))}
            </>
          )}
        </div>
      </div>

      {/* To (transfer only) */}
      {type === 'transfer' && (
        <div className="cmd-row">
          <span className="cmd-row-label">To</span>
          <div className="cmd-row-val">
            {accounts?.filter(a => a.id !== accountId).map(a => (
              <button key={a.id} type="button" onClick={() => setToAccountId(a.id)} className={`chip${toAccountId === a.id ? ' on' : ''}`}>
                {a.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Transfer fee (new transfers only) */}
      {type === 'transfer' && !isEdit && (
        <div className="cmd-row">
          <span className="cmd-row-label">Fee</span>
          <div className="cmd-row-val" style={{ flex: 1 }}>
            <input
              type="number"
              value={fee}
              onChange={e => setFee(e.target.value)}
              placeholder="0 (optional)"
              className="input"
              inputMode="decimal"
              min="0"
              step="any"
              style={{ flex: 1 }}
            />
          </div>
        </div>
      )}

      {/* Note */}
      <div className="cmd-row">
        <span className="cmd-row-label">Note</span>
        <div className="cmd-row-val" style={{ flex: 1 }}>
          <input
            type="text"
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Optional"
            className="input"
            style={{ flex: 1 }}
          />
        </div>
      </div>

      {/* Date */}
      <div className="cmd-row">
        <span className="cmd-row-label">Date</span>
        <div className="cmd-row-val">
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="input"
            style={{ width: 'auto' }}
          />
        </div>
      </div>

      {/* Time */}
      <div className="cmd-row">
        <span className="cmd-row-label">Time</span>
        <div className="cmd-row-val">
          <input
            type="time"
            value={time}
            onChange={e => setTime(e.target.value)}
            className="input"
            style={{ width: 'auto' }}
          />
        </div>
      </div>

      {/* Footer */}
      <div className="cmd-foot">
        <div>
          {isEdit && (
            <button type="button" onClick={handleDelete} disabled={deleting} className="btn" style={{ fontSize: 12.5, color: 'var(--neg)', borderColor: 'var(--neg)' }}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={onCancel} className="btn btn-ghost" style={{ fontSize: 12.5 }}>Cancel</button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!amount || (evaluateMath(amount) ?? 0) <= 0 || saving}
            className="btn btn-primary"
            style={{ fontSize: 12.5 }}>
            {saving ? 'Saving…' : isEdit ? 'Update' : 'Save transaction'}
          </button>
        </div>
      </div>
    </>
  )
}
