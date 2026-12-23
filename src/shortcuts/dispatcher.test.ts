import { describe, expect, it, vi } from 'vitest'
import { dispatchShortcut, type KeyPress, type ShortcutHandlers } from './dispatcher'
import { ariaKeys, keysLabel, SHORTCUTS, type ShortcutId } from './registry'

/** Press a key, and report which handlers ran and whether the browser was held back. */
function press(event: Partial<KeyPress>, { isBusy = false } = {}) {
  const ran: ShortcutId[] = []
  const handlers = Object.fromEntries(
    SHORTCUTS.map(({ id }) => [id, () => ran.push(id)])
  ) as unknown as ShortcutHandlers
  const preventDefault = vi.fn()
  dispatchShortcut(
    {
      key: '',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      repeat: false,
      isComposing: false,
      target: element('BODY'),
      preventDefault,
      ...event,
    },
    handlers,
    isBusy
  )
  return { ran, isPrevented: preventDefault.mock.calls.length > 0 }
}

const element = (tagName: string, properties: object = {}) =>
  ({ tagName, isContentEditable: false, ...properties }) as unknown as EventTarget

const ignored = { ran: [], isPrevented: false }

describe('the registry', () => {
  it('gives every shortcut its own keys', () => {
    const keys = SHORTCUTS.map(({ key, withModifier }) => `${withModifier ? 'mod+' : ''}${key}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(new Set(SHORTCUTS.map(({ id }) => id)).size).toBe(SHORTCUTS.length)
  })

  it('stores keys the way the dispatcher compares them', () => {
    for (const { key } of SHORTCUTS) expect(key).toBe(key.toLowerCase())
  })

  it('describes keys for people and for assistive technology', () => {
    expect([keysLabel('new-task'), ariaKeys('new-task')]).toEqual(['C', 'C'])
    expect([keysLabel('new-task-q3'), ariaKeys('new-task-q3')]).toEqual(['3', '3'])
    expect([keysLabel('palette'), ariaKeys('palette')]).toEqual(['Ctrl K or ⌘ K', 'Control+K Meta+K'])
  })
})

describe('dispatchShortcut', () => {
  it.each<[string, Partial<KeyPress>, ShortcutId]>([
    ['c', { key: 'c' }, 'new-task'],
    ['C with Caps Lock or Shift', { key: 'C', shiftKey: true }, 'new-task'],
    ['1', { key: '1' }, 'new-task-q1'],
    ['2', { key: '2' }, 'new-task-q2'],
    ['3', { key: '3' }, 'new-task-q3'],
    ['4', { key: '4' }, 'new-task-q4'],
    ['[', { key: '[' }, 'toggle-sidebar'],
    ['?', { key: '?', shiftKey: true }, 'help'],
    ['Ctrl K', { key: 'k', ctrlKey: true }, 'palette'],
    ['⌘ K', { key: 'k', metaKey: true }, 'palette'],
  ])('runs %s', (_, event, id) => {
    expect(press(event)).toEqual({ ran: [id], isPrevented: true })
  })

  it.each<[string, Partial<KeyPress>]>([
    ['5', { key: '5' }],
    ['Escape', { key: 'Escape' }],
    ['K alone', { key: 'k' }],
    ['Ctrl C', { key: 'c', ctrlKey: true }],
    ['⌘ 1', { key: '1', metaKey: true }],
    ['Alt C', { key: 'c', altKey: true }],
    ['Ctrl Shift K', { key: 'K', ctrlKey: true, shiftKey: true }],
    ['Ctrl Alt K', { key: 'k', ctrlKey: true, altKey: true }],
  ])('leaves %s to the browser', (_, event) => {
    expect(press(event)).toEqual(ignored)
  })

  it.each([
    ['a text input', element('INPUT', { type: 'text' })],
    ['a date input', element('INPUT', { type: 'date' })],
    ['a text area', element('TEXTAREA')],
    ['a select', element('SELECT')],
    ['editable text', element('DIV', { isContentEditable: true })],
  ])('ignores single keys in %s, but not Ctrl K', (_, target) => {
    expect(press({ key: 'c', target })).toEqual(ignored)
    expect(press({ key: '?', target })).toEqual(ignored)
    expect(press({ key: 'k', ctrlKey: true, target }).ran).toEqual(['palette'])
  })

  it.each([
    ['a button', element('BUTTON')],
    ['a checkbox', element('INPUT', { type: 'checkbox' })],
    ['the document', {} as EventTarget],
    ['nothing', null],
  ])('works with the focus on %s', (_, target) => {
    expect(press({ key: 'c', target }).ran).toEqual(['new-task'])
  })

  it('ignores keys that are part of composing a character', () => {
    expect(press({ key: 'c', isComposing: true })).toEqual(ignored)
    expect(press({ key: 'k', ctrlKey: true, isComposing: true })).toEqual(ignored)
  })

  it('runs once while a key is held down', () => {
    expect(press({ key: 'c', repeat: true })).toEqual(ignored)
    // Held back, or the browser's own Ctrl K would open.
    expect(press({ key: 'k', ctrlKey: true, repeat: true })).toEqual({ ran: [], isPrevented: true })
  })

  it('ignores single keys while a dialog is open or a task is dragged', () => {
    for (const { key } of SHORTCUTS.filter(({ withModifier }) => !withModifier)) {
      expect(press({ key }, { isBusy: true })).toEqual(ignored)
    }
    expect(press({ key: 'k', ctrlKey: true }, { isBusy: true }).ran).toEqual(['palette'])
  })
})
