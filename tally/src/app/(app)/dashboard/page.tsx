'use client'
import { useUser } from '@/hooks/useUser'
import { useTransactions } from '@/hooks/useTransactions'
import { useWallets, useLiabilities } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { format, isToday, isYesterday, parseISO } from 'date-fns'

function formatDay(dateStr: string) {
  const d = parseISO(dateStr)
  if (isToday(d)) return 'Today'
  if (isYesterday(d)) return 'Yesterday'
  return format(d, 'EEEE, MMM d')
}

export default function DashboardPage() {
  const { user, loading } = useUser()
  const transactions = useTransactions(user?.id)
  const wallets = useWallets(user?.id)
  const liabilities = useLiabilities(user?.id)
  const categories = useCategories(user?.id)

  const categoryMap = Object.fromEntries((categories ?? []).map(c => [c.id, c]))

  if (loading) return <div className="flex items-center justify-center h-40 text-stone-400 text-sm">Loading…</div>
  if (!user) return null

  // Group transactions by date
  const grouped: Record<string, typeof transactions> = {}
  if (transactions) {
    for (const tx of transactions.slice(0, 40)) {
      if (!grouped[tx.date]) grouped[tx.date] = []
      grouped[tx.date]!.push(tx)
    }
  }

  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold">
          {format(new Date(), 'MMMM yyyy')}
        </h1>
      </div>

      {/* Transactions */}
      <div className="space-y-4">
        {sortedDates.length === 0 && (
          <div className="text-center py-12 text-stone-400">
            <p className="text-2xl mb-2">💸</p>
            <p className="text-sm">No transactions yet.</p>
            <p className="text-xs mt-1">Tap + to add your first one.</p>
          </div>
        )}
        {sortedDates.map(date => (
          <div key={date}>
            <p className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2">
              {formatDay(date)}
            </p>
            <div className="bg-white rounded-xl border border-stone-100 divide-y divide-stone-50">
              {grouped[date]!.map(tx => {
                const cat = tx.category_id ? categoryMap[tx.category_id] : null
                const label = cat ? `${cat.icon} ${cat.name}` : tx.type.charAt(0).toUpperCase() + tx.type.slice(1)
                return (
                <div key={tx.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    {tx.note && <p className="text-xs text-stone-400">{tx.note}</p>}
                  </div>
                  <p className={`text-sm font-semibold tabular-nums ${
                    tx.type === 'expense' ? 'text-stone-900' : 'text-emerald-600'
                  }`}>
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                    {tx.amount.toLocaleString()}
                  </p>
                </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
