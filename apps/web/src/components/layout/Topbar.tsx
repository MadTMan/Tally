'use client'
import { useState } from 'react'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { ActivityReview } from '@/components/activity/ActivityReview'
import { useShortcutOs } from '@/hooks/useShortcutOs'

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

const ActivityIcon = () => (
  <svg width={13} height={13} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <polyline points="1 6 6 6 8 2 10 10 12 6 15 6" />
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
  const crumbEntry = Object.entries(CRUMBS).find(
    ([k]) => pathname === k || (k !== '/dashboard' && pathname.startsWith(k))
  )
  const label = crumbEntry?.[1] ?? ''
  const crumbPath = crumbEntry?.[0] ?? '/dashboard'

  const shortcutOs = useShortcutOs()
  const [activityOpen, setActivityOpen] = useState(false)

  function openNew() {
    window.dispatchEvent(new CustomEvent('tally:open-new-txn'))
  }

  return (
    <>
      <div className="topbar">
        <div className="topbar-left">
          <Link href="/dashboard" className="crumb" style={{ display: 'flex', alignItems: 'center' }}>
            <Image src="/logo_Gpt.png" alt="Tally" width={36} height={18} style={{ height: 16, width: 'auto' }} />
          </Link>
          <ChevronRight />
          <Link href={crumbPath} className="crumb-now">{label}</Link>
        </div>
        <div className="topbar-right">
          <div
            className="search"
            onClick={() => window.dispatchEvent(new CustomEvent('tally:open-search'))}
            style={{ cursor: 'pointer' }}>
            <SearchIcon />
            <span style={{ flex: 1, fontSize: 12.5, color: 'var(--muted)' }}>Search transactions…</span>
            <span className="search-kbd">{shortcutOs === 'mac' ? '⌘K' : 'Ctrl+K'}</span>
          </div>
          <button className="btn" onClick={() => setActivityOpen(true)} style={{ gap: 5 }} title="Activity Review">
            <ActivityIcon />
            Activity
          </button>
          <button className="btn btn-primary" onClick={openNew} style={{ gap: 5 }}>
            <PlusIcon />
            New
            <span className="kbd">N</span>
          </button>
        </div>
      </div>
      <ActivityReview open={activityOpen} onClose={() => setActivityOpen(false)} />
    </>
  )
}
