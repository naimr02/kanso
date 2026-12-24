import { beforeEach, describe, expect, it } from 'vitest'
import { db, tasksOfWorkspace } from '@/db/database'
import { createCollection } from '@/db/repositories/collections'
import { readWorkspaces } from '@/db/repositories/profiles'
import {
  makeCollection,
  makeProfile,
  makeTask,
  NOW,
  PERSONAL,
  resetDatabase,
  WORK,
} from '@/test/fixtures'
import { applyBackup, createBackup, MAX_IMPORT_BYTES, parseBackup, readImportFile } from './json'

beforeEach(resetDatabase)

const parse = (value: unknown) => parseBackup(JSON.stringify(value))

async function fillDatabase() {
  await db.collections.bulkAdd([
    makeCollection({ name: 'n'.repeat(50), color: '#f43f5e' }),
    makeCollection({ id: 'c2', profileId: PERSONAL }),
  ])
  await db.tasks.bulkAdd([
    makeTask({
      title: '"Quotes", 漢字 and 🎉',
      description: 'a\n\nb',
      collectionId: 'c1',
      dueDate: '2026-12-24',
      tags: ['x'],
      isCompleted: true,
    }),
    makeTask({ id: 't2', order: 1 }),
    makeTask({ id: 't3', profileId: PERSONAL, collectionId: 'c2', quadrant: 'q4' }),
  ])
}

describe('v3 round trip', () => {
  it('restores a full backup exactly', async () => {
    await fillDatabase()
    const before = await readWorkspaces()
    const text = JSON.stringify(await createBackup())

    await resetDatabase()
    const parsed = parseBackup(text)
    expect(parsed.scope).toBe('all')
    await applyBackup(parsed)
    expect(await readWorkspaces()).toEqual(before)
  })

  it('restores one workspace exactly and leaves the other alone', async () => {
    await fillDatabase()
    const before = await readWorkspaces()
    const text = JSON.stringify(await createBackup(WORK))

    await tasksOfWorkspace(WORK).delete()
    const parsed = parseBackup(text)
    expect(parsed.scope).toBe('workspace')
    await applyBackup(parsed)
    expect(await readWorkspaces()).toEqual(before)
  })
})

it('can back up a collection created with a 50-character name', async () => {
  await createCollection({ profileId: WORK, name: 'n'.repeat(50) })
  const backup = await createBackup()
  expect(backup.collections[0].name).toHaveLength(50)
})

it('says which stored record is invalid instead of writing a bad file', async () => {
  await db.tasks.add(makeTask({ title: '' }))
  await expect(createBackup()).rejects.toThrow(/Some stored data is invalid:[^]*title is required[^]*tasks\[0\]/)
})

describe('old backups', () => {
  const oldCollection = { ...makeCollection(), name: '#strategy' }
  const oldTask = {
    ...makeTask({ collectionId: 'c1' }),
    dueDate: new Date(2026, 11, 24, 23, 59, 59, 999).toISOString(),
    priority: 'p1',
  }

  it('imports v2 full backups, converting names and dates', () => {
    const { scope, data, unreadableDueDates } = parse({
      version: 2,
      type: 'full_workspace',
      exportedAt: NOW,
      profiles: [makeProfile()],
      collections: [oldCollection],
      tasks: [oldTask, { ...oldTask, id: 't2', dueDate: null, collectionId: null }],
    })
    expect(scope).toBe('all')
    expect(unreadableDueDates).toBe(0)
    expect(data.collections[0].name).toBe('strategy')
    expect(data.tasks).toStrictEqual([
      makeTask({ collectionId: 'c1', dueDate: '2026-12-24' }),
      makeTask({ id: 't2', order: 1 }),
    ])
  })

  it('imports v2 single-workspace backups', async () => {
    const parsed = parse({
      version: 2,
      type: 'single_profile',
      exportedAt: NOW,
      profile: makeProfile({ id: 'side', name: 'Side' }),
      collections: [],
      tasks: [{ ...oldTask, profileId: 'something-else' }],
    })
    expect(parsed.scope).toBe('workspace')
    await applyBackup(parsed)
    expect(await db.profiles.count()).toBe(3)
    expect((await db.tasks.get('t1'))?.profileId).toBe('side')
  })

  it('imports v1 backups, which had no workspaces', () => {
    const { profileId: _c, ...collection } = oldCollection
    const { profileId: _t, ...task } = oldTask
    const { scope, data } = parse({ version: 1, exportedAt: NOW, collections: [collection], tasks: [task] })
    expect(scope).toBe('all')
    expect(data.profiles).toHaveLength(2)
    expect(data.tasks[0]).toMatchObject({ profileId: WORK, collectionId: 'c1' })
  })

  it('counts due dates it cannot read', () => {
    const { data, unreadableDueDates } = parse({
      version: 1,
      exportedAt: NOW,
      collections: [],
      tasks: [{ ...oldTask, dueDate: 'next Tuesday' }],
    })
    expect(unreadableDueDates).toBe(1)
    expect(data.tasks[0]).not.toHaveProperty('dueDate')
  })
})

describe('bad files', () => {
  const valid = {
    version: 3,
    type: 'full_workspace',
    exportedAt: NOW,
    profiles: [makeProfile()],
    collections: [],
    tasks: [makeTask()],
  }

  it('accepts the valid baseline', () => {
    expect(() => parse(valid)).not.toThrow()
  })

  it.each([
    ['text that is not JSON', '{"version": 3,', 'not valid JSON'],
    ['an empty file', '', 'not valid JSON'],
    ['some other JSON', '{"name":"kanso-app"}', 'not a Kanso backup'],
    ['a JSON array', '[]', 'not a Kanso backup'],
    ['null', 'null', 'not a Kanso backup'],
    ['a newer version', '{"version":4}', 'newer version'],
  ])('rejects %s', (_case, text, message) => {
    expect(() => parseBackup(text)).toThrow(message)
  })

  it.each([
    ['an unknown type', { type: 'other' }],
    ['a v2 date in v3', { tasks: [{ ...makeTask(), dueDate: '2026-12-24T23:59:59.999Z' }] }],
    ['an unknown key', { extra: 1 }],
    ['no workspaces', { profiles: [] }],
    ['a task without a workspace', { tasks: [{ ...makeTask(), profileId: undefined }] }],
  ])('rejects %s', (_case, change) => {
    expect(() => parse({ ...valid, ...change })).toThrow('This backup is damaged')
  })

  it('rejects duplicate IDs, which would overwrite each other', () => {
    expect(() => parse({ ...valid, tasks: [makeTask(), makeTask()] })).toThrow('same ID')
  })

  it('points at the problem and keeps the message short', () => {
    const tasks = Array.from({ length: 50 }, (_, n) => makeTask({ id: `t${n}`, title: '' }))
    expect(() => parse({ ...valid, tasks })).toThrow(/tasks\[0\]\.title[^]*…and 47 more problems$/)
  })

  it('repairs broken references instead of failing', () => {
    const { data } = parse({
      ...valid,
      tasks: [makeTask({ collectionId: 'gone', profileId: 'gone', order: 9 })],
    })
    expect(data.tasks).toStrictEqual([makeTask()])
  })

  it('refuses oversized files without reading them', async () => {
    const file = (size: number) => ({ size, text: () => Promise.resolve('content') }) as File
    await expect(readImportFile(file(MAX_IMPORT_BYTES))).resolves.toBe('content')
    await expect(readImportFile(file(MAX_IMPORT_BYTES + 1))).rejects.toThrow('The limit is 10 MB')
  })
})
