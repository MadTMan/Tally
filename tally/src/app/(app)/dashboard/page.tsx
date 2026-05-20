'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useTransactions } from '@/hooks/useTransactions'
import { useWallets, useLiabilities, useAccountBalances } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { useBudgetsWithSpend } from '@/hooks/useBudgets'
import { TransactionForm } from '@/components/transactions/TransactionForm'
import { format, isToday, isYesterday, parseISO, subMonths, startOfMonth, endOfMonth } from 'date-fns'
import type { Transaction } from '@/types'

function formatDay(dateStr: string) {
  const d = parseISO(dateStr)
  if (isToday(d)) return 'Today'
  if (isYesterday(d)) return 'Yesterday'
  return format(d, 'EEE, MMM d')
}

export default function DashboardPage() {
  const { user, loading } = useUser()
  const transactions = useTransactions(user?.id)
  const wallets = useWallets(user?.id)
  const liabilities = useLiabilities(user?.id)
  const categories = useCategories(user?.id)
  const balances = useAccountBalances(user?.id)
  const budgetsData = useBudgetsWithSpend(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)

  const categoryMap = Object.fromEntries((categories ?? []).map(c => [c.id, c]))

  if (loading) {
    return (
      <div style={{ padding: '32px 36px' }}>
        <div style={{ height: 40, width: 160, background: 'var(--line)', borderRadius: 'var(--r-md)', marginBottom: 28, animation: 'pulse 1.5s ease-in-out infinite' }} />
        <div style={{ height: 140, background: 'var(--line)', borderRadius: 'var(--r-lg)', animation: 'pulse 1.5s ease-in-out infinite' }} />
      </div>
    )
  }
  if (!user) return null

  const now = new Date()

  // Balance computations
  const totalAssets = wallets?.reduce((s, w) => s + (balances?.[w.id] ?? w.initial_balance), 0) ?? 0
  const totalLiab = liabilities?.reduce((s, l) => s + Math.abs(balances?.[l.id] ?? l.initial_balance), 0) ?? 0
  const netWorth = totalAssets - totalLiab

  const thisMonthTxs = (transactions ?? []).filter(tx => {
    const d = parseISO(tx.date)
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  })
  const monthIncome = thisMonthTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const monthExpense = thisMonthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const netFlow = monthIncome - monthExpense

  // 12-month sparkline (expense totals per month, normalized)
  const monthlyExpenses = Array.from({ length: 12 }, (_, i) => {
    const m = subMonths(now, 11 - i)
    const start = startOfMonth(m)
    const end = endOfMonth(m)
    return (transactions ?? [])
      .filter(tx => {
        const d = parseISO(tx.date)
        return tx.type === 'expense' && d >= start && d <= end
      })
      .reduce((s, t) => s + t.amount, 0)
  })
  const maxExpense = Math.max(...monthlyExpenses, 1)
  const sparkHeights = monthlyExpenses.map(v => Math.max(8, Math.round((v / maxExpense) * 100)))

  // Group recent transactions by date
  const grouped: Record<string, Transaction[]> = {}
  if (transactions) {
    for (const tx of transactions.slice(0, 40)) {
      if (!grouped[tx.date]) grouped[tx.date] = []
      grouped[tx.date]!.push(tx)
    }
  }
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a)).slice(0, 5)

  // Category spend this month
  const catSpend: Record<string, number> = {}
  for (const tx of thisMonthTxs) {
    if (tx.type === 'expense' && tx.category_id) {
      catSpend[tx.category_id] = (catSpend[tx.category_id] ?? 0) + tx.amount
    }
  }
  const topCats = Object.entries(catSpend)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
  const maxCatSpend = Math.max(...topCats.map(([, v]) => v), 1)

  // Active recurring budgets (first 4)
  const recurringBudgets = (budgetsData ?? [])
    .filter(d => d.budget.type === 'recurring')
    .slice(0, 4)

  return (
    <div className="page">
      {/* Page header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{format(now, 'MMMM yyyy')}</h1>
          <p className="page-sub">Your financial overview</p>
        </div>
      </div>

      {/* Net worth hero */}
      <div className="surface" style={{ padding: '28px 28px 24px', marginBottom: 28 }}>
        <div className="row-between" style={{ alignItems: 'flex-start' }}>
          <div className="col" style={{ gap: 8 }}>
            <div className="muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em' }}>Net worth</div>
            <div className="hero-line">
              <div className={`hero-amt${netWorth < 0 ? ' amt neg cum' : ' amt pos cum'}`}>
                <span className="currency">{currency}</span>
                {Math.abs(netWorth).toLocaleString()}
              </div>
            </div>
            <div className="muted" style={{ fontSize: 12.5, display: 'flex', gap: 0, alignItems: 'center' }}>
              <span className={`amt ${totalAssets >= 0 ? 'pos' : 'neg'}`} style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 12.5 }}>{totalAssets.toLocaleString()}</span>
              <span style={{ margin: '0 6px' }}>in wallets</span>
              <span className="dot-sep">·</span>
              <span className={`amt neg`} style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 12.5, marginLeft: 6 }}>{totalLiab.toLocaleString()}</span>
              <span style={{ marginLeft: 6 }}>in liabilities</span>
            </div>
          </div>
          <div className="col" style={{ alignItems: 'flex-end', gap: 8 }}>
            <div className="muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em' }}>12-month spend</div>
            <div className="spark" style={{ width: 220, height: 38 }}>
              {sparkHeights.map((h, i) => (
                <span
                  key={i}
                  className={i === 11 ? 'cur' : ''}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
            <div className="muted mono" style={{ fontSize: 11 }}>
              {format(subMonths(now, 11), 'MMM yyyy')} → {format(now, 'MMM yyyy')}
            </div>
          </div>
        </div>
      </div>

      {/* Stat cluster */}
      <div className="stat-cluster" style={{ marginBottom: 28 }}>
        <div className="stat">
          <span className="stat-label">Spending</span>
          <span className="stat-value amt neg" style={{ fontFamily: 'var(--font-geist-mono)', fontWeight: 500 }}>{monthExpense.toLocaleString()}</span>
          <span className="stat-delta">{currency} · this month</span>
        </div>
        <div className="stat">
          <span className="stat-label">Income</span>
          <span className="stat-value amt pos" style={{ fontFamily: 'var(--font-geist-mono)', fontWeight: 500 }}>{monthIncome.toLocaleString()}</span>
          <span className="stat-delta">{currency} · this month</span>
        </div>
        <div className="stat">
          <span className="stat-label">Net flow</span>
          <span className={`stat-value amt ${netFlow >= 0 ? 'pos' : 'neg'}`} style={{ fontFamily: 'var(--font-geist-mono)', fontWeight: 500 }}>
            {netFlow >= 0 ? '+' : '−'}{Math.abs(netFlow).toLocaleString()}
          </span>
          <span className="stat-delta">{currency} · {format(now, 'MMMM')}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Wallets</span>
          <span className="stat-value">{(wallets ?? []).length}</span>
          <span className="stat-delta">{(liabilities ?? []).length} liabilities</span>
        </div>
      </div>

      {/* Two-column layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 24, marginBottom: 28 }}>
        {/* Recent activity */}
        <div>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>Recent activity</h3>
          </div>
          {sortedDates.length === 0 ? (
            <div className="surface">
              <div className="empty">
                <div className="empty-glyph" />
                <p style={{ fontSize: 13.5, marginBottom: 4 }}>No transactions yet</p>
                <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>Press N to add your first one</p>
              </div>
            </div>
          ) : (
            <div className="surface">
              {sortedDates.map(date => {
                const dayTxs = grouped[date]!
                const dayNet = dayTxs.reduce((s, t) =>
                  s + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0)
                return (
                  <div key={date}>
                    <div className="row-between" style={{ padding: '10px 16px', background: 'var(--bg)', borderBottom: '1px solid var(--line)', fontSize: 11.5, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                      <span>{formatDay(date)}</span>
                      <span className={`amt ${dayNet >= 0 ? 'pos cum' : 'neg cum'}`} style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 12 }}>
                        {dayNet >= 0 ? '+' : '−'}{Math.abs(dayNet).toLocaleString()}
                      </span>
                    </div>
                    {dayTxs.map(tx => {
                      const cat = tx.category_id ? categoryMap[tx.category_id] : null
                      const isNeg = tx.type === 'expense'
                      const isPos = tx.type === 'income'
                      return (
                        <div
                          key={tx.id}
                          className="row"
                          style={{ padding: '10px 16px', borderBottom: '1px solid var(--line)', gap: 12, cursor: 'pointer' }}
                          onClick={() => setEditingTx(tx)}>
                          {cat
                            ? <span className="cat-square">{cat.icon}</span>
                            : <span className="cat-square" style={{ fontSize: 9, color: 'var(--muted-2)' }}>{tx.type[0].toUpperCase()}</span>}
                          <div className="col" style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500, fontSize: 13 }}>
                              {tx.note ?? (cat ? cat.name : tx.type)}
                            </div>
                            {cat && (
                              <div className="muted" style={{ fontSize: 11.5 }}>
                                {cat.icon} {cat.name}
                              </div>
                            )}
                          </div>
                          <span className={`amt ${isNeg ? 'neg' : isPos ? 'pos' : 'zero'}`} style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 13.5 }}>
                            {isNeg ? '−' : isPos ? '+' : ''}{Math.abs(tx.amount).toLocaleString()}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="col" style={{ gap: 20 }}>
          {/* Category spend */}
          {topCats.length > 0 && (
            <div>
              <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 500 }}>Top categories</h3>
              <div className="surface surface-pad">
                {topCats.map(([catId, amount], i) => {
                  const cat = categoryMap[catId]
                  if (!cat) return null
                  return (
                    <div key={catId} className="col" style={{ gap: 6, padding: '8px 0', borderBottom: i < topCats.length - 1 ? '1px solid var(--line)' : 'none' }}>
                      <div className="row-between">
                        <span style={{ fontSize: 12.5 }}>{cat.icon} {cat.name}</span>
                        <span className="amt neg" style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 12 }}>{amount.toLocaleString()}</span>
                      </div>
                      <div className="bar">
                        <div className="bar-fill" style={{ width: `${Math.round((amount / maxCatSpend) * 100)}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Budget pulse */}
      {recurringBudgets.length > 0 && (
        <>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>Budget pulse</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
            {recurringBudgets.map(({ budget, spent, effective }) => {
              const pct = effective > 0 ? spent / effective : 0
              const over = pct > 1
              const remaining = effective - spent
              return (
                <div key={budget.id} className="surface surface-tight col" style={{ gap: 10 }}>
                  <div className="row-between">
                    <span style={{ fontSize: 13 }}>{budget.name}</span>
                    {over && <span className="tag solid">Over</span>}
                    {budget.rollover_enabled && !over && <span className="tag">Rolls over</span>}
                  </div>
                  <div>
                    <span className={`amt ${remaining >= 0 ? 'pos cum' : 'neg cum'}`} style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 18, fontWeight: 500 }}>
                      {Math.abs(remaining).toLocaleString()}
                    </span>
                    <span className="muted" style={{ fontSize: 11, marginLeft: 4 }}>{remaining >= 0 ? 'left' : 'over'}</span>
                  </div>
                  <div className={`bar${over ? ' over' : ''}`}>
                    <div className="bar-fill" style={{ width: `${Math.min(pct * 100, 100)}%`, background: over ? undefined : 'var(--ink)' }} />
                  </div>
                  <div className="muted mono" style={{ fontSize: 10.5 }}>
                    {currency} {spent.toLocaleString()} of {currency} {effective.toLocaleString()}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Edit modal */}
      {editingTx && (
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
    </div>
  )
}
