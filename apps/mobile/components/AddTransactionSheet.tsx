import { useState, useMemo } from 'react'
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View, FlatList,
} from 'react-native'
import { Colors, Fonts } from '../theme'
import { useStore, TxType } from '../store'
import { evaluateMath } from '../lib/math'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, divider: DIV } = Colors

// ── Operator symbols → math chars ─────────────────────────────────────────────
const OP_MAP: Record<string, string> = { '−': '-', '×': '*', '÷': '/' }
const NUM_KEYS  = ['7','8','9','4','5','6','1','2','3','.','0','⌫']
const OP_KEYS   = ['+','−','×','÷']

// ── Date/Time picker modal ─────────────────────────────────────────────────────

function PickerModal({ visible, title, values, selected, onSelect, onClose }:
  { visible: boolean; title: string; values: string[]; selected: string; onSelect: (v: string) => void; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={p.overlay} onPress={onClose}>
        <View style={p.box}>
          <Text style={p.title}>{title}</Text>
          <FlatList
            data={values}
            keyExtractor={v => v}
            style={{ maxHeight: 260 }}
            renderItem={({ item }) => (
              <TouchableOpacity style={[p.item, item === selected && p.itemActive]}
                onPress={() => { onSelect(item); onClose() }}>
                <Text style={[p.itemTxt, item === selected && p.itemTxtActive]}>{item}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </Pressable>
    </Modal>
  )
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const DAYS   = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'))
const YEARS  = ['2024','2025','2026','2027']
const HOURS  = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
const MINS   = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

// ── Main sheet ─────────────────────────────────────────────────────────────────

interface Props { visible: boolean; onClose: () => void }

export function AddTransactionSheet({ visible, onClose }: Props) {
  const { accounts, categories, groups, addTransaction } = useStore()

  const [type, setType]         = useState<TxType>('expense')
  const [expr, setExpr]         = useState('')
  const [parentCatId, setParentCatId] = useState<string | null>(null)
  const [catId, setCatId]       = useState<string | null>(null)
  const [groupId, setGroupId]   = useState<string | null>(null)
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? '')
  const [toAccountId, setToAccountId] = useState<string | null>(null)
  const [note, setNote]         = useState('')
  const [dateDay, setDateDay]   = useState('05')
  const [dateMon, setDateMon]   = useState('Jun')
  const [dateYear, setDateYear] = useState('2026')
  const [timeHour, setTimeHour] = useState('09')
  const [timeMin, setTimeMin]   = useState('00')
  const [timeAmPm, setTimeAmPm] = useState('AM')
  const [picker, setPicker]     = useState<string | null>(null)

  const display = expr === '' ? '0' : expr

  const parentCats = useMemo(() =>
    categories.filter(c => c.parentId === null && (type === 'transfer' ? false : c.type === (type === 'income' ? 'income' : 'expense'))),
    [categories, type])

  const childCats = useMemo(() =>
    parentCatId ? categories.filter(c => c.parentId === parentCatId) : [],
    [categories, parentCatId])

  function pressNum(k: string) {
    setExpr(prev => k === '⌫' ? prev.slice(0, -1) : prev + k)
  }
  function pressOp(op: string) {
    setExpr(prev => prev + (OP_MAP[op] ?? op))
  }

  function handleSave() {
    const evaluated = evaluateMath(expr.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-'))
    if (!evaluated || evaluated <= 0 || !accountId) return
    const monIdx = MONTHS.indexOf(dateMon)
    const dateStr = `${dateYear}-${String(monIdx + 1).padStart(2,'0')}-${dateDay}`
    const hourNum = (parseInt(timeHour) % 12) + (timeAmPm === 'PM' ? 12 : 0)
    const timeStr = `${String(hourNum).padStart(2,'0')}:${timeMin}`
    addTransaction({ type, amount: evaluated, accountId, toAccountId: toAccountId ?? undefined,
      categoryId: catId, groupId, note: note.trim(), date: dateStr, time: timeStr })
    // reset
    setExpr(''); setCatId(null); setParentCatId(null); setGroupId(null); setNote('')
    onClose()
  }

  const dateLabel = `${dateMon} ${dateDay}, ${dateYear}`
  const timeLabel = `${timeHour}:${timeMin} ${timeAmPm}`

  return (
    <Modal visible={visible} transparent animationType="slide">
      <Pressable style={s.backdrop} onPress={onClose} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.kav}>
        <View style={s.sheet}>
          {/* Header */}
          <View style={s.header}>
            <Text style={s.title}>New{'\n'}transaction</Text>
            <TouchableOpacity onPress={onClose} style={s.cancelBtn}>
              <Text style={s.cancelTxt}>Cancel</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Type toggle */}
            <View style={s.toggle}>
              {(['expense','income','transfer'] as TxType[]).map(t => (
                <TouchableOpacity key={t} style={[s.toggleBtn, type === t && s.toggleActive]}
                  onPress={() => { setType(t); setCatId(null); setParentCatId(null) }}>
                  <Text style={[s.toggleTxt, type === t && s.toggleTxtActive]}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Amount display */}
            <Text style={s.amount}>৳{display}</Text>

            {/* Operator row */}
            <View style={s.opRow}>
              {OP_KEYS.map(op => (
                <TouchableOpacity key={op} style={s.opKey} onPress={() => pressOp(op)}>
                  <Text style={s.opTxt}>{op}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Category (expense + income only) */}
            {type !== 'transfer' && (
              <View style={s.section}>
                <Text style={s.sectionLabel}>CATEGORY</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {parentCats.map(c => (
                    <TouchableOpacity key={c.id}
                      style={[s.chip, parentCatId === c.id && s.chipActive]}
                      onPress={() => { setParentCatId(parentCatId === c.id ? null : c.id); setCatId(null) }}>
                      <Text style={[s.chipTxt, parentCatId === c.id && s.chipTxtActive]}>{c.icon} {c.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                {childCats.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                    {childCats.map(c => (
                      <TouchableOpacity key={c.id}
                        style={[s.chip, s.chipSub, catId === c.id && s.chipActive]}
                        onPress={() => setCatId(catId === c.id ? null : c.id)}>
                        <Text style={[s.chipTxt, catId === c.id && s.chipTxtActive]}>{c.icon} {c.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}
              </View>
            )}

            {/* Group (expense only) */}
            {type === 'expense' && (
              <View style={s.section}>
                <Text style={s.sectionLabel}>TAG GROUP</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {groups.map(g => (
                    <TouchableOpacity key={g.id}
                      style={[s.chip, groupId === g.id && s.chipActive]}
                      onPress={() => setGroupId(groupId === g.id ? null : g.id)}>
                      <Text style={[s.chipTxt, groupId === g.id && s.chipTxtActive]}>👥 {g.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Wallet */}
            <View style={s.section}>
              <Text style={s.sectionLabel}>WALLET</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {accounts.map(a => (
                  <TouchableOpacity key={a.id}
                    style={[s.chip, accountId === a.id && s.chipActive]}
                    onPress={() => setAccountId(a.id)}>
                    <Text style={[s.chipTxt, accountId === a.id && s.chipTxtActive]}>{a.emoji} {a.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* To account (transfer only) */}
            {type === 'transfer' && (
              <View style={s.section}>
                <Text style={s.sectionLabel}>TO ACCOUNT</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {accounts.filter(a => a.id !== accountId).map(a => (
                    <TouchableOpacity key={a.id}
                      style={[s.chip, toAccountId === a.id && s.chipActive]}
                      onPress={() => setToAccountId(a.id)}>
                      <Text style={[s.chipTxt, toAccountId === a.id && s.chipTxtActive]}>{a.emoji} {a.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Note */}
            <View style={s.section}>
              <Text style={s.sectionLabel}>NOTE</Text>
              <TextInput
                style={s.noteInput}
                value={note}
                onChangeText={setNote}
                placeholder="Add a note…"
                placeholderTextColor={MUTED}
                multiline
              />
            </View>

            {/* Date + Time */}
            <View style={s.section}>
              <Text style={s.sectionLabel}>DATE & TIME</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity style={[s.fieldRow, { flex: 1 }]} onPress={() => setPicker('day')}>
                  <Text style={s.fieldRowLabel}>📅</Text>
                  <Text style={s.fieldRowValue}>{dateLabel}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.fieldRow, { flex: 1 }]} onPress={() => setPicker('hour')}>
                  <Text style={s.fieldRowLabel}>🕐</Text>
                  <Text style={s.fieldRowValue}>{timeLabel}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Numpad */}
            <View style={s.numpad}>
              {NUM_KEYS.map(k => (
                <TouchableOpacity key={k} style={s.key} onPress={() => pressNum(k)} activeOpacity={0.6}>
                  <Text style={s.keyTxt}>{k}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ height: 16 }} />
          </ScrollView>

          {/* Save — outside ScrollView so it stays pinned */}
          <TouchableOpacity
            style={[s.saveBtn, (!expr || !accountId) && s.saveBtnDisabled]}
            onPress={handleSave}
            disabled={!expr || !accountId}>
            <Text style={s.saveTxt}>Save</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Sequential date/time pickers */}
      <PickerModal visible={picker === 'day'}   title="Day"   values={DAYS}        selected={dateDay}  onSelect={v => { setDateDay(v);   setPicker('month') }} onClose={() => setPicker(null)} />
      <PickerModal visible={picker === 'month'} title="Month" values={MONTHS}      selected={dateMon}  onSelect={v => { setDateMon(v);   setPicker('year')  }} onClose={() => setPicker(null)} />
      <PickerModal visible={picker === 'year'}  title="Year"  values={YEARS}       selected={dateYear} onSelect={setDateYear}                                    onClose={() => setPicker(null)} />
      <PickerModal visible={picker === 'hour'}  title="Hour"  values={HOURS}       selected={timeHour} onSelect={v => { setTimeHour(v);  setPicker('min')   }} onClose={() => setPicker(null)} />
      <PickerModal visible={picker === 'min'}   title="Minute" values={MINS}       selected={timeMin}  onSelect={v => { setTimeMin(v);   setPicker('ampm')  }} onClose={() => setPicker(null)} />
      <PickerModal visible={picker === 'ampm'}  title="AM/PM" values={['AM','PM']} selected={timeAmPm} onSelect={setTimeAmPm}                                   onClose={() => setPicker(null)} />
    </Modal>
  )
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  backdrop:      { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.25)' },
  kav:           { flex: 1, justifyContent: 'flex-end' },
  sheet:         { backgroundColor: CARD, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '92%', paddingTop: 24, paddingHorizontal: 24, paddingBottom: 0 },
  header:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  title:         { fontSize: 28, fontFamily: Fonts.serif, color: TEXT },
  cancelBtn:     { borderWidth: 1, borderColor: '#E0DDD8', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  cancelTxt:     { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  toggle:        { flexDirection: 'row', backgroundColor: '#F0EDE8', borderRadius: 10, padding: 3, marginBottom: 12 },
  toggleBtn:     { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  toggleActive:  { backgroundColor: CARD, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  toggleTxt:     { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  toggleTxtActive: { color: TEXT, fontFamily: Fonts.sansMedium },
  amount:        { fontSize: 42, fontFamily: Fonts.mono, color: TEXT, textAlign: 'center', marginBottom: 8 },
  opRow:         { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 4 },
  opKey:         { width: 44, height: 36, borderRadius: 8, backgroundColor: '#F0EDE8', alignItems: 'center', justifyContent: 'center' },
  opTxt:         { fontSize: 18, color: TEXT, fontFamily: Fonts.sans },
  section:       { marginTop: 16 },
  sectionLabel:  { fontSize: 10, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 8 },
  chip:          { borderRadius: 20, borderWidth: 1, borderColor: '#E0DDD8', paddingHorizontal: 12, paddingVertical: 7, marginRight: 8, backgroundColor: CARD },
  chipSub:       { backgroundColor: '#F8F6F2' },
  chipActive:    { backgroundColor: TEXT, borderColor: TEXT },
  chipTxt:       { fontSize: 13, color: TEXT, fontFamily: Fonts.sans },
  chipTxtActive: { color: '#FFF' },
  noteInput:     { backgroundColor: '#F8F6F2', borderRadius: 10, padding: 12, fontSize: 14, fontFamily: Fonts.sans, color: TEXT, minHeight: 60 },
  fieldRow:      { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#F8F6F2', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  fieldRowLabel: { fontSize: 16 },
  fieldRowValue: { fontSize: 13, color: TEXT, fontFamily: Fonts.sans, flex: 1 },
  numpad:        { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 },
  key:           { width: '33.333%', paddingVertical: 14, alignItems: 'center' },
  keyTxt:        { fontSize: 22, color: TEXT, fontFamily: Fonts.sans },
  saveBtn:       { backgroundColor: TEXT, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 12, marginBottom: 24 },
  saveBtnDisabled: { opacity: 0.35 },
  saveTxt:       { color: '#FFF', fontSize: 16, fontFamily: Fonts.sansBold },
})

const p = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  box:     { backgroundColor: CARD, borderRadius: 16, width: 280, padding: 16, maxHeight: 360 },
  title:   { fontSize: 15, fontFamily: Fonts.sansBold, color: TEXT, marginBottom: 12, textAlign: 'center' },
  item:    { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8 },
  itemActive: { backgroundColor: '#F0EDE8' },
  itemTxt: { fontSize: 14, fontFamily: Fonts.sans, color: TEXT, textAlign: 'center' },
  itemTxtActive: { fontFamily: Fonts.sansMedium },
})
