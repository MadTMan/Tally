import { useMemo, useState } from 'react'
import { Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Colors, Fonts, Shadow } from '../../theme'
import { SearchIcon } from '../../components/icons/SearchIcon'
import { PencilIcon } from '../../components/icons/PencilIcon'
import { TrashIcon } from '../../components/icons/TrashIcon'
import { AddTransactionSheet } from '../../components/AddTransactionSheet'
import { SearchModal } from '../../components/modals/SearchModal'
import { useStore, Transaction } from '../../store'
import { catBgColor, fmtTime } from '../../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE, divider: DIV } = Colors

const FILTERS = ['All', 'Expenses', 'Income', 'Transfers']

function fmtDate(iso: string) {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function TransactionsScreen() {
  const { transactions, categories, deleteTransaction } = useStore()
  const [filter,   setFilter]   = useState('All')
  const [showAdd,  setShowAdd]  = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)

  const catMap = Object.fromEntries(categories.map(c => [c.id, c]))

  const filtered = useMemo(() => {
    const sorted = [...transactions].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
    if (filter === 'All') return sorted
    if (filter === 'Expenses')  return sorted.filter(t => t.type === 'expense')
    if (filter === 'Income')    return sorted.filter(t => t.type === 'income')
    if (filter === 'Transfers') return sorted.filter(t => t.type === 'transfer')
    return sorted
  }, [transactions, filter])

  const groups = useMemo(() => {
    const map: Record<string, Transaction[]> = {}
    for (const t of filtered) {
      if (!map[t.date]) map[t.date] = []
      map[t.date].push(t)
    }
    return Object.entries(map)
  }, [filtered])

  function groupTotal(txns: Transaction[]) {
    return txns.reduce((s, t) => s + (t.type === 'expense' ? -t.amount : t.type === 'income' ? t.amount : 0), 0)
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.title}>Transactions</Text>
        <View style={s.headerRight}>
          <TouchableOpacity style={s.iconBtn} onPress={() => setSearchOpen(true)}><SearchIcon size={20} color={MUTED} /></TouchableOpacity>
          <TouchableOpacity style={s.fab} onPress={() => setShowAdd(true)}>
            <Text style={s.fabIcon}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterRow}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {FILTERS.map(f => (
          <TouchableOpacity key={f} style={[s.chip, filter === f && s.chipActive]} onPress={() => setFilter(f)}>
            <Text style={[s.chipTxt, filter === f && s.chipTxtActive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView style={s.scroll}>
        {groups.map(([date, txns]) => {
          const total = groupTotal(txns)
          return (
            <View key={date}>
              <View style={s.dateRow}>
                <Text style={s.dateLabel}>{fmtDate(date).toUpperCase()}</Text>
                <Text style={[s.dateTotal, { color: total >= 0 ? GREEN : RED }]}>
                  {total >= 0 ? '+' : '-'}৳{Math.abs(total).toLocaleString()}
                </Text>
              </View>
              {/* Outer/inner split for shadow + overflow:hidden */}
              <View style={s.cardOuter}>
                <View style={s.cardInner}>
                  {txns.map((t, i) => {
                    const cat = t.categoryId ? catMap[t.categoryId] : null
                    return (
                      <View key={t.id} style={[s.row, i < txns.length - 1 && s.rowBorder]}>
                        <View style={s.dateCol}>
                          <Text style={s.dateColDate}>{fmtDate(t.date)}</Text>
                          <Text style={s.dateColTime}>{fmtTime(t.time)}</Text>
                        </View>
                        <View style={[s.icon, { backgroundColor: catBgColor(cat) }]}>
                          <Text style={{ fontSize: 18 }}>{cat?.icon ?? (t.type === 'income' ? '💰' : '💸')}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={s.name} numberOfLines={1}>{t.note || cat?.name || t.type}</Text>
                          <Text style={s.meta}>{cat?.name ?? t.type}</Text>
                        </View>
                        <Text style={[s.amount, { color: t.type === 'expense' ? RED : GREEN }]}>
                          {t.type === 'expense' ? '-' : '+'}৳{t.amount.toLocaleString()}
                        </Text>
                        <View style={s.actions}>
                          <TouchableOpacity style={s.actionBtn}>
                            <PencilIcon size={13} color={MUTED} />
                          </TouchableOpacity>
                          <TouchableOpacity style={s.actionBtn} onPress={() => setDeleting(t.id)}>
                            <TrashIcon size={13} color={RED} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    )
                  })}
                </View>
              </View>
            </View>
          )
        })}
        {filtered.length === 0 && (
          <View style={s.empty}>
            <Text style={s.emptyTxt}>No transactions</Text>
          </View>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Delete confirmation */}
      {deleting && (
        <Modal transparent animationType="fade">
          <Pressable style={d.overlay} onPress={() => setDeleting(null)}>
            <View style={d.dialog}>
              <Text style={d.title}>Delete transaction?</Text>
              <Text style={d.body}>This will permanently remove the transaction. This action cannot be undone.</Text>
              <View style={d.footer}>
                <TouchableOpacity style={d.cancelBtn} onPress={() => setDeleting(null)}>
                  <Text style={d.cancelTxt}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={d.deleteBtn} onPress={() => { deleteTransaction(deleting); setDeleting(null) }}>
                  <Text style={d.deleteTxt}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Pressable>
        </Modal>
      )}

      <AddTransactionSheet visible={showAdd} onClose={() => setShowAdd(false)} />
      <SearchModal visible={searchOpen} onClose={() => setSearchOpen(false)} />
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: BG },
  header:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  title:         { fontSize: 32, fontFamily: Fonts.serif, color: TEXT },
  headerRight:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn:       { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  fab:           { width: 38, height: 38, borderRadius: 19, backgroundColor: TEXT, alignItems: 'center', justifyContent: 'center' },
  fabIcon:       { color: '#FFF', fontSize: 20, lineHeight: 22 },
  filterRow:     { maxHeight: 52, marginBottom: 8 },
  chip:          { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#E0DDD8', backgroundColor: CARD },
  chipActive:    { backgroundColor: TEXT, borderColor: TEXT },
  chipTxt:       { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  chipTxtActive: { color: '#FFF', fontFamily: Fonts.sansMedium },
  scroll:        { flex: 1, paddingHorizontal: 20 },
  dateRow:       { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, marginTop: 8 },
  dateLabel:     { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.4 },
  dateTotal:     { fontSize: 11, fontFamily: Fonts.sansMedium },
  // Outer/inner split for shadow + overflow:hidden
  cardOuter:     { borderRadius: 16, marginBottom: 4,
                   borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner:     { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:           { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 10, gap: 8 },
  rowBorder:     { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  dateCol:       { width: 64 },
  dateColDate:   { fontSize: 10, color: MUTED, fontFamily: Fonts.mono, lineHeight: 14 },
  dateColTime:   { fontSize: 10, color: '#BBBBBB', fontFamily: Fonts.mono, lineHeight: 14 },
  icon:          { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  name:          { fontSize: 13, fontFamily: Fonts.sansMedium, color: TEXT },
  meta:          { fontSize: 11, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  amount:        { fontSize: 13, fontFamily: Fonts.mono },
  actions:       { flexDirection: 'row', gap: 2 },
  actionBtn:     { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  empty:         { alignItems: 'center', paddingVertical: 60 },
  emptyTxt:      { color: MUTED, fontFamily: Fonts.sans, fontSize: 14 },
})

const d = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  dialog:     { backgroundColor: CARD, borderRadius: 16, padding: 24, width: 320, gap: 12 },
  title:      { fontSize: 16, fontFamily: Fonts.sansBold, color: TEXT },
  body:       { fontSize: 13, fontFamily: Fonts.sans, color: MUTED, lineHeight: 20 },
  footer:     { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn:  { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E0DDD8', alignItems: 'center' },
  cancelTxt:  { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  deleteBtn:  { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: RED, alignItems: 'center' },
  deleteTxt:  { fontSize: 14, fontFamily: Fonts.sansBold, color: '#FFF' },
})
