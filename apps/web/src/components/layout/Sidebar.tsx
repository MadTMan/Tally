'use client'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/useUser'
import { useWallets, useAccountBalances } from '@/hooks/useAccounts'
import { useShortcutOs } from '@/hooks/useShortcutOs'
import type { AccountType } from '@/types'

const Icon = ({ name, size = 14, stroke = 1.5 }: { name: string; size?: number; stroke?: number }) => {
  const s = {
    width: size, height: size, fill: 'none' as const,
    stroke: 'currentColor', strokeWidth: stroke,
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  }
  switch (name) {
    case 'home': return <svg {...s} viewBox="0 0 16 16"><path d="M2.5 7l5.5-4.5L13.5 7v6.5a.5.5 0 0 1-.5.5h-3v-4h-3v4H3a.5.5 0 0 1-.5-.5V7z" /></svg>
    case 'list': return <svg {...s} viewBox="0 0 16 16"><path d="M3 4h10M3 8h10M3 12h10" /></svg>
    case 'wallet': return <svg {...s} viewBox="0 0 16 16"><rect x="2" y="4" width="12" height="9" rx="1.5" /><path d="M2 7h12M11 10.5h.01" /></svg>
    case 'calendar': return <svg {...s} viewBox="0 0 16 16"><rect x="2.5" y="3.5" width="11" height="10" rx="1.5" /><path d="M5 2v3M11 2v3M2.5 6.5h11" /></svg>
    case 'target': return <svg {...s} viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" /><circle cx="8" cy="8" r="2.5" /><circle cx="8" cy="8" r=".5" fill="currentColor" /></svg>
    case 'handshake': return <svg {...s} viewBox="0 0 16 16"><path d="M2 8l3-3 2 1 2-2 2 1 3 3M5 8l2 2 2-2M2 10l3 3M14 10l-3 3" /></svg>
    case 'users': return <svg {...s} viewBox="0 0 16 16"><circle cx="6" cy="6" r="2.5" /><path d="M1.5 13c.5-2 2.4-3.2 4.5-3.2s4 1.2 4.5 3.2" /><circle cx="11" cy="5" r="2" /><path d="M14.5 11.5c-.3-1.5-1.7-2.5-3.5-2.5" /></svg>
    case 'tag': return <svg {...s} viewBox="0 0 16 16"><path d="M8 2.5H3.5a1 1 0 0 0-1 1V8L9 14.5a1 1 0 0 0 1.4 0L14 11a1 1 0 0 0 0-1.4L8 3z" /><circle cx="6" cy="6" r=".8" fill="currentColor" /></svg>
    case 'trending-up': return <svg {...s} viewBox="0 0 16 16"><path d="M2 13l4-4 3 3 5-6" /><path d="M10 6h4v4" /></svg>
    case 'settings': return <svg {...s} viewBox="0 0 16 16"><circle cx="8" cy="8" r="2" /><path d="M8 1.5v1.6M8 12.9v1.6M2.7 4.7l1.1.7M12.2 10.6l1.1.7M1.5 8h1.6M12.9 8h1.6M2.7 11.3l1.1-.7M12.2 5.4l1.1-.7" /></svg>
    case 'plus': return <svg {...s} viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>
    case 'search': return <svg {...s} viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L13.5 13.5" /></svg>
    case 'cloud-sync': return <svg {...s} viewBox="0 0 16 16"><path d="M11.5 11.5H4a2.5 2.5 0 0 1-.4-5 3.5 3.5 0 0 1 6.8-1 2.5 2.5 0 0 1 1.1 6z" /><path d="M7 9.5l1.5 1.5 1.5-1.5M8.5 11V8" /></svg>
    case 'bank': return <svg {...s} viewBox="0 0 16 16"><path d="M2 6.5L8 3l6 3.5M3 7v5M6 7v5M10 7v5M13 7v5M2 13.5h12" /></svg>
    case 'credit-card': return <svg {...s} viewBox="0 0 16 16"><rect x="2" y="4" width="12" height="9" rx="1.5" /><path d="M2 7h12" /></svg>
    case 'cash': return <svg {...s} viewBox="0 0 16 16"><rect x="2" y="4.5" width="12" height="7" rx="1" /><circle cx="8" cy="8" r="1.5" /></svg>
    case 'phone': return <svg {...s} viewBox="0 0 16 16"><rect x="4" y="2" width="8" height="12" rx="1.5" /><path d="M7 12h2" /></svg>
    case 'lock': return <svg {...s} viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5 7V5a3 3 0 0 1 6 0v2" /></svg>
    default: return null
  }
}

