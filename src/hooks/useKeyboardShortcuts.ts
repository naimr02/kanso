// Global keyboard shortcuts. Escape is not one of them: dialogs, menus and dragging each
// handle it themselves.

import { useEffect, useEffectEvent } from 'react'

export interface KeyboardShortcutHandlers {
  onCommandPalette: () => void
  onQuickCreate: () => void
  onToggleRail: () => void
}

export function useKeyboardShortcuts({
  onCommandPalette,
  onQuickCreate,
  onToggleRail,
}: KeyboardShortcutHandlers): void {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const hasModifier = event.ctrlKey || event.metaKey || event.altKey
    const key = event.key.toLowerCase()

    if ((event.metaKey || event.ctrlKey) && key === 'k') {
      event.preventDefault()
      onCommandPalette()
      return
    }

    const target = event.target as HTMLElement
    const isEditing =
      target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
    if (isEditing || hasModifier) return

    if (key === 'c') {
      event.preventDefault()
      onQuickCreate()
    } else if (key === '[') {
      event.preventDefault()
      onToggleRail()
    }
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}
