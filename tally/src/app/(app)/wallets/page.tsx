'use client'
import { useState } from 'react'
import { useUser } from '@/hooks/useUser'
import { useWallets, useLiabilities } from '@/hooks/useAccounts'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function WalletsPage() {
  const { user } = useUser()
  const wallets = useWallets(user?.id)
  const liabilities = useLiabilities(user?.id)

  const totalWallets = wallets?.reduce((s, w) => s + w.initial_balance, 0) ?? 0
  const totalLiabilities = liabilities?.reduce((s, l) => s + l.initial_balance, 0) ?? 0
  const netWorth = totalWallets - totalLiabilities

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Accounts</h1>
        <Button size="sm" variant="outline" className="gap-1">
          <Plus size={14} /> Add
        </Button>
      </div>

      {/* Net worth */}
      <div className="bg-black text-white rounded-2xl p-5">
        <p className="text-xs text-white/60 uppercase tracking-wide">Net worth</p>
        <p className="text-3xl font-semibold mt-1">{netWorth.toLocaleString()}</p>
        <div className="flex gap-4 mt-3 text-xs text-white/60">
          <span>Wallets: {totalWallets.toLocaleString()}</span>
          <span>Owed: −{totalLiabilities.toLocaleString()}</span>
        </div>
      </div>

      {/* Wallets */}
      <section>
        <h2 className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2">Wallets</h2>
        {!wallets?.length && (
          <p className="text-sm text-stone-400 py-4 text-center">No wallets yet</p>
        )}
        <div className="space-y-2">
          {wallets?.map(w => (
            <div key={w.id} className="bg-white border border-stone-100 rounded-xl px-4 py-3 flex justify-between items-center">
              <div>
                <p className="font-medium text-sm">{w.name}</p>
                <p className="text-xs text-stone-400 capitalize">{w.type.replace('_', ' ')}</p>
              </div>
              <p className="font-semibold text-sm tabular-nums">{w.initial_balance.toLocaleString()}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Liabilities */}
      {(liabilities?.length ?? 0) > 0 && (
        <section>
          <h2 className="text-xs font-semibold text-stone-400 uppercase tracking-wide mb-2">Liabilities</h2>
          <div className="space-y-2">
            {liabilities?.map(l => (
              <div key={l.id} className="bg-white border border-red-100 rounded-xl px-4 py-3 flex justify-between items-center">
                <div>
                  <p className="font-medium text-sm">{l.name}</p>
                  <p className="text-xs text-stone-400 capitalize">{l.type.replace('_', ' ')}</p>
                </div>
                <p className="font-semibold text-sm text-red-500 tabular-nums">−{l.initial_balance.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
