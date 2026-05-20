'use client'
import { useEffect, useState } from 'react'
import { WifiOff, RefreshCw } from 'lucide-react'
import { useAppStore } from '@/lib/store'

export function OfflineBanner() {
  const [offline, setOffline] = useState(false)
  const syncStatus = useAppStore(s => s.syncStatus)

  useEffect(() => {
    setOffline(!navigator.onLine)
    const goOnline = () => setOffline(false)
    const goOffline = () => setOffline(true)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  const bannerBase: React.CSSProperties = {
    fontSize: 12,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '6px 16px',
    fontWeight: 500,
    color: '#fff',
  }

  if (offline) {
    return (
      <div style={{ ...bannerBase, background: '#92400e' }}>
        <WifiOff size={11} />
        Offline — changes will sync when you reconnect
      </div>
    )
  }

  if (syncStatus === 'syncing') {
    return (
      <div style={{ ...bannerBase, background: 'var(--ink-2)' }}>
        <RefreshCw size={11} style={{ animation: 'spin 1s linear infinite' }} />
        Syncing…
      </div>
    )
  }

  if (syncStatus === 'error') {
    return (
      <div style={{ ...bannerBase, background: 'var(--neg)' }}>
        Sync failed — will retry automatically
      </div>
    )
  }

  return null
}
