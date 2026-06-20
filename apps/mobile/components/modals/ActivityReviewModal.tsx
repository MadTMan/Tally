import { useMemo } from 'react'
import { Modal, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Colors, Fonts, Shadow } from '../../theme'
import { useStore, DebtEventType } from '../../store'
import { fmtDate } from '../../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, line: LINE, divider: DIV } = Colors

const DEBT_EVENT_LABELS: Record<DebtEventType, (name: string) => string> = {
  lend: name => `Lent to ${name}`,
  borrow: name => `Borrowed from ${name}`,
  repayment_received: name => `Repayment from ${name}`,
  repayment_made: name => `Repayment to ${name}`,
  adjustment: name => `Balance adjustment with ${name}`,
}

interface ActivityItem {
  id: string
  tag: string
  label: string
  date: string
  sortKey: string
}

export function ActivityReviewModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { transactions, debtEvents, investments, debtCounterparties, categories } = useStore()

  const items = useMemo<ActivityItem[]>(() => {
    const catMap = Object.fromEntries(categories.map(c => [c.id, c]))
    const cpMap = Object.fromEntries(debtCounterparties.map(c => [c.id, c]))

    const txnItems: ActivityItem[] = transactions.map(t => ({
      id: `t-${t.id}`,
      tag: 'Transaction',
      label: t.note || catMap[t.categoryId ?? '']?.name || t.type,
      date: t.date,
      sortKey: t.date + t.time,
    }))

    const debtItems: ActivityItem[] = debtEvents.map(e => ({
      id: `d-${e.id}`,
      tag: 'Debt event',
      label: DEBT_EVENT_LABELS[e.type](cpMap[e.counterpartyId]?.name ?? 'Unknown'),
      date: e.date,
      sortKey: e.date,
    }))

    const invItems: ActivityItem[] = investments.map(i => ({
      id: `i-${i.id}`,
      tag: 'Investment',
      label: i.name,
      date: i.date,
      sortKey: i.date,
    }))

    return [...txnItems, ...debtItems, ...invItems]
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
      .slice(0, 200)
  }, [transactions, debtEvents, investments, debtCounterparties, categories])

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={s.safe}>
        <View style={s.header}>
          <Text style={s.title}>Activity Review</Text>
          <TouchableOpacity onPress={onClose}>
            <Text style={s.close}>Close</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={s.scroll}>
          <View style={s.cardOuter}>
            <View style={s.cardInner}>
              {items.map((item, i) => (
                <View key={item.id} style={[s.row, i < items.length - 1 && s.rowBorder]}>
                  <View style={s.tag}>
                    <Text style={s.tagTxt}>{item.tag}</Text>
                  </View>
                  <Text style={s.label} numberOfLines={1}>{item.label}</Text>
                  <Text style={s.date}>{fmtDate(item.date)}</Text>
                </View>
              ))}
            </View>
          </View>
          <Text style={s.footer}>{items.length} entries</Text>
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}

const s = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: BG },
  header:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  title:   { fontSize: 22, fontFamily: Fonts.serif, color: TEXT },
  close:   { fontSize: 14, color: MUTED, fontFamily: Fonts.sans },
  scroll:  { flex: 1, paddingHorizontal: 20 },
  cardOuter: { borderRadius: 16, marginBottom: 12,
               borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner: { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:     { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  tag:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: '#F0EDE8' },
  tagTxt:  { fontSize: 11, fontFamily: Fonts.sans, color: TEXT },
  label:   { flex: 1, fontSize: 13, fontFamily: Fonts.sansMedium, color: TEXT },
  date:    { fontSize: 11, color: MUTED, fontFamily: Fonts.sans },
  footer:  { textAlign: 'center', fontSize: 12, color: MUTED, fontFamily: Fonts.sans },
})
