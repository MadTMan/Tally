import { format, parse } from 'date-fns'

export function formatTime(time: string | null | undefined, fmt: '12h' | '24h'): string {
  if (!time) return ''
  try {
    const parsed = parse(time, 'HH:mm', new Date())
    return format(parsed, fmt === '12h' ? 'h:mm a' : 'HH:mm')
  } catch {
    return time
  }
}
