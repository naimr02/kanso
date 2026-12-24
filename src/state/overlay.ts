// Which dialog is open. One value, so two of them can never compete.

import { type Collection, type Quadrant, type Task } from '@/db/schema'

export type SettingsTab = 'data' | 'workspaces' | 'collections' | 'preferences'

export type Overlay =
  | { kind: 'none' }
  | { kind: 'onboarding' }
  | { kind: 'navigation' }
  | { kind: 'palette' }
  | { kind: 'create-task'; quadrant: Quadrant }
  | { kind: 'edit-task'; task: Task }
  /** Without a collection, the dialog creates one. */
  | { kind: 'collection'; collection?: Collection }
  | { kind: 'settings'; tab: SettingsTab }
  | { kind: 'shortcuts' }

export type OverlayAction =
  /** A choice made on screen. Replaces the open dialog, if any. */
  | { type: 'open'; overlay: Overlay }
  /** A keyboard shortcut. Never replaces a dialog, which may hold unsaved input. */
  | { type: 'shortcut'; overlay: Overlay }
  /** Closes only `kind`: a slow save must not close what was opened after it. */
  | { type: 'close'; kind: Overlay['kind'] }

export const NO_OVERLAY: Overlay = { kind: 'none' }

export function reduceOverlay(current: Overlay, action: OverlayAction): Overlay {
  switch (action.type) {
    case 'open':
      return action.overlay
    case 'shortcut':
      if (current.kind === 'none') return action.overlay
      // The palette holds nothing to lose, so its shortcut also closes it.
      return current.kind === 'palette' && action.overlay.kind === 'palette' ? NO_OVERLAY : current
    case 'close':
      return current.kind === action.kind ? NO_OVERLAY : current
  }
}
