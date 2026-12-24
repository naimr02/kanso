import { afterEach, expect, it, vi } from 'vitest'
import { type ShortcutHandlers } from './dispatcher'
import { useShortcuts } from './useShortcuts'

// Runs the effect at once, so that the hook can be called without rendering a component.
const effect = vi.hoisted(() => ({ cleanUp: () => {} }))
vi.mock('react', () => ({
  useEffect: (run: () => () => void) => {
    effect.cleanUp = run()
  },
  useEffectEvent: (handler: unknown) => handler,
}))

afterEach(() => vi.unstubAllGlobals())

const pressC = () => window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'c' }))

it('listens to the whole page until it is unmounted', () => {
  vi.stubGlobal('window', new EventTarget())
  const newTask = vi.fn()
  useShortcuts({ 'new-task': newTask } as unknown as ShortcutHandlers, false)

  pressC()
  expect(newTask).toHaveBeenCalledTimes(1)

  effect.cleanUp()
  pressC()
  expect(newTask).toHaveBeenCalledTimes(1)
})

it('passes on that a dialog is open', () => {
  vi.stubGlobal('window', new EventTarget())
  const newTask = vi.fn()
  useShortcuts({ 'new-task': newTask } as unknown as ShortcutHandlers, true)
  pressC()
  expect(newTask).not.toHaveBeenCalled()
})
