'use client'
import { useState } from 'react'
import { useCategoryTree } from '@/hooks/useCategories'
import type { CategoryWithChildren } from '@/types'
import { cn } from '@/lib/utils'
import { ChevronLeft } from 'lucide-react'

interface Props {
  userId: string
  value: string | null
  onChange: (categoryId: string | null) => void
}

export function CategoryPicker({ userId, value, onChange }: Props) {
  const tree = useCategoryTree(userId)
  const [selectedParent, setSelectedParent] = useState<CategoryWithChildren | null>(null)

  if (!tree) return <div className="h-24 animate-pulse bg-stone-100 rounded-xl" />

  if (!selectedParent) {
    return (
      <div className="grid grid-cols-4 gap-2">
        {tree.map(cat => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              if (cat.children.length === 0) {
                onChange(cat.id)
              } else {
                setSelectedParent(cat)
              }
            }}
            className={cn(
              'p-2 rounded-xl border text-center text-xs transition-all',
              value === cat.id
                ? 'border-stone-900 bg-stone-900 text-white'
                : 'border-stone-200 hover:border-stone-400 bg-white'
            )}>
            <div className="text-lg mb-0.5">{cat.icon}</div>
            <div className="truncate">{cat.name}</div>
          </button>
        ))}
      </div>
    )
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setSelectedParent(null)}
        className="flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900 mb-3 transition-colors">
        <ChevronLeft size={14} />
        {selectedParent.name}
      </button>
      <div className="grid grid-cols-4 gap-2">
        {/* "Just [Parent]" always first */}
        <button
          type="button"
          onClick={() => { onChange(selectedParent.id); setSelectedParent(null) }}
          className={cn(
            'p-2 rounded-xl border text-center text-xs transition-all',
            value === selectedParent.id
              ? 'border-stone-900 bg-stone-900 text-white'
              : 'border-stone-200 hover:border-stone-400 bg-white'
          )}>
          <div className="text-lg mb-0.5">{selectedParent.icon}</div>
          <div className="truncate">Just {selectedParent.name.split(' ')[0]}</div>
        </button>
        {selectedParent.children.map(sub => (
          <button
            key={sub.id}
            type="button"
            onClick={() => { onChange(sub.id); setSelectedParent(null) }}
            className={cn(
              'p-2 rounded-xl border text-center text-xs transition-all',
              value === sub.id
                ? 'border-stone-900 bg-stone-900 text-white'
                : 'border-stone-200 hover:border-stone-400 bg-white'
            )}>
            <div className="text-lg mb-0.5">{sub.icon}</div>
            <div className="truncate">{sub.name}</div>
          </button>
        ))}
      </div>
    </div>
  )
}
