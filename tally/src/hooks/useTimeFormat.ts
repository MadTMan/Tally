'use client'
import { useEffect } from 'react'
import { useAppStore } from '@/lib/store'

export function useTimeFormat() {
  const timeFormat = useAppStore(s => s.timeFormat)
  const setTimeFormat = useAppStore(s => s.setTimeFormat)

  useEffect(() => {
    const saved = localStorage.getItem('tally_time_format') as '12h' | '24h' | null
    if (saved) setTimeFormat(saved)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function setAndSave(fmt: '12h' | '24h') {
    setTimeFormat(fmt)
    localStorage.setItem('tally_time_format', fmt)
  }

  return { timeFormat, setTimeFormat: setAndSave }
}
