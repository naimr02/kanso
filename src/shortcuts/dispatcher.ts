// Decides which shortcut a key press means, if any. Escape is not one of them: dialogs,
// menus and dragging each handle it themselves.

import { SHORTCUTS, type Shortcut, type ShortcutId } from './registry'

export type KeyPress = Pick<
  KeyboardEvent,
  'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'repeat' | 'isComposing' | 'target' | 'preventDefault'
>

export type ShortcutHandlers = Record<ShortcutId, () => void>

// Inputs that a letter or digit does nothing in. A checkbox keeps focus after a click, and
// the next shortcut should still work.
const INPUTS_WITHOUT_TYPING = ['checkbox', 'radio', 'button', 'submit', 'reset', 'file']

function takesTyping(target: EventTarget | null): boolean {
  // The target can also be the document or window, which have none of these.
  const { tagName, type, isContentEditable } = (target ?? {}) as Partial<HTMLInputElement>
  if (tagName === 'INPUT') return !INPUTS_WITHOUT_TYPING.includes(type ?? 'text')
  return tagName === 'TEXTAREA' || tagName === 'SELECT' || Boolean(isContentEditable)
}

function findShortcut(event: KeyPress): Shortcut | undefined {
  const key = event.key.toLowerCase()
  const hasModifier = event.ctrlKey || event.metaKey
  if (event.altKey) return undefined
  return SHORTCUTS.find((shortcut) => {
    if (shortcut.key !== key) return false
    // Shift is only part of typing a single key, such as `?`. With a modifier it makes
    // another shortcut, which belongs to the browser.
    return shortcut.withModifier ? hasModifier && !event.shiftKey : !hasModifier
  })
}

/**
 * Run the handler for a key press.
 * @param isBusy a dialog is open or a task is being dragged, so single keys do nothing.
 *   Handlers of shortcuts with Ctrl or ⌘ still run, and must check this themselves.
 */
export function dispatchShortcut(event: KeyPress, handlers: ShortcutHandlers, isBusy: boolean): void {
  if (event.isComposing) return
  const shortcut = findShortcut(event)
  if (!shortcut) return

  // Browsers have their own Ctrl K. Never fall back to it, even when ours does nothing.
  if (shortcut.withModifier) event.preventDefault()
  else if (isBusy || takesTyping(event.target)) return
  if (event.repeat) return

  event.preventDefault()
  handlers[shortcut.id]()
}
