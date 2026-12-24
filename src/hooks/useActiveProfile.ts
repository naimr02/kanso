// The list of workspaces, and which one is active (remembered in localStorage)

import { useSyncExternalStore, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/database'
import { DEFAULT_PROFILES } from '@/db/migrations'
import { type Profile } from '@/db/schema'

const ACTIVE_PROFILE_STORAGE_KEY = 'kanso_active_profile_id'

function loadActiveProfileId(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(ACTIVE_PROFILE_STORAGE_KEY)
      if (saved) return saved
    }
  } catch {
    // Ignore
  }
  return DEFAULT_PROFILES[0].id
}

let currentActiveProfileId: string = loadActiveProfileId()
const listeners = new Set<() => void>()

function emitChange() {
  for (const listener of listeners) {
    listener()
  }
}

export function saveActiveProfileId(id: string) {
  currentActiveProfileId = id
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ACTIVE_PROFILE_STORAGE_KEY, id)
    }
  } catch {
    // Ignore
  }
  emitChange()
}

// Sync across browser tabs
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === ACTIVE_PROFILE_STORAGE_KEY && e.newValue) {
      currentActiveProfileId = e.newValue
      emitChange()
    }
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): string {
  return currentActiveProfileId
}

function getServerSnapshot(): string {
  return DEFAULT_PROFILES[0].id
}

export interface UseActiveProfileReturn {
  profiles: Profile[]
  activeProfile: Profile
  activeProfileId: string
  isLoading: boolean
}

export function useActiveProfile(): UseActiveProfileReturn {
  const activeProfileId = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const result = useLiveQuery(
    async () => ({ activeProfileId, profiles: await db.profiles.orderBy('name').toArray() }),
    [activeProfileId]
  )

  // Leave a workspace that no longer exists. The list must have been read after the
  // switch: an older one does not contain a workspace that was just created.
  useEffect(() => {
    if (!result || result.activeProfileId !== activeProfileId || result.profiles.length === 0) return
    if (!result.profiles.some((profile) => profile.id === activeProfileId)) {
      saveActiveProfileId(result.profiles[0].id)
    }
  }, [result, activeProfileId])

  const profiles = result?.profiles ?? []
  const activeProfile = profiles.find((profile) => profile.id === activeProfileId) ?? {
    id: activeProfileId,
    name: '',
    createdAt: '',
  }

  return { profiles, activeProfile, activeProfileId, isLoading: result === undefined }
}
