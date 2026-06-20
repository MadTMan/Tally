'use client'
import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: { preventDefault(): void }) {
    e.preventDefault()
    setLoading(true)
    const supabase = createClient()
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/reset-password`,
    })
    setSent(true)
    setLoading(false)
  }

  if (sent) {
    return (
      <div className="surface surface-pad" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p style={{ fontSize: 22 }}>📬</p>
        <p style={{ fontWeight: 500 }}>Check your email</p>
        <p style={{ color: 'var(--muted)', fontSize: 13 }}>We sent a reset link to {email}</p>
        <Link href="/login" style={{ fontSize: 12.5, color: 'var(--muted)', borderBottom: '1px solid var(--line-2)' }}>
          Back to sign in
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ marginBottom: 2 }}>
        <p style={{ fontSize: 15, fontWeight: 500, letterSpacing: '-0.01em' }}>Reset password</p>
        <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>Enter your email and we'll send you a reset link.</p>
      </div>
      <div className="field">
        <label htmlFor="email" className="field-label">Email</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
          autoFocus
          placeholder="you@example.com"
          className="input"
        />
      </div>
      <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '8px 10px', fontSize: 13 }}>
        {loading ? 'Sending…' : 'Send reset link'}
      </button>
      <p style={{ textAlign: 'center', fontSize: 12.5 }}>
        <Link href="/login" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--line-2)' }}>Back to sign in</Link>
      </p>
    </form>
  )
}
