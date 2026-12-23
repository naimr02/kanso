import { beforeEach, describe, expect, it } from 'vitest'
import {
  makeCollection,
  makeProfile,
  makeTask,
  PERSONAL,
  resetDatabase,
  WORK,
} from '@/test/fixtures'
import { db } from '../database'
import {
  computeAvatarInitials,
  countWorkspace,
  createProfile,
  deleteProfile,
  readWorkspaces,
  replaceAllWorkspaces,
  replaceWorkspace,
  updateProfile,
} from './profiles'

beforeEach(resetDatabase)

it.each([
  ['Side Project X', 'SP'],
  ['work', 'WO'],
  ['', 'W'],
  ['ßß', 'SSSS'],
])('initials of "%s" are %s', (name, initials) => {
  expect(computeAvatarInitials(name)).toBe(initials)
})

it('creates and renames a workspace', async () => {
  const id = await createProfile(' Side project ')
  expect(await db.profiles.get(id)).toMatchObject({ name: 'Side project', avatarInitials: 'SP' })
  await updateProfile(id, { name: 'Client', color: '#123456' })
  expect(await db.profiles.get(id)).toMatchObject({ name: 'Client', avatarInitials: 'CL', color: '#123456' })
  await expect(createProfile('  ')).rejects.toThrow('Workspace name is required')
  await expect(updateProfile('gone', {})).rejects.toThrow('no longer exists')
})

describe('deleteProfile', () => {
  it('removes only that workspace and its contents', async () => {
    await db.tasks.bulkAdd([makeTask(), makeTask({ id: 't2', profileId: PERSONAL })])
    await db.collections.bulkAdd([makeCollection(), makeCollection({ id: 'c2', profileId: PERSONAL })])
    await deleteProfile(WORK)
    expect(await countWorkspace()).toEqual({ profiles: 1, collections: 1, tasks: 1 })
    expect(await countWorkspace(PERSONAL)).toEqual({ profiles: 1, collections: 1, tasks: 1 })
  })

  it('refuses to delete the last one', async () => {
    await deleteProfile(PERSONAL)
    await expect(deleteProfile(WORK)).rejects.toThrow('last remaining workspace')
    expect(await db.profiles.count()).toBe(1)
  })
})

it('readWorkspaces rejects an unknown workspace', async () => {
  await expect(readWorkspaces('gone')).rejects.toThrow('no longer exists')
})

describe('replaceAllWorkspaces', () => {
  it('leaves everything as it was if writing fails', async () => {
    await db.tasks.add(makeTask({ title: 'Precious' }))
    const duplicate = makeTask({ id: 'same' })
    await expect(
      replaceAllWorkspaces({ profiles: [makeProfile()], collections: [], tasks: [duplicate, duplicate] })
    ).rejects.toThrow()
    expect(await db.profiles.count()).toBe(2)
    expect((await db.tasks.toArray()).map((t) => t.title)).toEqual(['Precious'])
  })
})

describe('replaceWorkspace', () => {
  it('replaces one workspace and leaves the others alone', async () => {
    await db.tasks.bulkAdd([
      makeTask({ id: 'old', title: 'Old' }),
      makeTask({ id: 'other', profileId: PERSONAL }),
    ])
    await replaceWorkspace({
      profiles: [makeProfile({ name: 'Renamed' })],
      collections: [makeCollection()],
      tasks: [makeTask({ id: 'new', collectionId: 'c1' })],
    })
    expect((await db.profiles.get(WORK))?.name).toBe('Renamed')
    expect((await db.tasks.toCollection().primaryKeys()).sort()).toEqual(['new', 'other'])
  })

  it("does not overwrite another workspace's records that have the same IDs", async () => {
    await db.collections.add(makeCollection({ profileId: PERSONAL, name: 'Theirs' }))
    await db.tasks.add(makeTask({ profileId: PERSONAL, title: 'Theirs', collectionId: 'c1' }))
    await replaceWorkspace({
      profiles: [makeProfile()],
      collections: [makeCollection({ name: 'Mine' })],
      tasks: [makeTask({ title: 'Mine', collectionId: 'c1' })],
    })
    expect(await db.tasks.get('t1')).toMatchObject({ title: 'Theirs', collectionId: 'c1' })
    const { collections, tasks } = await readWorkspaces(WORK)
    expect(tasks).toHaveLength(1)
    expect(tasks[0]).toMatchObject({ title: 'Mine', collectionId: collections[0].id })
    expect(collections[0].name).toBe('Mine')
  })
})
