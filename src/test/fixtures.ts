// Builders for test data

import { db } from '@/db/database'
import { type Collection, type Profile, type Quadrant, type Task } from '@/db/schema'

export const NOW = '2026-12-24T08:00:00.000Z'
export const WORK = 'default-work'
export const PERSONAL = 'default-personal'

/** Start from a database that was just created. */
export async function resetDatabase(): Promise<void> {
  await db.delete()
  await db.open()
}

export const makeProfile = (fields: Partial<Profile> = {}): Profile => ({
  id: WORK,
  name: 'Work',
  createdAt: NOW,
  ...fields,
})

export const makeCollection = (fields: Partial<Collection> = {}): Collection => ({
  id: 'c1',
  profileId: WORK,
  name: 'Strategy',
  slug: 'strategy',
  createdAt: NOW,
  ...fields,
})

export const makeTask = (fields: Partial<Task> = {}): Task => ({
  id: 't1',
  profileId: WORK,
  title: 'Task',
  quadrant: 'q1',
  isCompleted: false,
  order: 0,
  createdAt: NOW,
  updatedAt: NOW,
  ...fields,
})

/** The tasks of a quadrant, sorted as shown. */
export async function listQuadrant(profileId: string, quadrant: Quadrant): Promise<Task[]> {
  const tasks = await db.tasks.where({ profileId, quadrant }).toArray()
  return tasks.sort((a, b) => a.order - b.order)
}
