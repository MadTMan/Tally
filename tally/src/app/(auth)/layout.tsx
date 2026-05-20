export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div style={{ width: '100%', maxWidth: 360 }}>
        {/* Brand mark */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 40, height: 40, background: 'var(--ink)', borderRadius: 10,
            marginBottom: 12,
          }}>
            <span style={{ color: '#fff', fontFamily: 'var(--font-instrument-serif), Times New Roman, serif', fontStyle: 'italic', fontSize: 26, lineHeight: 1, paddingBottom: 2 }}>T</span>
          </div>
          <h1 style={{ fontFamily: 'var(--font-instrument-serif), Times New Roman, serif', fontStyle: 'italic', fontWeight: 400, fontSize: 28, letterSpacing: '-0.02em', margin: 0, color: 'var(--ink)' }}>
            Tally
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 4 }}>Personal finance, offline first</p>
        </div>
        {children}
      </div>
    </div>
  )
}
