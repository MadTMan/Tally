'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Wallet, PiggyBank, Users, MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { href: '/dashboard',  icon: Home,            label: 'Home' },
  { href: '/wallets',    icon: Wallet,          label: 'Wallets' },
  { href: '/budgets',    icon: PiggyBank,       label: 'Budgets' },
  { href: '/groups',     icon: Users,           label: 'Groups' },
  { href: '/settings',  icon: MoreHorizontal,  label: 'More' },
]

export function BottomNav() {
  const pathname = usePathname()
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-stone-200 flex md:hidden z-40">
      {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
        const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-xs transition-colors',
              active ? 'text-black font-medium' : 'text-stone-400 hover:text-stone-600'
            )}>
            <Icon size={20} strokeWidth={active ? 2.5 : 2} />
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
