'use client'
import { useEffect, useState } from 'react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useAppStore } from '@/lib/store'

export function useUser() {
  const { user, setUser } = useAppStore()
  // Start as loading only if we don't have a cached user yet
  const [loading, setLoading] = useState(!user)

  useEffect(() => {
    const supabase = createClient()

    // getSession reads from localStorage but may trigger a network refresh if
    // the token is expired. Catch network failures so an offline/flaky refresh
    // doesn't become an unhandled Promise rejection in the console.
    supabase.auth.getSession()
      .then((result: { data: { session: Session | null } }) => { setUser(result.data.session?.user ?? null) })
      .catch(() => { /* transient network error — session stays null */ })
      .finally(() => setLoading(false))

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [setUser])

  return { user, loading }
}
