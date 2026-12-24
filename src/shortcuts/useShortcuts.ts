// Connects the shortcut dispatcher to the page

import { useEffect, useEffectEvent } from 'react'
import { dispatchShortcut, type ShortcutHandlers } from './dispatcher'

/** Use once, in the app shell. See `dispatchShortcut` for `isBusy`. */
export function useShortcuts(handlers: ShortcutHandlers, isBusy: boolean): void {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => dispatchShortcut(event, handlers, isBusy))

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}
