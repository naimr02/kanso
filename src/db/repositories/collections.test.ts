import { beforeEach, describe, expect, it } from 'vitest'
import { PERSONAL, resetDatabase, WORK } from '@/test/fixtures'
import { db } from '../database'
import { createCollection, deleteCollection, slugify, updateCollection } from './collections'
import { createTask } from './tasks'

beforeEach(resetDatabase)

it('slugify ignores case, spacing and a leading #', () => {
  expect(slugify('#Side  Project')).toBe('side-project')
})

describe('createCollection', () => {
  it('stores the name without #, up to the full 50 characters', async () => {
    const id = await createCollection({ profileId: WORK, name: `#${'n'.repeat(50)}` })
    expect((await db.collections.get(id))?.name).toBe('n'.repeat(50))
    await expect(createCollection({ profileId: WORK, name: 'n'.repeat(51) })).rejects.toThrow(
      '50 characters or fewer'
    )
  })

  it('accepts a name whose slug is longer than the name', async () => {
    await expect(createCollection({ profileId: WORK, name: 'İ'.repeat(50) })).resolves.toBeTruthy()
  })

  it.each(['', '  ', '#'])('rejects the empty name "%s"', async (name) => {
    await expect(createCollection({ profileId: WORK, name })).rejects.toThrow(
      /^Collection name is required$/
    )
  })

  it('allows one name per workspace, and explains a duplicate', async () => {
    await createCollection({ profileId: WORK, name: 'Design' })
    await createCollection({ profileId: PERSONAL, name: 'Design' })
    await expect(createCollection({ profileId: WORK, name: '#design' })).rejects.toThrow(
      'This workspace already has a collection named "Design".'
    )
    expect(await db.collections.count()).toBe(2)
  })

  it('needs an existing workspace', async () => {
    await expect(createCollection({ profileId: 'gone', name: 'A' })).rejects.toThrow('no longer exists')
  })
})

describe('updateCollection', () => {
  it('renames, recolours, and allows saving without a change', async () => {
    const id = await createCollection({ profileId: WORK, name: 'Design' })
    await updateCollection(id, { name: 'Design', color: '#123456' })
    await updateCollection(id, { name: '#User research' })
    expect(await db.collections.get(id)).toMatchObject({
      name: 'User research',
      slug: 'user-research',
      color: '#123456',
    })
  })

  it('rejects a name that is taken, or a missing collection', async () => {
    await createCollection({ profileId: WORK, name: 'Design' })
    const id = await createCollection({ profileId: WORK, name: 'Research' })
    await expect(updateCollection(id, { name: 'design' })).rejects.toThrow('already has')
    await expect(updateCollection('gone', { name: 'A' })).rejects.toThrow('no longer exists')
  })
})

it('deleting a collection keeps its tasks', async () => {
  const collectionId = await createCollection({ profileId: WORK, name: 'Design' })
  const id = await createTask({
    title: 'A',
    quadrant: 'q1',
    profileId: WORK,
    collectionId,
    isCompleted: false,
  })
  await deleteCollection(collectionId)
  expect(await db.collections.count()).toBe(0)
  expect(await db.tasks.get(id)).toMatchObject({ title: 'A' })
  expect(await db.tasks.get(id)).not.toHaveProperty('collectionId')
})
