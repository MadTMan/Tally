import { useMemo, useState } from 'react'
import { Modal, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { Colors, Fonts, Shadow } from '../../theme'
import { useStore } from '../../store'
import { catBgColor, fmtDate, fmtTime } from '../../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE, divider: DIV } = Colors

export function SearchModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { transactions, categories } = useStore()
  const [query, setQuery] = useState('')

  const catMap = useMemo(() => Object.fromEntries(categories.map(c => [c.id, c])), [categories])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return [...transactions]
      .filter(t => {
        const cat = t.categoryId ? catMap[t.categoryId] : null
        return t.note.toLowerCase().includes(q)
          || (cat?.name.toLowerCase().includes(q) ?? false)
          || String(t.amount).includes(q)
      })
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
  }, [transactions, catMap, query])

  function handleClose() {
    setQuery('')
    onClose()
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <SafeAreaView style={s.safe}>
        <View style={s.header}>
          <TextInput
            style={s.input}
            value={query}
            onChangeText={setQuery}
            placeholder="Search transactions, categories, amounts…"
            placeholderTextColor={MUTED}
            autoFocus
          />
          <TouchableOpacity onPress={handleClose}>
            <Text style={s.close}>Close</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={s.scroll}>
          {query.trim() === '' && (
            <View style={s.empty}>
              <Text style={s.emptyTxt}>Type to search transactions, categories, or amounts</Text>
            </View>
          )}
          {query.trim() !== '' && results.length === 0 && (
            <View style={s.empty}>
              <Text style={s.emptyTxt}>No matches found</Text>
            </View>
          )}
          {results.length > 0 && (
            <View style={s.cardOuter}>
              <View style={s.cardInner}>
                {results.map((t, i) => {
                  const cat = t.categoryId ? catMap[t.categoryId] : null
                  return (
                    <View key={t.id} style={[s.row, i < results.length - 1 && s.rowBorder]}>
                      <View style={[s.icon, { backgroundColor: catBgColor(cat) }]}>
                        <Text style={{ fontSize: 18 }}>{cat?.icon ?? (t.type === 'income' ? '💰' : '💸')}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.name} numberOfLines={1}>{t.note || cat?.name || t.type}</Text>
                        <Text style={s.meta}>{cat?.name ?? t.type} · {fmtDate(t.date)} · {fmtTime(t.time)}</Text>
                      </View>
                      <Text style={[s.amount, { color: t.type === 'expense' ? RED : GREEN }]}>
                        {t.type === 'expense' ? '-' : '+'}৳{t.amount.toLocaleString()}
                      </Text>
                    </View>
                  )
                })}
              </View>
            </View>
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}

const s = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: BG },
  header:  { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  input:   { flex: 1, backgroundColor: CARD, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10,
             fontSize: 14, fontFamily: Fonts.sans, color: TEXT, borderWidth: StyleSheet.hairlineWidth, borderColor: LINE },
  close:   { fontSize: 14, color: MUTED, fontFamily: Fonts.sans },
  scroll:  { flex: 1, paddingHorizontal: 20 },
  cardOuter: { borderRadius: 16, marginBottom: 4,
               borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner: { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  icon:    { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  name:    { fontSize: 13, fontFamily: Fonts.sansMedium, color: TEXT },
  meta:    { fontSize: 11, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  amount:  { fontSize: 13, fontFamily: Fonts.mono },
  empty:   { alignItems: 'center', paddingVertical: 60 },
  emptyTxt: { color: MUTED, fontFamily: Fonts.sans, fontSize: 14, textAlign: 'center', paddingHorizontal: 20 },
})
