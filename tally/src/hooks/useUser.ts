'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAppStore } from '@/lib/store'

export function useUser() {
  const { user, setUser } = useAppStore()
  // Start as loading only if we don't have a cached user yet
  const [loading, setLoading] = useState(!user)

  useEffect(() => {
    const supabase = createClient()

    // getSession reads from localStorage — no network call, instant
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [setUser])

  return { user, loading }
}
