'use client'
import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTo = searchParams.get('redirect') ?? '/dashboard'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: { preventDefault(): void }) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      router.push(redirectTo)
      router.refresh()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ marginBottom: 2 }}>
        <p style={{ fontSize: 15, fontWeight: 500, letterSpacing: '-0.01em' }}>Sign in</p>
        <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>Welcome back</p>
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
      <div className="field">
        <label htmlFor="password" className="field-label">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
          placeholder="••••••••"
          className="input"
        />
      </div>
      {error && (
        <p style={{ fontSize: 12.5, color: 'var(--neg)', background: 'oklch(0.96 0.02 25)', border: '1px solid oklch(0.88 0.05 25)', borderRadius: 'var(--r-md)', padding: '6px 10px' }}>
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '8px 10px', fontSize: 13 }}>
        {loading ? 'Signing in…' : 'Sign in'}
      </button>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 16, fontSize: 12.5, color: 'var(--muted)' }}>
        <Link href="/forgot-password" style={{ color: 'var(--muted)', borderBottom: '1px solid var(--line-2)' }}>Forgot password?</Link>
        <Link href={`/signup${redirectTo !== '/dashboard' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`} style={{ color: 'var(--muted)', borderBottom: '1px solid var(--line-2)' }}>Create account</Link>
      </div>
    </form>
  )
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>
}
