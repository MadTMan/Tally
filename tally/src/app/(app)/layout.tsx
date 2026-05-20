import { SyncProvider } from '@/components/providers/SyncProvider'
import { BottomNav } from '@/components/layout/BottomNav'
import { OfflineBanner } from '@/components/layout/OfflineBanner'
import { QuickAddFAB } from '@/components/transactions/QuickAddFAB'
import { Toaster } from '@/components/ui/sonner'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SyncProvider>
      <OfflineBanner />
      <div className="min-h-screen bg-stone-50">
        <main className="pb-24 md:pb-6 max-w-2xl mx-auto px-4 pt-4">
          {children}
        </main>
        <BottomNav />
        <QuickAddFAB />
      </div>
      <Toaster position="bottom-center" />
    </SyncProvider>
  )
}
