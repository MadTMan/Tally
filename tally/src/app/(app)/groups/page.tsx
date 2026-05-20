export default function GroupsPage() {
  const PREVIEW = [
    { name: 'Weekend Trip', members: ['A', 'B', 'C'], balance: -1200 },
    { name: 'Shared Apartment', members: ['X', 'Y'], balance: 3400 },
    { name: 'Work Lunch', members: ['P', 'Q', 'R', 'S'], balance: -800 },
  ]

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Groups</h1>
          <p className="page-sub">Split expenses with friends and family</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" disabled style={{ opacity: 0.4, gap: 6 }}>
            <span style={{ fontSize: 15, lineHeight: 1 }}>+</span> New group
          </button>
        </div>
      </div>

      {/* Feature preview */}
      <div className="surface" style={{ marginBottom: 16, overflow: 'hidden' }}>
        <div style={{ padding: '14px 22px 12px', borderBottom: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted-2)' }}>Coming soon</span>
          <span className="tag">Preview</span>
        </div>
        <div style={{ opacity: 0.7, pointerEvents: 'none', userSelect: 'none' }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Group</th>
                <th>Members</th>
                <th className="tbl-amount">Your balance</th>
              </tr>
            </thead>
            <tbody>
              {PREVIEW.map(g => (
                <tr key={g.name}>
                  <td style={{ fontWeight: 500 }}>{g.name}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {g.members.map(m => (
                        <span
                          key={m}
                          style={{ width: 20, height: 20, borderRadius: '50%', background: 'var(--ink)', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 9, fontWeight: 600 }}>
                          {m}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className={`tbl-amount amt ${g.balance < 0 ? 'neg' : 'pos'}`}>
                    {g.balance < 0 ? '−' : '+'}{Math.abs(g.balance).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="surface">
        <div className="empty">
          <div className="empty-glyph" />
          <p style={{ fontSize: 13.5, marginBottom: 4 }}>Group splitting coming soon</p>
          <p style={{ fontSize: 12.5, color: 'var(--muted-2)' }}>Split bills, track who owes what, and settle up easily</p>
        </div>
      </div>
    </div>
  )
}
