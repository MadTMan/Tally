'use client'
import { useEffect } from 'react'
import { useAppStore } from '@/lib/store'

export function useShortcutOs() {
  const shortcutOs = useAppStore(s => s.shortcutOs)
  const setShortcutOs = useAppStore(s => s.setShortcutOs)

  useEffect(() => {
    const saved = localStorage.getItem('tally_shortcut_os') as 'mac' | 'windows' | null
    if (saved) setShortcutOs(saved)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return shortcutOs
}
