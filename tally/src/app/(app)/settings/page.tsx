'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { X } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useAppStore } from '@/lib/store'
import { useTimeFormat } from '@/hooks/useTimeFormat'
import { createClient } from '@/lib/supabase/client'
import { db } from '@/lib/db'
import { seedDefaultCategories } from '@/lib/db/seeds'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { SUPPORTED_CURRENCIES } from '@/lib/currencies'

type Tab = 'profile' | 'currency' | 'notifications' | 'sync' | 'privacy' | 'export' | 'appearance' | 'shortcuts'

const TABS: { slug: Tab; label: string }[] = [
  { slug: 'profile',       label: 'Profile' },
  { slug: 'currency',      label: 'Currency' },
  { slug: 'notifications', label: 'Notifications' },
  { slug: 'sync',          label: 'Sync & data' },
  { slug: 'privacy',       label: 'Privacy' },
  { slug: 'export',        label: 'Export & delete' },
  { slug: 'appearance',    label: 'Appearance' },
  { slug: 'shortcuts',     label: 'Shortcuts' },
]

const MAC_SHORTCUTS = [
  { key: 'N',   action: 'New transaction' },
  { key: '⌘K',  action: 'Global search' },
  { key: 'Esc', action: 'Close modal' },
]
const WIN_SHORTCUTS = [
  { key: 'N',       action: 'New transaction' },
  { key: 'Ctrl+K',  action: 'Global search' },
  { key: 'Esc',     action: 'Close modal' },
]

const SYNCABLE_TABLES = [
  'accounts', 'transactions', 'categories', 'debt_counterparties',
  'debt_events', 'groups', 'group_memberships', 'group_expenses', 'group_expense_splits', 'budgets',
] as const

function SettingsHead({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>{title}</h2>
      {subtitle && <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>{subtitle}</p>}
    </div>
  )
}

function SettingsToggle({
  label, description, value, onChange, disabled, comingSoon,
}: {
  label: string; description?: string; value: boolean; onChange: (v: boolean) => void;
  disabled?: boolean; comingSoon?: boolean;
}) {
  return (
    <div className="list-row" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <p style={{ fontSize: 13, fontWeight: 500 }}>{label}</p>
          {comingSoon && (
            <span className="tag" style={{ fontSize: 10 }}>Coming soon</span>
          )}
        </div>
        {description && <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{description}</p>}
      </div>
      <button
        onClick={() => onChange(!value)}
        disabled={disabled || comingSoon}
        style={{
          width: 36, height: 20, borderRadius: 10, border: 'none', cursor: disabled || comingSoon ? 'not-allowed' : 'pointer',
          background: value && !comingSoon ? 'var(--ink)' : 'var(--line-2)',
          position: 'relative', transition: 'background var(--t-fast)', flexShrink: 0,
          opacity: disabled ? 0.5 : 1,
        }}>
        <span style={{
          position: 'absolute', top: 2, left: value && !comingSoon ? 18 : 2,
          width: 16, height: 16, borderRadius: '50%', background: '#fff',
          transition: 'left var(--t-fast)',
        }} />
      </button>
    </div>
  )
}

