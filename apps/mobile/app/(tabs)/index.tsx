import { useMemo, useState } from 'react'
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import Svg, { Circle, Polyline } from 'react-native-svg'
import { Colors, Fonts, Shadow } from '../../theme'
import { EnsoIcon } from '../../components/icons/EnsoIcon'
import { SearchIcon } from '../../components/icons/SearchIcon'
import { AddTransactionSheet } from '../../components/AddTransactionSheet'
import { SearchModal } from '../../components/modals/SearchModal'
import { useStore, Budget } from '../../store'
import { catBgColor, heatColor, segColor, fmtAmt, fmtDate, fmtTime, today, yesterday } from '../../lib/format'

const { bg: BG, card: CARD, text: TEXT, muted: MUTED, green: GREEN, red: RED, line: LINE, divider: DIV } = Colors

// ── Net worth sparkline (6 mock months, positive trend) ───────────────────────
const SPARK_POINTS = '0,36 16,30 32,32 48,22 64,16 80,8'

function Sparkline() {
  return (
    <Svg width={80} height={40} viewBox="0 0 80 40">
      <Polyline
        points={SPARK_POINTS}
        fill="none"
        stroke={GREEN}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

// ── Budget pulse card (condensed monthly budget) ───────────────────────────────

function BudgetPulseCard({ budget }: { budget: Budget }) {
  const { name, spent, limit, rollover } = budget
  const over = spent > limit
  const left = limit - spent
  const pct  = Math.min(spent / limit, 1)

  return (
    <View style={s.pulseCard}>
      <View style={s.pulseTopRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.pulseName} numberOfLines={1}>{name}</Text>
          {rollover && (
            <View style={s.pulseBadge}>
              <Text style={s.pulseBadgeTxt}>Rollover</Text>
            </View>
          )}
        </View>
      </View>
      <Text style={[s.pulseRemaining, { color: over ? RED : GREEN }]}>
        {over ? `-৳${Math.abs(left).toLocaleString()}` : `৳${left.toLocaleString()}`} {over ? 'over' : 'left'}
      </Text>
      <View style={s.barBg}>
        <View style={[s.barFill, { width: `${pct * 100}%` as any, backgroundColor: over ? RED : TEXT }]} />
      </View>
      <View style={s.barMeta}>
        <Text style={s.barMetaTxt}>৳{spent.toLocaleString()} of ৳{limit.toLocaleString()}</Text>
      </View>
    </View>
  )
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter()
  const { transactions, accounts, categories, budgets } = useStore()
  const [showAdd, setShowAdd] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null)

  const YEAR  = 2026
  const MONTH = 5 // 0-indexed June

  // ── Net worth (assets vs liabilities)
  const assetAccounts = accounts.filter(a => a.balance >= 0)
  const liabAccounts  = accounts.filter(a => a.balance < 0)
  const totalAssets   = assetAccounts.reduce((s, a) => s + a.balance, 0)
  const totalLiab     = liabAccounts.reduce((s, a) => s + a.balance, 0)
  const netWorth      = totalAssets + totalLiab

  // ── This-month stats
  const monthPrefix = `${YEAR}-${String(MONTH + 1).padStart(2,'0')}`
  const monthTxns   = transactions.filter(t => t.date.startsWith(monthPrefix))
  const monthExp    = monthTxns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const monthInc    = monthTxns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const netFlow     = monthInc - monthExp

  // ── Recent activity grouped by date
  const recentGroups = useMemo(() => {
    const sorted = [...transactions].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
    const map: Record<string, typeof transactions> = {}
    for (const t of sorted.slice(0, 15)) {
      if (!map[t.date]) map[t.date] = []
      map[t.date].push(t)
    }
    return Object.entries(map).slice(0, 4)
  }, [transactions])

  function dateLabel(iso: string) {
    if (iso === today()) return 'TODAY'
    if (iso === yesterday()) return 'YESTERDAY'
    return fmtDate(iso).toUpperCase()
  }
  function groupTotal(txns: typeof transactions) {
    return txns.reduce((s, t) => s + (t.type === 'expense' ? -t.amount : t.type === 'income' ? t.amount : 0), 0)
  }

  // ── Heatmap — days in June 2026
  const daysInMonth = 30
  const firstDow    = new Date(YEAR, MONTH, 1).getDay()
  const dailyExp: Record<number, number> = {}
  for (const t of transactions) {
    if (t.type !== 'expense') continue
    if (!t.date.startsWith(monthPrefix)) continue
    const day = parseInt(t.date.slice(8))
    dailyExp[day] = (dailyExp[day] ?? 0) + t.amount
  }
  const maxDay = Math.max(...Object.values(dailyExp), 1)

  // ── Donut — top categories by spend
  const catMap = Object.fromEntries(categories.map(c => [c.id, c]))
  const catSpend: Record<string, number> = {}
  for (const t of transactions.filter(t => t.type === 'expense' && t.categoryId)) {
    const cid = t.categoryId!
    catSpend[cid] = (catSpend[cid] ?? 0) + t.amount
  }
  const topCats = Object.entries(catSpend).sort((a,b) => b[1]-a[1]).slice(0, 6)
  const donutTotal = topCats.reduce((s, [,v]) => s + v, 0) || 1
  const maxCatSpend = topCats[0]?.[1] ?? 1

  const R = 52, C = 2 * Math.PI * R
  let cum = 0
  const slices = topCats.map(([cid, amount], i) => {
    const share = amount / donutTotal
    const dash   = share * C
    const offset = C * (1 - cum)
    cum += share
    return { cid, amount, dash, offset, color: segColor(i) }
  })

  const activeCat = selectedCatId ? catMap[selectedCatId] : null
  const activeAmt = selectedCatId ? (catSpend[selectedCatId] ?? 0) : monthExp

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={s.header}>
          <View>
            <Text style={s.dateLabel}>SATURDAY · JUN 5</Text>
            <Text style={s.monthYear}>June{'\n'}2026</Text>
          </View>
          <View style={s.headerActions}>
            <TouchableOpacity style={s.iconBtn} onPress={() => setSearchOpen(true)}><SearchIcon size={20} color={MUTED} /></TouchableOpacity>
            <TouchableOpacity style={s.fab} onPress={() => setShowAdd(true)}>
              <Text style={s.fabIcon}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Net Worth Card */}
        <View style={s.netCard}>
          <View style={s.netCardInner}>
            <View style={{ flex: 1 }}>
              <View style={s.cardTopRow}>
                <Text style={s.cardLabel}>NET WORTH</Text>
                <EnsoIcon size={28} color="#D0CEC9" />
              </View>
              <Text style={s.netWorth}>৳{netWorth.toLocaleString()}</Text>
              <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }}>
                <Text style={[s.assetLabel, { color: GREEN }]}>৳{totalAssets.toLocaleString()} assets</Text>
                {totalLiab < 0 && (
                  <Text style={[s.assetLabel, { color: RED }]}>-৳{Math.abs(totalLiab).toLocaleString()} debts</Text>
                )}
              </View>
            </View>
            <View style={s.sparkWrap}>
              <Sparkline />
            </View>
          </View>
        </View>

        {/* Unified Stat Cluster */}
        <View style={s.statCluster}>
          <View style={s.statRow}>
            <View style={s.statCell}>
              <Text style={s.statLabel}>SPENDING</Text>
              <Text style={[s.statValue, { color: RED }]}>{fmtAmt(monthExp, true)}</Text>
              <Text style={s.statSub}>this month</Text>
            </View>
            <View style={[s.statCell, s.cellBorderL]}>
              <Text style={s.statLabel}>INCOME</Text>
              <Text style={[s.statValue, { color: GREEN }]}>{fmtAmt(monthInc)}</Text>
              <Text style={s.statSub}>this month</Text>
            </View>
          </View>
          <View style={[s.statRow, s.rowBorderT]}>
            <View style={s.statCell}>
              <Text style={s.statLabel}>NET FLOW</Text>
              <Text style={[s.statValue, { color: netFlow >= 0 ? GREEN : RED }]}>
                {fmtAmt(Math.abs(netFlow), netFlow < 0)}
              </Text>
              <Text style={s.statSub}>June</Text>
            </View>
            <View style={[s.statCell, s.cellBorderL]}>
              <Text style={s.statLabel}>WALLETS</Text>
              <Text style={[s.statValue, { color: TEXT }]}>{String(assetAccounts.length)}</Text>
              <Text style={s.statSub} numberOfLines={1}>
                {assetAccounts.length} accounts · {liabAccounts.length} {liabAccounts.length === 1 ? 'liability' : 'liabilities'}
              </Text>
            </View>
          </View>
        </View>

        {/* Recent Activity */}
        <View style={s.sectionHeader}>
          <Text style={s.sectionTitle}>Recent activity</Text>
          <TouchableOpacity onPress={() => router.navigate('/transactions')}>
            <Text style={s.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>

        {recentGroups.map(([date, txns]) => {
          const total = groupTotal(txns)
          return (
            <View key={date}>
              <View style={s.dateRow}>
                <Text style={s.dateGroup}>{dateLabel(date)}</Text>
                <Text style={[s.dateTotal, { color: total >= 0 ? GREEN : RED }]}>
                  {total >= 0 ? '+' : '-'}৳{Math.abs(total).toLocaleString()}
                </Text>
              </View>
              {txns.map(t => {
                const cat = t.categoryId ? catMap[t.categoryId] : null
                return (
                  <View key={t.id} style={s.txnRow}>
                    <View style={[s.txnIcon, { backgroundColor: catBgColor(cat) }]}>
                      <Text style={{ fontSize: 20 }}>{cat?.icon ?? (t.type === 'income' ? '💰' : '💸')}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.txnName}>{t.note || cat?.name || t.type}</Text>
                      <Text style={s.txnMeta}>{cat?.name ?? t.type} · {fmtTime(t.time)}</Text>
                    </View>
                    <Text style={[s.txnAmount, { color: t.type === 'expense' ? RED : GREEN }]}>
                      {t.type === 'expense' ? '-' : '+'}৳{t.amount.toLocaleString()}
                    </Text>
                  </View>
                )
              })}
            </View>
          )
        })}

        {/* Daily Spending Heatmap */}
        <Text style={[s.sectionTitle, { marginTop: 24, marginBottom: 12 }]}>Daily spending</Text>
        <View style={s.card}>
          <View style={s.heatGrid}>
            {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
              <Text key={d} style={s.heatHeader}>{d}</Text>
            ))}
            {Array(firstDow).fill(null).map((_, i) => (
              <View key={`pad-${i}`} style={s.heatCell} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
              const exp = dailyExp[day] ?? 0
              const pct = exp / maxDay
              return (
                <View key={day} style={[s.heatCell, { backgroundColor: heatColor(pct) }]}>
                  <Text style={[s.heatDay, day === 5 && s.heatDayToday]}>{day}</Text>
                </View>
              )
            })}
          </View>
        </View>

        {/* Budget Pulse */}
        <Text style={[s.sectionTitle, { marginTop: 24, marginBottom: 12 }]}>Budget pulse</Text>
        <View style={s.pulseGrid}>
          {budgets.filter(b => b.kind === 'monthly').map(b => <BudgetPulseCard key={b.id} budget={b} />)}
        </View>

        {/* Spending Donut + Top Categories */}
        <Text style={[s.sectionTitle, { marginTop: 24, marginBottom: 12 }]}>Spending breakdown</Text>
        <View style={s.card}>
          <View style={s.donutRow}>
            <View style={{ position: 'relative', width: 140, height: 140 }}>
              <Svg width={140} height={140} viewBox="0 0 140 140">
                <Circle cx={70} cy={70} r={R} fill="none" stroke="#F0EDE8" strokeWidth={28} />
                {slices.map(sl => (
                  <Circle
                    key={sl.cid}
                    cx={70} cy={70} r={R}
                    fill="none"
                    stroke={sl.color}
                    strokeWidth={28}
                    strokeDasharray={`${sl.dash} ${C - sl.dash}`}
                    strokeDashoffset={sl.offset}
                    transform="rotate(-90 70 70)"
                    opacity={selectedCatId && selectedCatId !== sl.cid ? 0.25 : 1}
                  />
                ))}
              </Svg>
              <View style={s.donutCentre}>
                <Text style={s.donutCentreLabel}>{activeCat ? activeCat.name : 'SPENT'}</Text>
                <Text style={s.donutCentreAmt}>৳{activeAmt.toLocaleString()}</Text>
              </View>
            </View>

            <View style={{ flex: 1, marginLeft: 16, justifyContent: 'center' }}>
              {slices.slice(0, 4).map((sl) => {
                const cat = catMap[sl.cid]
                return (
                  <View key={sl.cid} style={s.legendRow}>
                    <View style={[s.legendDot, { backgroundColor: sl.color }]} />
                    <Text style={s.legendTxt} numberOfLines={1}>{cat?.icon} {cat?.name ?? sl.cid}</Text>
                  </View>
                )
              })}
            </View>
          </View>

          <View style={{ marginTop: 16 }}>
            {topCats.map(([cid, amount], i) => {
              const cat = catMap[cid]
              const isSelected = selectedCatId === cid
              return (
                <TouchableOpacity key={cid}
                  style={[s.catRow, i < topCats.length - 1 && s.catRowBorder]}
                  onPress={() => setSelectedCatId(isSelected ? null : cid)}>
                  <View style={s.catRowTop}>
                    <Text style={s.catName}>{cat?.icon} {cat?.name ?? cid}</Text>
                    <Text style={[s.catAmt, { color: RED }]}>-৳{amount.toLocaleString()}</Text>
                  </View>
                  <View style={s.barBg}>
                    <View style={[s.barFill, { width: `${(amount / maxCatSpend) * 100}%` as any,
                      backgroundColor: segColor(i), opacity: isSelected ? 1 : 0.6 }]} />
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      <AddTransactionSheet visible={showAdd} onClose={() => setShowAdd(false)} />
      <SearchModal visible={searchOpen} onClose={() => setSearchOpen(false)} />
    </SafeAreaView>
  )
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: BG },
  scroll:        { flex: 1, paddingHorizontal: 20 },
  header:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 20, paddingBottom: 16 },
  dateLabel:     { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 4 },
  monthYear:     { fontSize: 40, fontFamily: Fonts.serif, color: TEXT, lineHeight: 46 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10 },
  iconBtn:       { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  fab:           { width: 40, height: 40, borderRadius: 20, backgroundColor: TEXT, alignItems: 'center', justifyContent: 'center' },
  fabIcon:       { color: '#FFF', fontSize: 22, lineHeight: 24 },

  // Net worth card with sparkline
  netCard:       { borderRadius: 16, marginBottom: 12,
                   borderWidth: StyleSheet.hairlineWidth, borderColor: LINE,
                   backgroundColor: CARD, ...Shadow },
  netCardInner:  { flexDirection: 'row', alignItems: 'flex-start', padding: 16 },
  sparkWrap:     { justifyContent: 'flex-end', paddingBottom: 4, paddingLeft: 8 },
  cardTopRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  cardLabel:     { fontSize: 10, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.8 },
  netWorth:      { fontSize: 34, fontFamily: Fonts.mono, color: TEXT },
  assetLabel:    { fontSize: 12, fontFamily: Fonts.sans },

  // Unified stat cluster
  statCluster:   { backgroundColor: CARD, borderRadius: 16, marginBottom: 24,
                   borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  statRow:       { flexDirection: 'row' },
  rowBorderT:    { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
  statCell:      { flex: 1, padding: 14 },
  cellBorderL:   { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: LINE },
  statLabel:     { fontSize: 10, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.6, marginBottom: 4 },
  statValue:     { fontSize: 20, fontFamily: Fonts.mono, marginBottom: 2 },
  statSub:       { fontSize: 11, color: MUTED, fontFamily: Fonts.sans },

  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle:  { fontSize: 16, fontFamily: Fonts.sansBold, color: TEXT },
  seeAll:        { fontSize: 13, color: MUTED, fontFamily: Fonts.sans },
  dateRow:       { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, marginTop: 4 },
  dateGroup:     { fontSize: 11, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.5 },
  dateTotal:     { fontSize: 11, fontFamily: Fonts.sansMedium },
  txnRow:        { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  txnIcon:       { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  txnName:       { fontSize: 14, fontFamily: Fonts.sansMedium, color: TEXT },
  txnMeta:       { fontSize: 12, color: MUTED, fontFamily: Fonts.sans, marginTop: 1 },
  txnAmount:     { fontSize: 14, fontFamily: Fonts.mono },

  // Generic card (heatmap, donut)
  card:          { backgroundColor: CARD, borderRadius: 16, padding: 16, marginBottom: 12,
                   borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },

  // Heatmap
  heatGrid:      { flexDirection: 'row', flexWrap: 'wrap' },
  heatHeader:    { width: `${100/7}%` as any, textAlign: 'center', fontSize: 9, color: MUTED, fontFamily: Fonts.sansMedium, paddingBottom: 6 },
  heatCell:      { width: `${100/7}%` as any, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 3 },
  heatDay:       { fontSize: 9, color: TEXT, fontFamily: Fonts.sans, opacity: 0.7 },
  heatDayToday:  { fontFamily: Fonts.sansBold, opacity: 1 },

  // Donut
  donutRow:         { flexDirection: 'row', alignItems: 'center' },
  donutCentre:      { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  donutCentreLabel: { fontSize: 8, color: MUTED, fontFamily: Fonts.sansMedium, letterSpacing: 0.5, textTransform: 'uppercase' },
  donutCentreAmt:   { fontSize: 12, fontFamily: Fonts.mono, color: TEXT },
  legendRow:        { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  legendDot:        { width: 8, height: 8, borderRadius: 4 },
  legendTxt:        { fontSize: 11, color: TEXT, fontFamily: Fonts.sans, flex: 1 },

  // Top categories
  catRow:        { paddingVertical: 10 },
  catRowBorder:  { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: DIV },
  catRowTop:     { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  catName:       { fontSize: 13, fontFamily: Fonts.sans, color: TEXT },
  catAmt:        { fontSize: 13, fontFamily: Fonts.mono },
  barBg:         { height: 4, backgroundColor: '#F0EDE8', borderRadius: 2, overflow: 'hidden' },
  barFill:       { height: 4, borderRadius: 2 },

  // Budget pulse
  pulseGrid:     { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 12 },
  pulseCard:     { width: '48%', backgroundColor: CARD, borderRadius: 16, padding: 12, marginBottom: 12,
                   borderWidth: StyleSheet.hairlineWidth, borderColor: LINE, ...Shadow },
  pulseTopRow:   { marginBottom: 8 },
  pulseName:     { fontSize: 13, fontFamily: Fonts.sansMedium, color: TEXT },
  pulseBadge:    { marginTop: 3, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#E0DDD8', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  pulseBadgeTxt: { fontSize: 10, color: MUTED, fontFamily: Fonts.sans },
  pulseRemaining: { fontSize: 15, fontFamily: Fonts.mono, marginBottom: 6 },
  barMeta:       { flexDirection: 'row', justifyContent: 'space-between' },
  barMetaTxt:    { fontSize: 11, color: MUTED, fontFamily: Fonts.sans },
})
