'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import Link from 'next/link'
import { useUser } from '@/hooks/useUser'
import { useTransactions } from '@/hooks/useTransactions'
import { useWallets, useLiabilities, useAccountBalances } from '@/hooks/useAccounts'
import { useNetWorthHistory } from '@/hooks/useNetWorthHistory'
import { useCategories } from '@/hooks/useCategories'
import { useBudgetsWithSpend } from '@/hooks/useBudgets'
import { TransactionForm } from '@/components/transactions/TransactionForm'
import { format, isToday, isYesterday, parseISO, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, getDay } from 'date-fns'
import { useTimeFormat } from '@/hooks/useTimeFormat'
import { formatTime } from '@/lib/time'
import type { Transaction, Category } from '@/types'

const DISTINCT_COLORS = [
  '#e63946', '#457b9d', '#2a9d8f', '#e9c46a', '#f4a261',
  '#6d6875', '#52b788', '#a78bfa', '#fb8500', '#118ab2',
]
function segColor(_cat: { color?: string } | undefined, idx: number): string {
  return DISTINCT_COLORS[idx % DISTINCT_COLORS.length] ?? '#888'
}
const HEAT_DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function formatDay(dateStr: string) {
  const d = parseISO(dateStr)
  if (isToday(d)) return 'Today'
  if (isYesterday(d)) return 'Yesterday'
  return format(d, 'EEE, MMM d')
}

