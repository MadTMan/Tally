import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { Colors, Fonts, Shadow } from '../../theme'
import { ChevronLeftIcon } from '../../components/icons/ChevronLeftIcon'
import { useStore } from '../../store'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, line: LINE, divider: DIV } = Colors

export default function GroupDetailScreen() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { groups } = useStore()
  const group = groups.find(g => g.id === id)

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
                    <Text style={s.name}>{m.name}</Text>
                  </View>
                ))}
              </View>
            </View>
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
  placeholder:  { fontSize: 14, color: MUTED, fontFamily: Fonts.sans, textAlign: 'center', marginTop: 60 },
})
