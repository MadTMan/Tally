import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { Colors, Fonts, Shadow } from '../../theme'
import { ChevronLeftIcon } from '../../components/icons/ChevronLeftIcon'
import { useStore } from '../../store'
import { catBgColor, fmtDate, fmtTime } from '../../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE, divider: DIV } = Colors

export default function GroupDetailScreen() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { groups, transactions, categories } = useStore()
  const group = groups.find(g => g.id === id)

  const catMap = Object.fromEntries(categories.map(c => [c.id, c]))
  const groupTxns = group
    ? [...transactions]
        .filter(t => t.groupId === group.id)
        .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
    : []

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ChevronLeftIcon size={22} color={TEXT} />
        </TouchableOpacity>
        <Text style={s.title}>{group?.name ?? 'Group'}</Text>
        <View style={s.backBtn} />
      </View>
      <ScrollView style={s.scroll}>
        {group ? (
          <>
            <Text style={s.sectionLabel}>MEMBERS</Text>
            <View style={s.cardOuter}>
              <View style={s.cardInner}>
                {group.members.map((m, i) => (
                  <View key={m.id} style={[s.row, i < group.members.length - 1 && s.rowBorder]}>
                    <Text style={[s.name, { flex: 1 }]}>{m.name}</Text>
                    <Text style={[s.memberAmount, { color: m.balance >= 0 ? GREEN : RED }]}>
                      {m.balance >= 0 ? '+' : '-'}৳{Math.abs(m.balance).toLocaleString()}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <Text style={[s.sectionLabel, { marginTop: 24 }]}>RECENT TRANSACTIONS</Text>
            {groupTxns.length > 0 ? (
              <View style={s.cardOuter}>
                <View style={s.cardInner}>
                  {groupTxns.map((t, i) => {
                    const cat = t.categoryId ? catMap[t.categoryId] : null
                    return (
                      <View key={t.id} style={[s.txnRow, i < groupTxns.length - 1 && s.rowBorder]}>
                        <View style={s.dateCol}>
                          <Text style={s.dateColDate}>{fmtDate(t.date)}</Text>
                          <Text style={s.dateColTime}>{fmtTime(t.time)}</Text>
                        </View>
                        <View style={[s.txnIcon, { backgroundColor: catBgColor(cat) }]}>
                          <Text style={{ fontSize: 18 }}>{cat?.icon ?? (t.type === 'income' ? '💰' : '💸')}</Text>
                        </View>
                        <View style={s.txnInfo}>
                          <Text style={s.txnTitle} numberOfLines={1}>{t.note || cat?.name || t.type}</Text>
                          <Text style={s.txnMeta}>{cat?.name ?? t.type}</Text>
                        </View>
                        <Text style={[s.txnAmount, { color: t.type === 'expense' ? RED : GREEN }]}>
                          {t.type === 'expense' ? '-' : '+'}৳{t.amount.toLocaleString()}
                        </Text>
                      </View>
                    )
                  })}
                </View>
              </View>
            ) : (
              <View style={s.empty}>
                <Text style={s.emptyTxt}>No transactions yet</Text>
              </View>
            )}
          </>
        ) : (
          <Text style={s.placeholder}>Group not found.</Text>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: BG },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 20, paddingBottom: 16 },
  backBtn:      { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title:        { fontSize: 22, fontFamily: Fonts.serif, color: TEXT },
  scroll:       { flex: 1, paddingHorizontal: 20 },
  sectionLabel: { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 10 },
  cardOuter:    { borderRadius: 16, marginBottom: 4,
                  borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner:    { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 },
  rowBorder:    { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  name:         { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  memberAmount: { fontSize: 13, fontFamily: Fonts.mono },
  txnRow:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 10, gap: 8 },
  dateCol:      { width: 64 },
  dateColDate:  { fontSize: 10, color: MUTED, fontFamily: Fonts.mono, lineHeight: 14 },
  dateColTime:  { fontSize: 10, color: '#BBBBBB', fontFamily: Fonts.mono, lineHeight: 14 },
  txnIcon:      { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  txnInfo:      { flex: 1 },
  txnTitle:     { fontSize: 13, fontFamily: Fonts.sansMedium, color: TEXT },
  txnMeta:      { fontSize: 11, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  txnAmount:    { fontSize: 13, fontFamily: Fonts.mono },
  empty:        { alignItems: 'center', paddingVertical: 40 },
  emptyTxt:     { color: MUTED, fontFamily: Fonts.sans, fontSize: 14 },
  placeholder:  { fontSize: 14, color: MUTED, fontFamily: Fonts.sans, textAlign: 'center', marginTop: 60 },
})
