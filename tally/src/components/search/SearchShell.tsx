'use client'
import { useState, useEffect } from 'react'
import { GlobalSearch } from './GlobalSearch'

export function SearchShell() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    function onOpen() { setOpen(true) }
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('tally:open-search', onOpen)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('tally:open-search', onOpen)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  return <GlobalSearch open={open} onClose={() => setOpen(false)} />
}
