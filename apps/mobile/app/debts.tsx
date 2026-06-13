import { useMemo, useState } from 'react'
import { Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Colors, Fonts, Shadow } from '../theme'
import { ChevronLeftIcon } from '../components/icons/ChevronLeftIcon'
import { useStore, DebtCounterparty, DebtEventType } from '../store'
import { today, fmtDate } from '../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE, divider: DIV } = Colors

const FILTERS = ['All', 'Owe me', 'I owe', 'Settled']

const LOG_TYPES: { type: DebtEventType; label: string }[] = [
  { type: 'lend',               label: 'Lent' },
  { type: 'borrow',              label: 'Borrowed' },
  { type: 'repayment_received', label: 'Repaid by them' },
  { type: 'repayment_made',     label: 'You repaid' },
]

const TYPE_LABELS: Record<DebtEventType, string> = {
  lend: 'Lent', borrow: 'Borrowed',
  repayment_received: 'Repaid by them', repayment_made: 'You repaid',
  adjustment: 'Adjustment',
}

function eventDelta(type: DebtEventType, amount: number): number {
  switch (type) {
    case 'lend': return amount
    case 'borrow': return -amount
    case 'repayment_received': return -amount
    case 'repayment_made': return amount
    case 'adjustment': return amount
  }
}

export default function DebtsScreen() {
  const router = useRouter()
  const { debtCounterparties, debtEvents, addDebtCounterparty, addDebtEvent } = useStore()
  const [filter, setFilter] = useState('All')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [logFor, setLogFor] = useState<DebtCounterparty | null>(null)
  const [adding, setAdding] = useState(false)

  const nets = useMemo(() => {
    const map: Record<string, number> = {}
    for (const cp of debtCounterparties) map[cp.id] = 0
    for (const e of debtEvents) map[e.counterpartyId] = (map[e.counterpartyId] ?? 0) + eventDelta(e.type, e.amount)
    return map
  }, [debtCounterparties, debtEvents])

  const owedToYou = Object.values(nets).filter(n => n > 0).reduce((s, n) => s + n, 0)
  const youOwe    = Object.values(nets).filter(n => n < 0).reduce((s, n) => s + Math.abs(n), 0)
  const net       = owedToYou - youOwe
  const settledCount = Object.values(nets).filter(n => n === 0).length

  const filtered = useMemo(() => {
    return debtCounterparties.filter(cp => {
      const n = nets[cp.id] ?? 0
      if (filter === 'Owe me') return n > 0
      if (filter === 'I owe')  return n < 0
      if (filter === 'Settled') return n === 0
      return true
    })
  }, [debtCounterparties, nets, filter])

  const selected = selectedId ? debtCounterparties.find(c => c.id === selectedId) ?? null : null

  const ledger = useMemo(() => {
    if (!selected) return []
    const evs = debtEvents.filter(e => e.counterpartyId === selected.id)
      .sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id))
    let running = 0
    return evs.map(e => {
      running += eventDelta(e.type, e.amount)
      return { ...e, running }
    }).reverse()
  }, [debtEvents, selected])

  function handleSettle() {
    if (!selected) return
    const n = nets[selected.id] ?? 0
    if (n === 0) return
    if (n > 0) {
      addDebtEvent({ counterpartyId: selected.id, type: 'repayment_received', amount: n, accountId: 'a1', date: today(), note: 'Settled' })
    } else {
      addDebtEvent({ counterpartyId: selected.id, type: 'repayment_made', amount: Math.abs(n), accountId: 'a1', date: today(), note: 'Settled' })
    }
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ChevronLeftIcon size={22} color={TEXT} />
        </TouchableOpacity>
        <Text style={s.title}>Debts</Text>
        <TouchableOpacity style={s.fab} onPress={() => setAdding(true)}>
          <Text style={s.fabIcon}>+</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={s.scroll}>
        <Text style={s.subtitle}>Track lending and borrowing. Zero = settled.</Text>

        <View style={[s.statCluster, { marginTop: 12, marginBottom: 16 }]}>
          <View style={s.statRow}>
            <View style={s.statCell}>
              <Text style={s.statLabel}>OWED TO YOU</Text>
              <Text style={[s.statValue, { color: GREEN }]}>৳{owedToYou.toLocaleString()}</Text>
            </View>
            <View style={[s.statCell, s.cellBorderL]}>
              <Text style={s.statLabel}>YOU OWE</Text>
              <Text style={[s.statValue, { color: youOwe > 0 ? RED : TEXT }]}>৳{youOwe.toLocaleString()}</Text>
            </View>
          </View>
          <View style={[s.statRow, s.rowBorderT]}>
            <View style={s.statCell}>
              <Text style={s.statLabel}>NET</Text>
              <Text style={[s.statValue, { color: net >= 0 ? GREEN : RED }]}>
                {net >= 0 ? '+' : '-'}৳{Math.abs(net).toLocaleString()}
              </Text>
              <Text style={s.statSub}>{debtCounterparties.length} relationship{debtCounterparties.length === 1 ? '' : 's'}</Text>
            </View>
            <View style={[s.statCell, s.cellBorderL]}>
              <Text style={s.statLabel}>SETTLED</Text>
              <Text style={[s.statValue, { color: TEXT }]}>{settledCount}</Text>
              <Text style={s.statSub}>of {debtCounterparties.length} people</Text>
            </View>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {FILTERS.map(f => (
              <TouchableOpacity key={f} style={[s.chip, filter === f && s.chipActive]} onPress={() => setFilter(f)}>
                <Text style={[s.chipTxt, filter === f && s.chipTxtActive]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <View style={s.cardOuter}>
          <View style={s.cardInner}>
            {filtered.map((cp, i) => {
              const n = nets[cp.id] ?? 0
              const isSelected = selectedId === cp.id
              return (
                <TouchableOpacity key={cp.id} style={[s.row, i < filtered.length - 1 && s.rowBorder]}
                  onPress={() => setSelectedId(isSelected ? null : cp.id)}>
                  <View style={s.avatar}><Text style={s.avatarTxt}>{cp.name[0]}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{cp.name}</Text>
                    <Text style={s.meta}>{debtEvents.filter(e => e.counterpartyId === cp.id).length} events</Text>
                  </View>
                  <Text style={[s.amount, { color: n === 0 ? MUTED : n > 0 ? GREEN : RED }]}>
                    {n === 0 ? '৳0' : `${n > 0 ? '+' : '-'}৳${Math.abs(n).toLocaleString()}`}
                  </Text>
                </TouchableOpacity>
              )
            })}
            {filtered.length === 0 && (
              <View style={s.empty}><Text style={s.emptyTxt}>No one here</Text></View>
            )}
          </View>
        </View>

        {selected && (
          <View style={[s.cardOuter, { marginTop: 12 }]}>
            <View style={s.cardInner}>
              <View style={s.detailHeader}>
                <View style={s.avatar}><Text style={s.avatarTxt}>{selected.name[0]}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{selected.name}</Text>
                  <Text style={s.meta}>
                    {(nets[selected.id] ?? 0) > 0 ? 'Owes you' : (nets[selected.id] ?? 0) < 0 ? 'You owe' : 'Settled'}
                  </Text>
                </View>
                <Text style={[s.bigAmount, { color: (nets[selected.id] ?? 0) >= 0 ? GREEN : RED }]}>
                  {(nets[selected.id] ?? 0) >= 0 ? '+' : '-'}৳{Math.abs(nets[selected.id] ?? 0).toLocaleString()}
                </Text>
              </View>
              <View style={s.detailActions}>
                <TouchableOpacity style={s.settleBtn} onPress={handleSettle} disabled={(nets[selected.id] ?? 0) === 0}>
                  <Text style={s.settleTxt}>Settle up</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.logBtn} onPress={() => setLogFor(selected)}>
                  <Text style={s.logTxt}>Log event</Text>
                </TouchableOpacity>
              </View>
              {ledger.map((e, i) => (
                <View key={e.id} style={[s.ledgerRow, i < ledger.length - 1 && s.rowBorder]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{TYPE_LABELS[e.type]}</Text>
                    <Text style={s.meta}>{fmtDate(e.date)}{e.note ? ` · ${e.note}` : ''}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[s.amount, { color: eventDelta(e.type, e.amount) >= 0 ? GREEN : RED }]}>
                      {eventDelta(e.type, e.amount) >= 0 ? '+' : '-'}৳{e.amount.toLocaleString()}
                    </Text>
                    <Text style={s.meta}>bal {e.running >= 0 ? '+' : '-'}৳{Math.abs(e.running).toLocaleString()}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      <LogEventModal
        visible={!!logFor || adding}
        counterparty={logFor}
        counterparties={debtCounterparties}
        onClose={() => { setLogFor(null); setAdding(false) }}
        onSubmit={(cpId, type, amount, note, newName) => {
          let counterpartyId = cpId
          if (!counterpartyId && newName) {
            const cp = addDebtCounterparty({ name: newName, notes: '' })
            counterpartyId = cp.id
          }
          if (!counterpartyId) return
          addDebtEvent({ counterpartyId, type, amount, accountId: 'a1', date: today(), note })
          setLogFor(null); setAdding(false)
        }}
      />
    </SafeAreaView>
  )
}

// ── Log event modal ──────────────────────────────────────────────────────────

function LogEventModal({ visible, counterparty, counterparties, onClose, onSubmit }: {
  visible: boolean
  counterparty: DebtCounterparty | null
  counterparties: DebtCounterparty[]
  onClose: () => void
  onSubmit: (counterpartyId: string | null, type: DebtEventType, amount: number, note: string, newName: string) => void
}) {
  const [cpId, setCpId] = useState<string | null>(counterparty?.id ?? null)
  const [newName, setNewName] = useState('')
  const [type, setType] = useState<DebtEventType>('lend')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')

  const key = `${visible}-${counterparty?.id ?? 'new'}`
  const [lastKey, setLastKey] = useState(key)
  if (key !== lastKey) {
    setLastKey(key)
    setCpId(counterparty?.id ?? null)
    setNewName('')
    setType('lend')
    setAmount('')
    setNote('')
  }

  function submit() {
    const n = parseFloat(amount)
    if (isNaN(n) || n <= 0) return
    if (!cpId && !newName.trim()) return
    onSubmit(cpId, type, n, note.trim(), newName.trim())
  }

  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={d.overlay} onPress={onClose}>
        <Pressable style={d.dialog} onPress={e => e.stopPropagation()}>
          <Text style={d.title}>{counterparty ? `Log event · ${counterparty.name}` : 'Log a loan'}</Text>

          {!counterparty && (
            <>
              <Text style={f.label}>PERSON</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={f.chipsRow}>
                  {counterparties.map(cp => (
                    <TouchableOpacity key={cp.id} style={[f.chip, cpId === cp.id && f.chipActive]}
                      onPress={() => { setCpId(cp.id); setNewName('') }}>
                      <Text style={[f.chipTxt, cpId === cp.id && f.chipTxtActive]}>{cp.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
              <TextInput
                style={[f.nameInput, { marginTop: 8 }]}
                value={newName}
                onChangeText={t => { setNewName(t); if (t) setCpId(null) }}
                placeholder="Or enter a new person's name"
                placeholderTextColor={MUTED}
              />
            </>
          )}

          <Text style={f.label}>TYPE</Text>
          <View style={f.chipsRow}>
            {LOG_TYPES.map(lt => (
              <TouchableOpacity key={lt.type} style={[f.chip, type === lt.type && f.chipActive]}
                onPress={() => setType(lt.type)}>
                <Text style={[f.chipTxt, type === lt.type && f.chipTxtActive]}>{lt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={f.label}>AMOUNT (৳)</Text>
          <TextInput
            style={f.nameInput}
            value={amount}
            onChangeText={setAmount}
            placeholder="0"
            placeholderTextColor={MUTED}
            keyboardType="numeric"
          />

          <Text style={f.label}>NOTE</Text>
          <TextInput
            style={f.nameInput}
            value={note}
            onChangeText={setNote}
            placeholder="Optional note"
            placeholderTextColor={MUTED}
          />

          <View style={d.footer}>
            <TouchableOpacity style={d.cancelBtn} onPress={onClose}>
              <Text style={d.cancelTxt}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={f.saveBtn} onPress={submit}>
              <Text style={d.deleteTxt}>Save</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: BG },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 20, paddingBottom: 16 },
  backBtn:     { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title:       { fontSize: 22, fontFamily: Fonts.serif, color: TEXT },
  fab:         { width: 38, height: 38, borderRadius: 19, backgroundColor: TEXT, alignItems: 'center', justifyContent: 'center' },
  fabIcon:     { color: '#FFF', fontSize: 20, lineHeight: 22 },
  scroll:      { flex: 1, paddingHorizontal: 20 },
  subtitle:    { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },

  statCluster: { backgroundColor: CARD, borderRadius: 16,
                 borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  statRow:     { flexDirection: 'row' },
  rowBorderT:  { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
  statCell:    { flex: 1, padding: 14 },
  cellBorderL: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: LINE },
  statLabel:   { fontSize: 10, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 4 },
  statValue:   { fontSize: 18, fontFamily: Fonts.mono, marginBottom: 2 },
  statSub:     { fontSize: 11, color: MUTED, fontFamily: Fonts.sans },

  chip:        { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#E0DDD8', backgroundColor: CARD },
  chipActive:  { backgroundColor: TEXT, borderColor: TEXT },
  chipTxt:     { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  chipTxtActive: { color: '#FFF', fontFamily: Fonts.sansMedium },

  cardOuter:   { borderRadius: 16, marginBottom: 4,
                 borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner:   { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  rowBorder:   { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  avatar:      { width: 36, height: 36, borderRadius: 18, backgroundColor: TEXT, alignItems: 'center', justifyContent: 'center' },
  avatarTxt:   { color: '#FFF', fontSize: 14, fontFamily: Fonts.sansBold },
  name:        { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  meta:        { fontSize: 12, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  amount:      { fontSize: 14, fontFamily: Fonts.mono },
  bigAmount:   { fontSize: 18, fontFamily: Fonts.mono },
  empty:       { alignItems: 'center', paddingVertical: 30 },
  emptyTxt:    { color: MUTED, fontFamily: Fonts.sans, fontSize: 13 },

  detailHeader:  { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  detailActions: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingBottom: 14 },
  settleBtn:     { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: TEXT, alignItems: 'center' },
  settleTxt:     { fontSize: 13, fontFamily: Fonts.sansMedium, color: '#FFF' },
  logBtn:        { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#E0DDD8', alignItems: 'center' },
  logTxt:        { fontSize: 13, fontFamily: Fonts.sansMedium, color: TEXT },
  ledgerRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10 },
})

const d = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  dialog:     { backgroundColor: CARD, borderRadius: 16, padding: 24, width: 320, gap: 8 },
  title:      { fontSize: 16, fontFamily: Fonts.sansBold, color: TEXT, marginBottom: 4 },
  footer:     { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn:  { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E0DDD8', alignItems: 'center' },
  cancelTxt:  { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  deleteTxt:  { fontSize: 14, fontFamily: Fonts.sansBold, color: '#FFF' },
})

const f = StyleSheet.create({
  label:      { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginTop: 6 },
  chipsRow:   { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip:       { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#E0DDD8', backgroundColor: BG },
  chipActive: { backgroundColor: TEXT, borderColor: TEXT },
  chipTxt:    { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  chipTxtActive: { color: '#FFF', fontFamily: Fonts.sansMedium },
  nameInput:  { backgroundColor: BG, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                fontSize: 14, fontFamily: Fonts.sans, color: TEXT, borderWidth: StyleSheet.hairlineWidth, borderColor: LINE },
  saveBtn:    { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: TEXT, alignItems: 'center' },
})
