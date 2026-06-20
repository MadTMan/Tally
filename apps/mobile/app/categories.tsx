import { useMemo, useState } from 'react'
import { Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Colors, Fonts, Shadow } from '../theme'
import { ChevronLeftIcon } from '../components/icons/ChevronLeftIcon'
import { PencilIcon } from '../components/icons/PencilIcon'
import { TrashIcon } from '../components/icons/TrashIcon'
import { useStore, Category } from '../store'
import { catBgColor } from '../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, red: RED, line: LINE, divider: DIV } = Colors

type Group = { top: Category; children: Category[] }

export default function CategoriesScreen() {
  const router = useRouter()
  const { categories, addCategory, updateCategory, deleteCategory } = useStore()
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)

  const groupsFor = (type: 'expense' | 'income'): Group[] => {
    const q = search.trim().toLowerCase()
    const tops = categories.filter(c => c.type === type && !c.parentId)
    return tops
      .map(top => {
        const children = categories.filter(c => c.parentId === top.id)
        if (!q) return { top, children }
        if (top.name.toLowerCase().includes(q)) return { top, children }
        const matchingChildren = children.filter(c => c.name.toLowerCase().includes(q))
        if (matchingChildren.length) return { top, children: matchingChildren }
        return null
      })
      .filter((g): g is Group => g !== null)
  }

  const expenseGroups = useMemo(() => groupsFor('expense'), [categories, search])
  const incomeGroups  = useMemo(() => groupsFor('income'),  [categories, search])

  function confirmDelete() {
    if (deleting) deleteCategory(deleting.id)
    setDeleting(null)
  }

  function renderGroup(g: Group, i: number, total: number) {
    return (
      <View key={g.top.id}>
        <View style={[s.row, (g.children.length > 0 || i < total - 1) && s.rowBorder]}>
          <View style={[s.icon, { backgroundColor: catBgColor(g.top) }]}>
            <Text style={{ fontSize: 18 }}>{g.top.icon}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{g.top.name}</Text>
            {g.children.length > 0 && (
              <Text style={s.meta}>{g.children.length} subcategor{g.children.length === 1 ? 'y' : 'ies'}</Text>
            )}
          </View>
          <View style={s.actions}>
            <TouchableOpacity style={s.actionBtn} onPress={() => setEditing(g.top)}>
              <PencilIcon size={13} color={MUTED} />
            </TouchableOpacity>
            <TouchableOpacity style={s.actionBtn} onPress={() => setDeleting(g.top)}>
              <TrashIcon size={13} color={RED} />
            </TouchableOpacity>
          </View>
        </View>
        {g.children.map((c, j) => (
          <View key={c.id} style={[s.row, s.childRow, (j < g.children.length - 1 || i < total - 1) && s.rowBorder]}>
            <View style={[s.icon, s.childIcon, { backgroundColor: catBgColor(c) }]}>
              <Text style={{ fontSize: 15 }}>{c.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{c.name}</Text>
              <Text style={s.meta}>{g.top.name}</Text>
            </View>
            <View style={s.actions}>
              <TouchableOpacity style={s.actionBtn} onPress={() => setEditing(c)}>
                <PencilIcon size={13} color={MUTED} />
              </TouchableOpacity>
              <TouchableOpacity style={s.actionBtn} onPress={() => setDeleting(c)}>
                <TrashIcon size={13} color={RED} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>
    )
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
          <ChevronLeftIcon size={22} color={TEXT} />
        </TouchableOpacity>
        <Text style={s.title}>Categories</Text>
        <TouchableOpacity style={s.fab} onPress={() => setAdding(true)}>
          <Text style={s.fabIcon}>+</Text>
        </TouchableOpacity>
      </View>

      <View style={s.searchWrap}>
        <TextInput
          style={s.searchInput}
          placeholder="Search categories..."
          placeholderTextColor={MUTED}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <ScrollView style={s.scroll}>
        {expenseGroups.length > 0 && (
          <>
            <Text style={s.sectionLabel}>EXPENSE</Text>
            <View style={s.cardOuter}>
              <View style={s.cardInner}>
                {expenseGroups.map((g, i) => renderGroup(g, i, expenseGroups.length))}
              </View>
            </View>
          </>
        )}

        {incomeGroups.length > 0 && (
          <>
            <Text style={[s.sectionLabel, { marginTop: 24 }]}>INCOME</Text>
            <View style={s.cardOuter}>
              <View style={s.cardInner}>
                {incomeGroups.map((g, i) => renderGroup(g, i, incomeGroups.length))}
              </View>
            </View>
          </>
        )}

        {expenseGroups.length === 0 && incomeGroups.length === 0 && (
          <View style={s.empty}>
            <Text style={s.emptyTxt}>No categories found</Text>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      <CategoryFormModal
        visible={adding}
        onClose={() => setAdding(false)}
        categories={categories}
        onSubmit={c => { addCategory(c); setAdding(false) }}
      />

      <CategoryFormModal
        visible={!!editing}
        initial={editing}
        categories={categories}
        onClose={() => setEditing(null)}
        onSubmit={c => { if (editing) updateCategory({ ...editing, ...c }); setEditing(null) }}
      />

      {/* Delete confirmation */}
      {deleting && (
        <Modal transparent animationType="fade">
          <Pressable style={d.overlay} onPress={() => setDeleting(null)}>
            <View style={d.dialog}>
              <Text style={d.title}>Delete "{deleting.name}"?</Text>
              <Text style={d.body}>
                {categories.some(c => c.parentId === deleting.id)
                  ? 'This will also delete its subcategories. This action cannot be undone.'
                  : 'This action cannot be undone.'}
              </Text>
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

function CategoryFormModal({ visible, initial, categories, onClose, onSubmit }: {
  visible: boolean
  initial?: Category | null
  categories: Category[]
  onClose: () => void
  onSubmit: (c: Omit<Category, 'id'>) => void
}) {
  const isEdit = !!initial
  const [name, setName] = useState(initial?.name ?? '')
  const [icon, setIcon] = useState(initial?.icon ?? '🏷️')
  const [type, setType] = useState<'expense' | 'income'>(initial?.type ?? 'expense')
  const [parentId, setParentId] = useState<string | null>(initial?.parentId ?? null)

  // Reset fields whenever a different (or no) category is being edited
  const key = initial?.id ?? 'new'
  const [lastKey, setLastKey] = useState(key)
  if (key !== lastKey) {
    setLastKey(key)
    setName(initial?.name ?? '')
    setIcon(initial?.icon ?? '🏷️')
    setType(initial?.type ?? 'expense')
    setParentId(initial?.parentId ?? null)
  }

  const topLevelOptions = categories.filter(c => c.type === type && !c.parentId && c.id !== initial?.id)

  function submit() {
    if (!name.trim()) return
    onSubmit({ name: name.trim(), icon: icon.trim() || '🏷️', type, parentId })
  }

  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={d.overlay} onPress={onClose}>
        <Pressable style={d.dialog} onPress={e => e.stopPropagation()}>
          <Text style={d.title}>{isEdit ? 'Edit category' : 'New category'}</Text>

          <View style={f.fieldRow}>
            <TextInput
              style={f.iconInput}
              value={icon}
              onChangeText={setIcon}
              maxLength={4}
              placeholder="🏷️"
            />
            <TextInput
              style={f.nameInput}
              value={name}
              onChangeText={setName}
              placeholder="Category name"
              placeholderTextColor={MUTED}
            />
          </View>

          {!isEdit && (
            <>
              <Text style={f.label}>TYPE</Text>
              <View style={f.chipsRow}>
                {(['expense', 'income'] as const).map(t => (
                  <TouchableOpacity key={t} style={[f.chip, type === t && f.chipActive]}
                    onPress={() => { setType(t); setParentId(null) }}>
                    <Text style={[f.chipTxt, type === t && f.chipTxtActive]}>
                      {t === 'expense' ? 'Expense' : 'Income'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={f.label}>PARENT</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
                <View style={f.chipsRow}>
                  <TouchableOpacity style={[f.chip, parentId === null && f.chipActive]}
                    onPress={() => setParentId(null)}>
                    <Text style={[f.chipTxt, parentId === null && f.chipTxtActive]}>None</Text>
                  </TouchableOpacity>
                  {topLevelOptions.map(c => (
                    <TouchableOpacity key={c.id} style={[f.chip, parentId === c.id && f.chipActive]}
                      onPress={() => setParentId(c.id)}>
                      <Text style={[f.chipTxt, parentId === c.id && f.chipTxtActive]}>{c.icon} {c.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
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
  searchWrap:  { paddingHorizontal: 20, marginBottom: 12 },
  searchInput: { backgroundColor: CARD, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10,
                 fontSize: 14, fontFamily: Fonts.sans, color: TEXT,
                 borderWidth: StyleSheet.hairlineWidth, borderColor: LINE },
  scroll:        { flex: 1, paddingHorizontal: 20 },
  sectionLabel:  { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 10 },
  cardOuter:     { borderRadius: 16, marginBottom: 4,
                   borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  cardInner:     { backgroundColor: CARD, borderRadius: 16, overflow: 'hidden' },
  row:           { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  childRow:      { paddingLeft: 30 },
  rowBorder:     { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  icon:          { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  childIcon:     { width: 30, height: 30, borderRadius: 15 },
  name:          { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  meta:          { fontSize: 12, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  actions:       { flexDirection: 'row', gap: 2 },
  actionBtn:     { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  empty:         { alignItems: 'center', paddingVertical: 60 },
  emptyTxt:      { color: MUTED, fontFamily: Fonts.sans, fontSize: 14 },
})

const d = StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  dialog:     { backgroundColor: CARD, borderRadius: 16, padding: 24, width: 320, gap: 12 },
  title:      { fontSize: 16, fontFamily: Fonts.sansBold, color: TEXT },
  body:       { fontSize: 13, fontFamily: Fonts.sans, color: MUTED, lineHeight: 20 },
  footer:     { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn:  { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E0DDD8', alignItems: 'center' },
  cancelTxt:  { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  deleteBtn:  { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: RED, alignItems: 'center' },
  deleteTxt:  { fontSize: 14, fontFamily: Fonts.sansBold, color: '#FFF' },
})

const f = StyleSheet.create({
  fieldRow:   { flexDirection: 'row', gap: 8 },
  iconInput:  { width: 56, textAlign: 'center', backgroundColor: BG, borderRadius: 10, paddingVertical: 10,
                fontSize: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: LINE },
  nameInput:  { flex: 1, backgroundColor: BG, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
                fontSize: 14, fontFamily: Fonts.sans, color: TEXT, borderWidth: StyleSheet.hairlineWidth, borderColor: LINE },
  label:      { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginTop: 6 },
  chipsRow:   { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip:       { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#E0DDD8', backgroundColor: BG },
  chipActive: { backgroundColor: TEXT, borderColor: TEXT },
  chipTxt:    { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  chipTxtActive: { color: '#FFF', fontFamily: Fonts.sansMedium },
  saveBtn:    { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: TEXT, alignItems: 'center' },
})
