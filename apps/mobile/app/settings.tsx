import { useState } from 'react'
import { Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Colors, Fonts, Shadow } from '../theme'
import { ChevronLeftIcon } from '../components/icons/ChevronLeftIcon'
import { useStore } from '../store'
import { ActivityReviewModal } from '../components/modals/ActivityReviewModal'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, red: RED, line: LINE, divider: DIV } = Colors

const THEME_OPTIONS: { dark: boolean; label: string }[] = [
  { dark: false, label: 'Light' },
  { dark: true,  label: 'Dark' },
]

export default function SettingsScreen() {
  const router = useRouter()
  const { darkMode, toggleDarkMode, resetAllData } = useStore()
  const [activityOpen, setActivityOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  // Cosmetic only (Decision 1) — flips store.darkMode but no screen re-skins.
  function selectTheme(dark: boolean) {
    if (dark !== darkMode) toggleDarkMode()
  }

  function handleReset() {
    resetAllData()
    setConfirmReset(false)
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ChevronLeftIcon size={22} color={TEXT} />
        </TouchableOpacity>
        <Text style={s.title}>Settings</Text>
        <View style={s.backBtn} />
      </View>

      <ScrollView style={s.scroll}>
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

        <Text style={s.sectionLabel}>PREFERENCES</Text>
        <View style={s.cardOuter}>
          <View style={s.cardInner}>
            <View style={[s.row, s.rowBorder]}>
              <Text style={s.label}>Dark mode</Text>
              <View style={s.themeToggle}>
                {THEME_OPTIONS.map(opt => (
                  <TouchableOpacity
                    key={opt.label}
                    style={[s.themeChip, darkMode === opt.dark && s.themeChipActive]}
                    onPress={() => selectTheme(opt.dark)}
                  >
                    <Text style={[s.themeChipTxt, darkMode === opt.dark && s.themeChipTxtActive]}>{opt.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <TouchableOpacity style={s.row} onPress={() => setActivityOpen(true)}>
              <Text style={s.label}>Activity</Text>
              <Text style={s.chevron}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={s.sectionLabel}>DANGER ZONE</Text>
        <View style={s.cardOuter}>
          <View style={s.cardInner}>
            <TouchableOpacity style={s.row} onPress={() => setConfirmReset(true)}>
              <View>
                <Text style={[s.label, { color: RED }]}>Reset all data</Text>
                <Text style={s.sub}>Restore everything to seed data</Text>
              </View>
              <Text style={[s.chevron, { color: RED }]}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      <ActivityReviewModal visible={activityOpen} onClose={() => setActivityOpen(false)} />

      {confirmReset && (
        <Modal transparent animationType="fade">
          <Pressable style={d.overlay} onPress={() => setConfirmReset(false)}>
            <View style={d.dialog}>
              <Text style={d.title}>Reset all data?</Text>
              <Text style={d.body}>
                This restores transactions, categories, debts, and investments to
                their original seed values. This action cannot be undone.
              </Text>
              <View style={d.footer}>
                <TouchableOpacity style={d.cancelBtn} onPress={() => setConfirmReset(false)}>
                  <Text style={d.cancelTxt}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={d.deleteBtn} onPress={handleReset}>
                  <Text style={d.deleteTxt}>Reset</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Pressable>
        </Modal>
      )}
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: BG },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 20, paddingBottom: 16 },
  backBtn:      { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title:        { fontSize: 22, fontFamily: Fonts.serif, color: TEXT },
  scroll:       { flex: 1, paddingHorizontal: 20 },
  sectionLabel: { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 10, marginTop: 20 },
  cardOuter:    { borderRadius: 16, marginBottom: 4,
                  borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner:    { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 14 },
  rowBorder:    { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  label:        { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  sub:          { fontSize: 12, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  chevron:      { fontSize: 18, color: MUTED },
  profileRow:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  avatar:       { width: 40, height: 40, borderRadius: 20, backgroundColor: TEXT, alignItems: 'center', justifyContent: 'center' },
  avatarTxt:    { color: '#FFF', fontSize: 16, fontFamily: Fonts.sansBold },
  signOut:      { color: MUTED, fontSize: 13, fontFamily: Fonts.sans },
  themeToggle:  { flexDirection: 'row', gap: 6 },
  themeChip:        { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: '#E0DDD8', backgroundColor: BG },
  themeChipActive:  { backgroundColor: TEXT, borderColor: TEXT },
  themeChipTxt:     { fontSize: 12, color: MUTED, fontFamily: Fonts.sans },
  themeChipTxtActive: { color: '#FFF', fontFamily: Fonts.sansMedium },
})

const d = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  dialog:     { backgroundColor: CARD, borderRadius: 16, padding: 24, width: 320 },
  title:      { fontSize: 16, fontFamily: Fonts.sansBold, color: TEXT, marginBottom: 4 },
  body:       { fontSize: 13, fontFamily: Fonts.sans, color: MUTED, lineHeight: 20, marginBottom: 12 },
  footer:     { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn:  { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E0DDD8', alignItems: 'center' },
  cancelTxt:  { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  deleteBtn:  { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: RED, alignItems: 'center' },
  deleteTxt:  { fontSize: 14, fontFamily: Fonts.sansBold, color: '#FFF' },
})
