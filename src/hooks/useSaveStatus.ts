// src/hooks/useSaveStatus.ts — Reactive task & database save progress tracking for Project Kanso

import { useSyncExternalStore, useCallback } from 'react'

export type SaveStatus = 'saved' | 'saving' | 'error'

export interface SaveState {
  status: SaveStatus
  lastSavedAt: Date
  errorMessage?: string
}

let currentState: SaveState = {
  status: 'saved',
  lastSavedAt: new Date(),
}

const listeners = new Set<() => void>()
let resetTimer: ReturnType<typeof setTimeout> | null = null

function emitChange() {
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): SaveState {
  return currentState
}

function getServerSnapshot(): SaveState {
  return currentState
}

/**
 * Updates the global save state and notifies all subscriber components.
 */
export function setSaveStatus(status: SaveStatus, errorMessage?: string) {
  if (resetTimer) {
    clearTimeout(resetTimer)
    resetTimer = null
  }

  currentState = {
    status,
    lastSavedAt: status === 'saved' ? new Date() : currentState.lastSavedAt,
    errorMessage,
  }
  emitChange()
}

/**
 * Tracks an asynchronous database mutation promise with smooth minimum visible duration.
 */
export async function trackDatabaseSave<T>(promise: Promise<T>): Promise<T> {
  setSaveStatus('saving')
  const startTime = Date.now()

  try {
    const result = await promise
    const elapsed = Date.now() - startTime
    const minDelay = Math.max(0, 350 - elapsed)

    if (minDelay > 0) {
      await new Promise((resolve) => setTimeout(resolve, minDelay))
    }

    setSaveStatus('saved')
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save changes'
    setSaveStatus('error', message)
    throw err
  }
}

export interface UseSaveStatusReturn {
  status: SaveStatus
  statusLabel: string
  dotColorClass: string
  tooltipText: string
  lastSavedAt: Date
  errorMessage?: string
  trackSave: <T>(promise: Promise<T>) => Promise<T>
  setSaving: () => void
  setSaved: () => void
  setError: (msg?: string) => void
}

export function useSaveStatus(): UseSaveStatusReturn {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const trackSave = useCallback(<T>(promise: Promise<T>): Promise<T> => {
    return trackDatabaseSave(promise)
  }, [])

  const setSaving = useCallback(() => {
    setSaveStatus('saving')
  }, [])

  const setSaved = useCallback(() => {
    setSaveStatus('saved')
  }, [])

  const setError = useCallback((msg?: string) => {
    setSaveStatus('error', msg)
  }, [])

  let statusLabel = 'Up-to-date'
  let dotColorClass = 'bg-emerald-400'
  let tooltipText = 'All tasks are locally up-to-date in IndexedDB'

  if (state.status === 'saving') {
    statusLabel = 'Saving…'
    dotColorClass = 'bg-amber-400 animate-pulse'
    tooltipText = 'Saving changes to local IndexedDB…'
  } else if (state.status === 'error') {
    statusLabel = 'Save Error'
    dotColorClass = 'bg-rose-400'
    tooltipText = state.errorMessage || 'Error saving to local storage. Click to inspect.'
  }

  return {
    status: state.status,
    statusLabel,
    dotColorClass,
    tooltipText,
    lastSavedAt: state.lastSavedAt,
    errorMessage: state.errorMessage,
    trackSave,
    setSaving,
    setSaved,
    setError,
  }
}
