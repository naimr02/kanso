import { describe, expect, it } from 'vitest'
import { makeCollection, makeProfile, makeTask } from '@/test/fixtures'
import {
  CollectionSchema,
  parseOrThrow,
  ProfileSchema,
  TaskDraftSchema,
  TaskSchema,
  ValidationError,
} from './schema'

const accepts = (fields: object) => TaskSchema.safeParse({ ...makeTask(), ...fields }).success

describe('TaskSchema', () => {
  it('accepts a minimal and a full task', () => {
    expect(accepts({})).toBe(true)
    expect(
      accepts({ description: 'Notes', collectionId: 'c1', dueDate: '2026-12-24', tags: ['a'] })
    ).toBe(true)
  })

  it('requires a workspace', () => {
    expect(accepts({ profileId: undefined })).toBe(false)
  })

  it('stores due dates as real calendar days only', () => {
    expect(accepts({ dueDate: '2028-02-29' })).toBe(true)
    expect(accepts({ dueDate: '2027-02-29' })).toBe(false)
    expect(accepts({ dueDate: '2026-12-24T23:59:59.999Z' })).toBe(false)
    expect(accepts({ dueDate: '24/12/2026' })).toBe(false)
  })

  it('rejects unknown keys, including the removed priority', () => {
    expect(accepts({ priority: 'p0' })).toBe(false)
  })

  it('enforces limits at their boundaries', () => {
    expect(accepts({ title: 'x'.repeat(255) })).toBe(true)
    expect(accepts({ title: 'x'.repeat(256) })).toBe(false)
    expect(accepts({ title: '   ' })).toBe(false)
    expect(accepts({ tags: Array(10).fill('t') })).toBe(true)
    expect(accepts({ tags: Array(11).fill('t') })).toBe(false)
    expect(accepts({ tags: ['x'.repeat(31)] })).toBe(false)
    expect(accepts({ quadrant: 'q5' })).toBe(false)
    expect(accepts({ order: -1 })).toBe(false)
    expect(accepts({ order: 1.5 })).toBe(false)
  })

  it('only accepts UTC timestamps', () => {
    expect(accepts({ createdAt: '2026-12-24' })).toBe(false)
    expect(accepts({ createdAt: '2026-12-24T08:00:00+08:00' })).toBe(false)
  })
})

it('validates collections and profiles', () => {
  expect(CollectionSchema.safeParse(makeCollection({ name: 'x'.repeat(50) })).success).toBe(true)
  expect(CollectionSchema.safeParse(makeCollection({ name: 'x'.repeat(51) })).success).toBe(false)
  expect(ProfileSchema.safeParse(makeProfile()).success).toBe(true)
  expect(ProfileSchema.safeParse(makeProfile({ id: '../etc' })).success).toBe(false)
})

it('drafts name a collection and carry no stored fields', () => {
  const draft = { title: 'A', quadrant: 'q1', isCompleted: false }
  expect(TaskDraftSchema.safeParse({ ...draft, collection: 'Design' }).success).toBe(true)
  expect(TaskDraftSchema.safeParse({ ...draft, id: 't1' }).success).toBe(false)
})

it('parseOrThrow gives a message fit for the UI, without repeats', () => {
  const parse = () => parseOrThrow(TaskSchema, makeTask({ title: '', tags: ['', ''] }))
  expect(parse).toThrow(ValidationError)
  expect(parse).toThrow(/^Task title is required\. Tags cannot be empty$/)
})
