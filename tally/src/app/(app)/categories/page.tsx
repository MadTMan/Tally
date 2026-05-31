'use client'
import { useState } from 'react'
import { Search, X as XIcon, Pencil, Trash2 } from 'lucide-react'
import { useUser } from '@/hooks/useUser'
import { useCategories, softDeleteCategory } from '@/hooks/useCategories'
import { CategoryForm } from '@/components/categories/CategoryForm'
import type { Category } from '@/types'

function buildTreeRows(cats: Category[]) {
  const parents = cats.filter(c => c.parent_id === null)
  const children = cats.filter(c => c.parent_id !== null)
  const rows: Array<{ cat: Category; isChild: boolean; parentCat?: Category }> = []
  for (const parent of parents) {
    rows.push({ cat: parent, isChild: false })
    for (const child of children.filter(c => c.parent_id === parent.id)) {
      rows.push({ cat: child, isChild: true, parentCat: parent })
    }
  }
  for (const child of children) {
    if (!rows.some(r => r.cat.id === child.id)) {
      rows.push({ cat: child, isChild: true })
    }
  }
  return rows
}

export default function CategoriesPage() {
  const { user } = useUser()
  const categories = useCategories(user?.id)

  const [catFormOpen, setCatFormOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | undefined>(undefined)
  const [catSearch, setCatSearch] = useState('')

  function openEditCat(cat: Category) { setEditingCat(cat); setCatFormOpen(true) }
  function closeCatForm() { setCatFormOpen(false); setEditingCat(undefined) }

  const allCats = categories ?? []
  const q = catSearch.trim().toLowerCase()

  const expenseRows = buildTreeRows(allCats.filter(c => c.type === 'expense'))
  const incomeRows  = buildTreeRows(allCats.filter(c => c.type === 'income'))

  const filteredExpense = q ? expenseRows.filter(r => r.cat.name.toLowerCase().includes(q)) : expenseRows
  const filteredIncome  = q ? incomeRows.filter(r => r.cat.name.toLowerCase().includes(q))  : incomeRows

  return (
    <div className="page">
      {catFormOpen && user && (
        <CategoryForm userId={user.id} category={editingCat} onClose={closeCatForm} />
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Categories</h1>
          <p className="page-sub">Manage your categories</p>
        </div>
      </div>

      <div className="surface" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--line)' }}>
          <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
            <Search size={12} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', pointerEvents: 'none' }} />
            <input
              type="text"
              value={catSearch}
              onChange={e => setCatSearch(e.target.value)}
              placeholder="Search…"
              className="input"
              style={{ paddingLeft: 26, paddingRight: catSearch ? 26 : 10, height: 28, fontSize: 12 }}
            />
            {catSearch && (
              <button
                type="button"
                onClick={() => setCatSearch('')}
                style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', display: 'flex' }}>
                <XIcon size={11} />
              </button>
            )}
          </div>
          <button className="btn" style={{ fontSize: 12, gap: 4, flexShrink: 0 }} onClick={() => setCatFormOpen(true)}>
            <span style={{ fontSize: 14, lineHeight: 1 }}>+</span> New
          </button>
        </div>

        {!categories?.length ? (
          <div className="empty" style={{ padding: '24px' }}>
            <p style={{ fontSize: 13 }}>No categories yet</p>
          </div>
        ) : filteredExpense.length === 0 && filteredIncome.length === 0 ? (
          <div className="empty" style={{ padding: '24px' }}>
            <p style={{ fontSize: 13 }}>No results for &ldquo;{catSearch}&rdquo;</p>
          </div>
        ) : (
          <>
            {filteredExpense.length > 0 && (
              <>
                <div style={{ padding: '8px 16px 4px', borderBottom: '1px solid var(--line)', background: 'var(--surface-2, var(--surface))' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Expense</span>
                </div>
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Parent</th>
                      <th style={{ width: 60 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExpense.map(({ cat, isChild, parentCat }) => (
                      <tr key={cat.id}>
                        <td style={{ paddingLeft: isChild ? 32 : 12 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {isChild && <span style={{ color: 'var(--muted-2)', fontSize: 12, width: 14, flexShrink: 0 }}>↳</span>}
                            <span className="cat-square">{cat.icon}</span>
                            <span style={{ fontWeight: isChild ? 400 : 500 }}>{cat.name}</span>
                          </div>
                        </td>
                        <td>
                          {isChild && parentCat
                            ? <span className="tag">{parentCat.icon} {parentCat.name}</span>
                            : <span style={{ color: 'var(--muted-2)', fontSize: 12 }}>—</span>}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                            <button onClick={() => openEditCat(cat)} className="btn btn-ghost btn-icon" title="Edit" aria-label="Edit"><Pencil size={13} /></button>
                            <button onClick={() => softDeleteCategory(cat.id)} className="btn btn-ghost btn-icon" title="Delete" aria-label="Delete" style={{ color: 'var(--neg)' }}><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
            {filteredIncome.length > 0 && (
              <>
                <div style={{ padding: '8px 16px 4px', borderBottom: '1px solid var(--line)', borderTop: filteredExpense.length > 0 ? '1px solid var(--line)' : undefined, background: 'var(--surface-2, var(--surface))' }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Income</span>
                </div>
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Parent</th>
                      <th style={{ width: 60 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredIncome.map(({ cat, isChild, parentCat }) => (
                      <tr key={cat.id}>
                        <td style={{ paddingLeft: isChild ? 32 : 12 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {isChild && <span style={{ color: 'var(--muted-2)', fontSize: 12, width: 14, flexShrink: 0 }}>↳</span>}
                            <span className="cat-square">{cat.icon}</span>
                            <span style={{ fontWeight: isChild ? 400 : 500 }}>{cat.name}</span>
                          </div>
                        </td>
                        <td>
                          {isChild && parentCat
                            ? <span className="tag">{parentCat.icon} {parentCat.name}</span>
                            : <span style={{ color: 'var(--muted-2)', fontSize: 12 }}>—</span>}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                            <button onClick={() => openEditCat(cat)} className="btn btn-ghost btn-icon" title="Edit" aria-label="Edit"><Pencil size={13} /></button>
                            <button onClick={() => softDeleteCategory(cat.id)} className="btn btn-ghost btn-icon" title="Delete" aria-label="Delete" style={{ color: 'var(--neg)' }}><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
