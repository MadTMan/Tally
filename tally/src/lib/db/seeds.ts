import { db } from './index'
import { enqueue } from '@/lib/sync/queue'
import type { Category } from '@/types'
import { nanoid } from 'nanoid'

const DEFAULT_CATEGORIES = [
  // Expense categories
  { name: 'Food & Drink', icon: '🍽️', color: '#f97316', type: 'expense' as const, order: 0 },
  { name: 'Transport',    icon: '🚗', color: '#3b82f6', type: 'expense' as const, order: 1 },
  { name: 'Bills',        icon: '📋', color: '#8b5cf6', type: 'expense' as const, order: 2 },
  { name: 'Rent',         icon: '🏠', color: '#06b6d4', type: 'expense' as const, order: 3 },
  { name: 'Shopping',     icon: '🛍️', color: '#ec4899', type: 'expense' as const, order: 4 },
  { name: 'Health',       icon: '💊', color: '#22c55e', type: 'expense' as const, order: 5 },
  { name: 'Entertainment',icon: '🎬', color: '#eab308', type: 'expense' as const, order: 6 },
  { name: 'Education',    icon: '📚', color: '#64748b', type: 'expense' as const, order: 7 },
  { name: 'Other',        icon: '📦', color: '#94a3b8', type: 'expense' as const, order: 8 },
  // Income categories
  { name: 'Salary',       icon: '💼', color: '#10b981', type: 'income' as const,  order: 9 },
  { name: 'Freelance',    icon: '💻', color: '#06b6d4', type: 'income' as const,  order: 10 },
  { name: 'Other Income', icon: '💰', color: '#84cc16', type: 'income' as const,  order: 11 },
] as const

export async function seedDefaultCategories(userId: string) {
  const existing = await db.categories
    .where('user_id').equals(userId)
    .and(c => c.deleted_at === null)
    .count()
  if (existing > 0) return

  const now = new Date().toISOString()
  const categories: Category[] = DEFAULT_CATEGORIES.map(c => ({
    ...c,
    id: crypto.randomUUID(),
    client_id: nanoid(),
    user_id: userId,
    parent_id: null,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }))

  await db.categories.bulkAdd(categories)
  for (const cat of categories) {
    await enqueue('categories', cat.id, 'insert', cat as unknown as Record<string, unknown>)
  }
}
