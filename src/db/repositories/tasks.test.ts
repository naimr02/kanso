import { beforeEach, describe, expect, it } from 'vitest'
import { findBeforeId, placeTask, type Order } from '@/lib/reorder'
import { listQuadrant, PERSONAL, resetDatabase, WORK } from '@/test/fixtures'
import { db } from '../database'
import { QUADRANTS, type Quadrant } from '../schema'
import { createCollection, deleteCollection } from './collections'
import {
  addDrafts,
  createTask,
  deleteTask,
  moveTask,
  restoreTask,
  toggleTask,
  updateTask,
} from './tasks'

beforeEach(resetDatabase)

const add = (title: string, quadrant: Quadrant = 'q1', profileId = WORK, collectionId?: string) =>
  createTask({ title, quadrant, profileId, collectionId, isCompleted: false })

const titles = async (quadrant: Quadrant, profileId = WORK) =>
  (await listQuadrant(profileId, quadrant)).map((task) => task.title)

async function expectContiguousOrder() {
  for (const profileId of [WORK, PERSONAL]) {
    for (const quadrant of QUADRANTS) {
      const orders = (await listQuadrant(profileId, quadrant)).map((task) => task.order)
      expect(orders).toEqual(orders.map((_, index) => index))
    }
  }
}

describe('createTask', () => {
  it('appends to its own workspace and quadrant', async () => {
    await add('Work 1')
    await add('Work 2')
    await add('Personal 1', 'q1', PERSONAL)
    expect(await titles('q1')).toEqual(['Work 1', 'Work 2'])
    expect((await listQuadrant(PERSONAL, 'q1'))[0].order).toBe(0)
  })

  it('stores a due date exactly as given', async () => {
    const id = await createTask({
      title: 'A',
      quadrant: 'q1',
      profileId: WORK,
      isCompleted: false,
      dueDate: '2026-12-24',
    })
    expect((await db.tasks.get(id))?.dueDate).toBe('2026-12-24')
  })

  it('rejects invalid input without writing', async () => {
    await expect(add('  ')).rejects.toThrow('Task title is required')
    await expect(add('A', 'q1', 'gone')).rejects.toThrow('workspace no longer exists')
    expect(await db.tasks.count()).toBe(0)
  })

  it('rejects a collection of another workspace', async () => {
    const personal = await createCollection({ profileId: PERSONAL, name: 'Habits' })
    await expect(add('A', 'q1', WORK, personal)).rejects.toThrow('no longer exists in this workspace')
  })
})

describe('updateTask', () => {
  it('does not move the due date, however often a task is saved', async () => {
    const id = await add('A')
    await updateTask(id, { dueDate: '2026-12-24' })
    for (let save = 0; save < 3; save++) {
      const { title, dueDate } = (await db.tasks.get(id))!
      await updateTask(id, { title, dueDate })
    }
    expect((await db.tasks.get(id))?.dueDate).toBe('2026-12-24')
  })

  it('clears fields that are set to undefined', async () => {
    const collectionId = await createCollection({ profileId: WORK, name: 'Design' })
    const id = await add('A', 'q1', WORK, collectionId)
    await updateTask(id, { collectionId: undefined })
    expect((await db.tasks.get(id))?.collectionId).toBeUndefined()
    expect(await db.tasks.where({ collectionId }).count()).toBe(0)
  })

  it('moves to the end of a new quadrant and closes the gap in the old one', async () => {
    const [a] = [await add('A'), await add('B'), await add('C', 'q2')]
    await updateTask(a, { title: 'A2', quadrant: 'q2' })
    expect(await titles('q1')).toEqual(['B'])
    expect(await titles('q2')).toEqual(['C', 'A2'])
    await expectContiguousOrder()
  })

  it('changes nothing when the patch is invalid', async () => {
    const id = await add('A')
    await expect(updateTask(id, { title: '', quadrant: 'q2' })).rejects.toThrow('title is required')
    expect(await titles('q1')).toEqual(['A'])
  })

  it('reports a task deleted elsewhere', async () => {
    await expect(updateTask('gone', { title: 'A' })).rejects.toThrow('no longer exists')
  })
})

it('toggles completion', async () => {
  const id = await add('A')
  await toggleTask(id)
  expect((await db.tasks.get(id))?.isCompleted).toBe(true)
  await toggleTask(id)
  expect((await db.tasks.get(id))?.isCompleted).toBe(false)
  await expect(toggleTask('gone')).resolves.toBeUndefined()
})

it('closes the gap after deleting a task', async () => {
  await add('A')
  const b = await add('B')
  await add('C')
  await deleteTask(b)
  expect(await titles('q1')).toEqual(['A', 'C'])
  await expectContiguousOrder()
  await expect(deleteTask('gone')).resolves.toBeUndefined()
})

describe('restoreTask', () => {
  it('puts a deleted task back in its old position', async () => {
    await add('A')
    const b = await add('B')
    await add('C')
    const before = await db.tasks.get(b)
    await restoreTask((await deleteTask(b))!)
    expect(await titles('q1')).toEqual(['A', 'B', 'C'])
    expect(await db.tasks.get(b)).toEqual(before)
    await expectContiguousOrder()
  })

  it('works when the quadrant has shrunk and the collection is gone', async () => {
    const design = await createCollection({ profileId: WORK, name: 'Design' })
    const a = await add('A')
    const b = await add('B', 'q1', WORK, design)
    const deleted = (await deleteTask(b))!
    await deleteTask(a)
    await deleteCollection(design)
    await restoreTask(deleted)
    expect(await titles('q1')).toEqual(['B'])
    expect((await db.tasks.get(b))?.collectionId).toBeUndefined()
    await expectContiguousOrder()
  })

  it('does nothing the second time', async () => {
    const deleted = (await deleteTask(await add('A')))!
    await restoreTask(deleted)
    await restoreTask(deleted)
    expect(await titles('q1')).toEqual(['A'])
  })
})

