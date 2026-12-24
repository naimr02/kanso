import { describe, expect, it } from 'vitest'
import {
  findBeforeId,
  findPlace,
  insertionIndex,
  placeTask,
  reconcileOrder,
  stepTask,
  type Direction,
  type Order,
} from './reorder'

const order = (lists: Partial<Order>): Order => ({ q1: [], q2: [], q3: [], q4: [], ...lists })

describe('placeTask', () => {
  const start = order({ q1: ['a', 'b', 'c'], q2: ['x', 'y'] })

  it('reorders within a quadrant', () => {
    expect(placeTask(start, 'a', { quadrant: 'q1', index: 2 }).q1).toEqual(['b', 'c', 'a'])
    expect(placeTask(start, 'c', { quadrant: 'q1', index: 0 }).q1).toEqual(['c', 'a', 'b'])
  })

  it('moves to another quadrant, including an empty one', () => {
    expect(placeTask(start, 'a', { quadrant: 'q2', index: 1 })).toEqual(
      order({ q1: ['b', 'c'], q2: ['x', 'a', 'y'] })
    )
    expect(placeTask(start, 'a', { quadrant: 'q4', index: 0 })).toEqual(
      order({ q1: ['b', 'c'], q2: ['x', 'y'], q4: ['a'] })
    )
  })

  it('clamps the index', () => {
    expect(placeTask(start, 'a', { quadrant: 'q2', index: 9 }).q2).toEqual(['x', 'y', 'a'])
  })

  it('returns the same order when nothing moves, and never changes its input', () => {
    expect(placeTask(start, 'b', { quadrant: 'q1', index: 1 })).toBe(start)
    expect(placeTask(start, 'c', { quadrant: 'q1', index: 9 })).toBe(start)
    expect(start).toEqual(order({ q1: ['a', 'b', 'c'], q2: ['x', 'y'] }))
  })
})

it('findBeforeId names the task that follows', () => {
  const lists = order({ q1: ['a', 'b'] })
  expect(findBeforeId(lists, 'a')).toBe('b')
  expect(findBeforeId(lists, 'b')).toBeNull()
  expect(findBeforeId(lists, 'gone')).toBeNull()
})

describe('stepTask', () => {
  // q1 q2
  // q3 q4
  const press = (from: Order, id: string, ...keys: Direction[]) =>
    findPlace(keys.reduce((lists, key) => stepTask(lists, id, key, 2), from), id)

  it('steps within a quadrant, then into the one below or above', () => {
    const lists = order({ q1: ['a', 'b'], q3: ['x'] })
    expect(press(lists, 'a', 'down')).toEqual({ quadrant: 'q1', index: 1 })
    expect(press(lists, 'a', 'down', 'down')).toEqual({ quadrant: 'q3', index: 0 })
    expect(press(lists, 'x', 'up')).toEqual({ quadrant: 'q1', index: 2 })
  })

  it('stops at empty quadrants instead of skipping them', () => {
    // Every other quadrant is empty except the last, which must not attract the task.
    const lists = order({ q1: ['a'], q4: ['x', 'y'] })
    expect(press(lists, 'a', 'right')).toEqual({ quadrant: 'q2', index: 0 })
    expect(press(lists, 'a', 'down')).toEqual({ quadrant: 'q3', index: 0 })
    expect(press(lists, 'a', 'right', 'left')).toEqual({ quadrant: 'q1', index: 0 })
  })

  it('keeps the row when crossing sideways, as far as the list allows', () => {
    const lists = order({ q1: ['a', 'b', 'c'], q2: ['x'] })
    expect(press(lists, 'c', 'right')).toEqual({ quadrant: 'q2', index: 1 })
    expect(press(lists, 'a', 'right')).toEqual({ quadrant: 'q2', index: 0 })
  })

  it('stays put at the edges', () => {
    const lists = order({ q1: ['a'], q4: ['z'] })
    for (const key of ['up', 'left'] as const) expect(stepTask(lists, 'a', key, 2)).toBe(lists)
    for (const key of ['down', 'right'] as const) expect(stepTask(lists, 'z', key, 2)).toBe(lists)
    expect(stepTask(lists, 'gone', 'down', 2)).toBe(lists)
  })

  it('walks through all four quadrants when they are stacked', () => {
    let lists = order({ q1: ['a'] })
    for (const quadrant of ['q2', 'q3', 'q4'] as const) {
      lists = stepTask(lists, 'a', 'down', 1)
      expect(findPlace(lists, 'a')).toEqual({ quadrant, index: 0 })
    }
    expect(stepTask(lists, 'a', 'right', 1)).toBe(lists)
  })
})

describe('insertionIndex', () => {
  const card = (id: string, top: number, height = 50) => ({ id, top, height })
  const cards = [card('a', 0), card('b', 60), card('c', 120)]

  it('takes the place of the card whose middle it is on', () => {
    expect(insertionIndex(cards, 'a', 145)).toBe(2)
    expect(insertionIndex(cards, 'c', 25)).toBe(0)
    expect(insertionIndex(cards, 'a', 85)).toBe(1)
  })

  it('goes between cards of another quadrant, not to its end', () => {
    expect(insertionIndex(cards, 'x', 55)).toBe(1)
    expect(insertionIndex(cards, 'x', 85)).toBe(1)
    expect(insertionIndex(cards, 'x', 115)).toBe(2)
  })

  it('goes first above the cards, last below them, and first in an empty quadrant', () => {
    expect(insertionIndex(cards, 'x', -20)).toBe(0)
    expect(insertionIndex(cards, 'x', 900)).toBe(3)
    expect(insertionIndex([], 'x', 100)).toBe(0)
  })

  it('does not swap back when the cards have different heights', () => {
    // "a" is 50 tall and sits above "tall", which is 200 tall.
    const y = 60 + 200 * 0.45
    expect(insertionIndex([card('a', 0), card('tall', 60, 200)], 'a', y)).toBe(1)
    // After the swap the pointer has not moved.
    expect(insertionIndex([card('tall', 0, 200), card('a', 210)], 'a', y)).toBe(1)
  })
})

it('reconcileOrder keeps the drag and applies changes made elsewhere', () => {
  const dragging = order({ q1: ['b'], q2: ['a', 'deleted'] })
  const current = order({ q1: ['a', 'b', 'new'] })
  expect(reconcileOrder(dragging, current)).toEqual(order({ q1: ['b', 'new'], q2: ['a'] }))
})
