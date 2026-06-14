import Image from 'next/image'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div style={{ width: '100%', maxWidth: 360 }}>
        {/* Brand mark */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <Image
            src="/logo_Gpt.png"
            alt="Tally — your finances, clearly"
            width={1774}
            height={887}
            priority
            style={{ width: 220, height: 'auto', margin: '0 auto' }}
          />
          <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 8 }}>Personal finance, offline first</p>
        </div>
        {children}
      </div>
    </div>
  )
}
