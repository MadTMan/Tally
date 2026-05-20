'use client'
import { usePathname } from 'next/navigation'

const ChevronRight = () => (
  <svg width={11} height={11} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--muted-2)' }}>
    <path d="M6 3.5L10.5 8 6 12.5" />
  </svg>
)

const SearchIcon = () => (
  <svg width={12} height={12} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--muted-2)', flexShrink: 0 }}>
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L13.5 13.5" />
  </svg>
)

const PlusIcon = () => (
  <svg width={13} height={13} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 3v10M3 8h10" />
  </svg>
)

const CRUMBS: Record<string, string> = {
  '/dashboard':    'Dashboard',
  '/transactions': 'Transactions',
  '/wallets':      'Accounts',
  '/calendar':     'Calendar',
  '/budgets':      'Budgets',
  '/debts':        'Debts',
  '/groups':       'Groups',
  '/settings':     'Settings',
}

export function Topbar() {
  const pathname = usePathname()
  const label = Object.entries(CRUMBS).find(
    ([k]) => pathname === k || (k !== '/dashboard' && pathname.startsWith(k))
  )?.[1] ?? ''

  function openNew() {
    window.dispatchEvent(new CustomEvent('tally:open-new-txn'))
  }

  return (
    <div className="topbar">
      <div className="topbar-left">
        <span className="crumb">Tally</span>
        <ChevronRight />
        <span className="crumb-now">{label}</span>
      </div>
      <div className="topbar-right">
        <div className="search">
          <SearchIcon />
          <span style={{ flex: 1, fontSize: 12.5, color: 'var(--muted)' }}>Search transactions…</span>
          <span className="search-kbd">⌘K</span>
        </div>
        <button className="btn btn-primary" onClick={openNew} style={{ gap: 5 }}>
          <PlusIcon />
          New
          <span className="kbd">⌘N</span>
        </button>
      </div>
    </div>
  )
}
