'use client'
import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { seedDefaultCategories } from '@/lib/db/seeds'
import { SUPPORTED_CURRENCIES as CURRENCIES } from '@/lib/currencies'

function SignupForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTo = searchParams.get('redirect') ?? '/dashboard'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [currency, setCurrency] = useState('BDT')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: { preventDefault(): void }) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const supabase = createClient()
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { currency } },
    })
    if (error || !data.user) {
      setError(error?.message ?? 'Signup failed. Please try again.')
      setLoading(false)
      return
    }
    await seedDefaultCategories(data.user.id)
    router.push(redirectTo)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ marginBottom: 2 }}>
        <p style={{ fontSize: 15, fontWeight: 500, letterSpacing: '-0.01em' }}>Create account</p>
        <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>Start tracking your finances</p>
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
          minLength={8}
          placeholder="Min. 8 characters"
          className="input"
        />
      </div>
      <div className="field">
        <label htmlFor="currency" className="field-label">Currency</label>
        <select
          id="currency"
          value={currency}
          onChange={e => setCurrency(e.target.value)}
          className="input select-field">
          {CURRENCIES.map(c => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>
      {error && (
        <p style={{ fontSize: 12.5, color: 'var(--neg)', background: 'oklch(0.96 0.02 25)', border: '1px solid oklch(0.88 0.05 25)', borderRadius: 'var(--r-md)', padding: '6px 10px' }}>
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '8px 10px', fontSize: 13 }}>
        {loading ? 'Creating account…' : 'Create account'}
      </button>
      <p style={{ textAlign: 'center', fontSize: 12.5, color: 'var(--muted)' }}>
        Already have an account?{' '}
        <Link href={`/login${redirectTo !== '/dashboard' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`} style={{ color: 'var(--muted)', borderBottom: '1px solid var(--line-2)' }}>Sign in</Link>
      </p>
    </form>
  )
}

export default function SignupPage() {
  return <Suspense><SignupForm /></Suspense>
}
