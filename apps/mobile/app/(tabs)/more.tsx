import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Colors, Fonts, Shadow } from '../../theme'
import { MountainIcon } from '../../components/icons/MountainIcon'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, line: LINE, divider: DIV } = Colors

const SECTIONS = [
  {
    title: 'FINANCE',
    items: [
      { emoji: '🤝', label: 'Debts',       sub: '2 people · ৳12,400 owed to you', route: '/debts' },
      { emoji: '📈', label: 'Investments', sub: '৳203,550 total planned',         route: '/investments' },
      { emoji: '👥', label: 'Groups',      sub: '1 active group',                 route: '/groups' },
      { emoji: '📅', label: 'Calendar',    sub: 'View by day',                    route: '/calendar' },
    ],
  },
  {
    title: 'MANAGE',
    items: [
      { emoji: '🏷️', label: 'Categories', sub: 'Income & expense categories',  route: '/categories' },
      { emoji: '⚙️', label: 'Settings',   sub: 'Account, export, preferences', route: '/settings' },
    ],
  },
]

export default function MoreScreen() {
  const router = useRouter()
  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.title}>More</Text>
      </View>
      <ScrollView style={s.scroll}>
        {SECTIONS.map(sec => (
          <View key={sec.title} style={{ marginBottom: 24 }}>
            <Text style={s.sectionLabel}>{sec.title}</Text>
            <View style={s.cardOuter}>
              <View style={s.cardInner}>
                {sec.items.map((item, i) => (
                  <TouchableOpacity key={item.label} style={[s.row, i < sec.items.length - 1 && s.rowBorder]}
                    onPress={() => router.push(item.route as any)}>
                    <View style={s.iconWrap}><Text style={{ fontSize: 20 }}>{item.emoji}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.label}>{item.label}</Text>
                      <Text style={s.sub}>{item.sub}</Text>
                    </View>
                    <Text style={s.chevron}>›</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        ))}

        {/* Profile */}
        <View style={s.cardOuter}>
          <View style={s.cardInner}>
            <View style={s.profileRow}>
              <View style={s.avatar}><Text style={s.avatarTxt}>M</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Maverick</Text>
                <Text style={s.sub}>maverick.x000@gmail.com</Text>
              </View>
              <TouchableOpacity><Text style={s.signOut}>Sign out</Text></TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Mountain decoration */}
        <View style={s.mountainWrap}>
          <MountainIcon width={280} height={60} color="#D8D5CF" />
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: BG },
  header:       { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  title:        { fontSize: 32, fontFamily: Fonts.serif, color: TEXT },
  scroll:       { flex: 1, paddingHorizontal: 20 },
  sectionLabel: { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 10 },
  // Outer/inner split: outer carries shadow + border, inner carries overflow:hidden
  cardOuter:    { borderRadius: 16, marginBottom: 4,
                  borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner:    { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  rowBorder:    { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  iconWrap:     { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F0EDE8', alignItems: 'center', justifyContent: 'center' },
  label:        { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  sub:          { fontSize: 12, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  chevron:      { fontSize: 18, color: MUTED },
  profileRow:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  avatar:       { width: 40, height: 40, borderRadius: 20, backgroundColor: TEXT, alignItems: 'center', justifyContent: 'center' },
  avatarTxt:    { color: '#FFF', fontSize: 16, fontFamily: Fonts.sansBold },
  signOut:      { color: MUTED, fontSize: 13, fontFamily: Fonts.sans },
  mountainWrap: { alignItems: 'center', marginTop: 32, opacity: 0.8 },
})