export default function SettingsPage() {
  const router = useRouter()
  const { user } = useUser()
  const { theme, setTheme } = useTheme()
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'

  const [activeTab, setActiveTab] = useState<Tab>('profile')
  const [themeMounted, setThemeMounted] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Display name
  const [displayName, setDisplayName] = useState('')
  const [editingName, setEditingName] = useState(false)
  const [savingName, setSavingName] = useState(false)

  // Password change modal
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [currentPwd, setCurrentPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [pwdError, setPwdError] = useState('')
  const [savingPwd, setSavingPwd] = useState(false)

  // Sign-out confirmation
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)

  // Reset data flow
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [showResetPassword, setShowResetPassword] = useState(false)
  const [resetPwd, setResetPwd] = useState('')
  const [resetPwdError, setResetPwdError] = useState('')
  const [resetting, setResetting] = useState(false)

  // Shortcuts OS toggle — global via Zustand (initialized from localStorage by useShortcutOs in Topbar/Sidebar)
  const shortcutOs = useAppStore(s => s.shortcutOs)
  const setShortcutOsInStore = useAppStore(s => s.setShortcutOs)

  const { timeFormat, setTimeFormat } = useTimeFormat()

  // Available currencies
  const [activeCurrencies, setActiveCurrencies] = useState<string[]>([])
  const [savingCurrencies, setSavingCurrencies] = useState(false)

  useEffect(() => {
    setThemeMounted(true)
  }, [])

  useEffect(() => {
    if (user) {
      const saved = user.user_metadata?.available_currencies as string[] | undefined
      setActiveCurrencies(saved ?? [(user.user_metadata?.currency as string) ?? 'BDT'])
      setDisplayName((user.user_metadata?.display_name as string) ?? '')
    }
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function updateActiveCurrencies(newList: string[]) {
    setSavingCurrencies(true)
    const supabase = createClient()
    await supabase.auth.updateUser({ data: { available_currencies: newList } })
    setActiveCurrencies(newList)
    setSavingCurrencies(false)
    toast('Currencies updated')
  }

  async function handleSaveDisplayName() {
    if (!user) return
    setSavingName(true)
    const supabase = createClient()
    await supabase.auth.updateUser({ data: { display_name: displayName.trim() } })
    setSavingName(false)
    setEditingName(false)
    toast('Display name updated')
  }

  async function handleChangePassword() {
    if (!user) return
    if (newPwd !== confirmPwd) { setPwdError('New passwords do not match'); return }
    if (newPwd.length < 6) { setPwdError('Password must be at least 6 characters'); return }
    setSavingPwd(true)
    setPwdError('')
    const supabase = createClient()
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email!, password: currentPwd })
    if (verifyError) { setPwdError('Current password is incorrect'); setSavingPwd(false); return }
    const { error } = await supabase.auth.updateUser({ password: newPwd })
    setSavingPwd(false)
    if (error) { setPwdError(error.message); return }
    setShowPasswordModal(false)
    setCurrentPwd(''); setNewPwd(''); setConfirmPwd(''); setPwdError('')
    toast('Password updated')
  }

  async function handleExport() {
    if (!user) return
    setExporting(true)
    const [accounts, transactions, cats, budgets, counterparties, debtEvents] = await Promise.all([
      db.accounts.where('user_id').equals(user.id).toArray(),
      db.transactions.where('user_id').equals(user.id).toArray(),
      db.categories.where('user_id').equals(user.id).toArray(),
      db.budgets.where('user_id').equals(user.id).toArray(),
      db.debt_counterparties.where('user_id').equals(user.id).toArray(),
      db.debt_events.where('user_id').equals(user.id).toArray(),
    ])
    const payload = {
      accounts, transactions, categories: cats,
      budgets, debt_counterparties: counterparties, debt_events: debtEvents,
      exportedAt: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tally-export-${format(new Date(), 'yyyy-MM-dd')}.json`
    a.click()
    URL.revokeObjectURL(url)
    setExporting(false)
    toast('Data exported')
  }

  async function handleDeleteAccount() {
    if (!user) return
    setDeleting(true)
    const supabase = createClient()
    await supabase.rpc('delete_account')
    await Promise.all([
      db.accounts.where('user_id').equals(user.id).delete(),
      db.transactions.where('user_id').equals(user.id).delete(),
      db.categories.where('user_id').equals(user.id).delete(),
      db.budgets.where('user_id').equals(user.id).delete(),
      db.debt_counterparties.where('user_id').equals(user.id).delete(),
      db.debt_events.where('user_id').equals(user.id).delete(),
      db.groups.where('user_id').equals(user.id).delete(),
      db.group_memberships.where('user_id').equals(user.id).delete(),
      db.group_expenses.where('user_id').equals(user.id).delete(),
      db.group_expense_splits.where('user_id').equals(user.id).delete(),
      db.sync_queue.clear(),
      db.watermarks.clear(),
    ])
    await supabase.auth.signOut()
    router.push('/login')
  }

  async function handleResetData() {
    if (!user) return
    setResetting(true)
    setResetPwdError('')
    const supabase = createClient()
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email!, password: resetPwd })
    if (verifyError) { setResetPwdError('Incorrect password'); setResetting(false); return }
    // Hard delete user data from server; best-effort (some group tables use group-scoped RLS)
    await Promise.all(
      SYNCABLE_TABLES.map(t => supabase.from(t).delete().eq('user_id', user.id))
    )
    // Clear local Dexie tables
    await Promise.all([
      db.accounts.where('user_id').equals(user.id).delete(),
      db.transactions.where('user_id').equals(user.id).delete(),
      db.categories.where('user_id').equals(user.id).delete(),
      db.budgets.where('user_id').equals(user.id).delete(),
      db.debt_counterparties.where('user_id').equals(user.id).delete(),
      db.debt_events.where('user_id').equals(user.id).delete(),
      db.groups.where('user_id').equals(user.id).delete(),
      db.group_memberships.where('user_id').equals(user.id).delete(),
      db.group_expenses.where('user_id').equals(user.id).delete(),
      db.group_expense_splits.where('user_id').equals(user.id).delete(),
      db.sync_queue.clear(),
    ])
    // Advance all watermarks to NOW so next pull doesn't re-download any records
    // that survived the server delete (e.g. group-scoped tables)
    const resetAt = new Date().toISOString()
    await Promise.all(
      SYNCABLE_TABLES.map(t => db.watermarks.put({ table_name: t, last_pulled_at: resetAt }))
    )
    // Re-seed default categories so the app is usable immediately after reset
    await seedDefaultCategories(user.id)
    setResetting(false)
    setShowResetPassword(false)
    setResetPwd('')
    toast('All data has been reset')
  }

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  function setShortcutOsAndSave(os: 'mac' | 'windows') {
    setShortcutOsInStore(os)
    localStorage.setItem('tally_shortcut_os', os)
  }

  function renderTab() {
    switch (activeTab) {
      case 'profile':
        return (
          <div>
            <SettingsHead title="Profile" subtitle="Your account information" />

            {/* Account info */}
            <div className="surface surface-pad" style={{ marginBottom: 20 }}>
              <div className="list-row">
                <span style={{ color: 'var(--muted)', fontSize: 13, width: 120 }}>Email</span>
                <span style={{ fontSize: 13 }}>{user?.email}</span>
              </div>
              <div className="list-row">
                <span style={{ color: 'var(--muted)', fontSize: 13, width: 120 }}>Display name</span>
                {editingName ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flex: 1 }}>
                    <input
                      autoFocus
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleSaveDisplayName(); if (e.key === 'Escape') setEditingName(false) }}
                      placeholder="Your name"
                      style={{
                        fontSize: 13, padding: '4px 8px', border: '1px solid var(--line-2)',
                        borderRadius: 'var(--r-md)', background: 'var(--surface-2)', flex: 1, maxWidth: 220,
                      }}
                    />
                    <button onClick={handleSaveDisplayName} disabled={savingName} className="btn btn-primary" style={{ fontSize: 12, padding: '4px 10px' }}>
                      {savingName ? 'Saving…' : 'Save'}
                    </button>
                    <button onClick={() => setEditingName(false)} className="btn btn-ghost" style={{ fontSize: 12, padding: '4px 10px' }}>Cancel</button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 13, color: displayName ? 'var(--ink)' : 'var(--muted-2)' }}>
                      {displayName || 'Not set'}
                    </span>
                    <button onClick={() => setEditingName(true)} style={{ fontSize: 12, color: 'var(--muted)', textDecoration: 'underline', textUnderlineOffset: 2 }}>
                      Edit
                    </button>
                  </div>
                )}
              </div>
              <div className="list-row" style={{ borderBottom: 0 }}>
                <span style={{ color: 'var(--muted)', fontSize: 13, width: 120 }}>Password</span>
                <button className="btn" style={{ fontSize: 12.5 }} onClick={() => setShowPasswordModal(true)}>
                  Change password
                </button>
              </div>
            </div>

            {/* Personalization */}
            <SettingsHead title="Personalization" subtitle="Visual preferences" />
            <div className="surface surface-pad" style={{ marginBottom: 20 }}>
              <div className="list-row" style={{ borderBottom: 0 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>Theme</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Choose between light and dark appearance</p>
                </div>
                <div className="seg">
                  <button
                    onClick={() => setTheme('light')}
                    className={themeMounted && theme === 'light' ? 'on' : ''}>
                    Light
                  </button>
                  <button
                    onClick={() => setTheme('dark')}
                    className={themeMounted && theme === 'dark' ? 'on' : ''}>
                    Dark
                  </button>
                </div>
              </div>
            </div>

            {/* Danger zone */}
            <SettingsHead title="Danger zone" />
            <div className="surface surface-pad">
              <div className="list-row" style={{ borderBottom: 0 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--neg)' }}>Reset all data</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Permanently deletes all transactions, accounts, budgets, and debts</p>
                </div>
                <button
                  onClick={() => setShowResetConfirm(true)}
                  className="btn"
                  style={{ color: 'var(--neg)', borderColor: 'var(--neg)', fontSize: 12.5, flexShrink: 0 }}>
                  Reset data
                </button>
              </div>
            </div>
          </div>
        )

      case 'currency': {
        const addable = SUPPORTED_CURRENCIES.filter(c => !activeCurrencies.includes(c.value))
        return (
          <div>
            <SettingsHead title="Currency" subtitle="Manage currencies used for debt tracking" />
            <div className="surface surface-pad">
              <div className="list-row">
                <span style={{ color: 'var(--muted)', fontSize: 13, width: 120 }}>Default</span>
                <span className="tag">{currency}</span>
              </div>
              <div className="list-row" style={{ borderBottom: 0, alignItems: 'flex-start', gap: 12 }}>
                <span style={{ color: 'var(--muted)', fontSize: 13, width: 120, paddingTop: 4 }}>Active</span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: 1, alignItems: 'center' }}>
                  {activeCurrencies.map(c => (
                    <div key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', border: '1px solid var(--line-2)', borderRadius: 6, fontSize: 12.5 }}>
                      {c}
                      {c !== currency && (
                        <button
                          onClick={() => updateActiveCurrencies(activeCurrencies.filter(x => x !== c))}
                          disabled={savingCurrencies}
                          style={{ color: 'var(--muted)', display: 'flex', lineHeight: 1, padding: 0 }}>
                          <X size={11} />
                        </button>
                      )}
                    </div>
                  ))}
                  {addable.length > 0 && (
                    <select
                      className="select-field"
                      style={{ fontSize: 12.5, padding: '4px 8px', height: 'auto' }}
                      value=""
                      disabled={savingCurrencies}
                      onChange={e => {
                        if (e.target.value) updateActiveCurrencies([...activeCurrencies, e.target.value])
                      }}>
                      <option value="">+ Add currency…</option>
                      {addable.map(c => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>
            <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 10 }}>
              Active currencies appear in the currency dropdown when logging a debt event.
            </p>
          </div>
        )
      }

      case 'notifications':
        return (
          <div>
            <SettingsHead title="Notifications" subtitle="Control how Tally alerts you" />
            <div className="surface surface-pad">
              <SettingsToggle
                label="Push notifications"
                description="Receive reminders for due debts and budget limits"
                value={false}
                onChange={() => {}}
                comingSoon
              />
            </div>
          </div>
        )

      case 'sync':
        return (
          <div>
            <SettingsHead title="Sync & data" subtitle="Cloud sync status" />
            <div className="surface surface-pad">
              <div className="list-row" style={{ borderBottom: 0 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>Sync status</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Data syncs automatically when online</p>
                </div>
                <span className="tag">Auto</span>
              </div>
            </div>
          </div>
        )

      case 'privacy':
        return (
          <div>
            <SettingsHead title="Privacy" subtitle="Security and access settings" />
            <div className="surface surface-pad">
              <SettingsToggle
                label="Biometric unlock"
                description="Use fingerprint or face ID to unlock Tally"
                value={false}
                onChange={() => {}}
                comingSoon
              />
            </div>
          </div>
        )

      case 'export':
        return (
          <div>
            <SettingsHead title="Export & delete" subtitle="Download your data or remove your account" />
            <div className="surface surface-pad" style={{ marginBottom: 16 }}>
              <p className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 12 }}>Export data</p>
              <div className="list-row">
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>Export JSON</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>All transactions, accounts, and categories</p>
                </div>
                <button onClick={handleExport} disabled={exporting} className="btn" style={{ fontSize: 12.5, flexShrink: 0 }}>
                  {exporting ? 'Exporting…' : 'Export JSON'}
                </button>
              </div>
              <div className="list-row">
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>Export CSV</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Spreadsheet-compatible format</p>
                </div>
                <button className="btn" style={{ fontSize: 12.5, flexShrink: 0 }} disabled>Coming soon</button>
              </div>
              <div className="list-row" style={{ borderBottom: 0 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>Export PDF</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Printable monthly report</p>
                </div>
                <button className="btn" style={{ fontSize: 12.5, flexShrink: 0 }} disabled>Coming soon</button>
              </div>
            </div>

            <div className="surface surface-pad">
              <p className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 12, color: 'var(--neg)' }}>Danger zone</p>
              <div className="list-row" style={{ borderBottom: 0 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--neg)' }}>Delete account</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Clears all local data and signs you out</p>
                </div>
                {!deleteConfirm ? (
                  <button onClick={() => setDeleteConfirm(true)} className="btn" style={{ color: 'var(--neg)', borderColor: 'var(--neg)', fontSize: 12.5, flexShrink: 0 }}>
                    Delete
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    <button onClick={() => setDeleteConfirm(false)} className="btn btn-ghost" style={{ fontSize: 12.5 }}>Cancel</button>
                    <button onClick={handleDeleteAccount} disabled={deleting} className="btn btn-primary" style={{ fontSize: 12.5, background: 'var(--neg)', borderColor: 'var(--neg)' }}>
                      {deleting ? 'Deleting…' : 'Confirm delete'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )

      case 'appearance':
        return (
          <div>
            <SettingsHead title="Appearance" subtitle="Visual preferences" />
            <div className="surface surface-pad">
              <div className="list-row">
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>Theme</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Also available under Profile › Personalization</p>
                </div>
                <div className="seg">
                  <button
                    onClick={() => setTheme('light')}
                    className={themeMounted && theme === 'light' ? 'on' : ''}>
                    Light
                  </button>
                  <button
                    onClick={() => setTheme('dark')}
                    className={themeMounted && theme === 'dark' ? 'on' : ''}>
                    Dark
                  </button>
                </div>
              </div>
              <div className="list-row">
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>Time Format</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>How times are displayed across the app</p>
                </div>
                <div className="seg">
                  <button
                    onClick={() => setTimeFormat('12h')}
                    className={timeFormat === '12h' ? 'on' : ''}>
                    12-hour
                  </button>
                  <button
                    onClick={() => setTimeFormat('24h')}
                    className={timeFormat === '24h' ? 'on' : ''}>
                    24-hour
                  </button>
                </div>
              </div>
              <div className="list-row" style={{ borderBottom: 0 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>Density</p>
                  <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Compact or comfortable row spacing</p>
                </div>
                <span className="tag" style={{ fontSize: 10 }}>Coming soon</span>
              </div>
            </div>
          </div>
        )

      case 'shortcuts':
        return (
          <div>
            <SettingsHead title="Keyboard shortcuts" subtitle="Quick actions available throughout the app" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <p style={{ fontSize: 12, color: 'var(--muted)' }}>Select your operating system</p>
              <div className="seg">
                <button
                  onClick={() => setShortcutOsAndSave('mac')}
                  className={shortcutOs === 'mac' ? 'on' : ''}>
                  macOS
                </button>
                <button
                  onClick={() => setShortcutOsAndSave('windows')}
                  className={shortcutOs === 'windows' ? 'on' : ''}>
                  Windows
                </button>
              </div>
            </div>
            <div className="surface">
              <table className="tbl">
                <thead>
                  <tr>
                    <th style={{ width: 180 }}>Shortcut</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(shortcutOs === 'mac' ? MAC_SHORTCUTS : WIN_SHORTCUTS).map(s => (
                    <tr key={s.key}>
                      <td>
                        <kbd style={{ fontFamily: 'var(--font-geist-mono)', fontSize: 11, padding: '2px 6px', border: '1px solid var(--line-2)', borderRadius: 4, background: 'var(--surface-2)' }}>
                          {s.key}
                        </kbd>
                      </td>
                      <td style={{ fontSize: 13 }}>{s.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Preferences and account management</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 24 }}>
        {/* Left: tab list */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="surface" style={{ overflow: 'hidden', flex: 1 }}>
            {TABS.map(t => (
              <button
                key={t.slug}
                onClick={() => setActiveTab(t.slug)}
                style={{
                  display: 'block', width: '100%', textAlign: 'left',
                  padding: '10px 14px', fontSize: 13,
                  background: activeTab === t.slug ? 'var(--hover)' : 'transparent',
                  fontWeight: activeTab === t.slug ? 500 : 400,
                  borderBottom: '1px solid var(--line)',
                  cursor: 'pointer',
                }}>
                {t.label}
              </button>
            ))}
            <button
              onClick={() => setShowSignOutConfirm(true)}
              style={{
                display: 'block', width: '100%', textAlign: 'left',
                padding: '10px 14px', fontSize: 13,
                color: 'var(--neg)',
                background: 'transparent',
                cursor: 'pointer',
              }}>
              Sign out
            </button>
          </div>
        </div>

        {/* Right: tab content */}
        <div>
          {renderTab()}
        </div>
      </div>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) { setShowPasswordModal(false); setCurrentPwd(''); setNewPwd(''); setConfirmPwd(''); setPwdError('') } }}>
          <div className="modal" style={{ width: 400 }}>
            <div className="modal-head">
              <span className="modal-title">Change password</span>
              <button onClick={() => { setShowPasswordModal(false); setCurrentPwd(''); setNewPwd(''); setConfirmPwd(''); setPwdError('') }} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Current password</label>
                <input
                  type="password"
                  value={currentPwd}
                  onChange={e => setCurrentPwd(e.target.value)}
                  placeholder="Enter current password"
                  style={{ width: '100%', fontSize: 13, padding: '7px 10px', border: '1px solid var(--line-2)', borderRadius: 'var(--r-md)', background: 'var(--surface-2)' }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>New password</label>
                <input
                  type="password"
                  value={newPwd}
                  onChange={e => setNewPwd(e.target.value)}
                  placeholder="At least 6 characters"
                  style={{ width: '100%', fontSize: 13, padding: '7px 10px', border: '1px solid var(--line-2)', borderRadius: 'var(--r-md)', background: 'var(--surface-2)' }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Confirm new password</label>
                <input
                  type="password"
                  value={confirmPwd}
                  onChange={e => setConfirmPwd(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleChangePassword() }}
                  placeholder="Repeat new password"
                  style={{ width: '100%', fontSize: 13, padding: '7px 10px', border: '1px solid var(--line-2)', borderRadius: 'var(--r-md)', background: 'var(--surface-2)' }}
                />
              </div>
              {pwdError && <p style={{ fontSize: 12, color: 'var(--neg)' }}>{pwdError}</p>}
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => { setShowPasswordModal(false); setCurrentPwd(''); setNewPwd(''); setConfirmPwd(''); setPwdError('') }}>Cancel</button>
              <button className="btn btn-primary" onClick={handleChangePassword} disabled={savingPwd || !currentPwd || !newPwd || !confirmPwd}>
                {savingPwd ? 'Updating…' : 'Update password'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sign-Out Confirmation Modal */}
      {showSignOutConfirm && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowSignOutConfirm(false) }}>
          <div className="modal" style={{ width: 360 }}>
            <div className="modal-head">
              <span className="modal-title">Sign out of Tally?</span>
              <button onClick={() => setShowSignOutConfirm(false)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px' }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>Your local data will remain on this device. You can sign back in at any time.</p>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setShowSignOutConfirm(false)}>Cancel</button>
              <button className="btn btn-primary" style={{ background: 'var(--neg)', borderColor: 'var(--neg)' }} onClick={handleLogout}>
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Data — Step 1: Confirmation */}
      {showResetConfirm && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowResetConfirm(false) }}>
          <div className="modal" style={{ width: 400 }}>
            <div className="modal-head">
              <span className="modal-title">Reset all data?</span>
              <button onClick={() => setShowResetConfirm(false)} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px' }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>
                This will permanently delete all your transactions, accounts, budgets, and debts — both locally and from the cloud. <strong style={{ color: 'var(--ink)' }}>This cannot be undone.</strong>
              </p>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setShowResetConfirm(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ background: 'var(--neg)', borderColor: 'var(--neg)' }}
                onClick={() => { setShowResetConfirm(false); setShowResetPassword(true) }}>
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Data — Step 2: Password Verification */}
      {showResetPassword && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) { setShowResetPassword(false); setResetPwd(''); setResetPwdError('') } }}>
          <div className="modal" style={{ width: 400 }}>
            <div className="modal-head">
              <span className="modal-title">Confirm with password</span>
              <button onClick={() => { setShowResetPassword(false); setResetPwd(''); setResetPwdError('') }} style={{ color: 'var(--muted)', display: 'flex' }}><X size={14} /></button>
            </div>
            <div className="modal-body" style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>Enter your password to confirm the data reset.</p>
              <input
                type="password"
                autoFocus
                value={resetPwd}
                onChange={e => setResetPwd(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleResetData() }}
                placeholder="Your password"
                style={{ width: '100%', fontSize: 13, padding: '7px 10px', border: '1px solid var(--line-2)', borderRadius: 'var(--r-md)', background: 'var(--surface-2)' }}
              />
              {resetPwdError && <p style={{ fontSize: 12, color: 'var(--neg)' }}>{resetPwdError}</p>}
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => { setShowResetPassword(false); setResetPwd(''); setResetPwdError('') }}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ background: 'var(--neg)', borderColor: 'var(--neg)' }}
                onClick={handleResetData}
                disabled={resetting || !resetPwd}>
                {resetting ? 'Resetting…' : 'Confirm & reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
