'use client'
import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useTransactions } from '@/hooks/useTransactions'
import { useCategories } from '@/hooks/useCategories'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, parseISO, isToday } from 'date-fns'
import type { Transaction } from '@/types'
import { TransactionForm } from '@/components/transactions/TransactionForm'

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const ChevronLeftIcon = () => (
  <svg width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 3.5L5.5 8 10 12.5" />
  </svg>
)
const ChevronRightIcon = () => (
  <svg width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 3.5L10.5 8 6 12.5" />
  </svg>
)

export default function CalendarPage() {
  const { user } = useUser()
  const transactions = useTransactions(user?.id, 2000)
  const categories = useCategories(user?.id)
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'
  const [viewDate, setViewDate] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)

  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i)

  const start = startOfMonth(viewDate)
  const end = endOfMonth(viewDate)
  const days = eachDayOfInterval({ start, end })
  const startDow = getDay(start)

  type DayData = { income: number; expense: number; settlement: number; txs: Transaction[] }
  const dayMap: Record<string, DayData> = {}
  for (const tx of (transactions ?? [])) {
    if (!dayMap[tx.date]) dayMap[tx.date] = { income: 0, expense: 0, settlement: 0, txs: [] }
    dayMap[tx.date].txs.push(tx)
    if (tx.is_settlement) {
      dayMap[tx.date].settlement += tx.amount
    } else if (tx.type === 'income') {
      dayMap[tx.date].income += tx.amount
    } else if (tx.type === 'expense') {
      dayMap[tx.date].expense += tx.amount
    }
  }

  const categoryMap = Object.fromEntries((categories ?? []).map(c => [c.id, c]))
  const selectedData = selectedDay ? dayMap[selectedDay] : null

  const monthTxs = (transactions ?? []).filter(tx => tx.date.startsWith(format(viewDate, 'yyyy-MM')))
  const monthIncome = monthTxs.filter(t => t.type === 'income' && !t.is_settlement).reduce((s, t) => s + t.amount, 0)
  const monthExpense = monthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)

  function prevMonth() { setViewDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1)); setSelectedDay(null) }
  function nextMonth() { setViewDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1)); setSelectedDay(null) }

  function handleMonthChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const monthIdx = parseInt(e.target.value, 10)
    setViewDate(new Date(viewDate.getFullYear(), monthIdx, 1))
    setSelectedDay(null)
  }

  function handleYearChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const year = parseInt(e.target.value, 10)
    setViewDate(new Date(year, viewDate.getMonth(), 1))
    setSelectedDay(null)
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="page-sub">Monthly transaction view</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-icon" onClick={prevMonth} aria-label="Previous month"><ChevronLeftIcon /></button>
          <select
            value={viewDate.getMonth()}
            onChange={handleMonthChange}
            className="btn"
            style={{ fontFamily: 'inherit', fontSize: 13, padding: '0 8px', cursor: 'pointer' }}
            aria-label="Select month"
          >
            {MONTHS.map((m, i) => (
              <option key={m} value={i}>{m}</option>
            ))}
          </select>
          <select
            value={viewDate.getFullYear()}
            onChange={handleYearChange}
            className="btn"
            style={{ fontFamily: 'inherit', fontSize: 13, padding: '0 8px', cursor: 'pointer' }}
            aria-label="Select year"
          >
            {yearOptions.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <button className="btn btn-icon" onClick={nextMonth} aria-label="Next month"><ChevronRightIcon /></button>
        </div>
      </div>

      {/* Calendar grid using design CSS classes */}
      <div style={{ marginBottom: 24 }}>
        {/* Day-of-week headers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', border: '1px solid var(--line)', borderRadius: 'var(--r-lg) var(--r-lg) 0 0', overflow: 'hidden', background: 'var(--surface)' }}>
          {DOW.map(d => (
            <div key={d} className="cal-head">{d}</div>
          ))}
        </div>

        {/* Calendar cells */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', border: '1px solid var(--line)', borderTop: 'none', borderRadius: '0 0 var(--r-lg) var(--r-lg)', overflow: 'hidden', background: 'var(--surface)' }}>
          {Array.from({ length: startDow }).map((_, i) => (
            <div key={`pad-${i}`} className="cal-cell muted" style={{ cursor: 'default' }} />
          ))}
          {days.map((day, i) => {
            const globalIdx = i + startDow
            const isLastCol = (globalIdx + 1) % 7 === 0
            const dateStr = format(day, 'yyyy-MM-dd')
            const data = dayMap[dateStr]
            const isSelected = selectedDay === dateStr
            const today = isToday(day)
            // settlements are neutral — don't factor into tint
            const net = (data?.income ?? 0) - (data?.expense ?? 0)
            const bgTint = !data ? undefined
              : net > 0 ? 'rgba(16,185,129,0.08)'
              : net < 0 ? 'rgba(239,68,68,0.08)'
              : undefined
            return (
              <div
                key={dateStr}
                className={`cal-cell${today ? ' today' : ''}${isSelected ? ' selected' : ''}`}
                style={{ borderRight: isLastCol ? 0 : undefined, cursor: data ? 'pointer' : 'default', background: bgTint }}
                onClick={() => data && setSelectedDay(isSelected ? null : dateStr)}>
                <div className="cal-day">{format(day, 'd')}</div>
                {data && (
                  <>
                    {data.expense > 0 && (
                      <span className="cal-amt neg">-{data.expense.toLocaleString()}</span>
                    )}
                    {data.income > 0 && (
                      <span className="cal-amt pos">+{data.income.toLocaleString()}</span>
                    )}
                    {data.settlement > 0 && (
                      <span className="cal-amt">+{data.settlement.toLocaleString()}</span>
                    )}
                    <div className="cal-marks">
                      {data.txs.slice(0, 5).map((tx, j) => (
                        <span key={j} className={`cal-mark ${tx.is_settlement ? '' : tx.type === 'income' ? 'pos' : tx.type === 'expense' ? 'neg' : ''}`} />
                      ))}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Selected day detail */}
      {selectedDay && selectedData && (
        <div style={{ marginBottom: 24 }}>
          <div className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 8 }}>
            {format(parseISO(selectedDay), 'EEEE, MMMM d')}
          </div>
          <div className="surface">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Note</th>
                  <th className="tbl-amount">Amount</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {selectedData.txs.map(tx => {
                  const cat = tx.category_id ? categoryMap[tx.category_id] : null
                  const isNeg = tx.type === 'expense'
                  const isPos = tx.type === 'income' && !tx.is_settlement
                  const isSettlement = !!tx.is_settlement
                  return (
                    <tr key={tx.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          {cat && <span className="cat-square">{cat.icon}</span>}
                          <span style={{ fontWeight: 500 }}>{cat ? cat.name : tx.type}</span>
                        </div>
                      </td>
                      <td style={{ color: 'var(--muted)' }}>
                        {tx.note ?? <span style={{ color: 'var(--muted-2)' }}>—</span>}
                      </td>
                      <td className={`tbl-amount amt ${isNeg ? 'neg' : isPos ? 'pos' : isSettlement ? '' : 'zero'}`}>
                        {isNeg ? '−' : (isPos || isSettlement) ? '+' : ''}{Math.abs(tx.amount).toLocaleString()}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                          <button
                            className="btn btn-ghost btn-icon"
                            title="Edit"
                            aria-label="Edit"
                            onClick={() => setEditingTx(tx)}
                          >
                            <Pencil size={13} />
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

      {/* Month summary */}
      <div className="stat-cluster">
        <div className="stat">
          <span className="stat-label">Income</span>
          <span className="stat-value amt pos" style={{ fontFamily: 'var(--font-geist-mono)', fontWeight: 500 }}>{monthIncome.toLocaleString()}</span>
          <span className="stat-delta">{currency}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Expenses</span>
          <span className="stat-value amt neg" style={{ fontFamily: 'var(--font-geist-mono)', fontWeight: 500 }}>{monthExpense.toLocaleString()}</span>
          <span className="stat-delta">{currency}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Net flow</span>
          <span className={`stat-value amt ${monthIncome - monthExpense >= 0 ? 'pos' : 'neg'}`} style={{ fontFamily: 'var(--font-geist-mono)', fontWeight: 500 }}>
            {(monthIncome - monthExpense).toLocaleString()}
          </span>
          <span className="stat-delta">{currency}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Transactions</span>
          <span className="stat-value">{monthTxs.length}</span>
          <span className="stat-delta">entries</span>
        </div>
      </div>

      {/* Edit modal */}
      {editingTx && (
        <div
          className="cmd-overlay"
          onClick={e => { if (e.target === e.currentTarget) setEditingTx(null) }}
        >
          <div className="cmd">
            <TransactionForm
              userId={user!.id}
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
