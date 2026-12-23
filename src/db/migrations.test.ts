import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { makeTask, NOW, WORK } from '@/test/fixtures'
import { db, tasksOfWorkspace } from './database'
import {
  convertLegacyData,
  legacyDueDateToLocal,
  normalizeData,
  type LegacyTask,
} from './migrations'
import { CollectionSchema, ProfileSchema, TaskSchema } from './schema'

/** How the v2 task form stored a due date. */
const v2DueDate = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 23, 59, 59, 999).toISOString()

const v2Task = (fields: Partial<LegacyTask> = {}): LegacyTask => ({
  id: 't1',
  profileId: 'default-work',
  title: 'Task',
  quadrant: 'q1',
  isCompleted: false,
  order: 0,
  createdAt: NOW,
  updatedAt: NOW,
  ...fields,
})

// The schemas as they were shipped, written out so this test does not rely on the
// code under test to produce the old database.
const V1_TASKS =
  'id, quadrant, collectionId, dueDate, isCompleted, order, [quadrant+collectionId], [quadrant+order]'
const V2_TASKS =
  'id, profileId, quadrant, collectionId, dueDate, isCompleted, order, [profileId+quadrant], [profileId+collectionId], [quadrant+collectionId], [quadrant+order]'

async function createOldDatabase(version: 1 | 2, tables: Record<string, object[]>): Promise<void> {
  const old = new Dexie('KansoDB')
  old.version(version).stores(
    version === 1
      ? { tasks: V1_TASKS, collections: 'id, &slug, name' }
      : {
          profiles: 'id, name, createdAt',
          tasks: V2_TASKS,
          collections: 'id, profileId, &slug, name',
        }
  )
  await old.open()
  for (const [name, records] of Object.entries(tables)) await old.table(name).bulkAdd(records)
  old.close()
}

const profiles = [
  { id: 'default-work', name: 'Work', avatarInitials: 'W', color: '#38bdf8', createdAt: NOW },
  { id: 'side', name: 'Side project', avatarInitials: 'SP', color: '#10b981', createdAt: NOW },
]

beforeEach(async () => {
  await db.delete()
})

describe('legacyDueDateToLocal', () => {
  it('recovers the day the user picked, on every day of a year', () => {
    for (let day = 1; day <= 365; day++) {
      const picked = new Date(2026, 0, day)
      const expected = [
        picked.getFullYear(),
        String(picked.getMonth() + 1).padStart(2, '0'),
        String(picked.getDate()).padStart(2, '0'),
      ].join('-')
      expect(legacyDueDateToLocal(v2DueDate(2026, 1, day))).toBe(expected)
    }
  })

  it('keeps the written date of old demo tasks', () => {
    expect(legacyDueDateToLocal('2026-12-24T23:59:59.999Z')).toBe('2026-12-24')
  })

  it('keeps a plain date as it is', () => {
    expect(legacyDueDateToLocal('2026-12-24')).toBe('2026-12-24')
  })

  it.each([undefined, null, '', 'soon', '2026-02-31', '2026-13-01T00:00:00Z', 'T23:59:59.999Z'])(
    'drops %s',
    (value) => {
      expect(legacyDueDateToLocal(value)).toBeUndefined()
    }
  )
})

describe('upgrade from v2', () => {
  it('converts every record and loses none', async () => {
    await createOldDatabase(2, {
      profiles,
      collections: [
        { id: 'c1', profileId: 'default-work', name: '#engineering', slug: 'engineering', color: '#f87171', createdAt: NOW },
        { id: 'c2', profileId: 'side', name: `#${'n'.repeat(50)}`, slug: 'n'.repeat(50), createdAt: NOW },
        { id: 'c3', profileId: 'side', name: 'Design', slug: 'design', createdAt: NOW },
      ],
      tasks: [
        v2Task({
          id: 'full',
          description: 'Line one\nLine two',
          collectionId: 'c1',
          dueDate: v2DueDate(2026, 12, 24),
          priority: 'p0',
          tags: ['a', 'b'],
          isCompleted: true,
        }),
        v2Task({ id: 'demo', order: 1, dueDate: '2026-12-25T23:59:59.999Z', collectionId: null }),
        v2Task({ id: 'bare', profileId: 'side', dueDate: null, description: undefined }),
      ],
    })

    await db.open()

    expect(db.verno).toBe(3)
    expect(await db.profiles.toArray()).toEqual(profiles)
    expect(await db.collections.orderBy('id').toArray()).toEqual([
      { id: 'c1', profileId: 'default-work', name: 'engineering', slug: 'engineering', color: '#f87171', createdAt: NOW },
      { id: 'c2', profileId: 'side', name: 'n'.repeat(50), slug: 'n'.repeat(50), createdAt: NOW },
      { id: 'c3', profileId: 'side', name: 'Design', slug: 'design', createdAt: NOW },
    ])
    const common = { quadrant: 'q1', createdAt: NOW, updatedAt: NOW, title: 'Task' }
    expect(await db.tasks.orderBy('id').toArray()).toStrictEqual([
      { ...common, id: 'bare', profileId: 'side', order: 0, isCompleted: false },
      { ...common, id: 'demo', profileId: 'default-work', order: 1, isCompleted: false, dueDate: '2026-12-25' },
      {
        ...common,
        id: 'full',
        profileId: 'default-work',
        order: 0,
        isCompleted: true,
        description: 'Line one\nLine two',
        collectionId: 'c1',
        dueDate: '2026-12-24',
        tags: ['a', 'b'],
      },
    ])
  })

  it('produces records the v3 schemas accept', async () => {
    await createOldDatabase(2, {
      profiles,
      collections: [{ id: 'c1', profileId: 'side', name: '##', slug: '#', createdAt: NOW }],
      tasks: [v2Task({ dueDate: 'garbage', tags: [] }), v2Task({ id: 't2', dueDate: '' })],
    })
    await db.open()
    for (const task of await db.tasks.toArray()) expect(() => TaskSchema.parse(task)).not.toThrow()
    for (const c of await db.collections.toArray()) expect(() => CollectionSchema.parse(c)).not.toThrow()
    for (const p of await db.profiles.toArray()) expect(() => ProfileSchema.parse(p)).not.toThrow()
  })

  it('repairs duplicate and missing order numbers, keeping the order v2 showed', async () => {
    await createOldDatabase(2, {
      profiles,
      collections: [],
      tasks: [
        v2Task({ id: 'b', order: 0 }),
        v2Task({ id: 'a', order: 0 }),
        v2Task({ id: 'c', order: 7 }),
        v2Task({ id: 'd', order: 3, quadrant: 'q2' }),
        v2Task({ id: 'e', order: 0, profileId: 'side' }),
      ],
    })
    await db.open()
    const orders = Object.fromEntries((await db.tasks.toArray()).map((t) => [t.id, t.order]))
    expect(orders).toEqual({ a: 0, b: 1, c: 2, d: 0, e: 0 })
  })

  it('unlinks a task from a collection of another workspace', async () => {
    await createOldDatabase(2, {
      profiles,
      collections: [{ id: 'c1', profileId: 'default-work', name: '#eng', slug: 'eng', createdAt: NOW }],
      tasks: [
        v2Task({ id: 'mine', collectionId: 'c1' }),
        v2Task({ id: 'leaked', collectionId: 'c1', profileId: 'side' }),
        v2Task({ id: 'dangling', collectionId: 'gone', order: 1 }),
      ],
    })
    await db.open()
    expect((await db.tasks.get('mine'))?.collectionId).toBe('c1')
    expect(await db.tasks.get('leaked')).not.toHaveProperty('collectionId')
    expect(await db.tasks.get('dangling')).not.toHaveProperty('collectionId')
  })

  it('adds the default workspaces if v2 was closed before it wrote them', async () => {
    await createOldDatabase(2, { profiles: [] })
    await db.open()
    expect(await db.profiles.count()).toBe(2)
  })
})

