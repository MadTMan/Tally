import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'

type SyncStatus = 'idle' | 'syncing' | 'error'

interface AppStore {
  user: User | null
  syncStatus: SyncStatus
  lastSyncedAt: string | null
  shortcutOs: 'mac' | 'windows'
  timeFormat: '12h' | '24h'
  setUser: (user: User | null) => void
  setSyncStatus: (status: SyncStatus) => void
  setLastSyncedAt: (at: string) => void
  setShortcutOs: (os: 'mac' | 'windows') => void
  setTimeFormat: (fmt: '12h' | '24h') => void
}

export const useAppStore = create<AppStore>((set) => ({
  user: null,
  syncStatus: 'idle',
  lastSyncedAt: null,
  shortcutOs: 'mac',
  timeFormat: '12h',
  setUser: (user) => set({ user }),
  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setLastSyncedAt: (lastSyncedAt) => set({ lastSyncedAt }),
  setShortcutOs: (shortcutOs) => set({ shortcutOs }),
  setTimeFormat: (timeFormat) => set({ timeFormat }),
}))
