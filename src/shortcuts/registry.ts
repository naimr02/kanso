// Every keyboard shortcut. The dispatcher, the help list and the hints in the interface
// all read this file, so what is documented is what works.

import { QUADRANT_META, QUADRANTS, type Quadrant } from '@/db/schema'

export type ShortcutId = 'new-task' | `new-task-${Quadrant}` | 'palette' | 'toggle-sidebar' | 'help'

export interface Shortcut {
  id: ShortcutId
  /** What `KeyboardEvent.key` reports, in lower case. */
  key: string
  /** Pressed together with Ctrl or ⌘. */
  withModifier?: boolean
  description: string
}

export const SHORTCUTS: readonly Shortcut[] = [
  { id: 'new-task', key: 'c', description: 'New task' },
  ...QUADRANTS.map((quadrant, index) => ({
    id: `new-task-${quadrant}` as const,
    key: String(index + 1),
    description: `New task in ${QUADRANT_META[quadrant].label}`,
  })),
  { id: 'palette', key: 'k', withModifier: true, description: 'Search and commands' },
  { id: 'toggle-sidebar', key: '[', description: 'Expand or collapse the sidebar' },
  { id: 'help', key: '?', description: 'Keyboard shortcuts' },
]

/** Keys that only work in one place, and are handled there. Listed for the help. */
export const LOCAL_KEYS: readonly { keys: string; description: string }[] = [
  { keys: 'Ctrl Enter or ⌘ Enter', description: 'Save the task form' },
  { keys: 'Esc', description: 'Close a dialog or menu, or cancel a move' },
  { keys: 'Space or Enter', description: 'On a drag handle: pick up the task, then drop it' },
  { keys: 'Arrow keys', description: 'Move the task that is picked up' },
]

function find(id: ShortcutId): Shortcut {
  const shortcut = SHORTCUTS.find((candidate) => candidate.id === id)
  if (!shortcut) throw new Error(`Unknown shortcut: ${id}`)
  return shortcut
}

/** How the keys are shown, for example `C` or `Ctrl K or ⌘ K`. */
export function keysLabel(id: ShortcutId): string {
  const { key, withModifier } = find(id)
  const name = key.toUpperCase()
  return withModifier ? `Ctrl ${name} or ⌘ ${name}` : name
}

/** The value of `aria-keyshortcuts` on the control that does the same. */
export function ariaKeys(id: ShortcutId): string {
  const { key, withModifier } = find(id)
  const name = key.toUpperCase()
  return withModifier ? `Control+${name} Meta+${name}` : name
}