it('upgrades from v1, which had no workspaces', async () => {
  await createOldDatabase(1, {
    collections: [{ id: 'c1', name: '#eng', slug: 'eng', createdAt: NOW }],
    tasks: [v2Task({ profileId: undefined, collectionId: 'c1', dueDate: v2DueDate(2026, 3, 1) })],
  })
  await db.open()
  expect((await db.profiles.toCollection().primaryKeys()).sort()).toEqual(['default-personal', 'default-work'])
  expect(await db.collections.get('c1')).toMatchObject({ profileId: 'default-work', name: 'eng' })
  expect(await db.tasks.get('t1')).toMatchObject({
    profileId: 'default-work',
    collectionId: 'c1',
    dueDate: '2026-03-01',
  })
})

describe('schema v3', () => {
  it('creates the default workspaces once, on creation', async () => {
    await db.open()
    expect(await db.profiles.count()).toBe(2)
    await db.profiles.clear()
    db.close()
    await db.open()
    expect(await db.profiles.count()).toBe(0)
  })

  it('has only the indexes that queries use', async () => {
    await db.open()
    expect(db.tasks.schema.indexes.map((index) => index.name)).toEqual([
      'collectionId',
      '[profileId+quadrant+order]',
      '[profileId+collectionId]',
    ])
  })

  it('finds every task of a workspace, with or without a collection', async () => {
    await db.open()
    await db.tasks.bulkAdd([
      makeTask({ id: 'a', collectionId: 'c1' }),
      makeTask({ id: 'b', quadrant: 'q4', order: 3 }),
      makeTask({ id: 'c', profileId: 'default-work-2' }),
    ])
    expect((await tasksOfWorkspace(WORK).primaryKeys()).sort()).toEqual(['a', 'b'])
  })

  it('confirms that IndexedDB does not index booleans, as the old isCompleted index assumed', async () => {
    const scratch = new Dexie('scratch')
    scratch.version(1).stores({ tasks: 'id, isCompleted, order' })
    await scratch.table('tasks').bulkAdd([
      { id: 'a', isCompleted: true, order: 0 },
      { id: 'b', isCompleted: false, order: 1 },
    ])
    expect(await scratch.table('tasks').orderBy('order').count()).toBe(2)
    expect(await scratch.table('tasks').orderBy('isCompleted').count()).toBe(0)
    await scratch.delete()
  })
})

describe('normalizeData', () => {
  const collection = { id: 'c1', profileId: 'default-work', name: 'A', slug: 'a', createdAt: NOW }

  it('moves records of an unknown workspace to the first one', () => {
    const result = convertLegacyData({
      profiles: [profiles[1]],
      collections: [{ ...collection, profileId: undefined }],
      tasks: [v2Task({ profileId: 'deleted', collectionId: 'c1' })],
    })
    expect(result.collections[0].profileId).toBe('side')
    expect(result.tasks[0]).toMatchObject({ profileId: 'side', collectionId: 'c1' })
  })

  it('makes slugs unique within a workspace only', () => {
    const result = normalizeData({
      profiles,
      collections: [
        collection,
        { ...collection, id: 'c2' },
        { ...collection, id: 'c3' },
        { ...collection, id: 'c4', profileId: 'side' },
      ],
      tasks: [],
    })
    expect(result.collections.map((c) => c.slug)).toEqual(['a', 'a-2', 'a-3', 'a'])
  })
})
