import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Colors, Fonts, Shadow } from '../../theme'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE } = Colors

const MONTHLY = [
  { emoji: '🍴', name: 'Food & Drink',   spent: 6660,  limit: 12000, rollover: true },
  { emoji: '📋', name: 'Bills',          spent: 31640, limit: 35000, rollover: false },
  { emoji: '🚗', name: 'Transport',      spent: 1540,  limit: 4500,  rollover: false },
  { emoji: '🎮', name: 'Entertainment',  spent: 3400,  limit: 3000,  rollover: false },
]

const TEMPORARY = [
  { emoji: '✈️', name: "Cox's Bazar Trip", spent: 18000, limit: 45000, rollover: false },
  { emoji: '🎁', name: 'Eid Gifts',        spent: 5200,  limit: 8000,  rollover: false },
]

function BudgetCard({ emoji, name, spent, limit, rollover }: typeof MONTHLY[0]) {
  const over = spent > limit
  const left = limit - spent
  const pct  = Math.min(spent / limit, 1)

  return (
    <View style={s.card}>
      <View style={s.cardRow}>
        <View style={s.cardLeft}>
          <View style={s.emojiBox}>
            <Text style={{ fontSize: 20 }}>{emoji}</Text>
          </View>
          <View style={{ marginLeft: 12 }}>
            <Text style={s.budgetName}>{name}</Text>
            {rollover && (
              <View style={s.badge}>
                <Text style={s.badgeTxt}>Rollover</Text>
              </View>
            )}
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[s.remaining, { color: over ? RED : GREEN }]}>
            {over ? `-৳${Math.abs(left).toLocaleString()}` : `৳${left.toLocaleString()}`}
          </Text>
          <Text style={s.remainingLabel}>{over ? 'over' : 'left'}</Text>
        </View>
      </View>
      <View style={s.barBg}>
        <View style={[s.barFill, { width: `${pct * 100}%` as any, backgroundColor: over ? RED : TEXT }]} />
      </View>
      <View style={s.barMeta}>
        <Text style={s.barMetaTxt}>৳{spent.toLocaleString()} spent</Text>
        <Text style={s.barMetaTxt}>of ৳{limit.toLocaleString()}</Text>
      </View>
    </View>
  )
}

export default function BudgetsScreen() {
  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <View>
          <Text style={s.subtitle}>JUNE · RESETS JUN 30</Text>
          <Text style={s.title}>Budgets</Text>
        </View>
        <TouchableOpacity style={s.fab}><Text style={s.fabIcon}>+</Text></TouchableOpacity>
      </View>

      <ScrollView style={s.scroll}>
        <Text style={s.sectionLabel}>MONTHLY</Text>
        {MONTHLY.map(b => <BudgetCard key={b.name} {...b} />)}

        <Text style={[s.sectionLabel, { marginTop: 24 }]}>TEMPORARY · TRIPS & ONE-OFFS</Text>
        {TEMPORARY.map(b => <BudgetCard key={b.name} {...b} />)}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: BG },
  header:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  subtitle:       { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 2 },
  title:          { fontSize: 32, fontFamily: Fonts.serif, color: TEXT },
  fab:            { width: 38, height: 38, borderRadius: 19, backgroundColor: TEXT, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  fabIcon:        { color: '#FFF', fontSize: 20, lineHeight: 22 },
  scroll:         { flex: 1, paddingHorizontal: 20 },
  sectionLabel:   { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 10 },
  card:           { backgroundColor: CARD, borderRadius: 16, padding: 16, marginBottom: 10,
                    borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  cardLeft:       { flexDirection: 'row', alignItems: 'center' },
  emojiBox:       { width: 40, height: 40, borderRadius: 8, backgroundColor: '#F0EDE8',
                    alignItems: 'center', justifyContent: 'center' },
  budgetName:     { fontSize: 15, fontFamily: Fonts.sansMedium, color: TEXT },
  badge:          { marginTop: 3, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#E0DDD8', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgeTxt:       { fontSize: 10, color: MUTED, fontFamily: Fonts.sans },
  remaining:      { fontSize: 20, fontFamily: Fonts.mono },
  remainingLabel: { fontSize: 11, color: MUTED, fontFamily: Fonts.sans },
  barBg:          { height: 5, backgroundColor: '#EEEbE6', borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  barFill:        { height: 5, borderRadius: 3 },
  barMeta:        { flexDirection: 'row', justifyContent: 'space-between' },
  barMetaTxt:     { fontSize: 12, color: MUTED, fontFamily: Fonts.sans },
})
