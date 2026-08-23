// src/hooks/useActiveProfile.ts — Reactive active profile and workspace management hook with useSyncExternalStore

import { useSyncExternalStore, useEffect, useCallback } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_PROFILES, type Profile } from '@/db'

const ACTIVE_PROFILE_STORAGE_KEY = 'kanso_active_profile_id'

export const PRIMARY_PROFILE_COLORS = [
  { name: 'Sky', hex: '#38bdf8' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Purple', hex: '#a855f7' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Mint', hex: '#34d399' },
]

export function computeAvatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'W'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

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
  setActiveProfileId: (id: string) => void
  createProfile: (name: string, color?: string) => Promise<string>
  updateProfile: (id: string, updates: { name?: string; color?: string }) => Promise<void>
  deleteProfile: (id: string) => Promise<void>
  isLoading: boolean
}

export function useActiveProfile(): UseActiveProfileReturn {
  // Reactive list of profiles from Dexie
  const dbProfiles = useLiveQuery(async () => {
    const list = await db.profiles.orderBy('name').toArray()
    if (list.length === 0) {
      await db.profiles.bulkPut(DEFAULT_PROFILES)
      return DEFAULT_PROFILES
    }
    return list
  }) ?? DEFAULT_PROFILES

  // Shared reactive activeProfileId across all components
  const activeProfileId = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const setActiveProfileId = useCallback((id: string) => {
    saveActiveProfileId(id)
  }, [])

  // Verify that activeProfileId exists in dbProfiles; if not, fallback to first available
  useEffect(() => {
    if (dbProfiles.length > 0 && !dbProfiles.some((p) => p.id === activeProfileId)) {
      setActiveProfileId(dbProfiles[0].id)
    }
  }, [dbProfiles, activeProfileId, setActiveProfileId])

  const activeProfile =
    dbProfiles.find((p) => p.id === activeProfileId) ||
    dbProfiles[0] ||
    DEFAULT_PROFILES[0]

  const createProfile = useCallback(
    async (name: string, customColor?: string): Promise<string> => {
      const trimmed = name.trim()
      if (!trimmed) throw new Error('Profile name cannot be empty')

      const colorIndex = dbProfiles.length % PRIMARY_PROFILE_COLORS.length
      const color = customColor || PRIMARY_PROFILE_COLORS[colorIndex]?.hex || '#38bdf8'
      const avatarInitials = computeAvatarInitials(trimmed)

      const id = crypto.randomUUID()
      const newProfile: Profile = {
        id,
        name: trimmed,
        avatarInitials,
        color,
        createdAt: new Date().toISOString(),
      }

      await db.profiles.add(newProfile)
      setActiveProfileId(id)
      return id
    },
    [dbProfiles.length, setActiveProfileId]
  )

  const updateProfile = useCallback(
    async (id: string, updates: { name?: string; color?: string }): Promise<void> => {
      const existing = await db.profiles.get(id)
      if (!existing) return

      const patch: Partial<Profile> = {}
      if (updates.name !== undefined) {
        const trimmed = updates.name.trim()
        if (!trimmed) throw new Error('Profile name cannot be empty')
        patch.name = trimmed
        patch.avatarInitials = computeAvatarInitials(trimmed)
      }

      if (updates.color !== undefined) {
        patch.color = updates.color
      }

      await db.profiles.update(id, patch)
    },
    []
  )

  const deleteProfile = useCallback(
    async (id: string): Promise<void> => {
      const all = await db.profiles.toArray()
      if (all.length <= 1) {
        throw new Error('Cannot delete the last remaining workspace.')
      }

      // If active profile is deleted, switch to another profile first
      if (id === activeProfileId) {
        const fallback = all.find((p) => p.id !== id)
        if (fallback) {
          setActiveProfileId(fallback.id)
        }
      }

      await db.transaction('rw', [db.profiles, db.tasks, db.collections], async () => {
        await db.profiles.delete(id)
        // Clean up tasks and collections belonging to deleted profile
        await db.tasks.where('profileId').equals(id).delete()
        await db.collections.where('profileId').equals(id).delete()
      })
    },
    [activeProfileId, setActiveProfileId]
  )

  return {
    profiles: dbProfiles,
    activeProfile,
    activeProfileId,
    setActiveProfileId,
    createProfile,
    updateProfile,
    deleteProfile,
    isLoading: dbProfiles.length === 0,
  }
}
