import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import type { AuditLog } from '@/types'

export function useAuditLog(userId: string | null | undefined) {
  return useLiveQuery<AuditLog[]>(
    async () => {
      if (!userId) return []
      const all = await db.audit_log
        .where('user_id').equals(userId)
        .toArray()
      return all.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 200)
    },
    [userId]
  )
}
