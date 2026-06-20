'use client'
import { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import { TransactionForm } from './TransactionForm'
import { useUser } from '@/hooks/useUser'

export function QuickAddFAB() {
  const [open, setOpen] = useState(false)
  const { user } = useUser()

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.key === 'n' || e.key === 'N') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault() // prevent 'n' from being typed into the auto-focused amount input
        setOpen(true)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    function onOpenEvent() { setOpen(true) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('tally:open-new-txn', onOpenEvent)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('tally:open-new-txn', onOpenEvent)
    }
  }, [])

  if (!user || !open) return null

  return (
    <div
      className="cmd-overlay"
      onClick={e => { if (e.target === e.currentTarget) setOpen(false) }}>
      <div className="cmd">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px 0' }}>
          <span style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 500 }}>New transaction</span>
          <button
            onClick={() => setOpen(false)}
            style={{ color: 'var(--muted)', display: 'flex', alignItems: 'center' }}>
            <X size={14} />
          </button>
        </div>
        <TransactionForm
          userId={user.id}
          currency={(user.user_metadata?.currency as string) ?? 'BDT'}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </div>
    </div>
  )
}
