import { useMemo, useState } from 'react'
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Colors, Fonts, Shadow } from '../theme'
import { ChevronLeftIcon } from '../components/icons/ChevronLeftIcon'
import { useStore } from '../store'
import { catBgColor, heatColor, fmtTime, today } from '../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE, divider: DIV } = Colors

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December']
const DOW = ['Su','Mo','Tu','We','Th','Fr','Sa']

export default function CalendarScreen() {
  const router = useRouter()
  const { transactions, categories } = useStore()
  const [view, setView] = useState({ year: 2026, month: 5 }) // June 2026 — matches seed data range
  const [selectedDay, setSelectedDay] = useState<number | null>(null)

  const catMap = Object.fromEntries(categories.map(c => [c.id, c]))
  const monthPrefix = `${view.year}-${String(view.month + 1).padStart(2, '0')}`
  const monthTxns = useMemo(() => transactions.filter(t => t.date.startsWith(monthPrefix)), [transactions, monthPrefix])

  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate()
  const firstDow = new Date(view.year, view.month, 1).getDay()

  const dailyExp: Record<number, number> = {}
  for (const t of monthTxns) {
    if (t.type !== 'expense') continue
    const day = parseInt(t.date.slice(8))
    dailyExp[day] = (dailyExp[day] ?? 0) + t.amount
  }
  const maxDay = Math.max(...Object.values(dailyExp), 1)

  const income   = monthTxns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const expenses = monthTxns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const netFlow  = income - expenses

  const todayIso  = today()
  const todayDay  = todayIso.startsWith(monthPrefix) ? parseInt(todayIso.slice(8)) : null

  function changeMonth(delta: number) {
    setSelectedDay(null)
    setView(v => {
      let m = v.month + delta
      let y = v.year
      if (m < 0)  { m = 11; y -= 1 }
      if (m > 11) { m = 0;  y += 1 }
      return { year: y, month: m }
    })
  }

  const dayTxns = useMemo(() => {
    if (selectedDay === null) return []
    const dateStr = `${monthPrefix}-${String(selectedDay).padStart(2, '0')}`
    return [...transactions].filter(t => t.date === dateStr).sort((a, b) => b.time.localeCompare(a.time))
  }, [selectedDay, transactions, monthPrefix])

  function selectedDateLabel() {
    if (selectedDay === null) return ''
    const d = new Date(view.year, view.month, selectedDay)
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ChevronLeftIcon size={22} color={TEXT} />
        </TouchableOpacity>
        <Text style={s.title}>Calendar</Text>
        <View style={s.backBtn} />
      </View>

      <ScrollView style={s.scroll}>
        <Text style={s.subtitle}>MONTHLY TRANSACTION VIEW</Text>

        <View style={s.monthNav}>
          <TouchableOpacity style={s.navBtn} onPress={() => changeMonth(-1)}>
            <Text style={s.navArrow}>‹</Text>
          </TouchableOpacity>
          <Text style={s.monthLabel}>{MONTH_NAMES[view.month]} {view.year}</Text>
          <TouchableOpacity style={s.navBtn} onPress={() => changeMonth(1)}>
            <Text style={s.navArrow}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={s.card}>
          <View style={s.grid}>
            {DOW.map(d => <Text key={d} style={s.gridHeader}>{d}</Text>)}
            {Array(firstDow).fill(null).map((_, i) => (
              <View key={`pad-${i}`} style={s.cell} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
              const exp = dailyExp[day] ?? 0
              const pct = exp / maxDay
              const isToday = day === todayDay
              const isSelected = day === selectedDay
              return (
                <TouchableOpacity key={day} style={s.cell}
                  onPress={() => setSelectedDay(isSelected ? null : day)}>
                  <View style={[s.dayBox, { backgroundColor: heatColor(pct) }, isSelected && s.dayBoxSelected]}>
                    <Text style={[s.dayNum, isToday && s.dayNumToday]}>{day}</Text>
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        {/* Selected day's transactions */}
        {selectedDay !== null && (
          <>
            <Text style={[s.sectionTitle, { marginTop: 20 }]}>{selectedDateLabel()}</Text>
            <View style={s.cardOuter}>
              <View style={s.cardInner}>
                {dayTxns.length === 0 && (
                  <View style={s.empty}><Text style={s.emptyTxt}>No transactions</Text></View>
                )}
                {dayTxns.map((t, i) => {
                  const cat = t.categoryId ? catMap[t.categoryId] : null
                  return (
                    <View key={t.id} style={[s.row, i < dayTxns.length - 1 && s.rowBorder]}>
                      <View style={[s.icon, { backgroundColor: catBgColor(cat) }]}>
                        <Text style={{ fontSize: 18 }}>{cat?.icon ?? (t.type === 'income' ? '💰' : '💸')}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.name} numberOfLines={1}>{t.note || cat?.name || t.type}</Text>
                        <Text style={s.meta}>{cat?.name ?? t.type} · {fmtTime(t.time)}</Text>
                      </View>
                      <Text style={[s.amount, { color: t.type === 'expense' ? RED : GREEN }]}>
                        {t.type === 'expense' ? '-' : '+'}৳{t.amount.toLocaleString()}
                      </Text>
                    </View>
                  )
                })}
              </View>
            </View>
          </>
        )}

        {/* Month stats */}
        <View style={[s.statCluster, { marginTop: 20 }]}>
          <View style={s.statRow}>
            <View style={s.statCell}>
              <Text style={s.statLabel}>INCOME</Text>
              <Text style={[s.statValue, { color: GREEN }]}>৳{income.toLocaleString()}</Text>
            </View>
            <View style={[s.statCell, s.cellBorderL]}>
              <Text style={s.statLabel}>EXPENSES</Text>
              <Text style={[s.statValue, { color: RED }]}>৳{expenses.toLocaleString()}</Text>
            </View>
          </View>
          <View style={[s.statRow, s.rowBorderT]}>
            <View style={s.statCell}>
              <Text style={s.statLabel}>NET FLOW</Text>
              <Text style={[s.statValue, { color: netFlow >= 0 ? GREEN : RED }]}>
                {netFlow >= 0 ? '+' : '-'}৳{Math.abs(netFlow).toLocaleString()}
              </Text>
            </View>
            <View style={[s.statCell, s.cellBorderL]}>
              <Text style={s.statLabel}>TRANSACTIONS</Text>
              <Text style={[s.statValue, { color: TEXT }]}>{monthTxns.length}</Text>
              <Text style={s.statSub}>entries</Text>
            </View>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: BG },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 20, paddingBottom: 16 },
  backBtn:     { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title:       { fontSize: 22, fontFamily: Fonts.serif, color: TEXT },
  scroll:      { flex: 1, paddingHorizontal: 20 },
  subtitle:    { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 12 },

  monthNav:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 12 },
  navBtn:      { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  navArrow:    { fontSize: 20, color: MUTED },
  monthLabel:  { fontSize: 16, fontFamily: Fonts.sansMedium, color: TEXT, minWidth: 140, textAlign: 'center' },

  card:        { backgroundColor: CARD, borderRadius: 16, padding: 12, marginBottom: 12,
                 borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  grid:        { flexDirection: 'row', flexWrap: 'wrap' },
  gridHeader:  { width: `${100/7}%` as any, textAlign: 'center', fontSize: 10, color: MUTED, fontFamily: Fonts.sansMedium, paddingBottom: 8 },
  cell:        { width: `${100/7}%` as any, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', padding: 2 },
  dayBox:      { width: '100%', height: '100%', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  dayBoxSelected: { borderWidth: 2, borderColor: TEXT },
  dayNum:      { fontSize: 12, color: TEXT, fontFamily: Fonts.sans, opacity: 0.75 },
  dayNumToday: { fontFamily: Fonts.sansBold, opacity: 1, textDecorationLine: 'underline' },

  sectionTitle: { fontSize: 16, fontFamily: Fonts.sansBold, color: TEXT, marginBottom: 12 },
  cardOuter:    { borderRadius: 16, marginBottom: 4,
                  borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner:    { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 12 },
  rowBorder:    { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  icon:         { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  name:         { fontSize: 13, fontFamily: Fonts.sansMedium, color: TEXT },
  meta:         { fontSize: 11, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  amount:       { fontSize: 13, fontFamily: Fonts.mono },
  empty:        { alignItems: 'center', paddingVertical: 30 },
  emptyTxt:     { color: MUTED, fontFamily: Fonts.sans, fontSize: 13 },

  statCluster:  { backgroundColor: CARD, borderRadius: 16,
                  borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  statRow:      { flexDirection: 'row' },
  rowBorderT:   { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
  statCell:     { flex: 1, padding: 14 },
  cellBorderL:  { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: LINE },
  statLabel:    { fontSize: 10, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 4 },
  statValue:    { fontSize: 18, fontFamily: Fonts.mono, marginBottom: 2 },
  statSub:      { fontSize: 11, color: MUTED, fontFamily: Fonts.sans },
})
