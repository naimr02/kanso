import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '@/db/database'
import { makeProfile, makeTask, PERSONAL, resetDatabase } from '@/test/fixtures'
import { downloadBackup, downloadChecklist, exportFilename } from './download'
import { parseBackup } from './json'
import { parseMarkdown } from './markdown'

/** What the browser was asked to save. */
let saved: { filename: string; blob: Blob }[] = []

beforeEach(async () => {
  await resetDatabase()
  await db.tasks.bulkAdd([makeTask(), makeTask({ id: 't2', profileId: PERSONAL, title: 'Other' })])

  saved = []
  let blob: Blob
  vi.spyOn(URL, 'createObjectURL').mockImplementation((object) => {
    blob = object as Blob
    return 'blob:kanso'
  })
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue()
  vi.stubGlobal('document', {
    createElement: () => ({
      download: '',
      click() {
        saved.push({ filename: this.download, blob })
      },
    }),
  })
})

afterEach(() => {
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(saved.length)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('names files after their contents and the local time', () => {
  const now = new Date(2026, 0, 2, 3, 4, 5)
  expect(exportFilename('Side Project-backup', 'json', now)).toBe('kanso-side-project-backup-20260102-030405.json')
  expect(exportFilename('../Ünïcode?', 'md', now)).toBe('kanso-n-code-20260102-030405.md')
  expect(exportFilename('簡素', 'md', now)).toBe('kanso-workspace-20260102-030405.md')
})

it('saves JSON backups that can be imported again', async () => {
  await downloadBackup(makeProfile())
  await downloadBackup()
  const [workspace, everything] = saved
  expect(workspace.filename).toMatch(/^kanso-work-backup-\d{8}-\d{6}\.json$/)
  expect(everything.filename).toMatch(/^kanso-full-backup-/)
  expect(workspace.blob.type).toBe('application/json')
  expect(parseBackup(await workspace.blob.text())).toMatchObject({ scope: 'workspace', data: { tasks: [{ id: 't1' }] } })
  expect(parseBackup(await everything.blob.text())).toMatchObject({ scope: 'all', data: { tasks: { length: 2 } } })
})

it('saves Markdown that can be imported again', async () => {
  await downloadChecklist(makeProfile())
  await downloadChecklist()
  const [workspace, everything] = saved
  expect(workspace.filename).toMatch(/^kanso-work-tasks-\d{8}-\d{6}\.md$/)
  expect(everything.filename).toMatch(/^kanso-all-workspaces-/)
  expect(workspace.blob.type).toBe('text/markdown;charset=utf-8')
  expect(parseMarkdown(await workspace.blob.text()).drafts.map(({ title }) => title)).toEqual(['Task'])
  expect(parseMarkdown(await everything.blob.text()).drafts).toHaveLength(2)
})
