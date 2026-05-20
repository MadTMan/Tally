'use client'
import { useState, useEffect } from 'react'
import { createTransaction, softDeleteTransaction } from '@/hooks/useTransactions'
import { useWallets } from '@/hooks/useAccounts'
import { CategoryPicker } from '@/components/categories/CategoryPicker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { format } from 'date-fns'
import type { TransactionType } from '@/types'

const TYPES: { value: TransactionType; label: string }[] = [
  { value: 'expense',  label: 'Expense' },
  { value: 'income',   label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
]

interface Props {
  userId: string
  currency?: string
  onSuccess?: () => void
}

export function TransactionForm({ userId, currency = 'BDT', onSuccess }: Props) {
  const [type, setType] = useState<TransactionType>('expense')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [toAccountId, setToAccountId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [saving, setSaving] = useState(false)

  const wallets = useWallets(userId)

  useEffect(() => {
    if (wallets?.length && !accountId) {
      setAccountId(wallets[0].id)
    }
  }, [wallets, accountId])

  async function handleSave() {
    if (!accountId || !amount || parseFloat(amount) <= 0) return
    if (type === 'transfer' && !toAccountId) return
    setSaving(true)

    const tx = await createTransaction({
      type,
      amount: parseFloat(amount),
      account_id: accountId,
      to_account_id: type === 'transfer' ? toAccountId : null,
      category_id: type !== 'transfer' ? categoryId : null,
      note: note.trim() || null,
      date,
      group_expense_id: null,
      user_id: userId,
    })

    setSaving(false)
    onSuccess?.()

    const wallet = wallets?.find(w => w.id === accountId)?.name ?? 'Account'
    toast('Transaction saved', {
      description: `${wallet} · ${format(new Date(date), 'MMM d')}`,
      action: {
        label: 'Undo',
        onClick: () => softDeleteTransaction(tx.id),
      },
    })
  }

  return (
    <div className="flex flex-col gap-4 pt-2">
      {/* Type selector */}
      <div className="flex bg-stone-100 rounded-xl p-1 gap-1">
        {TYPES.map(t => (
          <button
            key={t.value}
            type="button"
            onClick={() => setType(t.value)}
            className={cn(
              'flex-1 py-1.5 text-sm rounded-lg font-medium transition-all',
              type === t.value ? 'bg-white shadow-sm text-stone-900' : 'text-stone-500 hover:text-stone-700'
            )}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Amount — large and prominent */}
      <div className="text-center py-2">
        <div className="flex items-baseline justify-center gap-2">
          <span className="text-2xl text-stone-400 font-light">{currency}</span>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0"
            className="text-5xl font-semibold text-center bg-transparent border-none outline-none w-48 placeholder-stone-300"
            autoFocus
            inputMode="decimal"
            min="0"
            step="any"
          />
        </div>
      </div>

      {/* Category picker (not for transfers) */}
      {type !== 'transfer' && (
        <CategoryPicker userId={userId} value={categoryId} onChange={setCategoryId} />
      )}

      {/* Wallet selector */}
      <div>
        <p className="text-xs font-medium text-stone-400 mb-2">
          {type === 'transfer' ? 'FROM' : 'WALLET'}
        </p>
        <div className="flex flex-wrap gap-2">
          {wallets?.map(w => (
            <button
              key={w.id}
              type="button"
              onClick={() => setAccountId(w.id)}
              className={cn(
                'px-3 py-1.5 rounded-full text-sm border transition-all',
                accountId === w.id
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'border-stone-200 text-stone-600 hover:border-stone-400 bg-white'
              )}>
              {w.name}
            </button>
          ))}
        </div>
      </div>

      {/* To account (transfer only) */}
      {type === 'transfer' && (
        <div>
          <p className="text-xs font-medium text-stone-400 mb-2">TO</p>
          <div className="flex flex-wrap gap-2">
            {wallets?.filter(w => w.id !== accountId).map(w => (
              <button
                key={w.id}
                type="button"
                onClick={() => setToAccountId(w.id)}
                className={cn(
                  'px-3 py-1.5 rounded-full text-sm border transition-all',
                  toAccountId === w.id
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'border-stone-200 text-stone-600 hover:border-stone-400 bg-white'
                )}>
                {w.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Note + Date row */}
      <div className="flex gap-2">
        <Input
          placeholder="Note (optional)"
          value={note}
          onChange={e => setNote(e.target.value)}
          className="flex-1 bg-white"
        />
        <Input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          className="w-36 bg-white"
        />
      </div>

      <Button
        type="button"
        onClick={handleSave}
        disabled={!amount || parseFloat(amount) <= 0 || saving}
        className="w-full h-12 text-base font-medium">
        {saving ? 'Saving…' : 'Save'}
      </Button>
    </div>
  )
}
