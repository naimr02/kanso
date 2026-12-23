import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/database'
import { readWorkspaces } from '@/db/repositories/profiles'
import { makeCollection, makeProfile, makeTask, NOW, PERSONAL, resetDatabase, WORK } from '@/test/fixtures'
import { exportFilename } from './download'
import { previewJson, previewMarkdown } from './preview'

beforeEach(async () => {
  await resetDatabase()
  await db.tasks.add(makeTask({ title: 'Existing' }))
})

const file = (content: unknown) =>
  new File([typeof content === 'string' ? content : JSON.stringify(content)], 'import')

const v3 = { version: 3, exportedAt: NOW, collections: [makeCollection()], tasks: [makeTask()] }

describe('JSON', () => {
  it('warns that a full backup replaces everything, and waits for confirmation', async () => {
    const before = await readWorkspaces()
    const preview = await previewJson(
      file({ ...v3, type: 'full_workspace', profiles: [makeProfile()] })
    )
    expect(preview.isDestructive).toBe(true)
    expect(preview.title).toBe('Restore 1 workspace, 1 collection and 1 task?')
    expect(preview.details[0]).toContain('2 workspaces, 0 collections and 1 task will be deleted')
    expect(await readWorkspaces()).toEqual(before)

    await preview.apply()
    expect((await db.tasks.toArray()).map((t) => t.title)).toEqual(['Task'])
    expect(await db.profiles.count()).toBe(1)
  })

  it('distinguishes replacing a workspace from adding one', async () => {
    const single = { ...v3, type: 'single_profile' }
    const replace = await previewJson(file({ ...single, profile: makeProfile() }))
    expect(replace.isDestructive).toBe(true)
    expect(replace.details[0]).toContain('replaces your workspace "Work"')
    const add = await previewJson(file({ ...single, profile: makeProfile({ id: 'new' }) }))
    expect(add.isDestructive).toBe(false)
  })

  it('mentions due dates it cannot read', async () => {
    const preview = await previewJson(
      file({ version: 1, exportedAt: NOW, collections: [], tasks: [{ ...makeTask(), dueDate: 'soon' }] })
    )
    expect(preview.details[1]).toBe('1 due date could not be read and will be left empty.')
  })

  it('changes nothing when the file is damaged', async () => {
    const before = await readWorkspaces()
    await expect(previewJson(file({ ...v3, type: 'full_workspace' }))).rejects.toThrow('damaged')
    expect(await readWorkspaces()).toEqual(before)
  })
})

describe('Markdown', () => {
  it('describes what is added, and only adds', async () => {
    const before = await readWorkspaces()
    const preview = await previewMarkdown(
      file('# A\n## Do First\n- [ ] New\n  - Collection: Fresh\n# B\n## Backlog\n- [ ] Later'),
      WORK
    )
    expect(preview.isDestructive).toBe(false)
    expect(preview.title).toBe('Add 2 tasks to "Work"?')
    expect(preview.details).toEqual([
      'Creates 1 collection: Fresh.',
      'The file covers 2 workspaces. All of their tasks go into "Work".',
      'Tasks you already have are not changed or removed.',
    ])
    expect(await readWorkspaces()).toEqual(before)

    await preview.apply()
    const after = await readWorkspaces()
    expect(after.tasks).toHaveLength(3)
    expect(after.tasks).toEqual(expect.arrayContaining(before.tasks))
    expect(after.tasks.some((t) => t.profileId === PERSONAL)).toBe(false)
  })
})

it('builds safe file names', () => {
  const now = new Date(2026, 0, 2, 3, 4, 5)
  expect(exportFilename('Side Project!', 'json', now)).toBe('kanso-side-project-20260102-030405.json')
  expect(exportFilename('簡素', 'md', now)).toBe('kanso-workspace-20260102-030405.md')
})
