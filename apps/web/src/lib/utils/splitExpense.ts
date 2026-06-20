import type { SplitMethod } from '@/types'

interface Participant {
  userId: string
  share?: number
  exactAmount?: number
  percentage?: number
}

export function computeSplits(
  total: number,
  participants: Participant[],
  method: SplitMethod
): { userId: string; amount: number }[] {
  switch (method) {
    case 'equal': {
      const eq = total / participants.length
      return participants.map(p => ({
        userId: p.userId,
        amount: parseFloat(eq.toFixed(2)),
      }))
    }
    case 'exact':
      return participants.map(p => ({
        userId: p.userId,
        amount: p.exactAmount ?? 0,
      }))
    case 'percentage':
      return participants.map(p => ({
        userId: p.userId,
        amount: parseFloat(((p.percentage ?? 0) / 100 * total).toFixed(2)),
      }))
    case 'shares': {
      const totalShares = participants.reduce((s, p) => s + (p.share ?? 1), 0)
      return participants.map(p => ({
        userId: p.userId,
        amount: parseFloat(((p.share ?? 1) / totalShares * total).toFixed(2)),
      }))
    }
  }
}
