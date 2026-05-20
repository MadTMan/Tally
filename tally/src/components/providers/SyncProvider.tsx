'use client'
import { useCallback, useEffect } from 'react'
import { syncEngine } from '@/lib/sync/engine'
import { processMonthlyRollover } from '@/lib/utils/budgets'
import { createClient } from '@/lib/supabase/client'
import { useAppStore } from '@/lib/store'

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { setSyncStatus, setLastSyncedAt } = useAppStore()

  const runSync = useCallback(async () => {
    setSyncStatus('syncing')
    try {
      await syncEngine.sync()
      // Check if monthly budget rollover needs to run (guards internally via last_rollover_month)
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) await processMonthlyRollover(user.id)
      setLastSyncedAt(new Date().toISOString())
      setSyncStatus('idle')
    } catch {
      setSyncStatus('error')
    }
  }, [setSyncStatus, setLastSyncedAt])

  const runPush = useCallback(async () => {
    try {
      await syncEngine.push()
    } catch {
      setSyncStatus('error')
    }
  }, [setSyncStatus])

  useEffect(() => {
    if (navigator.onLine) runSync()

    const onOnline = () => runSync()
    const onFocus = () => { if (navigator.onLine) runSync() }

    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onFocus)

    const interval = setInterval(() => {
      if (navigator.onLine) runPush()
    }, 30_000)

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('focus', onFocus)
      clearInterval(interval)
    }
  }, [runSync, runPush])

  return <>{children}</>
}
