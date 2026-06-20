import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Colors, Fonts, Shadow } from '../../theme'
import { useStore } from '../../store'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE, divider: DIV } = Colors

function AccountRow({ emoji, name, type, balance }: { emoji: string; name: string; type: string; balance: number }) {
  const neg = balance < 0
  return (
    <View style={s.row}>
      <View style={s.iconWrap}><Text style={{ fontSize: 20 }}>{emoji}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={s.accName}>{name}</Text>
        <View style={s.typeTag}>
          <Text style={s.accType}>{type}</Text>
        </View>
      </View>
      <Text style={[s.balance, { color: neg ? RED : TEXT }]}>
        {neg ? `-৳${Math.abs(balance).toLocaleString()}` : `৳${balance.toLocaleString()}`}
      </Text>
    </View>
  )
}

export default function WalletsScreen() {
  const { accounts } = useStore()

  const assetAccounts = accounts.filter(a => a.balance >= 0)
  const liabAccounts  = accounts.filter(a => a.balance < 0)
  const totalAssets   = assetAccounts.reduce((sum, a) => sum + a.balance, 0)
  const totalLiab     = liabAccounts.reduce((sum, a) => sum + a.balance, 0)
  const netWorth      = totalAssets + totalLiab

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll}>

        {/* Hero */}
        <View style={s.hero}>
          <Text style={s.heroLabel}>NET WORTH</Text>
          <Text style={s.heroAmount}>৳{netWorth.toLocaleString()}</Text>
          <View style={{ flexDirection: 'row', gap: 16, marginTop: 6 }}>
            <Text style={[s.heroSub, { color: GREEN }]}>৳{totalAssets.toLocaleString()} assets</Text>
            {totalLiab < 0 && (
              <Text style={[s.heroSub, { color: RED }]}>{`-৳${Math.abs(totalLiab).toLocaleString()} debts`}</Text>
            )}
          </View>
        </View>

        {/* Accounts */}
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>Accounts</Text>
          <TouchableOpacity><Text style={s.addBtn}>+ Add account</Text></TouchableOpacity>
        </View>
        <View style={s.cardOuter}>
          <View style={s.cardInner}>
            {assetAccounts.map((a, i) => (
              <View key={a.id} style={i < assetAccounts.length - 1 ? s.rowBorder : undefined}>
                <AccountRow {...a} />
              </View>
            ))}
          </View>
        </View>
        <View style={s.totalRow}>
          <Text style={s.totalLabel}>Total assets</Text>
          <Text style={[s.totalValue, { color: GREEN }]}>৳{totalAssets.toLocaleString()}</Text>
        </View>

        {/* Liabilities */}
        {liabAccounts.length > 0 && (
          <>
            <View style={[s.sectionHeader, { marginTop: 24 }]}>
              <Text style={s.sectionTitle}>Liabilities</Text>
              <TouchableOpacity><Text style={s.addBtn}>+ Add liability</Text></TouchableOpacity>
            </View>
            <View style={s.cardOuter}>
              <View style={s.cardInner}>
                {liabAccounts.map((a, i) => (
                  <View key={a.id} style={i < liabAccounts.length - 1 ? s.rowBorder : undefined}>
                    <AccountRow {...a} />
                  </View>
                ))}
              </View>
            </View>
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Total liabilities</Text>
              <Text style={[s.totalValue, { color: RED }]}>{`-৳${Math.abs(totalLiab).toLocaleString()}`}</Text>
            </View>
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: BG },
  scroll:        { flex: 1, paddingHorizontal: 20 },
  hero:          { paddingTop: 28, paddingBottom: 24 },
  heroLabel:     { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.8, marginBottom: 6 },
  heroAmount:    { fontSize: 42, fontFamily: Fonts.mono, color: TEXT },
  heroSub:       { fontSize: 13, fontFamily: Fonts.sans },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle:  { fontSize: 16, fontFamily: Fonts.sansBold, color: TEXT },
  addBtn:        { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  // Outer/inner split: outer carries shadow + border, inner carries overflow:hidden
  cardOuter:     { borderRadius: 16, marginBottom: 4,
                   borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner:     { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:           { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  rowBorder:     { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  iconWrap:      { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F0EDE8', alignItems: 'center', justifyContent: 'center' },
  accName:       { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT, marginBottom: 3 },
  typeTag:       { alignSelf: 'flex-start', backgroundColor: '#F0EDE8', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  accType:       { fontSize: 11, color: MUTED, fontFamily: Fonts.sans },
  balance:       { fontSize: 15, fontFamily: Fonts.mono },
  totalRow:      { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 4 },
  totalLabel:    { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  totalValue:    { fontSize: 14, fontFamily: Fonts.mono },
})