export default function DashboardPage() {
  const { user, loading } = useUser()
  const transactions = useTransactions(user?.id, Infinity)
  const wallets = useWallets(user?.id)
  const liabilities = useLiabilities(user?.id)
  const categories = useCategories(user?.id)
  const balances = useAccountBalances(user?.id)
  const budgetsData = useBudgetsWithSpend(user?.id)
  const netWorthHistory = useNetWorthHistory(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'
  const { timeFormat } = useTimeFormat()
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)
  const [showSubcats, setShowSubcats] = useState(false)
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null)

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

  // Net worth 12-month line chart
  const nwPts = netWorthHistory ?? []
  const nwW = 220, nwH = 54
  let nwPath = '', nwArea = '', nwLastY = nwH / 2
  if (nwPts.length > 1) {
    const vals = nwPts.map(p => p.netWorth)
    const minV = Math.min(...vals)
    const maxV = Math.max(...vals)
    const pad = (maxV - minV) * 0.1 || 10
    const lo = minV - pad, hi = maxV + pad, range = hi - lo
    const pts = nwPts.map((p, i) => ({
      x: (i / (nwPts.length - 1)) * nwW,
      y: nwH - ((p.netWorth - lo) / range) * nwH,
    }))
    nwPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
    nwArea = `${nwPath} L${nwW},${nwH} L0,${nwH} Z`
    nwLastY = pts[pts.length - 1]!.y
  }
  const nwDelta = nwPts.length >= 2 ? nwPts[nwPts.length - 1]!.netWorth - nwPts[0]!.netWorth : 0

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

  // Donut: parent rollup + subcategory mode
  const childrenByParent: Record<string, Category[]> = {}
  for (const cat of (categories ?? [])) {
    if (cat.parent_id) {
      if (!childrenByParent[cat.parent_id]) childrenByParent[cat.parent_id] = []
      childrenByParent[cat.parent_id]!.push(cat)
    }
  }
  const parentCatSpend: Record<string, number> = {}
  for (const [catId, amount] of Object.entries(catSpend)) {
    const cat = categoryMap[catId]
    const rootId = cat?.parent_id ?? catId
    parentCatSpend[rootId] = (parentCatSpend[rootId] ?? 0) + amount
  }
  const activeSpend = showSubcats ? catSpend : parentCatSpend
  const allActive = Object.entries(activeSpend).sort((a, b) => b[1] - a[1])
  const donutSlices = allActive.slice(0, 8)
  const donutOtherAmt = allActive.slice(8).reduce((s, [, v]) => s + v, 0)
  const donutData: Array<[string, number]> = donutOtherAmt > 0
    ? [...donutSlices, ['other', donutOtherAmt]]
    : donutSlices
  const donutTotal = allActive.reduce((s, [, v]) => s + v, 0) || 1
  const donutR = 52, donutC = 2 * Math.PI * donutR
  const getSegColor = (catId: string, idx: number): string => {
    const cat = categoryMap[catId]
    if (catId === 'other') return '#ccc'
    if (showSubcats && cat?.parent_id) {
      const parent = categoryMap[cat.parent_id]
      return segColor(parent, idx)
    }
    return segColor(cat, idx)
  }

  // Heatmap: daily expense for current month
  const heatStart = startOfMonth(now)
  const heatEnd = endOfMonth(now)
  const heatStartStr = format(heatStart, 'yyyy-MM-dd')
  const heatEndStr = format(heatEnd, 'yyyy-MM-dd')
  const heatDays = eachDayOfInterval({ start: heatStart, end: heatEnd })
  const heatFirstDow = getDay(heatStart)
  const dailyExpense: Record<string, number> = {}
  for (const tx of (transactions ?? [])) {
    if (tx.type !== 'expense') continue
    if (tx.date < heatStartStr || tx.date > heatEndStr) continue
    dailyExpense[tx.date] = (dailyExpense[tx.date] ?? 0) + tx.amount
  }
  const maxDailyExp = Math.max(...Object.values(dailyExpense), 1)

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
            <div className="muted" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em' }}>Net worth trend</div>
            {nwPts.length > 1 ? (
              <svg width={220} height={54} viewBox="0 0 220 54" style={{ overflow: 'visible' }}>
                <defs>
                  <linearGradient id="nw-grad" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="var(--ink)" stopOpacity={0.12} />
                    <stop offset="100%" stopColor="var(--ink)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <path d={nwArea} fill="url(#nw-grad)" />
                <path d={nwPath} fill="none" stroke="var(--ink)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={220} cy={nwLastY} r={3} fill="var(--ink)" />
              </svg>
            ) : (
              <div style={{ width: 220, height: 54 }} />
            )}
            <div className="muted mono" style={{ fontSize: 11 }}>
              {format(subMonths(now, 11), 'MMM yyyy')} → {format(now, 'MMM yyyy')}
              {nwDelta !== 0 && (
                <span className={`amt ${nwDelta >= 0 ? 'pos' : 'neg'}`} style={{ marginLeft: 8, fontFamily: 'var(--font-geist-mono)', fontSize: 11 }}>
                  {nwDelta >= 0 ? '+' : '−'}{Math.abs(nwDelta).toLocaleString()}
                </span>
              )}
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
                            {(cat || tx.time) && (
                              <div className="muted" style={{ fontSize: 11.5 }}>
                                {cat && <span>{cat.icon} {cat.name}</span>}
                                {tx.time && <span style={{ marginLeft: cat ? 6 : 0 }}>{formatTime(tx.time, timeFormat)}</span>}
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
          {/* Spending breakdown donut */}
          {donutData.length > 0 && monthExpense > 0 && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>Breakdown</h3>
                <button
                  onClick={() => setShowSubcats(s => !s)}
                  style={{ fontSize: 10.5, color: showSubcats ? 'var(--ink)' : 'var(--muted-2)', background: showSubcats ? 'var(--line)' : 'transparent', border: '1px solid var(--line)', borderRadius: 'var(--r-md)', padding: '2px 8px', cursor: 'pointer' }}>
                  Subcategories
                </button>
              </div>
              <div className="surface" style={{ padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <div style={{ position: 'relative' }}>
                  <svg width={140} height={140} viewBox="0 0 140 140">
                    <circle cx={70} cy={70} r={donutR} fill="none" stroke="var(--line)" strokeWidth={28} />
                    {(() => {
                      let cum = 0
                      return donutData.map(([catId, amount], i) => {
                        const share = amount / donutTotal
                        const dash = share * donutC
                        const el = (
                          <circle
                            key={catId}
                            cx={70} cy={70} r={donutR}
                            fill="none"
                            stroke={getSegColor(catId, i)}
                            strokeWidth={28}
                            strokeDasharray={`${dash} ${donutC - dash}`}
                            strokeDashoffset={donutC * (1 - cum)}
                            transform="rotate(-90 70 70)"
                            style={{ opacity: hoveredCatId && hoveredCatId !== catId ? 0.3 : 1, transition: 'opacity 150ms' }}
                          />
                        )
                        cum += share
                        return el
                      })
                    })()}
                  </svg>
                  <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center', lineHeight: 1.4, pointerEvents: 'none' }}>
                    <div className="muted" style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: '.06em' }}>spent</div>
                    <div className="amt neg" style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 12, fontWeight: 500 }}>{monthExpense.toLocaleString()}</div>
                  </div>
                </div>
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {donutData.map(([catId, amount], i) => {
                    const cat = catId === 'other' ? null : categoryMap[catId]
                    const pct = Math.round((amount / donutTotal) * 100)
                    const isHovered = hoveredCatId === catId
                    const subRows = (!showSubcats && isHovered && catId !== 'other')
                      ? (childrenByParent[catId] ?? [])
                          .filter(c => catSpend[c.id])
                          .sort((a, b) => (catSpend[b.id] ?? 0) - (catSpend[a.id] ?? 0))
                      : []
                    return (
                      <div key={catId}>
                        <div
                          style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, padding: '2px 0', cursor: 'default', opacity: hoveredCatId && !isHovered ? 0.45 : 1, transition: 'opacity 150ms' }}
                          onMouseEnter={() => setHoveredCatId(catId)}
                          onMouseLeave={() => setHoveredCatId(null)}>
                          <span style={{ width: 8, height: 8, borderRadius: 1, background: getSegColor(catId, i), flexShrink: 0 }} />
                          <span style={{ flex: 1, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {cat ? `${cat.icon} ${cat.name}` : 'Other'}
                          </span>
                          <span style={{ fontFamily: 'var(--font-geist-mono)', color: 'var(--muted-2)', fontSize: 10.5 }}>{pct}%</span>
                        </div>
                        {subRows.length > 0 && (
                          <div style={{ paddingLeft: 14, display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {subRows.map(sub => {
                              const subAmt = catSpend[sub.id] ?? 0
                              const subPct = Math.round((subAmt / donutTotal) * 100)
                              return (
                                <div key={sub.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5 }}>
                                  <span style={{ color: 'var(--muted-2)' }}>↳ {sub.icon} {sub.name}</span>
                                  <span style={{ flex: 1 }} />
                                  <span style={{ fontFamily: 'var(--font-geist-mono)', color: 'var(--muted-2)', fontSize: 10 }}>{subPct}%</span>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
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

      {/* Daily spending heatmap */}
      <div style={{ marginBottom: 20 }}>
        <div className="row-between" style={{ marginBottom: 8 }}>
          <Link href="/calendar" style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink)', textDecoration: 'none' }}>
            Daily spending ↗
          </Link>
          <span className="muted" style={{ fontSize: 11 }}>{format(now, 'MMMM yyyy')}</span>
        </div>
        <div className="surface" style={{ padding: '8px 12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 18px)', gap: 2, marginBottom: 3 }}>
            {HEAT_DOW.map(d => (
              <div key={d} style={{ fontSize: 8.5, color: 'var(--muted-2)', textAlign: 'center' }}>{d}</div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 18px)', gap: 2 }}>
            {Array.from({ length: heatFirstDow }, (_, i) => (
              <div key={`pad-${i}`} style={{ width: 18, height: 18 }} />
            ))}
            {heatDays.map(day => {
              const key = format(day, 'yyyy-MM-dd')
              const amount = dailyExpense[key] ?? 0
              const pct = amount / maxDailyExp
              const bg = amount === 0
                ? 'var(--line)'
                : pct < 0.25
                ? 'oklch(0.78 0.09 25)'
                : pct < 0.5
                ? 'oklch(0.65 0.14 25)'
                : pct < 0.75
                ? 'oklch(0.58 0.18 25)'
                : 'oklch(0.46 0.18 25)'
              return (
                <Link
                  key={key}
                  href="/calendar"
                  title={`${format(day, 'MMM d')} — ${currency} ${amount.toLocaleString()}`}
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 'var(--r-sm)',
                    background: bg,
                    display: 'block',
                    outline: isToday(day) ? '1.5px solid var(--ink)' : 'none',
                    outlineOffset: 1,
                  }}
                />
              )
            })}
          </div>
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
                <Link key={budget.id} href="/budgets" style={{ textDecoration: 'none', color: 'inherit', display: 'contents' }}>
                  <div className="surface surface-tight col" style={{ gap: 10, cursor: 'pointer' }}>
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
                </Link>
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
