import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { enqueue } from '@/lib/sync/queue'
import { nanoid } from 'nanoid'
import type { Category, CategoryWithChildren } from '@/types'

export function useCategories(userId: string | null | undefined) {
  return useLiveQuery<Category[]>(
    () => userId
      ? db.categories
          .where('user_id').equals(userId)
          .and(c => c.deleted_at === null)
          .sortBy('order')
      : Promise.resolve([]),
    [userId]
  )
}

export function useCategoryTree(userId: string | null | undefined): CategoryWithChildren[] | undefined {
  const flat = useCategories(userId)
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
    id: nanoid(),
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
