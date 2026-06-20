'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, ArrowLeftRight, Wallet, PiggyBank, Settings } from 'lucide-react'

const NAV_ITEMS = [
  { href: '/dashboard',    icon: LayoutDashboard, label: 'Home' },
  { href: '/transactions', icon: ArrowLeftRight,  label: 'Txns' },
  { href: '/wallets',      icon: Wallet,          label: 'Accounts' },
  { href: '/budgets',      icon: PiggyBank,       label: 'Budgets' },
  { href: '/settings',     icon: Settings,        label: 'More' },
]

export function BottomNav() {
  const pathname = usePathname()
  return (
    <nav className="bottom-nav">
      {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
        const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
        return (
          <Link key={href} href={href} className={`bottom-nav-item${active ? ' active' : ''}`} style={{ color: active ? '#0a0a0a' : '#6b6b68' }}>
            <Icon size={18} strokeWidth={active ? 2.5 : 2} />
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
