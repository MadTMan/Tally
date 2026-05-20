'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useUser } from '@/hooks/useUser'
import { useCategories, softDeleteCategory } from '@/hooks/useCategories'
import { CategoryForm } from '@/components/categories/CategoryForm'
import { createClient } from '@/lib/supabase/client'
import { db } from '@/lib/db'
import { format } from 'date-fns'
import { toast } from 'sonner'
import type { Category } from '@/types'

export default function SettingsPage() {
  const router = useRouter()
  const { user } = useUser()
  const currency = (user?.user_metadata?.currency as string) ?? 'BDT'
  const categories = useCategories(user?.id)

  const [catFormOpen, setCatFormOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | undefined>(undefined)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function openEditCat(cat: Category) { setEditingCat(cat); setCatFormOpen(true) }
  function closeCatForm() { setCatFormOpen(false); setEditingCat(undefined) }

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
    // Delete all data server-side (including auth.users row) via security definer RPC
    const supabase = createClient()
    await supabase.rpc('delete_account')
    // Clear all local Dexie tables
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

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const parentCats = categories?.filter(c => c.parent_id === null) ?? []
  const childCats = categories?.filter(c => c.parent_id !== null) ?? []

  return (
    <div className="page">
      {catFormOpen && user && (
        <CategoryForm userId={user.id} category={editingCat} onClose={closeCatForm} />
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Account and preferences</p>
        </div>
      </div>

      {/* Account info */}
      <div className="surface surface-pad" style={{ marginBottom: 16 }}>
        <p className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 12 }}>Account</p>
        <div className="list-row">
          <span style={{ color: 'var(--muted)', fontSize: 13, width: 100 }}>Email</span>
          <span style={{ fontSize: 13 }}>{user?.email}</span>
        </div>
        <div className="list-row" style={{ borderBottom: 0 }}>
          <span style={{ color: 'var(--muted)', fontSize: 13, width: 100 }}>Currency</span>
          <span className="tag">{currency}</span>
        </div>
      </div>

      {/* Data */}
      <div className="surface surface-pad" style={{ marginBottom: 16 }}>
        <p className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 12 }}>Data</p>
        <div className="list-row" style={{ borderBottom: 0 }}>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 13, fontWeight: 500 }}>Export data</p>
            <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Download all transactions, accounts, and categories as JSON</p>
          </div>
          <button onClick={handleExport} disabled={exporting} className="btn" style={{ fontSize: 12.5, flexShrink: 0 }}>
            {exporting ? 'Exporting…' : 'Export JSON'}
          </button>
        </div>
      </div>

      {/* Categories */}
      <div className="surface" style={{ marginBottom: 16, overflow: 'hidden' }}>
        <div style={{ padding: '14px 16px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--line)' }}>
          <p className="sb-section-head" style={{ paddingLeft: 0, margin: 0 }}>Categories</p>
          <button className="btn" style={{ fontSize: 12, gap: 4 }} onClick={() => setCatFormOpen(true)}>
            <span style={{ fontSize: 14, lineHeight: 1 }}>+</span> New category
          </button>
        </div>
        {!categories?.length ? (
          <div className="empty" style={{ padding: '24px' }}>
            <p style={{ fontSize: 13 }}>No categories yet</p>
          </div>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>Category</th>
                <th>Parent</th>
                <th style={{ width: 60 }}></th>
              </tr>
            </thead>
            <tbody>
              {parentCats.map(cat => (
                <tr key={cat.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="cat-square">{cat.icon}</span>
                      <span style={{ fontWeight: 500 }}>{cat.name}</span>
                    </div>
                  </td>
                  <td><span style={{ color: 'var(--muted-2)', fontSize: 12 }}>—</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                      <button onClick={() => openEditCat(cat)} className="btn btn-ghost btn-icon" style={{ fontSize: 11 }}>Edit</button>
                      <button onClick={() => softDeleteCategory(cat.id)} className="btn btn-ghost btn-icon" style={{ fontSize: 11, color: 'var(--neg)' }}>Del</button>
                    </div>
                  </td>
                </tr>
              ))}
              {childCats.map(cat => {
                const parent = parentCats.find(p => p.id === cat.parent_id)
                return (
                  <tr key={cat.id}>
                    <td style={{ paddingLeft: 28 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="cat-square">{cat.icon}</span>
                        <span>{cat.name}</span>
                      </div>
                    </td>
                    <td><span className="tag">{parent?.icon} {parent?.name}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button onClick={() => openEditCat(cat)} className="btn btn-ghost btn-icon" style={{ fontSize: 11 }}>Edit</button>
                        <button onClick={() => softDeleteCategory(cat.id)} className="btn btn-ghost btn-icon" style={{ fontSize: 11, color: 'var(--neg)' }}>Del</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Session + danger */}
      <div className="surface surface-pad">
        <p className="sb-section-head" style={{ paddingLeft: 0, marginBottom: 12 }}>Session</p>
        <div className="list-row">
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 13, fontWeight: 500 }}>Sign out</p>
          </div>
          <button onClick={handleLogout} className="btn" style={{ color: 'var(--muted)', fontSize: 12.5 }}>Sign out</button>
        </div>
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
}
