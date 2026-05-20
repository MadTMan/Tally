'use client'
import { useEffect } from 'react'
import { syncEngine } from '@/lib/sync/engine'

export function SyncProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (navigator.onLine) syncEngine.sync()

    const onOnline = () => syncEngine.sync()
    const onFocus = () => {
      if (navigator.onLine) syncEngine.sync()
    }

    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onFocus)

    const interval = setInterval(() => {
      if (navigator.onLine) syncEngine.push()
    }, 30_000)

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('focus', onFocus)
      clearInterval(interval)
    }
  }, [])

  return <>{children}</>
}
