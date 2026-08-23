// src/hooks/useKeyboardShortcuts.ts — Global keyboard shortcut bindings

import { useEffect } from 'react'

export interface KeyboardShortcutHandlers {
  onCommandPalette: () => void
  onQuickCreate: () => void
  onToggleRail: () => void
  onEscape: () => void
}

export function useKeyboardShortcuts({
  onCommandPalette,
  onQuickCreate,
  onToggleRail,
  onEscape,
}: KeyboardShortcutHandlers): void {
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const isEditing =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable

      // Cmd+K / Ctrl+K — Command palette
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onCommandPalette()
        return
      }

      // Escape
      if (e.key === 'Escape') {
        e.preventDefault()
        onEscape()
        return
      }

      // Skip single-key shortcuts when editing in inputs or when modifier keys are pressed
      if (isEditing) return

      const hasModifier = e.ctrlKey || e.metaKey || e.altKey

      // C — Quick create task (only when pressed standalone without Ctrl/Cmd/Alt)
      if (!hasModifier && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault()
        onQuickCreate()
        return
      }

      // [ — Toggle left rail (only when pressed standalone without Ctrl/Cmd/Alt)
      if (!hasModifier && e.key === '[') {
        e.preventDefault()
        onToggleRail()
        return
      }
    }

    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [onCommandPalette, onQuickCreate, onToggleRail, onEscape])
}
