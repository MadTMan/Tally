import { useState } from 'react'
import { Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Colors, Fonts, Shadow } from '../theme'
import { ChevronLeftIcon } from '../components/icons/ChevronLeftIcon'
import { PencilIcon } from '../components/icons/PencilIcon'
import { TrashIcon } from '../components/icons/TrashIcon'
import { useStore, Investment, InvestmentStatus } from '../store'
import { catBgColor, fmtDate, today } from '../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE, divider: DIV } = Colors

const TABS: { key: InvestmentStatus; label: string }[] = [
  { key: 'planned',  label: 'Planned' },
  { key: 'purchased', label: 'Purchased' },
]

export default function InvestmentsScreen() {
  const router = useRouter()
  const { investments, categories, accounts, addInvestment, updateInvestment, deleteInvestment } = useStore()
  const [tab, setTab] = useState<InvestmentStatus>('purchased')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Investment | null>(null)
  const [deleting, setDeleting] = useState<Investment | null>(null)

  const catMap = Object.fromEntries(categories.map(c => [c.id, c]))
  const acctMap = Object.fromEntries(accounts.map(a => [a.id, a]))

  const currentYear = new Date().getFullYear()

  const plannedItems  = investments.filter(i => i.status === 'planned')
  const purchasedItems = investments.filter(i => i.status === 'purchased')

  const plannedTotal = plannedItems.reduce((s, i) => s + i.amount, 0)
  const investedItemsThisYear = purchasedItems.filter(i => i.date.startsWith(String(currentYear)))
  const investedTotal = investedItemsThisYear.reduce((s, i) => s + i.amount, 0)

  const list = tab === 'planned' ? plannedItems : purchasedItems

  function confirmDelete() {
    if (deleting) deleteInvestment(deleting.id)
    setDeleting(null)
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ChevronLeftIcon size={22} color={TEXT} />
        </TouchableOpacity>
        <Text style={s.title}>Investments</Text>
        <TouchableOpacity style={s.fab} onPress={() => setAdding(true)}>
          <Text style={s.fabIcon}>+</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={s.scroll}>
        <View style={[s.statCluster, { marginBottom: 16 }]}>
          <View style={s.statRow}>
            <View style={s.statCell}>
              <Text style={s.statLabel}>PLANNED</Text>
              <Text style={[s.statValue, { color: TEXT }]}>৳{plannedTotal.toLocaleString()}</Text>
              <Text style={s.statSub}>{plannedItems.length} item{plannedItems.length === 1 ? '' : 's'}</Text>
            </View>
            <View style={[s.statCell, s.cellBorderL]}>
              <Text style={s.statLabel}>INVESTED {currentYear}</Text>
              <Text style={[s.statValue, { color: TEXT }]}>৳{investedTotal.toLocaleString()}</Text>
              <Text style={s.statSub}>{investedItemsThisYear.length} purchase{investedItemsThisYear.length === 1 ? '' : 's'}</Text>
            </View>
          </View>
        </View>

        <View style={s.tabs}>
          {TABS.map(t => {
            const count = t.key === 'planned' ? plannedItems.length : purchasedItems.length
            return (
              <TouchableOpacity key={t.key} style={[s.tab, tab === t.key && s.tabActive]} onPress={() => setTab(t.key)}>
                <Text style={[s.tabTxt, tab === t.key && s.tabTxtActive]}>{t.label} ({count})</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        <View style={s.cardOuter}>
          <View style={s.cardInner}>
            {list.map((inv, i) => {
              const cat = inv.categoryId ? catMap[inv.categoryId] : null
              const acct = inv.accountId ? acctMap[inv.accountId] : null
              const pct = inv.amount > 0 ? inv.currentValue / inv.amount : 0
              const delta = inv.currentValue - inv.amount
              return (
                <View key={inv.id} style={[s.item, i < list.length - 1 && s.rowBorder]}>
                  <View style={s.itemTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.name}>{inv.name}</Text>
                      <View style={s.tagsRow}>
                        {cat && (
                          <View style={[s.tag, { backgroundColor: catBgColor(cat) }]}>
                            <Text style={s.tagTxt}>{cat.icon} {cat.name}</Text>
                          </View>
                        )}
                        {acct && (
                          <View style={s.tag}>
                            <Text style={s.tagTxt}>{acct.emoji} {acct.name}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={s.amount}>৳{inv.amount.toLocaleString()}</Text>
                      <Text style={s.meta}>{fmtDate(inv.date)}</Text>
                    </View>
                  </View>

                  {inv.status === 'purchased' && (
                    <View style={{ marginTop: 8 }}>
                      <View style={s.track}>
                        <View style={[s.fill, { width: `${Math.min(100, Math.max(0, pct * 100))}%`, backgroundColor: delta >= 0 ? GREEN : RED }]} />
                      </View>
                      <View style={s.progressRow}>
                        <Text style={s.meta}>Now ৳{inv.currentValue.toLocaleString()}</Text>
                        <Text style={[s.meta, { color: delta >= 0 ? GREEN : RED, fontFamily: Fonts.mono }]}>
                          {delta >= 0 ? '+' : '-'}৳{Math.abs(delta).toLocaleString()}
                        </Text>
                      </View>
                    </View>
                  )}

                  {inv.note ? <Text style={[s.meta, { marginTop: 6 }]}>{inv.note}</Text> : null}

                  <View style={s.actions}>
                    <TouchableOpacity style={s.actionBtn} onPress={() => setEditing(inv)}>
                      <PencilIcon size={13} color={MUTED} />
                    </TouchableOpacity>
                    <TouchableOpacity style={s.actionBtn} onPress={() => setDeleting(inv)}>
                      <TrashIcon size={13} color={RED} />
                    </TouchableOpacity>
                  </View>
                </View>
              )
            })}
            {list.length === 0 && (
              <View style={s.empty}><Text style={s.emptyTxt}>Nothing here yet</Text></View>
            )}
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      <InvestmentFormModal
        visible={adding}
        categories={categories}
        accounts={accounts}
        onClose={() => setAdding(false)}
        onSubmit={i => { addInvestment(i); setAdding(false) }}
      />

      <InvestmentFormModal
        visible={!!editing}
        initial={editing}
        categories={categories}
        accounts={accounts}
        onClose={() => setEditing(null)}
        onSubmit={i => { if (editing) updateInvestment({ ...editing, ...i }); setEditing(null) }}
      />

      {deleting && (
        <Modal transparent animationType="fade">
          <Pressable style={d.overlay} onPress={() => setDeleting(null)}>
            <View style={d.dialog}>
              <Text style={d.title}>Delete "{deleting.name}"?</Text>
              <Text style={d.body}>This action cannot be undone.</Text>
              <View style={d.footer}>
                <TouchableOpacity style={d.cancelBtn} onPress={() => setDeleting(null)}>
                  <Text style={d.cancelTxt}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={d.deleteBtn} onPress={confirmDelete}>
                  <Text style={d.deleteTxt}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Pressable>
        </Modal>
      )}
    </SafeAreaView>
  )
}

// ── Add / Edit form modal ───────────────────────────────────────────────────────

function InvestmentFormModal({ visible, initial, categories, accounts, onClose, onSubmit }: {
  visible: boolean
  initial?: Investment | null
  categories: ReturnType<typeof useStore>['categories']
  accounts: ReturnType<typeof useStore>['accounts']
  onClose: () => void
  onSubmit: (i: Omit<Investment, 'id'>) => void
}) {
  const isEdit = !!initial
  const [name, setName] = useState(initial?.name ?? '')
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [currentValue, setCurrentValue] = useState(initial ? String(initial.currentValue) : '')
  const [status, setStatus] = useState<InvestmentStatus>(initial?.status ?? 'planned')
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null)
  const [accountId, setAccountId] = useState<string | null>(initial?.accountId ?? null)
  const [note, setNote] = useState(initial?.note ?? '')

  const key = initial?.id ?? 'new'
  const [lastKey, setLastKey] = useState(key)
  if (key !== lastKey) {
    setLastKey(key)
    setName(initial?.name ?? '')
    setAmount(initial ? String(initial.amount) : '')
    setCurrentValue(initial ? String(initial.currentValue) : '')
    setStatus(initial?.status ?? 'planned')
    setCategoryId(initial?.categoryId ?? null)
    setAccountId(initial?.accountId ?? null)
    setNote(initial?.note ?? '')
  }

  const topLevelCategories = categories.filter(c => !c.parentId)

  function submit() {
    const amt = parseFloat(amount)
    if (!name.trim() || isNaN(amt) || amt <= 0) return
    const cv = status === 'purchased' ? (parseFloat(currentValue) || 0) : 0
    onSubmit({
      name: name.trim(), amount: amt, currentValue: cv, status,
      categoryId, accountId, note: note.trim(),
      date: initial?.date ?? today(),
    })
  }

  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={d.overlay} onPress={onClose}>
        <Pressable style={d.dialog} onPress={e => e.stopPropagation()}>
          <ScrollView>
            <Text style={d.title}>{isEdit ? 'Edit investment' : 'New investment'}</Text>

            <Text style={f.label}>NAME</Text>
            <TextInput
              style={f.nameInput}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Index Fund - DSE30"
              placeholderTextColor={MUTED}
            />

            <Text style={f.label}>STATUS</Text>
            <View style={f.chipsRow}>
              {TABS.map(t => (
                <TouchableOpacity key={t.key} style={[f.chip, status === t.key && f.chipActive]}
                  onPress={() => setStatus(t.key)}>
                  <Text style={[f.chipTxt, status === t.key && f.chipTxtActive]}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={f.label}>{status === 'planned' ? 'TARGET AMOUNT (৳)' : 'INVESTED AMOUNT (৳)'}</Text>
            <TextInput
              style={f.nameInput}
              value={amount}
              onChangeText={setAmount}
              placeholder="0"
              placeholderTextColor={MUTED}
              keyboardType="numeric"
            />

            {status === 'purchased' && (
              <>
                <Text style={f.label}>CURRENT VALUE (৳)</Text>
                <TextInput
                  style={f.nameInput}
                  value={currentValue}
                  onChangeText={setCurrentValue}
                  placeholder="0"
                  placeholderTextColor={MUTED}
                  keyboardType="numeric"
                />
              </>
            )}

            <Text style={f.label}>CATEGORY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={f.chipsRow}>
                <TouchableOpacity style={[f.chip, categoryId === null && f.chipActive]}
                  onPress={() => setCategoryId(null)}>
                  <Text style={[f.chipTxt, categoryId === null && f.chipTxtActive]}>None</Text>
                </TouchableOpacity>
                {topLevelCategories.map(c => (
                  <TouchableOpacity key={c.id} style={[f.chip, categoryId === c.id && f.chipActive]}
                    onPress={() => setCategoryId(c.id)}>
                    <Text style={[f.chipTxt, categoryId === c.id && f.chipTxtActive]}>{c.icon} {c.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text style={f.label}>ACCOUNT</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={f.chipsRow}>
                <TouchableOpacity style={[f.chip, accountId === null && f.chipActive]}
                  onPress={() => setAccountId(null)}>
                  <Text style={[f.chipTxt, accountId === null && f.chipTxtActive]}>None</Text>
                </TouchableOpacity>
                {accounts.map(a => (
                  <TouchableOpacity key={a.id} style={[f.chip, accountId === a.id && f.chipActive]}
                    onPress={() => setAccountId(a.id)}>
                    <Text style={[f.chipTxt, accountId === a.id && f.chipTxtActive]}>{a.emoji} {a.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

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
                <Text style={d.deleteTxt}>{isEdit ? 'Save' : 'Add'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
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

  statCluster: { backgroundColor: CARD, borderRadius: 16,
                 borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  statRow:     { flexDirection: 'row' },
  statCell:    { flex: 1, padding: 14 },
  cellBorderL: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: LINE },
  statLabel:   { fontSize: 10, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 4 },
  statValue:   { fontSize: 18, fontFamily: Fonts.mono, marginBottom: 2 },
  statSub:     { fontSize: 11, color: MUTED, fontFamily: Fonts.sans },

  tabs:        { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab:         { flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center',
                 backgroundColor: CARD, borderWidth: StyleSheet.hairlineWidth, borderColor: LINE },
  tabActive:   { backgroundColor: TEXT, borderColor: TEXT },
  tabTxt:      { fontSize: 13, fontFamily: Fonts.sansMedium, color: MUTED },
  tabTxtActive:{ color: '#FFF' },

  cardOuter:   { borderRadius: 16, marginBottom: 4,
                 borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner:   { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  item:        { paddingHorizontal: 14, paddingVertical: 12 },
  rowBorder:   { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  itemTop:     { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  name:        { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT, marginBottom: 4 },
  tagsRow:     { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  tag:         { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: '#F0EDE8' },
  tagTxt:      { fontSize: 11, fontFamily: Fonts.sans, color: TEXT },
  amount:      { fontSize: 14, fontFamily: Fonts.mono, color: TEXT },
  meta:        { fontSize: 11, color: MUTED, fontFamily: Fonts.sans, marginTop: 2 },
  track:       { height: 6, borderRadius: 3, backgroundColor: '#F0EDE8', overflow: 'hidden' },
  fill:        { height: 6, borderRadius: 3 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  actions:     { flexDirection: 'row', justifyContent: 'flex-end', gap: 2, marginTop: 8 },
  actionBtn:   { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  empty:       { alignItems: 'center', paddingVertical: 40 },
  emptyTxt:    { color: MUTED, fontFamily: Fonts.sans, fontSize: 14 },
})

const d = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  dialog:     { backgroundColor: CARD, borderRadius: 16, padding: 24, width: 320, maxHeight: '85%' },
  title:      { fontSize: 16, fontFamily: Fonts.sansBold, color: TEXT, marginBottom: 4 },
  body:       { fontSize: 13, fontFamily: Fonts.sans, color: MUTED, lineHeight: 20, marginBottom: 12 },
  footer:     { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn:  { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E0DDD8', alignItems: 'center' },
  cancelTxt:  { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  deleteBtn:  { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: RED, alignItems: 'center' },
  deleteTxt:  { fontSize: 14, fontFamily: Fonts.sansBold, color: '#FFF' },
})

const f = StyleSheet.create({
  label:      { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginTop: 10, marginBottom: 4 },
  chipsRow:   { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip:       { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#E0DDD8', backgroundColor: BG },
  chipActive: { backgroundColor: TEXT, borderColor: TEXT },
  chipTxt:    { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  chipTxtActive: { color: '#FFF', fontFamily: Fonts.sansMedium },
  nameInput:  { backgroundColor: BG, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                fontSize: 14, fontFamily: Fonts.sans, color: TEXT, borderWidth: StyleSheet.hairlineWidth, borderColor: LINE },
  saveBtn:    { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: TEXT, alignItems: 'center' },
})
