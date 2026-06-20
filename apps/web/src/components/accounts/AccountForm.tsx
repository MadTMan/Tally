'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import { createAccount, updateAccount, deleteAccount } from '@/hooks/useAccounts'
import { db } from '@/lib/db'
import { toast } from 'sonner'
import type { Account, AccountClass, AccountType } from '@/types'

const WALLET_TYPES: { value: AccountType; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank' },
  { value: 'mobile_money', label: 'Mobile Money' },
  { value: 'debit_card', label: 'Debit Card' },
  { value: 'other', label: 'Other' },
]

const LIABILITY_TYPES: { value: AccountType; label: string }[] = [
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'loan', label: 'Loan' },
  { value: 'other', label: 'Other' },
]

interface Props {
  userId: string
  currency?: string
  account?: Account
  onClose: () => void
}

export function AccountForm({ userId, currency = 'BDT', account, onClose }: Props) {
  const [accountClass, setAccountClass] = useState<AccountClass>(account?.account_class ?? 'wallet')
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState<AccountType>(account?.type ?? 'cash')
  const [initialBalance, setInitialBalance] = useState(account ? String(account.initial_balance) : '')
  const [saving, setSaving] = useState(false)

  const types = accountClass === 'wallet' ? WALLET_TYPES : LIABILITY_TYPES

  function handleClassChange(cls: AccountClass) {
    setAccountClass(cls)
    setType(cls === 'wallet' ? 'cash' : 'credit_card')
  }

  async function handleSave() {
    if (!name.trim()) return
    setSaving(true)
    const balance = parseFloat(initialBalance) || 0
    if (account) {
      await updateAccount(account.id, { name: name.trim(), account_class: accountClass, type, initial_balance: balance })
      toast('Account updated')
    } else {
      const count = await db.accounts.where('user_id').equals(userId).count()
      await createAccount({
        user_id: userId,
        name: name.trim(),
        account_class: accountClass,
        type,
        initial_balance: balance,
        currency,
        is_default: false,
        order: count,
        archived_at: null,
      })
      toast('Account created')
    }
    setSaving(false)
    onClose()
  }

  return (
    <div className="cmd-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="cmd">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px 0' }}>
          <span style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 500 }}>
            {account ? 'Edit account' : 'New account'}
          </span>
          <button onClick={onClose} style={{ color: 'var(--muted)', display: 'flex', alignItems: 'center' }}>
            <X size={14} />
          </button>
        </div>

        {/* Class selector */}
        <div className="cmd-type-row">
          {(['wallet', 'liability'] as AccountClass[]).map(cls => (
            <button
              key={cls}
              type="button"
              onClick={() => handleClassChange(cls)}
              className={accountClass === cls ? 'on' : ''}>
              {cls.charAt(0).toUpperCase() + cls.slice(1)}
            </button>
          ))}
        </div>

        {/* Name */}
        <div className="cmd-row">
          <span className="cmd-row-label">Name</span>
          <div className="cmd-row-val" style={{ flex: 1 }}>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={accountClass === 'wallet' ? 'e.g. bKash, Cash' : 'e.g. VISA Credit'}
              className="input"
              autoFocus
              style={{ flex: 1 }}
            />
          </div>
        </div>

        {/* Type */}
        <div className="cmd-row">
          <span className="cmd-row-label">Type</span>
          <div className="cmd-row-val">
            {types.map(t => (
              <button
                key={t.value}
                type="button"
                onClick={() => setType(t.value)}
                className={`chip${type === t.value ? ' on' : ''}`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Balance / owed */}
        <div className="cmd-row">
          <span className="cmd-row-label">{accountClass === 'liability' ? 'Owed' : 'Balance'}</span>
          <div className="cmd-row-val" style={{ flex: 1 }}>
            <input
              type="number"
              value={initialBalance}
              onChange={e => setInitialBalance(e.target.value)}
              placeholder="0"
              className="input"
              inputMode="decimal"
              min="0"
              step="any"
              style={{ flex: 1 }}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="cmd-foot">
          <div>
            {account && (
              <button
                type="button"
                className="btn btn-ghost"
                style={{ fontSize: 12.5, color: 'var(--neg)', borderColor: 'var(--neg)' }}
                onClick={async () => { await deleteAccount(account.id); onClose() }}>
                Delete account
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={onClose} className="btn btn-ghost" style={{ fontSize: 12.5 }}>
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!name.trim() || saving}
              className="btn btn-primary"
              style={{ fontSize: 12.5 }}>
              {saving ? 'Saving…' : account ? 'Update' : 'Create account'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
