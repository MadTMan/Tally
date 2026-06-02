'use client'
import { useState, useEffect, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { syncEngine } from '@/lib/sync/engine'
import { db } from '@/lib/db'

type Status = 'loading' | 'valid' | 'invalid' | 'already_member' | 'not_authenticated' | 'claiming' | 'success' | 'error'

function InviteContent() {
  const params = useParams()
  const token = params.token as string
  const router = useRouter()

  const [status, setStatus] = useState<Status>('loading')
  const [groupName, setGroupName] = useState('')
  const [groupId, setGroupId] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    async function init() {
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      setIsAuthenticated(!!session)

      // Fetch invite + group name (server validates token existence; expiry checked on claim)
      const { data, error } = await supabase
        .from('group_invitations')
        .select('id, expires_at, accepted_at, groups(name, id)')
        .eq('token', token)
        .single()

      if (error || !data) { setStatus('invalid'); return }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const inv = data as any as {
        id: string
        expires_at: string
        accepted_at: string | null
        groups: { name: string; id: string } | null
      }

      if (inv.accepted_at || new Date(inv.expires_at) < new Date()) {
        setStatus('invalid')
        return
      }

      const gName = inv.groups?.name ?? 'a group'
      const gId = inv.groups?.id ?? ''
      setGroupName(gName)
      setGroupId(gId)

      if (!session) {
        setStatus('not_authenticated')
        return
      }

      setStatus('valid')
    }
    init()
  }, [token])

  async function handleAccept() {
    setStatus('claiming')
    const supabase = createClient()
    const result = await supabase.rpc('claim_invitation', { p_token: token })
    const data = result.data as { ok?: boolean; error?: string; group_id?: string } | null

    if (result.error || !data?.ok) {
      const err = data?.error ?? result.error?.message ?? 'Unknown error'
      if (err === 'already_member') {
        setStatus('already_member')
        return
      }
      setErrorMsg(err)
      setStatus('error')
      return
    }

    // Reset watermarks for group tables so the full history is pulled on sync
    await Promise.all([
      db.watermarks.delete('groups'),
      db.watermarks.delete('group_memberships'),
      db.watermarks.delete('group_expenses'),
      db.watermarks.delete('group_expense_splits'),
    ])

    await syncEngine.sync()

    setStatus('success')
    setTimeout(() => router.push(`/groups/${data.group_id ?? groupId}`), 1200)
  }

  function goToSignUp() {
    const redirect = encodeURIComponent(`/invite/${token}`)
    router.push(`/signup?redirect=${redirect}`)
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg)',
      padding: '24px',
    }}>
      <div className="surface surface-pad" style={{ width: '100%', maxWidth: 400, textAlign: 'center' }}>
        {status === 'loading' && (
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>Checking invite…</p>
        )}

        {status === 'invalid' && (
          <>
            <div style={{ fontSize: 32, marginBottom: 12 }}>🔗</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Link expired or invalid</h2>
            <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20 }}>
              This invite link has expired or has already been used. Ask the group admin to generate a new link.
            </p>
            <button className="btn btn-ghost" onClick={() => router.push('/')}>Go home</button>
          </>
        )}

        {(status === 'valid' || status === 'claiming') && (
          <>
            <div style={{ fontSize: 32, marginBottom: 12 }}>👥</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Join <em>{groupName}</em></h2>
            <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 24 }}>
              You&apos;ve been invited to join this group on Tally.
            </p>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleAccept} disabled={status === 'claiming'}>
              {status === 'claiming' ? 'Joining…' : 'Accept invitation'}
            </button>
          </>
        )}

        {status === 'not_authenticated' && (
          <>
            <div style={{ fontSize: 32, marginBottom: 12 }}>👥</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Join <em>{groupName}</em></h2>
            <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 24 }}>
              You need a Tally account to join this group. Sign up — it&apos;s free.
            </p>
            <button className="btn btn-primary" style={{ width: '100%', marginBottom: 10 }} onClick={goToSignUp}>
              Sign up to join
            </button>
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => router.push(`/login?redirect=${encodeURIComponent(`/invite/${token}`)}`)}>
              Already have an account? Log in
            </button>
          </>
        )}

        {status === 'already_member' && (
          <>
            <div style={{ fontSize: 32, marginBottom: 12 }}>✓</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>You&apos;re already in this group</h2>
            <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20 }}>
              You&apos;re already a member of <em>{groupName}</em>.
            </p>
            <button className="btn btn-primary" onClick={() => router.push(`/groups/${groupId}`)}>
              Go to group
            </button>
          </>
        )}

        {status === 'success' && (
          <>
            <div style={{ fontSize: 32, marginBottom: 12 }}>🎉</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>You&apos;ve joined!</h2>
            <p style={{ fontSize: 13, color: 'var(--muted)' }}>
              Welcome to <em>{groupName}</em>. Redirecting…
            </p>
          </>
        )}

        {status === 'error' && (
          <>
            <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Something went wrong</h2>
            <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20 }}>{errorMsg}</p>
            <button className="btn btn-ghost" onClick={() => router.push('/')}>Go home</button>
          </>
        )}
      </div>
    </div>
  )
}

export default function InvitePage() {
  return (
    <Suspense>
      <InviteContent />
    </Suspense>
  )
}
