import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { nanoid } from 'nanoid'
import type { Category, CategoryType, CategoryWithChildren } from '@/types'

export function useCategories(userId: string | null | undefined, type?: CategoryType) {
  return useLiveQuery<Category[]>(
    () => userId
      ? db.categories
          .where('user_id').equals(userId)
          .and(c => c.deleted_at === null && (type === undefined || c.type === type))
          .sortBy('order')
      : Promise.resolve([]),
    [userId, type]
  )
}

export function useCategoryTree(userId: string | null | undefined, type?: CategoryType): CategoryWithChildren[] | undefined {
  const flat = useCategories(userId, type)
  if (!flat) return undefined
  const parents = flat.filter(c => c.parent_id === null)
  return parents.map(p => ({
    ...p,
    children: flat.filter(c => c.parent_id === p.id),
  }))
}

export async function createCategory(
  data: Omit<Category, 'id' | 'client_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'version'>
): Promise<Category> {
  const now = new Date().toISOString()
  const record: Category = {
    ...data,
    id: crypto.randomUUID(),
    client_id: nanoid(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    version: 1,
  }
  await db.categories.add(record)
  await enqueue('categories', record.id, 'insert', record as unknown as Record<string, unknown>)
  return record
}

export async function updateCategory(id: string, changes: Partial<Category>) {
  const now = new Date().toISOString()
  await db.categories.update(id, { ...changes, updated_at: now })
  const full = await db.categories.get(id)
  if (full) await enqueue('categories', id, 'update', full as unknown as Record<string, unknown>)
}

export async function softDeleteCategory(id: string) {
  const now = new Date().toISOString()
  // Null out category_id on transactions that use this category
  const affected = await db.transactions.where('category_id').equals(id).toArray()
  for (const tx of affected) {
    if (!tx.deleted_at) {
      await db.transactions.update(tx.id, { category_id: null, updated_at: now })
      const full = await db.transactions.get(tx.id)
      if (full) await enqueue('transactions', tx.id, 'update', full as unknown as Record<string, unknown>)
    }
  }
  await db.categories.update(id, { deleted_at: now, updated_at: now })
  const full = await db.categories.get(id)
  if (full) await enqueue('categories', id, 'update', full as unknown as Record<string, unknown>)
}
