'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { db } from '@/lib/db'
import { useUser } from '@/hooks/useUser'
import type { Transaction, Category, Account } from '@/types'

interface Props {
  open: boolean
  onClose: () => void
}

type Results = {
  transactions: Transaction[]
  categories: Category[]
  accounts: Account[]
}

export function GlobalSearch({ open, onClose }: Props) {
  const router = useRouter()
  const { user } = useUser()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Results | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setResults(null)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  useEffect(() => {
    if (!query.trim() || !user) {
      setResults(null)
      return
    }
    const timer = setTimeout(async () => {
      const q = query.trim().toLowerCase()
      const [txs, cats, accts] = await Promise.all([
        db.transactions.filter(t =>
          t.user_id === user.id && t.deleted_at === null &&
          ((t.note?.toLowerCase().includes(q)) || String(t.amount).includes(q))
        ).limit(10).toArray(),
        db.categories.filter(c =>
          c.user_id === user.id && c.deleted_at === null &&
          c.name.toLowerCase().includes(q)
        ).limit(5).toArray(),
        db.accounts.filter(a =>
          a.user_id === user.id && a.deleted_at === null &&
          a.name.toLowerCase().includes(q)
        ).limit(5).toArray(),
      ])
      setResults({ transactions: txs, categories: cats, accounts: accts })
    }, 150)
    return () => clearTimeout(timer)
  }, [query, user])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        if (open) onClose(); else return
      }
      if (e.key === 'Escape' && open) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const hasResults = results && (results.transactions.length > 0 || results.categories.length > 0 || results.accounts.length > 0)
  const showEmpty = results !== null && !hasResults && query.trim()

  function navigate(path: string) {
    router.push(path)
    onClose()
  }

  return (
    <div
      className="cmd-overlay"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="cmd" style={{ width: 520 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', borderBottom: '1px solid var(--line)' }}>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search transactions, categories, accounts…"
            className="input"
            style={{ flex: 1, border: 'none', background: 'transparent', fontSize: 14, outline: 'none', padding: 0 }}
          />
          <button onClick={onClose} style={{ color: 'var(--muted)', display: 'flex', flexShrink: 0 }}>
            <X size={14} />
          </button>
        </div>

        {!query.trim() && (
          <div style={{ padding: '20px 16px', color: 'var(--muted)', fontSize: 13, textAlign: 'center' }}>
            Type to search…
          </div>
        )}

        {showEmpty && (
          <div style={{ padding: '20px 16px', color: 'var(--muted)', fontSize: 13, textAlign: 'center' }}>
            No results for &ldquo;{query}&rdquo;
          </div>
        )}

        {hasResults && (
          <div style={{ maxHeight: 400, overflowY: 'auto' }}>
            {results!.transactions.length > 0 && (
              <>
                <div style={{ padding: '8px 14px 4px', fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Transactions
                </div>
                {results!.transactions.map(tx => (
                  <button
                    key={tx.id}
                    onClick={() => navigate('/transactions')}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      width: '100%', padding: '8px 14px', textAlign: 'left', cursor: 'pointer',
                      background: 'transparent', fontSize: 13,
                    }}
                    className="cmd-result-row">
                    <span>{tx.note ?? tx.type}</span>
                    <span style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 12, color: 'var(--muted)' }}>
                      {tx.type === 'expense' ? '−' : tx.type === 'income' ? '+' : ''}{Math.abs(tx.amount).toLocaleString()}
                    </span>
                  </button>
                ))}
              </>
            )}
            {results!.categories.length > 0 && (
              <>
                <div style={{ padding: '8px 14px 4px', fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Categories
                </div>
                {results!.categories.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => navigate('/categories')}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      width: '100%', padding: '8px 14px', textAlign: 'left', cursor: 'pointer',
                      background: 'transparent', fontSize: 13,
                    }}
                    className="cmd-result-row">
                    <span className="cat-square">{cat.icon}</span>
                    <span>{cat.name}</span>
                  </button>
                ))}
              </>
            )}
            {results!.accounts.length > 0 && (
              <>
                <div style={{ padding: '8px 14px 4px', fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Accounts
                </div>
                {results!.accounts.map(acct => (
                  <button
                    key={acct.id}
                    onClick={() => navigate('/wallets')}
                    style={{
                      display: 'flex', alignItems: 'center',
                      width: '100%', padding: '8px 14px', textAlign: 'left', cursor: 'pointer',
                      background: 'transparent', fontSize: 13,
                    }}
                    className="cmd-result-row">
                    <span>{acct.name}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
