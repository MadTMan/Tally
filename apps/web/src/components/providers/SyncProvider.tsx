'use client'
import { useCallback, useEffect } from 'react'
import { syncEngine } from '@/lib/sync/engine'
import { processMonthlyRollover } from '@/lib/utils/budgets'
import { useAppStore } from '@/lib/store'

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { setSyncStatus, setLastSyncedAt } = useAppStore()

  const runSync = useCallback(async () => {
    setSyncStatus('syncing')
    try {
      await syncEngine.sync()
      // Check if monthly budget rollover needs to run (guards internally via last_rollover_month)
      const { user } = useAppStore.getState()
      if (user) await processMonthlyRollover(user.id)
      setLastSyncedAt(new Date().toISOString())
      setSyncStatus('idle')
    } catch {
      setSyncStatus('error')
    }
  }, [setSyncStatus, setLastSyncedAt])

  useEffect(() => {
    if (navigator.onLine) runSync()

    const onOnline = () => runSync()
    const onFocus = () => { if (navigator.onLine) runSync() }

    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onFocus)

    // Full sync (push + pull) on interval so changes from other users appear
    // without requiring a focus event.
    const interval = setInterval(() => {
      if (navigator.onLine) runSync()
    }, 30_000)

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('focus', onFocus)
      clearInterval(interval)
    }
  }, [runSync])

  return <>{children}</>
}