describe('moveTask', () => {
  it('places a task before another one in a different quadrant', async () => {
    const a = await add('A')
    await add('X', 'q2')
    const y = await add('Y', 'q2')
    await moveTask(a, 'q2', y)
    expect(await titles('q2')).toEqual(['X', 'A', 'Y'])
    await expectContiguousOrder()
  })

  it('works on an empty quadrant and at both ends', async () => {
    const [a, b, c] = [await add('A'), await add('B'), await add('C')]
    await moveTask(a, 'q4', null)
    expect(await titles('q4')).toEqual(['A'])
    await moveTask(c, 'q1', b)
    expect(await titles('q1')).toEqual(['C', 'B'])
    await moveTask(c, 'q1', null)
    expect(await titles('q1')).toEqual(['B', 'C'])
  })

  it("leaves other tasks' updatedAt alone", async () => {
    const [a, b] = [await add('A'), await add('B')]
    await db.tasks.toCollection().modify({ updatedAt: '2020-01-01T00:00:00.000Z' })
    await moveTask(b, 'q1', a)
    expect((await db.tasks.get(a))?.updatedAt).toBe('2020-01-01T00:00:00.000Z')
    expect((await db.tasks.get(b))?.updatedAt).not.toBe('2020-01-01T00:00:00.000Z')
  })

  it('does nothing for a missing task or a move before itself', async () => {
    const [a] = [await add('A'), await add('B')]
    await moveTask(a, 'q1', a)
    await moveTask('gone', 'q1', null)
    expect(await titles('q1')).toEqual(['A', 'B'])
  })

  it('keeps hidden tasks in place when reordering a filtered list', async () => {
    const design = await createCollection({ profileId: WORK, name: 'Design' })
    const [a] = [await add('A', 'q1', WORK, design), await add('hidden')]
    const b = await add('B', 'q1', WORK, design)
    // The filter shows [A, B]; drag B above A.
    await moveTask(b, 'q1', findBeforeId({ q1: [b, a], q2: [], q3: [], q4: [] }, b))
    expect(await titles('q1')).toEqual(['B', 'A', 'hidden'])
    await expectContiguousOrder()
  })

  it('keeps order contiguous, and shows each drop where it landed, over 300 random moves', { timeout: 30_000 }, async () => {
    const design = await createCollection({ profileId: WORK, name: 'Design' })
    const ids: string[] = []
    for (let n = 0; n < 16; n++) {
      ids.push(await add(`T${n}`, QUADRANTS[n % 4], WORK, n % 3 === 0 ? design : undefined))
    }
    await add('Untouched', 'q1', PERSONAL)

    let seed = 42
    const random = (limit: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return Math.floor((seed / 2147483648) * limit)
    }

    for (let move = 0; move < 300; move++) {
      const isFiltered = move % 2 === 0
      const visible = async (): Promise<Order> => {
        const list = async (quadrant: Quadrant) =>
          (await listQuadrant(WORK, quadrant))
            .filter((task) => !isFiltered || task.collectionId === design)
            .map((task) => task.id)
        return { q1: await list('q1'), q2: await list('q2'), q3: await list('q3'), q4: await list('q4') }
      }

      const candidates = isFiltered ? ids.filter((_, n) => n % 3 === 0) : ids
      const id = candidates[random(candidates.length)]
      const quadrant = QUADRANTS[random(4)]
      const before = await visible()
      const expected = placeTask(before, id, { quadrant, index: random(before[quadrant].length + 1) })
      if (expected === before) continue

      await moveTask(id, quadrant, findBeforeId(expected, id))
      expect(await visible()).toEqual(expected)
    }
    await expectContiguousOrder()
    expect(await db.tasks.count()).toBe(17)
  })
})

describe('addDrafts', () => {
  const draft = { title: 'New', quadrant: 'q1' as const, isCompleted: false }

  it('appends without changing what is there, reusing collections by name', async () => {
    const existing = await createCollection({ profileId: WORK, name: 'Design', color: '#111111' })
    await add('Old', 'q1', WORK, existing)
    const before = { tasks: await db.tasks.toArray(), collections: await db.collections.toArray() }

    const result = await addDrafts(WORK, [
      { ...draft, collection: 'design' },
      { ...draft, title: 'Newer', collection: 'Side work' },
      { ...draft, title: 'Newest', collection: 'side Work' },
    ])

    expect(result).toEqual({ taskCount: 3, collectionCount: 1 })
    expect(await titles('q1')).toEqual(['Old', 'New', 'Newer', 'Newest'])
    expect((await listQuadrant(WORK, 'q1'))[1].collectionId).toBe(existing)
    expect(await db.tasks.toArray()).toEqual(expect.arrayContaining(before.tasks))
    expect(await db.collections.toArray()).toEqual(expect.arrayContaining(before.collections))
    await expectContiguousOrder()
  })

  it("does not use another workspace's collection of the same name", async () => {
    const personal = await createCollection({ profileId: PERSONAL, name: 'Design' })
    await addDrafts(WORK, [{ ...draft, collection: 'Design' }])
    const [task] = await listQuadrant(WORK, 'q1')
    expect(task.collectionId).toBeDefined()
    expect(task.collectionId).not.toBe(personal)
  })

  it('adds nothing, not even collections, if one draft is invalid', async () => {
    await expect(
      addDrafts(WORK, [
        { ...draft, collection: 'Fresh' },
        { ...draft, title: '' },
      ])
    ).rejects.toThrow('title is required')
    expect(await db.tasks.count()).toBe(0)
    expect(await db.collections.count()).toBe(0)
  })
})
