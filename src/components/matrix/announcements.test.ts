import { expect, it } from 'vitest'
import { announce, describePlace } from './announcements'

const order = { q1: ['a'], q2: ['x', 'b', 'y', 'z'], q3: [], q4: [] }

it('describes a place by its quadrant name and a position counted from 1', () => {
  expect(describePlace(order, 'b')).toBe('Schedule, position 2 of 4')
  expect(describePlace(order, 'a')).toBe('Do First, position 1 of 1')
  expect(describePlace(order, 'gone')).toBe('no quadrant')
})

it('names the task and never an ID', () => {
  expect(announce.dropped('Draft script', describePlace(order, 'b'))).toBe(
    "Moved 'Draft script' to Schedule, position 2 of 4."
  )
  expect(announce.cancelled('Draft script', describePlace(order, 'a'))).toBe(
    "Move cancelled. 'Draft script' is back in Do First, position 1 of 1."
  )
})
