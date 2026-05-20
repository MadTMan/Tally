'use client'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { TransactionForm } from './TransactionForm'
import { useUser } from '@/hooks/useUser'

export function QuickAddFAB() {
  const [open, setOpen] = useState(false)
  const { user } = useUser()

  if (!user) return null

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 md:bottom-8 md:right-8 w-14 h-14 bg-black text-white rounded-full shadow-lg shadow-black/20 flex items-center justify-center z-30 hover:bg-stone-800 active:scale-95 transition-all"
        aria-label="Add transaction">
        <Plus size={24} strokeWidth={2.5} />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="h-[92dvh] rounded-t-3xl px-4 pb-8">
          <SheetHeader className="mb-2">
            <SheetTitle className="text-left">New transaction</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto h-full pb-4">
            <TransactionForm userId={user.id} currency={(user.user_metadata?.currency as string) ?? 'BDT'} onSuccess={() => setOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
