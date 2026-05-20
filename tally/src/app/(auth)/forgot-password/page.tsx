'use client'
import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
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
      <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center space-y-3">
        <div className="text-2xl">📬</div>
        <p className="font-medium">Check your email</p>
        <p className="text-sm text-stone-500">We sent a reset link to {email}</p>
        <Link href="/login" className="text-sm underline underline-offset-4 text-stone-500 hover:text-stone-900">Back to sign in</Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 bg-white rounded-2xl border border-stone-200 p-6">
      <p className="text-sm text-stone-500">Enter your email and we'll send you a reset link.</p>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus placeholder="you@example.com" />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? 'Sending…' : 'Send reset link'}
      </Button>
      <p className="text-sm text-center">
        <Link href="/login" className="text-stone-500 hover:text-stone-900 underline underline-offset-4">Back to sign in</Link>
      </p>
    </form>
  )
}
