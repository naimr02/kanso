import { beforeEach, expect, it } from 'vitest'
import { listQuadrant, makeTask, PERSONAL, resetDatabase, WORK } from '@/test/fixtures'
import { today } from '@/lib/dates'
import { db } from './database'
import { countWorkspace, createProfile } from './repositories/profiles'
import { createTask } from './repositories/tasks'
import { TaskSchema, QUADRANTS } from './schema'
import { addSampleTasks, resetToSampleData } from './seed'

beforeEach(resetDatabase)

it('fills every quadrant with valid tasks, the first due today', async () => {
  await addSampleTasks(WORK)
  for (const quadrant of QUADRANTS) expect(await listQuadrant(WORK, quadrant)).not.toHaveLength(0)
  for (const task of await db.tasks.toArray()) expect(() => TaskSchema.parse(task)).not.toThrow()
  expect((await listQuadrant(WORK, 'q1'))[0].dueDate).toBe(today())
})

it('adds to a workspace without touching existing tasks or other workspaces', async () => {
  await createTask({ title: 'Mine', quadrant: 'q1', profileId: WORK, isCompleted: false })
  await addSampleTasks(WORK)
  await addSampleTasks(PERSONAL)
  expect((await listQuadrant(WORK, 'q1'))[0].title).toBe('Mine')
  expect((await countWorkspace(WORK)).tasks).toBe(6)
  expect(await countWorkspace(PERSONAL)).toEqual({ profiles: 1, collections: 4, tasks: 5 })
})

it('reset removes everything else', async () => {
  await createProfile('Temporary')
  await db.tasks.add(makeTask())
  await resetToSampleData()
  expect(await countWorkspace()).toEqual({ profiles: 2, collections: 4, tasks: 5 })
})
