import { CategoryColors, CAT_COLOR_FALLBACK } from '../theme'
import type { Category } from '../store'

// ── Category icon background ──────────────────────────────────────────────────
export function catBgColor(cat: Category | null | undefined): string {
  if (!cat) return CAT_COLOR_FALLBACK
  return CategoryColors[cat.parentId ?? cat.id] ?? CAT_COLOR_FALLBACK
}

// ── Heat colours (daily spend intensity) ────────────────────────────────────────
export function heatColor(pct: number): string {
  if (pct === 0)   return '#E8E5E0'
  if (pct < 0.25)  return '#FBBF9A'
  if (pct < 0.5)   return '#F59460'
  if (pct < 0.75)  return '#E87040'
  return                  '#C44F20'
}

// ── Donut segment colours ─────────────────────────────────────────────────────
export const SEG_COLORS = ['#111111','#D97706','#059669','#7C3AED','#DC2626','#0891B2','#CA8A04','#6B7280']
export function segColor(i: number) { return SEG_COLORS[i % SEG_COLORS.length] }

// ── Amount / date / time formatting ─────────────────────────────────────────────
export function fmtAmt(n: number, neg = false) {
  return `${neg ? '-' : '+'}৳${n.toLocaleString()}`
}
export function fmtDate(iso: string) {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
export function fmtTime(t: string) {
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  return `${((h % 12) || 12)}:${String(m).padStart(2,'0')} ${ampm}`
}
export function today() { return new Date().toISOString().slice(0, 10) }
export function yesterday() { const d = new Date(); d.setDate(d.getDate()-1); return d.toISOString().slice(0,10) }
