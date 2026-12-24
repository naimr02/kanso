// src/hooks/usePreferences.ts — Shared reactive user preferences with useSyncExternalStore & localStorage

import { useSyncExternalStore, useCallback } from 'react'
import { z } from '@/lib/zod'

// An unknown value falls back to its default instead of discarding the rest.
const PreferencesSchema = z.object({
  completedTaskVisibility: z.enum(['keep', 'bottom', 'hide']).catch('keep'),
})

export type UserPreferences = z.infer<typeof PreferencesSchema>
export type CompletedTaskVisibility = UserPreferences['completedTaskVisibility']

const DEFAULT_PREFERENCES: UserPreferences = PreferencesSchema.parse({})

/** Read stored preferences, which may be missing, corrupt or from another version. */
export function parsePreferences(saved: string | null): UserPreferences {
  if (saved === null) return DEFAULT_PREFERENCES
  try {
    return PreferencesSchema.safeParse(JSON.parse(saved)).data ?? DEFAULT_PREFERENCES
  } catch {
    return DEFAULT_PREFERENCES
  }
}

const STORAGE_KEY = 'kanso_user_preferences'

function loadPreferences(): UserPreferences {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return parsePreferences(window.localStorage.getItem(STORAGE_KEY))
    }
  } catch {
    // Storage unavailable
  }
  return DEFAULT_PREFERENCES
}

let currentPreferences: UserPreferences = loadPreferences()
const listeners = new Set<() => void>()

function emitChange() {
  for (const listener of listeners) {
    listener()
  }
}

export function savePreferences(patch: Partial<UserPreferences>) {
  currentPreferences = { ...currentPreferences, ...patch }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentPreferences))
    }
  } catch {
    // Ignore
  }
  emitChange()
}

// Sync across browser tabs if localStorage changes
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      currentPreferences = loadPreferences()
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

function getSnapshot(): UserPreferences {
  return currentPreferences
}

function getServerSnapshot(): UserPreferences {
  return DEFAULT_PREFERENCES
}

export function usePreferences() {
  const preferences = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const setCompletedTaskVisibility = useCallback((visibility: CompletedTaskVisibility) => {
    savePreferences({ completedTaskVisibility: visibility })
  }, [])

  return {
    preferences,
    setCompletedTaskVisibility,
  }
}