const NAV_ITEMS = [
  { href: '/dashboard',    icon: 'home',      label: 'Home' },
  { href: '/transactions', icon: 'list',      label: 'Transactions' },
  { href: '/wallets',      icon: 'wallet',    label: 'Accounts' },
  { href: '/calendar',     icon: 'calendar',  label: 'Calendar' },
  { href: '/budgets',      icon: 'target',      label: 'Budgets' },
  { href: '/investments',  icon: 'trending-up', label: 'Investments' },
  { href: '/debts',        icon: 'handshake',   label: 'Debts' },
  { href: '/groups',       icon: 'users',     label: 'Groups' },
]

function acctIcon(type: AccountType | undefined): string {
  switch (type) {
    case 'cash': return 'cash'
    case 'bank': return 'bank'
    case 'mobile_money': return 'phone'
    case 'debit_card':
    case 'credit_card': return 'credit-card'
    case 'loan': return 'lock'
    default: return 'wallet'
  }
}

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useUser()
  const wallets = useWallets(user?.id)
  const balances = useAccountBalances(user?.id)
  const shortcutOs = useShortcutOs()

  const email = user?.email ?? ''
  const initial = email ? email[0].toUpperCase() : 'T'

  function openNew() {
    window.dispatchEvent(new CustomEvent('tally:open-new-txn'))
  }

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sb-brand">
        <Image src="/logo_Gpt.png" alt="Tally" width={56} height={28} priority style={{ height: 28, width: 'auto' }} />
        <span className="sb-brand-sub">— v1.0</span>
      </div>

      {/* Action items */}
      <div className="sb-section">
        <button className="sb-item" onClick={openNew} style={{ color: 'var(--ink)' }}>
          <span className="sb-item-icon"><Icon name="plus" size={14} /></span>
          <span style={{ fontWeight: 500 }}>New transaction</span>
          <span className="sb-item-kbd">N</span>
        </button>
        <button className="sb-item" style={{ color: 'var(--ink-2)', width: '100%', textAlign: 'left' }}
          onClick={() => window.dispatchEvent(new CustomEvent('tally:open-search'))}>
          <span className="sb-item-icon"><Icon name="search" size={14} /></span>
          <span>Search</span>
          <span className="sb-item-kbd">{shortcutOs === 'mac' ? '⌘K' : 'Ctrl+K'}</span>
        </button>
      </div>

      {/* Workspace nav */}
      <div className="sb-section">
        <div className="sb-section-head"><span>Workspace</span></div>
        {NAV_ITEMS.map(({ href, icon, label }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
          return (
            <Link key={href} href={href} className={`sb-item${active ? ' active' : ''}`}>
              <span className="sb-item-icon"><Icon name={icon} size={14} /></span>
              <span>{label}</span>
            </Link>
          )
        })}
      </div>

      {/* Wallets */}
      {(wallets ?? []).length > 0 && (
        <div className="sb-section sb-wallets">
          <div className="sb-section-head"><span>Wallets</span></div>
          {(wallets ?? []).map(w => {
            const bal = balances?.[w.id] ?? w.initial_balance
            return (
              <Link key={w.id} href="/wallets" className="sb-item">
                <span className="sb-item-icon"><Icon name={acctIcon(w.type)} size={14} /></span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{w.name}</span>
                <span className="sb-item-count">{bal.toLocaleString()}</span>
              </Link>
            )
          })}
        </div>
      )}

      {/* More */}
      <div className="sb-section">
        <div className="sb-section-head"><span>More</span></div>
        <Link href="/categories" className={`sb-item${pathname === '/categories' || pathname.startsWith('/categories/') ? ' active' : ''}`}>
          <span className="sb-item-icon"><Icon name="tag" size={14} /></span>
          <span>Categories</span>
        </Link>
        <Link href="/settings" className={`sb-item${pathname === '/settings' ? ' active' : ''}`}>
          <span className="sb-item-icon"><Icon name="settings" size={14} /></span>
          <span>Settings</span>
        </Link>
      </div>

      {/* Footer */}
      <div className="sb-footer">
        <div className="sb-avatar">{initial}</div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</span>
        </div>
        <button
          onClick={handleLogout}
          title="Sign out"
          style={{ color: 'var(--muted)', display: 'flex', alignItems: 'center' }}>
          <Icon name="cloud-sync" size={13} />
        </button>
      </div>
    </aside>
  )
}
