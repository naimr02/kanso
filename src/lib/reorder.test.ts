import { describe, expect, it } from 'vitest'
import { findBeforeId } from './reorder'

const list = ['a', 'b', 'c', 'd']

describe('findBeforeId', () => {
  it('puts a task dragged down after the one it is dropped on', () => {
    expect(findBeforeId(list, 'a', 'b')).toBe('c')
    expect(findBeforeId(list, 'a', 'd')).toBeNull()
  })

  it('puts a task dragged up before the one it is dropped on', () => {
    expect(findBeforeId(list, 'd', 'b')).toBe('b')
    expect(findBeforeId(list, 'b', 'a')).toBe('a')
  })

  it('puts a task from another list before the one it is dropped on', () => {
    expect(findBeforeId(list, 'x', 'a')).toBe('a')
    expect(findBeforeId(list, 'x', 'd')).toBe('d')
  })

  it('falls back to last when the target is not shown', () => {
    expect(findBeforeId(list, 'a', 'x')).toBeNull()
    expect(findBeforeId([], 'a', 'x')).toBeNull()
  })
})
