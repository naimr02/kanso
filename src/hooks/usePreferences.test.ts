import { expect, it } from 'vitest'
import { parsePreferences } from './usePreferences'

it('reads valid preferences', () => {
  expect(parsePreferences('{"completedTaskVisibility":"hide"}')).toEqual({
    completedTaskVisibility: 'hide',
  })
})

it.each([
  ['nothing stored', null],
  ['corrupt JSON', '{oops'],
  ['the wrong type', '"hide"'],
  ['null', 'null'],
  ['an unknown value', '{"completedTaskVisibility":"explode"}'],
])('falls back to the default for %s', (_case, saved) => {
  expect(parsePreferences(saved)).toEqual({ completedTaskVisibility: 'keep' })
})
