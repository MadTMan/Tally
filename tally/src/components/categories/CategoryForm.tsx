'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import { createCategory, updateCategory } from '@/hooks/useCategories'
import { useCategories } from '@/hooks/useCategories'
import { toast } from 'sonner'
import type { Category } from '@/types'

interface Props {
  userId: string
  category?: Category
  onClose: () => void
}

const COLORS = ['#6b6b68', '#0a7c3f', '#b5451b', '#1a56db', '#7e3af2', '#c27803']

export function CategoryForm({ userId, category, onClose }: Props) {
  const allCategories = useCategories(userId)
  const parents = allCategories?.filter(c => c.parent_id === null && c.id !== category?.id)

  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState(category?.icon ?? '📌')
  const [color, setColor] = useState(category?.color ?? COLORS[0])
  const [parentId, setParentId] = useState<string | null>(category?.parent_id ?? null)
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!name.trim()) return
    setSaving(true)
    if (category) {
      await updateCategory(category.id, { name: name.trim(), icon, color, parent_id: parentId })
      toast('Category updated')
    } else {
      await createCategory({ user_id: userId, name: name.trim(), icon, color, parent_id: parentId, order: Date.now() })
      toast('Category created')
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

        {/* Icon + name row */}
        <div className="cmd-row">
          <span className="cmd-row-label">Icon</span>
          <div className="cmd-row-val">
            <input
              type="text"
              value={icon}
              onChange={e => setIcon(e.target.value.trim().slice(0, 2) || '📌')}
              className="input"
              style={{ width: 48, textAlign: 'center', fontSize: 18 }}
            />
          </div>
        </div>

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
