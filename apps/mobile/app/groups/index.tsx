import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Colors, Fonts, Shadow } from '../../theme'
import { ChevronLeftIcon } from '../../components/icons/ChevronLeftIcon'
import { useStore } from '../../store'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE, divider: DIV } = Colors

export default function GroupsScreen() {
  const router = useRouter()
  const { groups } = useStore()

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ChevronLeftIcon size={22} color={TEXT} />
        </TouchableOpacity>
        <Text style={s.title}>Groups</Text>
        <View style={s.backBtn} />
      </View>
      <ScrollView style={s.scroll}>
        <View style={s.cardOuter}>
          <View style={s.cardInner}>
            {groups.map((g, i) => (
              <TouchableOpacity key={g.id} style={[s.row, i < groups.length - 1 && s.rowBorder]}
                onPress={() => router.push(`/groups/${g.id}`)}>
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{g.name}</Text>
                  <Text style={s.sub}>{g.members.length} members · {g.purpose}</Text>
                </View>
                <Text style={[s.amount, { color: g.balance >= 0 ? GREEN : RED }]}>
                  {g.balance >= 0 ? '+' : '-'}৳{Math.abs(g.balance).toLocaleString()}
                </Text>
                <Text style={s.chevron}>›</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        {groups.length === 0 && (
          <View style={s.empty}>
            <Text style={s.emptyTxt}>No groups yet</Text>
          </View>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: BG },
  header:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 20, paddingBottom: 16 },
  backBtn:   { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title:     { fontSize: 22, fontFamily: Fonts.serif, color: TEXT },
  scroll:    { flex: 1, paddingHorizontal: 20 },
  cardOuter: { borderRadius: 16, marginBottom: 4,
               borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner: { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  name:      { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  sub:       { fontSize: 12, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  amount:    { fontSize: 13, fontFamily: Fonts.mono },
  chevron:   { fontSize: 18, color: MUTED },
  empty:     { alignItems: 'center', paddingVertical: 60 },
  emptyTxt:  { color: MUTED, fontFamily: Fonts.sans, fontSize: 14 },
})
