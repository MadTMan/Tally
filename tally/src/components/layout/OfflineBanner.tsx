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

  if (offline) {
    return (
      <div className="fixed top-0 left-0 right-0 bg-amber-500 text-white text-xs text-center py-2 z-50 flex items-center justify-center gap-1.5 font-medium">
        <WifiOff size={12} />
        Offline — changes will sync when you reconnect
      </div>
    )
  }

  if (syncStatus === 'syncing') {
    return (
      <div className="fixed top-0 left-0 right-0 bg-stone-700 text-white text-xs text-center py-2 z-50 flex items-center justify-center gap-1.5 font-medium">
        <RefreshCw size={12} className="animate-spin" />
        Syncing…
      </div>
    )
  }

  if (syncStatus === 'error') {
    return (
      <div className="fixed top-0 left-0 right-0 bg-red-500 text-white text-xs text-center py-2 z-50 flex items-center justify-center gap-1.5 font-medium">
        Sync failed — will retry automatically
      </div>
    )
  }

  return null
}
