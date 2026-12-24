// Writes for tasks. Within each quadrant of a workspace, `order` is always 0…n-1.

import Dexie from 'dexie'
import { db } from '../database'
import {
  parseOrThrow,
  TaskDraftSchema,
  TaskSchema,
  ValidationError,
  type Quadrant,
  type Task,
  type TaskDraft,
} from '../schema'
import { createCollection, findNewCollectionNames, slugify } from './collections'

export type NewTask = Omit<Task, 'id' | 'order' | 'createdAt' | 'updatedAt'>
/** A key set to `undefined` clears that field. */
export type TaskPatch = Partial<Omit<NewTask, 'profileId'>>

/** Every task of one quadrant in display order, whatever filter the UI has on. */
function tasksInQuadrant(profileId: string, quadrant: Quadrant): Promise<Task[]> {
  return db.tasks
    .where('[profileId+quadrant+order]')
    .between([profileId, quadrant, Dexie.minKey], [profileId, quadrant, Dexie.maxKey])
    .toArray()
}

/** Write 0…n-1 to `tasks` in the given sequence. Touches `order` only. */
async function renumber(tasks: Task[]): Promise<void> {
  const changed = tasks.flatMap((task, order) => (task.order === order ? [] : [{ ...task, order }]))
  await db.tasks.bulkPut(changed)
}

async function assertReferencesExist(profileId: string, collectionId?: string): Promise<void> {
  if (!(await db.profiles.get(profileId))) {
    throw new ValidationError('This workspace no longer exists.')
  }
  if (collectionId !== undefined) {
    const collection = await db.collections.get(collectionId)
    if (collection?.profileId !== profileId) {
      throw new ValidationError('That collection no longer exists in this workspace.')
    }
  }
}

export function createTask(input: NewTask): Promise<string> {
  return db.transaction('rw', [db.profiles, db.collections, db.tasks], async () => {
    await assertReferencesExist(input.profileId, input.collectionId)
    const now = new Date().toISOString()
    const task = parseOrThrow(TaskSchema, {
      ...input,
      id: crypto.randomUUID(),
      order: (await tasksInQuadrant(input.profileId, input.quadrant)).length,
      createdAt: now,
      updatedAt: now,
    })
    await db.tasks.add(task)
    return task.id
  })
}

/** Changing `quadrant` puts the task at the end of its new quadrant. */
export function updateTask(id: string, patch: TaskPatch): Promise<void> {
  return db.transaction('rw', [db.profiles, db.collections, db.tasks], async () => {
    const task = await db.tasks.get(id)
    if (!task) throw new ValidationError('This task no longer exists.')
    const next = parseOrThrow(TaskSchema, {
      ...task,
      ...patch,
      updatedAt: new Date().toISOString(),
    })
    await assertReferencesExist(next.profileId, next.collectionId)
    await db.tasks.put({ ...next, quadrant: task.quadrant })
    if (next.quadrant !== task.quadrant) await moveTask(id, next.quadrant, null)
  })
}

export function toggleTask(id: string): Promise<void> {
  return db.transaction('rw', db.tasks, async () => {
    const task = await db.tasks.get(id)
    if (!task) return
    await db.tasks.update(id, {
      isCompleted: !task.isCompleted,
      updatedAt: new Date().toISOString(),
    })
  })
}

/** Returns the deleted task, for `restoreTask`. */
export function deleteTask(id: string): Promise<Task | undefined> {
  return db.transaction('rw', db.tasks, async () => {
    const task = await db.tasks.get(id)
    if (!task) return undefined
    await db.tasks.delete(id)
    await renumber(await tasksInQuadrant(task.profileId, task.quadrant))
    return task
  })
}

/** Undo `deleteTask`: put the task back where it was, or last if the list is shorter now. */
export function restoreTask(task: Task): Promise<void> {
  return db.transaction('rw', [db.profiles, db.collections, db.tasks], async () => {
    if (await db.tasks.get(task.id)) return
    await assertReferencesExist(task.profileId)
    // The collection may have been deleted in the meantime; the task matters more.
    const collection = task.collectionId ? await db.collections.get(task.collectionId) : undefined
    const siblings = await tasksInQuadrant(task.profileId, task.quadrant)
    const index = Math.min(task.order, siblings.length)
    const restored = parseOrThrow(TaskSchema, { ...task, order: index, collectionId: collection?.id })
    await db.tasks.add(restored)
    await renumber(siblings.toSpliced(index, 0, restored))
  })
}

/**
 * The only way to reorder. Puts a task directly before `beforeId`, or last when it
 * is null. Positions come from the whole quadrant, including tasks a filter hides.
 */
export function moveTask(id: string, quadrant: Quadrant, beforeId: string | null): Promise<void> {
  return db.transaction('rw', db.tasks, async () => {
    const task = await db.tasks.get(id)
    if (!task || beforeId === id) return

    const target = (await tasksInQuadrant(task.profileId, quadrant)).filter((t) => t.id !== id)
    const beforeIndex = target.findIndex((t) => t.id === beforeId)
    const index = beforeIndex === -1 ? target.length : beforeIndex
    const moved: Task = { ...task, quadrant, order: index, updatedAt: new Date().toISOString() }

    await db.tasks.put(moved)
    await renumber([...target.slice(0, index), moved, ...target.slice(index)])
    if (quadrant !== task.quadrant) {
      await renumber(await tasksInQuadrant(task.profileId, task.quadrant))
    }
  })
}

/**
 * Append tasks to a workspace, creating the collections they name if missing.
 * Never changes or removes an existing record.
 */
export function addDrafts(
  profileId: string,
  drafts: readonly TaskDraft[]
): Promise<{ taskCount: number; collectionCount: number }> {
  return db.transaction('rw', [db.profiles, db.collections, db.tasks], async () => {
    await assertReferencesExist(profileId)
    const inWorkspace = () => db.collections.where('profileId').equals(profileId).toArray()

    const newNames = findNewCollectionNames(drafts, await inWorkspace())
    for (const name of newNames) await createCollection({ profileId, name })
    const idBySlug = new Map((await inWorkspace()).map((c) => [c.slug, c.id]))

    const nextOrder = new Map<Quadrant, number>()
    const now = new Date().toISOString()
    const tasks: Task[] = []
    for (const input of drafts) {
      const { collection, ...content } = parseOrThrow(TaskDraftSchema, input)
      const { quadrant } = content
      const order =
        nextOrder.get(quadrant) ?? (await tasksInQuadrant(profileId, quadrant)).length
      nextOrder.set(quadrant, order + 1)
      const collectionId = collection && idBySlug.get(slugify(collection))
      tasks.push({
        ...content,
        id: crypto.randomUUID(),
        profileId,
        ...(collectionId && { collectionId }),
        order,
        createdAt: now,
        updatedAt: now,
      })
    }
    await db.tasks.bulkAdd(tasks)
    return { taskCount: tasks.length, collectionCount: newNames.length }
  })
}
