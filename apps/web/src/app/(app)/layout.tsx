import { SyncProvider } from '@/components/providers/SyncProvider'
import { Sidebar } from '@/components/layout/Sidebar'
import { BottomNav } from '@/components/layout/BottomNav'
import { Topbar } from '@/components/layout/Topbar'
import { OfflineBanner } from '@/components/layout/OfflineBanner'
import { QuickAddFAB } from '@/components/transactions/QuickAddFAB'
import { Toaster } from '@/components/ui/sonner'
import { SearchShell } from '@/components/search/SearchShell'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SyncProvider>
      <div className="app">
        <Sidebar />
        <div className="main">
          <Topbar />
          <OfflineBanner />
          {children}
          <QuickAddFAB />
        </div>
      </div>
      <BottomNav />
      <Toaster position="bottom-center" />
      <SearchShell />
    </SyncProvider>
  )
}
