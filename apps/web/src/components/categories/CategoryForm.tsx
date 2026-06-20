'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import { createCategory, updateCategory } from '@/hooks/useCategories'
import { useCategories } from '@/hooks/useCategories'
import { db } from '@/lib/db'
import { toast } from 'sonner'
import type { Category, CategoryType } from '@/types'

interface Props {
  userId: string
  category?: Category
  onClose: () => void
  onCreated?: (categoryId: string) => void
}

const COLORS = ['#6b6b68', '#0a7c3f', '#b5451b', '#1a56db', '#7e3af2', '#c27803']

const EMOJI_LIST = [
  // Money & Finance
  '💰', '💵', '💴', '💳', '🏦', '💹', '📈', '📉', '🪙', '💸',
  // Food & Drink
  '🍕', '🍔', '🍜', '☕', '🍱', '🛒', '🥗', '🍷', '🍺', '🧃', '🍎', '🍣',
  // Transport
  '🚗', '✈️', '🚂', '🚌', '🚕', '🚲', '⛽', '🚁', '⛵',
  // Home
  '🏠', '🛋️', '💡', '🔧', '🧹', '🪴', '🛁', '🔑',
  // Health & Fitness
  '💊', '🏥', '🏋️', '🧘', '💪', '🩺',
  // Entertainment
  '🎮', '🎬', '🎵', '📺', '🎭', '🎨', '🎲',
  // Education
  '📚', '🎓', '📝', '💻', '📖',
  // Shopping & Style
  '👗', '👟', '💍', '🛍️', '🧴', '👔',
  // Travel
  '🌍', '🏖️', '🏕️', '🗺️', '🗼',
  // Utilities
  '💧', '⚡', '🔥', '📱', '🌐',
  // Other
  '📌', '🔖', '⭐', '🎁', '❤️', '🐾', '👶', '🎯', '🏆', '🌱',
  // People
  '🧒', '👦', '👧', '🧑', '👩', '🧓',
  // Nature & weather
  '🌧️', '⛅', '🌈', '🌊', '🌿', '🍀', '🌺', '🌸', '🌻',
  // Animals
  '🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯',
  // Food extras
  '🍩', '🍪', '🍦', '🧁', '🎂', '🥪', '🌮', '🍰',
  // Objects
  '🎒', '👝', '👛', '💼', '🧳', '🔓', '📷', '🎸', '🥁',
  // Symbols
  '✅', '❌', '⚠️', '💯', '🔔', '📣', '🏷️', '🎫',
  // Activities
  '⚽', '🏀', '🎾', '🏊', '🚴', '🧗', '🏄', '🤸', '🎿',
]

export function CategoryForm({ userId, category, onClose, onCreated }: Props) {
  const [catType, setCatType] = useState<CategoryType>(category?.type ?? 'expense')
  const allCategories = useCategories(userId, catType)
  const parents = allCategories?.filter(c => c.parent_id === null && c.id !== category?.id)

  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState(category?.icon ?? '📌')
  const [color, setColor] = useState(category?.color ?? COLORS[0])
  const [parentId, setParentId] = useState<string | null>(category?.parent_id ?? null)
  const [saving, setSaving] = useState(false)
  const [showPicker, setShowPicker] = useState(false)

  function handleTypeChange(t: CategoryType) {
    setCatType(t)
    setParentId(null)
  }

  async function handleSave() {
    if (!name.trim()) return
    setSaving(true)
    if (category) {
      await updateCategory(category.id, { name: name.trim(), icon, color, type: catType, parent_id: parentId })
      toast('Category updated')
    } else {
      const count = await db.categories.where('user_id').equals(userId).count()
      const newCat = await createCategory({ user_id: userId, name: name.trim(), icon, color, type: catType, parent_id: parentId, order: count })
      toast('Category created')
      onCreated?.(newCat.id)
    }
    setSaving(false)
    onClose()
  }

  return (
    <div className="cmd-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="cmd">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px 0' }}>
          <span style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 500 }}>
            {category ? 'Edit category' : 'New category'}
          </span>
          <button onClick={onClose} style={{ color: 'var(--muted)', display: 'flex', alignItems: 'center' }}>
            <X size={14} />
          </button>
        </div>

        {/* Icon picker row */}
        <div className="cmd-row">
          <span className="cmd-row-label">Icon</span>
          <div className="cmd-row-val" style={{ alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setShowPicker(p => !p)}
              title="Click to change emoji"
              style={{
                width: 40, height: 40,
                display: 'grid', placeItems: 'center',
                fontSize: 22,
                borderRadius: 8,
                border: `1px solid ${showPicker ? 'var(--ink)' : 'var(--line)'}`,
                background: showPicker ? 'var(--hover)' : 'var(--surface)',
                cursor: 'pointer',
                transition: 'all var(--t-fast)',
                flexShrink: 0,
              }}>
              {icon}
            </button>
            <span style={{ fontSize: 11, color: 'var(--muted)' }}>
              {showPicker ? 'Pick an emoji below' : 'Click to change'}
            </span>
          </div>
        </div>

        {/* Emoji grid */}
        {showPicker && (
          <div style={{
            padding: '8px 22px 12px',
            borderTop: '1px solid var(--line)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 3,
            maxHeight: 160,
            overflowY: 'auto',
          }}>
            {EMOJI_LIST.map(e => (
              <button
                key={e}
                type="button"
                onClick={() => { setIcon(e); setShowPicker(false) }}
                style={{
                  width: 34, height: 34,
                  display: 'grid', placeItems: 'center',
                  fontSize: 18,
                  borderRadius: 6,
                  border: '1px solid transparent',
                  background: icon === e ? 'var(--hover)' : 'transparent',
                  cursor: 'pointer',
                  transition: 'background var(--t-fast)',
                }}>
                {e}
              </button>
            ))}
          </div>
        )}

        {/* Type */}
        <div className="cmd-row">
          <span className="cmd-row-label">Type</span>
          <div className="cmd-row-val">
            <button type="button" onClick={() => handleTypeChange('expense')} className={`chip${catType === 'expense' ? ' on' : ''}`}>Expense</button>
            <button type="button" onClick={() => handleTypeChange('income')} className={`chip${catType === 'income' ? ' on' : ''}`}>Income</button>
          </div>
        </div>

        {/* Name */}
        <div className="cmd-row">
          <span className="cmd-row-label">Name</span>
          <div className="cmd-row-val" style={{ flex: 1 }}>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Groceries"
              className="input"
              autoFocus
              style={{ flex: 1 }}
            />
          </div>
        </div>

        {/* Parent category */}
        <div className="cmd-row">
          <span className="cmd-row-label">Parent</span>
          <div className="cmd-row-val" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setParentId(null)}
              className={`chip${parentId === null ? ' on' : ''}`}>
              None (top-level)
            </button>
            {parents?.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setParentId(p.id)}
                className={`chip${parentId === p.id ? ' on' : ''}`}>
                {p.icon} {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="cmd-foot">
          <div />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={onClose} className="btn btn-ghost" style={{ fontSize: 12.5 }}>Cancel</button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!name.trim() || saving}
              className="btn btn-primary"
              style={{ fontSize: 12.5 }}>
              {saving ? 'Saving…' : category ? 'Update' : 'Create'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
