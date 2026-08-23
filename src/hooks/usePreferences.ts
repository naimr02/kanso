// src/hooks/usePreferences.ts — Shared reactive user preferences with useSyncExternalStore & localStorage

import { useSyncExternalStore, useCallback } from 'react'

export type CompletedTaskVisibility = 'keep' | 'bottom' | 'hide'

export interface UserPreferences {
  completedTaskVisibility: CompletedTaskVisibility
}

const DEFAULT_PREFERENCES: UserPreferences = {
  completedTaskVisibility: 'keep',
}

const STORAGE_KEY = 'kanso_user_preferences'

function loadPreferences(): UserPreferences {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) {
        return { ...DEFAULT_PREFERENCES, ...JSON.parse(saved) }
      }
    }
  } catch {
    // Storage unavailable or corrupt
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
