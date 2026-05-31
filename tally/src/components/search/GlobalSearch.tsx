'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { db } from '@/lib/db'
import { useAppStore } from '@/lib/store'
import type { Transaction, Category, Account, DebtCounterparty, DebtEvent } from '@/types'

interface Props {
  open: boolean
  onClose: () => void
}

interface Results {
  transactions: Transaction[]
  categories: Category[]
  accounts: Account[]
  counterparties: DebtCounterparty[]
  debtEvents: Array<DebtEvent & { counterpartyName: string }>
}

const EMPTY: Results = { transactions: [], categories: [], accounts: [], counterparties: [], debtEvents: [] }

const SearchIcon = () => (
  <svg width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--muted-2)', flexShrink: 0 }}>
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L13.5 13.5" />
  </svg>
)

export function GlobalSearch({ open, onClose }: Props) {
  const router = useRouter()
  const { user } = useAppStore()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Results>(EMPTY)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setResults(EMPTY)
      setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open || !user) return

    const q = query.trim().toLowerCase()
    if (!q) {
      setResults(EMPTY)
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    async function run() {
      const userId = user!.id

      const allCats = await db.categories
        .where('user_id').equals(userId)
        .and(c => c.deleted_at === null)
        .toArray()

      const catMap: Record<string, string> = {}
      for (const c of allCats) catMap[c.id] = c.name.toLowerCase()

      const [txsByNoteAmount, matchedCats, matchedAccounts, matchedCounterparties, matchedDebtEvents] = await Promise.all([
        db.transactions
          .filter(t =>
            t.user_id === userId &&
            t.deleted_at === null &&
            (
              (t.note?.toLowerCase().includes(q) ?? false) ||
              String(t.amount).includes(q)
            )
          )
          .limit(50)
          .toArray(),
        db.categories
          .filter(c =>
            c.user_id === userId &&
            c.deleted_at === null &&
            c.name.toLowerCase().includes(q)
          )
          .limit(5)
          .toArray(),
        db.accounts
          .filter(a =>
            a.user_id === userId &&
            a.deleted_at === null &&
            a.name.toLowerCase().includes(q)
          )
          .limit(5)
          .toArray(),
        db.debt_counterparties
          .filter(c =>
            c.user_id === userId &&
            c.deleted_at === null &&
            (
              c.name.toLowerCase().includes(q) ||
              (c.notes?.toLowerCase().includes(q) ?? false)
            )
          )
          .limit(5)
          .toArray(),
        db.debt_events
          .filter(e =>
            e.user_id === userId &&
            e.deleted_at === null &&
            (e.note?.toLowerCase().includes(q) ?? false)
          )
          .limit(10)
          .toArray(),
      ])

      if (cancelled) return

      const noteOrAmountSet = txsByNoteAmount.filter(t =>
        (t.note?.toLowerCase().includes(q) ?? false) ||
        String(t.amount).includes(q) ||
        (t.category_id !== null && (catMap[t.category_id] ?? '').includes(q))
      )

      const catMatchTxs = await db.transactions
        .filter(t =>
          t.user_id === userId &&
          t.deleted_at === null &&
          t.category_id !== null &&
          (catMap[t.category_id!] ?? '').includes(q)
        )
        .limit(20)
        .toArray()

      if (cancelled) return

      const seen = new Set(noteOrAmountSet.map(t => t.id))
      const merged = [...noteOrAmountSet]
      for (const t of catMatchTxs) {
        if (!seen.has(t.id)) {
          seen.add(t.id)
          merged.push(t)
        }
      }
      const finalTxs = merged.slice(0, 10)

      // Build counterparty name map for debt event display
      const cpNameMap: Record<string, string> = {}
      for (const cp of matchedCounterparties) cpNameMap[cp.id] = cp.name
      // Also fetch names for debt events whose cp wasn't in matchedCounterparties
      const extraCpIds = [...new Set(matchedDebtEvents.map(e => e.counterparty_id).filter(id => !cpNameMap[id]))]
      if (extraCpIds.length > 0) {
        const extraCps = await db.debt_counterparties.where('id').anyOf(extraCpIds).toArray()
        for (const cp of extraCps) cpNameMap[cp.id] = cp.name
      }
      const debtEventsWithName = matchedDebtEvents.map(e => ({ ...e, counterpartyName: cpNameMap[e.counterparty_id] ?? '' }))

      setResults({ transactions: finalTxs, categories: matchedCats, accounts: matchedAccounts, counterparties: matchedCounterparties, debtEvents: debtEventsWithName })
      setLoading(false)
    }

    run().catch(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [query, open, user])

  if (!open) return null

  const total = results.transactions.length + results.categories.length + results.accounts.length + results.counterparties.length + results.debtEvents.length
  const hasQuery = query.trim().length > 0
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'

  const catDisplayMap: Record<string, string> = {}
  for (const c of results.categories) {
    catDisplayMap[c.id] = c.name
  }

  return (
    <div
      className="cmd-overlay"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="cmd" style={{ maxHeight: 'min(520px, calc(100vh - 28vh - 40px))', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--line)' }}>
          <SearchIcon />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search transactions, categories, people…"
            style={{
              flex: 1,
              border: 0,
              background: 'transparent',
              fontSize: 14,
              color: 'var(--ink)',
              outline: 'none',
            }}
          />
          {loading && (
            <span style={{ fontSize: 11, color: 'var(--muted-2)' }}>…</span>
          )}
          <button
            onClick={onClose}
            style={{ color: 'var(--muted)', display: 'flex', alignItems: 'center', padding: '2px 4px', border: '1px solid var(--line-2)', borderRadius: 3, fontFamily: 'var(--font-geist-mono), monospace', fontSize: 10.5 }}>
            esc
          </button>
        </div>

        <div style={{ overflowY: 'auto', flex: 1 }}>
          {!hasQuery && (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--muted-2)', fontSize: 12.5 }}>
              Type to search transactions, categories, or accounts
            </div>
          )}

          {hasQuery && !loading && total === 0 && (
            <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--muted-2)', fontSize: 12.5 }}>
              No results for &ldquo;{query}&rdquo;
            </div>
          )}

          {results.transactions.length > 0 && (
            <section>
              <div style={{ padding: '8px 16px 4px', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--muted-2)' }}>
                Transactions
              </div>
              {results.transactions.map(t => {
                const isNeg = t.type === 'expense' || t.type === 'debt_event'
                const catName = t.category_id ? catDisplayMap[t.category_id] : null
                return (
                  <button
                    key={t.id}
                    onClick={() => { router.push('/transactions'); onClose() }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '9px 16px',
                      textAlign: 'left',
                      borderTop: '1px solid var(--line)',
                      background: 'transparent',
                      transition: 'background var(--t-fast)',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--hover)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 1 }}>
                        {catName && (
                          <span style={{ fontSize: 11, color: 'var(--muted-2)', background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 3, padding: '0 5px', lineHeight: '16px', flexShrink: 0 }}>
                            {catName}
                          </span>
                        )}
                        <span style={{ fontSize: 13, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.note ?? (catName ?? t.type)}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--muted-2)' }}>{t.date}</div>
                    </div>
                    <span className={`amt ${isNeg ? 'neg' : 'pos'}`} style={{ fontSize: 13, flexShrink: 0 }}>
                      {isNeg ? '−' : '+'}{currency} {t.amount.toLocaleString()}
                    </span>
                  </button>
                )
              })}
            </section>
          )}

          {results.categories.length > 0 && (
            <section>
              <div style={{ padding: '8px 16px 4px', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--muted-2)' }}>
                Categories
              </div>
              {results.categories.map(c => (
                <button
                  key={c.id}
                  onClick={() => { router.push('/transactions'); onClose() }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '9px 16px',
                    textAlign: 'left',
                    borderTop: '1px solid var(--line)',
                    background: 'transparent',
                    transition: 'background var(--t-fast)',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--hover)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <span style={{ fontSize: 15, lineHeight: 1 }}>{c.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, color: 'var(--ink)' }}>{c.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted-2)', textTransform: 'capitalize' }}>{c.type}</div>
                  </div>
                  <span className="tag">{c.type}</span>
                </button>
              ))}
            </section>
          )}

          {results.accounts.length > 0 && (
            <section>
              <div style={{ padding: '8px 16px 4px', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--muted-2)' }}>
                Accounts
              </div>
              {results.accounts.map(a => (
                <button
                  key={a.id}
                  onClick={() => { router.push('/wallets'); onClose() }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '9px 16px',
                    textAlign: 'left',
                    borderTop: '1px solid var(--line)',
                    background: 'transparent',
                    transition: 'background var(--t-fast)',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--hover)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, color: 'var(--ink)' }}>{a.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted-2)', textTransform: 'capitalize' }}>{a.type.replace('_', ' ')}</div>
                  </div>
                  <span className="tag">{a.account_class}</span>
                </button>
              ))}
            </section>
          )}

          {results.counterparties.length > 0 && (
            <section>
              <div style={{ padding: '8px 16px 4px', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--muted-2)' }}>
                People
              </div>
              {results.counterparties.map(cp => (
                <button
                  key={cp.id}
                  onClick={() => { router.push(`/debts?counterparty=${cp.id}`); onClose() }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '9px 16px',
                    textAlign: 'left',
                    borderTop: '1px solid var(--line)',
                    background: 'transparent',
                    transition: 'background var(--t-fast)',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--hover)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <div style={{
                    width: 26, height: 26, borderRadius: '50%',
                    background: 'var(--surface-2)', border: '1px solid var(--line)',
                    display: 'grid', placeItems: 'center',
                    fontSize: 10, fontWeight: 600, flexShrink: 0, color: 'var(--ink)',
                  }}>
                    {cp.name.trim().split(/\s+/).map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, color: 'var(--ink)' }}>{cp.name}</div>
                    {cp.notes && (
                      <div style={{ fontSize: 11, color: 'var(--muted-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cp.notes}</div>
                    )}
                  </div>
                  <span className="tag">debt</span>
                </button>
              ))}
            </section>
          )}

          {results.debtEvents.length > 0 && (
            <section>
              <div style={{ padding: '8px 16px 4px', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--muted-2)' }}>
                Debt events
              </div>
              {results.debtEvents.map(e => (
                <button
                  key={e.id}
                  onClick={() => { router.push(`/debts?counterparty=${e.counterparty_id}`); onClose() }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '9px 16px',
                    textAlign: 'left',
                    borderTop: '1px solid var(--line)',
                    background: 'transparent',
                    transition: 'background var(--t-fast)',
                  }}
                  onMouseEnter={ev => (ev.currentTarget.style.background = 'var(--hover)')}
                  onMouseLeave={ev => (ev.currentTarget.style.background = 'transparent')}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 1 }}>
                      <span style={{ fontSize: 11, color: 'var(--muted-2)', background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 3, padding: '0 5px', lineHeight: '16px', flexShrink: 0 }}>
                        {e.counterpartyName}
                      </span>
                      <span style={{ fontSize: 13, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {e.note}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted-2)', textTransform: 'capitalize' }}>{e.type.replace(/_/g, ' ')}</div>
                  </div>
                  <span className={`amt ${e.type === 'lend' || e.type === 'repayment_made' ? 'pos' : 'neg'}`} style={{ fontSize: 13, flexShrink: 0 }}>
                    {currency} {e.amount.toLocaleString()}
                  </span>
                </button>
              ))}
            </section>
          )}
        </div>

        <div className="cmd-foot">
          <div className="hints">
            <span><span className="kbd-key">↵</span> Go to page</span>
            <span><span className="kbd-key">esc</span> Close</span>
          </div>
          {hasQuery && total > 0 && (
            <span style={{ fontSize: 11, color: 'var(--muted-2)' }}>
              {total} result{total !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
