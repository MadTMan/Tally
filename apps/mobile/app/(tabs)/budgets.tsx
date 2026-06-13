import { useState } from 'react'
import { Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { Colors, Fonts, Shadow } from '../../theme'
import { PencilIcon } from '../../components/icons/PencilIcon'
import { TrashIcon } from '../../components/icons/TrashIcon'
import { useStore, Budget, BudgetKind, Category } from '../../store'
import { catBgColor, fmtDate, today } from '../../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE } = Colors

const RING_R = 24, RING_C = 2 * Math.PI * RING_R

// ── Monthly budget card (circular ring) ─────────────────────────────────────────

function MonthlyBudgetCard({ budget, category, daysLeft, onEdit, onDelete }: {
  budget: Budget; category: Category | null; daysLeft: number
  onEdit: () => void; onDelete: () => void
}) {
  const { name, emoji, spent, limit, rollover } = budget
  const over = spent > limit
  const left = limit - spent
  const pct  = Math.min(spent / limit, 1)
  const pctLabel = Math.round((spent / limit) * 100)

  return (
    <View style={s.card}>
      <View style={s.cardRow}>
        <View style={s.cardLeft}>
          <View style={s.emojiBox}>
            <Text style={{ fontSize: 20 }}>{emoji}</Text>
          </View>
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={s.budgetName}>{name}</Text>
            <View style={s.tagsRow}>
              {rollover && (
                <View style={s.badge}>
                  <Text style={s.badgeTxt}>Rollover</Text>
                </View>
              )}
              {category && (
                <View style={[s.tag, { backgroundColor: catBgColor(category) }]}>
                  <Text style={s.tagTxt}>{category.icon} {category.name}</Text>
                </View>
              )}
            </View>
          </View>
        </View>
        <View style={s.ringWrap}>
          <Svg width={60} height={60} viewBox="0 0 60 60">
            <Circle cx={30} cy={30} r={RING_R} fill="none" stroke="#F0EDE8" strokeWidth={6} />
            <Circle
              cx={30} cy={30} r={RING_R}
              fill="none"
              stroke={over ? RED : TEXT}
              strokeWidth={6}
              strokeDasharray={`${pct * RING_C} ${RING_C}`}
              strokeLinecap="round"
              transform="rotate(-90 30 30)"
            />
          </Svg>
          <View style={s.ringCenter}>
            <Text style={s.ringPct}>{pctLabel}%</Text>
          </View>
        </View>
      </View>

      <Text style={[s.remaining, { color: over ? RED : GREEN }]}>
        {over ? `-৳${Math.abs(left).toLocaleString()}` : `৳${left.toLocaleString()}`}
        <Text style={s.remainingLabel}> {over ? 'over' : `left for ${daysLeft}d`}</Text>
      </Text>

      <View style={s.barBg}>
        <View style={[s.barFill, { width: `${pct * 100}%` as any, backgroundColor: over ? RED : TEXT }]} />
      </View>
      <View style={s.barMeta}>
        <Text style={s.barMetaTxt}>৳{spent.toLocaleString()} spent</Text>
        <Text style={s.barMetaTxt}>of ৳{limit.toLocaleString()}</Text>
      </View>

      <View style={s.actions}>
        <TouchableOpacity style={s.actionBtn} onPress={onEdit}>
          <PencilIcon size={13} color={MUTED} />
        </TouchableOpacity>
        <TouchableOpacity style={s.actionBtn} onPress={onDelete}>
          <TrashIcon size={13} color={RED} />
        </TouchableOpacity>
      </View>
    </View>
  )
}

// ── Temporary budget card (date range) ──────────────────────────────────────────

function TemporaryBudgetCard({ budget, onEdit, onDelete }: {
  budget: Budget; onEdit: () => void; onDelete: () => void
}) {
  const { name, emoji, spent, limit, startDate, endDate } = budget
  const over = spent > limit
  const remaining = limit - spent
  const pct = Math.min(spent / limit, 1)
  const range = startDate && endDate
    ? `${fmtDate(startDate)} - ${fmtDate(endDate)}, ${endDate.slice(0, 4)}`
    : ''

  return (
    <View style={s.card}>
      <View style={s.cardRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.budgetName}>{emoji} {name}</Text>
          <Text style={s.dateRange}>{range}</Text>
        </View>
      </View>

      <View style={s.barBg}>
        <View style={[s.barFill, { width: `${pct * 100}%` as any, backgroundColor: over ? RED : TEXT }]} />
      </View>
      <View style={s.barMeta}>
        <Text style={s.barMetaTxt}>৳{spent.toLocaleString()}</Text>
        <Text style={s.barMetaTxt}>৳{limit.toLocaleString()} cap</Text>
      </View>

      <Text style={[s.remaining, { color: over ? RED : GREEN, marginTop: 8, marginBottom: 0 }]}>
        {over
          ? `-৳${Math.abs(remaining).toLocaleString()} over`
          : `৳${remaining.toLocaleString()} remaining`}
      </Text>

      <View style={s.actions}>
        <TouchableOpacity style={s.actionBtn} onPress={onEdit}>
          <PencilIcon size={13} color={MUTED} />
        </TouchableOpacity>
        <TouchableOpacity style={s.actionBtn} onPress={onDelete}>
          <TrashIcon size={13} color={RED} />
        </TouchableOpacity>
      </View>
    </View>
  )
}

// ── Budgets screen ────────────────────────────────────────────────────────────

export default function BudgetsScreen() {
  const { budgets, categories, addBudget, updateBudget, deleteBudget } = useStore()
  const [adding, setAdding]     = useState(false)
  const [editing, setEditing]   = useState<Budget | null>(null)
  const [deleting, setDeleting] = useState<Budget | null>(null)

  const catMap = Object.fromEntries(categories.map(c => [c.id, c]))

  const now = new Date()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const daysLeft = daysInMonth - now.getDate()
  const resetLabel = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()
  const monthLabel = now.toLocaleDateString('en-US', { month: 'long' }).toUpperCase()

  const monthly   = budgets.filter(b => b.kind === 'monthly')
  const temporary = budgets.filter(b => b.kind === 'temporary')

  function confirmDelete() {
    if (deleting) deleteBudget(deleting.id)
    setDeleting(null)
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <View>
          <Text style={s.subtitle}>{monthLabel} · RESETS {resetLabel}</Text>
          <Text style={s.title}>Budgets</Text>
        </View>
        <TouchableOpacity style={s.newBtn} onPress={() => setAdding(true)}>
          <Text style={s.newBtnTxt}>+ New budget</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={s.scroll}>
        <Text style={s.sectionLabel}>MONTHLY · RESETS {resetLabel}</Text>
        {monthly.map(b => (
          <MonthlyBudgetCard
            key={b.id}
            budget={b}
            category={b.categoryId ? catMap[b.categoryId] ?? null : null}
            daysLeft={daysLeft}
            onEdit={() => setEditing(b)}
            onDelete={() => setDeleting(b)}
          />
        ))}

        <Text style={[s.sectionLabel, { marginTop: 24 }]}>TEMPORARY · TRIPS & ONE-OFFS</Text>
        {temporary.map(b => (
          <TemporaryBudgetCard
            key={b.id}
            budget={b}
            onEdit={() => setEditing(b)}
            onDelete={() => setDeleting(b)}
          />
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>

      <BudgetFormModal
        visible={adding}
        categories={categories}
        onClose={() => setAdding(false)}
        onSubmit={b => { addBudget(b); setAdding(false) }}
      />

      <BudgetFormModal
        visible={!!editing}
        initial={editing}
        categories={categories}
        onClose={() => setEditing(null)}
        onSubmit={b => { if (editing) updateBudget({ ...editing, ...b }); setEditing(null) }}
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

// ── Add / Edit form modal ────────────────────────────────────────────────────────

const KINDS: { key: BudgetKind; label: string }[] = [
  { key: 'monthly',   label: 'Monthly' },
  { key: 'temporary', label: 'Temporary' },
]

function BudgetFormModal({ visible, initial, categories, onClose, onSubmit }: {
  visible: boolean
  initial?: Budget | null
  categories: Category[]
  onClose: () => void
  onSubmit: (b: Omit<Budget, 'id'>) => void
}) {
  const isEdit = !!initial
  const [name, setName]         = useState(initial?.name ?? '')
  const [emoji, setEmoji]       = useState(initial?.emoji ?? '')
  const [kind, setKind]         = useState<BudgetKind>(initial?.kind ?? 'monthly')
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null)
  const [limit, setLimit]       = useState(initial ? String(initial.limit) : '')
  const [spent, setSpent]       = useState(initial ? String(initial.spent) : '0')
  const [rollover, setRollover] = useState(initial?.rollover ?? false)
  const [startDate, setStartDate] = useState(initial?.startDate ?? today())
  const [endDate, setEndDate]     = useState(initial?.endDate ?? today())

  const key = initial?.id ?? 'new'
  const [lastKey, setLastKey] = useState(key)
  if (key !== lastKey) {
    setLastKey(key)
    setName(initial?.name ?? '')
    setEmoji(initial?.emoji ?? '')
    setKind(initial?.kind ?? 'monthly')
    setCategoryId(initial?.categoryId ?? null)
    setLimit(initial ? String(initial.limit) : '')
    setSpent(initial ? String(initial.spent) : '0')
    setRollover(initial?.rollover ?? false)
    setStartDate(initial?.startDate ?? today())
    setEndDate(initial?.endDate ?? today())
  }

  const topLevelExpenseCats = categories.filter(c => c.type === 'expense' && !c.parentId)

  function submit() {
    const lim = parseFloat(limit)
    if (!name.trim() || isNaN(lim) || lim <= 0) return
    onSubmit({
      name: name.trim(),
      emoji: emoji.trim() || '💰',
      categoryId,
      kind,
      limit: lim,
      spent: parseFloat(spent) || 0,
      rollover: kind === 'monthly' ? rollover : false,
      startDate: kind === 'temporary' ? (startDate.trim() || today()) : undefined,
      endDate: kind === 'temporary' ? (endDate.trim() || today()) : undefined,
    })
  }

  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={d.overlay} onPress={onClose}>
        <Pressable style={d.dialog} onPress={e => e.stopPropagation()}>
          <ScrollView>
            <Text style={d.title}>{isEdit ? 'Edit budget' : 'New budget'}</Text>

            <Text style={f.label}>NAME</Text>
            <TextInput
              style={f.nameInput}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Food & Drink"
              placeholderTextColor={MUTED}
            />

            <Text style={f.label}>EMOJI</Text>
            <TextInput
              style={[f.nameInput, { width: 70 }]}
              value={emoji}
              onChangeText={setEmoji}
              placeholder="💰"
              placeholderTextColor={MUTED}
            />

            <Text style={f.label}>KIND</Text>
            <View style={f.chipsRow}>
              {KINDS.map(k => (
                <TouchableOpacity key={k.key} style={[f.chip, kind === k.key && f.chipActive]}
                  onPress={() => setKind(k.key)}>
                  <Text style={[f.chipTxt, kind === k.key && f.chipTxtActive]}>{k.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={f.label}>CATEGORY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={f.chipsRow}>
                <TouchableOpacity style={[f.chip, categoryId === null && f.chipActive]}
                  onPress={() => setCategoryId(null)}>
                  <Text style={[f.chipTxt, categoryId === null && f.chipTxtActive]}>None</Text>
                </TouchableOpacity>
                {topLevelExpenseCats.map(c => (
                  <TouchableOpacity key={c.id} style={[f.chip, categoryId === c.id && f.chipActive]}
                    onPress={() => setCategoryId(c.id)}>
                    <Text style={[f.chipTxt, categoryId === c.id && f.chipTxtActive]}>{c.icon} {c.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text style={f.label}>{kind === 'monthly' ? 'MONTHLY LIMIT (৳)' : 'CAP (৳)'}</Text>
            <TextInput
              style={f.nameInput}
              value={limit}
              onChangeText={setLimit}
              placeholder="0"
              placeholderTextColor={MUTED}
              keyboardType="numeric"
            />

            <Text style={f.label}>SPENT SO FAR (৳)</Text>
            <TextInput
              style={f.nameInput}
              value={spent}
              onChangeText={setSpent}
              placeholder="0"
              placeholderTextColor={MUTED}
              keyboardType="numeric"
            />

            {kind === 'monthly' && (
              <>
                <Text style={f.label}>ROLLOVER UNUSED BUDGET</Text>
                <View style={f.chipsRow}>
                  <TouchableOpacity style={[f.chip, rollover && f.chipActive]} onPress={() => setRollover(true)}>
                    <Text style={[f.chipTxt, rollover && f.chipTxtActive]}>Yes</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[f.chip, !rollover && f.chipActive]} onPress={() => setRollover(false)}>
                    <Text style={[f.chipTxt, !rollover && f.chipTxtActive]}>No</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {kind === 'temporary' && (
              <>
                <Text style={f.label}>START DATE</Text>
                <TextInput
                  style={f.nameInput}
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={MUTED}
                />
                <Text style={f.label}>END DATE</Text>
                <TextInput
                  style={f.nameInput}
                  value={endDate}
                  onChangeText={setEndDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={MUTED}
                />
              </>
            )}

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

// ── Styles ─────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: BG },
  header:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  subtitle:       { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 2 },
  title:          { fontSize: 32, fontFamily: Fonts.serif, color: TEXT },
  newBtn:         { backgroundColor: TEXT, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 11, marginBottom: 2 },
  newBtnTxt:      { color: '#FFF', fontSize: 13, fontFamily: Fonts.sansMedium },
  scroll:         { flex: 1, paddingHorizontal: 20 },
  sectionLabel:   { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 10 },
  card:           { backgroundColor: CARD, borderRadius: 16, padding: 16, marginBottom: 10,
                    borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  cardLeft:       { flexDirection: 'row', alignItems: 'flex-start', flex: 1 },
  emojiBox:       { width: 40, height: 40, borderRadius: 8, backgroundColor: '#F0EDE8',
                    alignItems: 'center', justifyContent: 'center' },
  budgetName:     { fontSize: 15, fontFamily: Fonts.sansMedium, color: TEXT, marginBottom: 4 },
  tagsRow:        { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  badge:          { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#E0DDD8', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgeTxt:       { fontSize: 10, color: MUTED, fontFamily: Fonts.sans },
  tag:            { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: '#F0EDE8' },
  tagTxt:         { fontSize: 10, fontFamily: Fonts.sans, color: TEXT },
  ringWrap:       { width: 60, height: 60, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  ringCenter:     { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ringPct:        { fontSize: 12, fontFamily: Fonts.mono, color: TEXT },
  remaining:      { fontSize: 20, fontFamily: Fonts.mono, marginBottom: 8 },
  remainingLabel: { fontSize: 12, color: MUTED, fontFamily: Fonts.sans },
  dateRange:      { fontSize: 12, color: MUTED, fontFamily: Fonts.sans, marginTop: 2 },
  barBg:          { height: 5, backgroundColor: '#EEEbE6', borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  barFill:        { height: 5, borderRadius: 3 },
  barMeta:        { flexDirection: 'row', justifyContent: 'space-between' },
  barMetaTxt:     { fontSize: 12, color: MUTED, fontFamily: Fonts.sans },
  actions:        { flexDirection: 'row', justifyContent: 'flex-end', gap: 2, marginTop: 8 },
  actionBtn:      { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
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
