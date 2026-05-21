'use client'
import { useState } from 'react'
import { useCategoryTree } from '@/hooks/useCategories'
import type { CategoryType, CategoryWithChildren } from '@/types'
import { ChevronLeft } from 'lucide-react'

interface Props {
  userId: string
  value: string | null
  onChange: (categoryId: string | null) => void
  type?: CategoryType
}

export function CategoryPicker({ userId, value, onChange, type }: Props) {
  const tree = useCategoryTree(userId, type)
  const [selectedParent, setSelectedParent] = useState<CategoryWithChildren | null>(null)

  if (!tree) {
    return <div style={{ height: 32, background: 'var(--line)', borderRadius: 'var(--r-md)', animation: 'pulse 1.5s ease-in-out infinite', width: 120 }} />
  }

  if (!selectedParent) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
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
            className={`chip${value === cat.id ? ' on' : ''}`}>
            <span>{cat.icon}</span>
            <span>{cat.name}</span>
          </button>
        ))}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
      <button
        type="button"
        onClick={() => setSelectedParent(null)}
        style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--muted)', background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>
        <ChevronLeft size={12} />
        {selectedParent.name}
      </button>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button
          type="button"
          onClick={() => { onChange(selectedParent.id); setSelectedParent(null) }}
          className={`chip${value === selectedParent.id ? ' on' : ''}`}>
          <span>{selectedParent.icon}</span>
          <span>Just {selectedParent.name}</span>
        </button>
        {selectedParent.children.map(sub => (
          <button
            key={sub.id}
            type="button"
            onClick={() => { onChange(sub.id); setSelectedParent(null) }}
            className={`chip${value === sub.id ? ' on' : ''}`}>
            <span>{sub.icon}</span>
            <span>{sub.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
