import { describe, expect, it } from 'vitest'
import { makeTask } from '@/test/fixtures'
import { NO_OVERLAY, reduceOverlay, type Overlay } from './overlay'

const palette: Overlay = { kind: 'palette' }
const settings: Overlay = { kind: 'settings', tab: 'data' }
const create: Overlay = { kind: 'create-task', quadrant: 'q1' }
const edit: Overlay = { kind: 'edit-task', task: makeTask() }

describe('reduceOverlay', () => {
  it('replaces the open dialog when something on screen is chosen', () => {
    expect(reduceOverlay(palette, { type: 'open', overlay: settings })).toBe(settings)
  })

  it('opens from a shortcut only when nothing is open', () => {
    expect(reduceOverlay(NO_OVERLAY, { type: 'shortcut', overlay: create })).toBe(create)
    expect(reduceOverlay(edit, { type: 'shortcut', overlay: create })).toBe(edit)
    expect(reduceOverlay(edit, { type: 'shortcut', overlay: palette })).toBe(edit)
  })

  it('toggles the palette with its own shortcut', () => {
    expect(reduceOverlay(palette, { type: 'shortcut', overlay: palette })).toBe(NO_OVERLAY)
  })

  it('ignores a close meant for a dialog that is no longer open', () => {
    expect(reduceOverlay(edit, { type: 'close', kind: 'edit-task' })).toBe(NO_OVERLAY)
    expect(reduceOverlay(settings, { type: 'close', kind: 'edit-task' })).toBe(settings)
  })
})
