import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/database'
import { addDrafts } from '@/db/repositories/tasks'
import { readWorkspaces } from '@/db/repositories/profiles'
import { type Task, type TaskDraft, type WorkspaceData } from '@/db/schema'
import { makeCollection, makeProfile, makeTask, PERSONAL, resetDatabase, WORK } from '@/test/fixtures'
import { createMarkdown, parseMarkdown, serializeMarkdown } from './markdown'

beforeEach(resetDatabase)

/** What a task looks like without the fields Markdown does not carry. */
const toDraft = ({ collections, tasks }: Pick<WorkspaceData, 'collections' | 'tasks'>): TaskDraft[] =>
  [...tasks]
    .sort((a, b) => a.quadrant.localeCompare(b.quadrant) || a.order - b.order)
    .map(({ id: _i, profileId: _w, order: _o, createdAt: _c, updatedAt: _u, collectionId, ...content }) => ({
      ...content,
      ...(collectionId && { collection: collections.find((c) => c.id === collectionId)?.name }),
    }))

const roundTrip = (fields: Partial<Task>) => {
  const data = { profiles: [makeProfile()], collections: [makeCollection()], tasks: [makeTask(fields)] }
  expect(parseMarkdown(serializeMarkdown(data)).drafts).toEqual(toDraft(data))
}

it('writes the documented format', () => {
  const text = serializeMarkdown({
    profiles: [makeProfile()],
    collections: [makeCollection()],
    tasks: [
      makeTask({ id: 'b', order: 1, isCompleted: true }),
      makeTask({
        title: 'Plan',
        collectionId: 'c1',
        dueDate: '2026-12-24',
        tags: ['Q3, Q4', 'Next'],
        description: 'One\n\nTwo',
      }),
      makeTask({ id: 'c', quadrant: 'q4', title: 'Later' }),
    ],
  })
  expect(text.replace(/^<!--.*-->\n\n/, '')).toBe(
    `# Work

## Do First

- [ ] Plan
  - Collection: Strategy
  - Due: 2026-12-24
  - Tags: Q3\\, Q4, Next
  > One
  >
  > Two

- [x] Task

## Backlog

- [ ] Later
`
  )
})

describe('round trip', () => {
  it.each<[string, Partial<Task>]>([
    ['every field', { collectionId: 'c1', dueDate: '2026-02-28', tags: ['a'], description: 'n', isCompleted: true }],
    ['a title that looks like Markdown', { title: '- [x] # `code` **bold** > quote <!-- x -->' }],
    ['a title that looks like the old format', { title: 'Pay rent 📅 12/24/2026 (#home)' }],
    ['tags with commas and backslashes', { tags: ['a,b', 'c\\', '\\,', '\\\\', 'd e', '#f'] }],
    ['notes that look like structure', { description: '## Do First\n- [ ] not a task\n  - Due: never\n> quoted' }],
    ['notes with blank lines and spaces', { description: '\n  indented\n\n\ntrailing  \n' }],
    ['unusual line separators inside a line', { title: 'a\u2028b', description: 'c\u2029d' }],
    ['other scripts', { title: '簡素 مهمة 🎉', tags: ['日本'] }],
    ['maximum lengths', { title: 'x'.repeat(255), description: 'y'.repeat(5000), tags: Array.from({ length: 10 }, (_, n) => `${n}`.padEnd(30, ',')) }],
  ])('keeps %s', (_case, fields) => roundTrip(fields))

  it('turns line breaks in a title into spaces', () => {
    const data = { profiles: [makeProfile()], collections: [], tasks: [makeTask({ title: 'a \r\n b' })] }
    expect(parseMarkdown(serializeMarkdown(data)).drafts[0].title).toBe('a b')
  })

  it('goes from the database, through a file, into another workspace', async () => {
    await db.collections.add(makeCollection())
    await db.tasks.bulkAdd([
      makeTask({ collectionId: 'c1', dueDate: '2026-12-24' }),
      makeTask({ id: 't2', title: 'Second', order: 1 }),
      makeTask({ id: 't3', title: 'Other', quadrant: 'q3', isCompleted: true }),
    ])
    const { drafts } = parseMarkdown(await createMarkdown(WORK))
    await addDrafts(PERSONAL, drafts)
    expect(toDraft(await readWorkspaces(PERSONAL))).toEqual(toDraft(await readWorkspaces(WORK)))
  })
})

describe('parseMarkdown', () => {
  const task = (lines: string) => parseMarkdown(`## Do First\n${lines}`).drafts[0]

  it('accepts hand-written variations', () => {
    const { drafts } = parseMarkdown(
      '\uFEFF### SCHEDULE\r\n* [X] Done\r\n\t+ due: 2026-01-02\r\n\r\n    - tags: a , ,b\r\n## Backlog  \r\n+ [ ] Later'
    )
    expect(drafts).toEqual([
      { title: 'Done', quadrant: 'q2', isCompleted: true, dueDate: '2026-01-02', tags: ['a', 'b'] },
      { title: 'Later', quadrant: 'q4', isCompleted: false },
    ])
  })

  it('reports the workspaces of a combined export', async () => {
    await db.tasks.bulkAdd([makeTask(), makeTask({ id: 't2', profileId: PERSONAL })])
    const { drafts, workspaceNames } = parseMarkdown(await createMarkdown())
    expect(workspaceNames.sort()).toEqual(['Personal', 'Work'])
    expect(drafts).toHaveLength(2)
  })

  it.each([
    ['a task outside a quadrant', '- [ ] A', 'Line 1: This task is not under a quadrant heading.'],
    ['a task after a new workspace heading', '## Do First\n# Next\n- [ ] A', 'Line 3: This task is not under'],
    ['an unknown quadrant', '## Someday\n- [ ] A', 'Line 1: "Someday" is not a quadrant'],
    ['a plain bullet', '## Do First\n- A', 'Line 2: Not recognised'],
    ['a nested checklist', '## Do First\n- [ ] A\n  - [ ] B', 'Line 3: Not recognised'],
    ['loose text', '## Do First\nhello', 'Line 2: Not recognised'],
    ['a property without a task', '## Do First\n  - Due: 2026-12-24', 'Line 2: Not recognised'],
    ['an impossible date', '## Do First\n- [ ] A\n  - Due: 2026-02-30', 'Line 2: Due date must be a real date'],
    ['a local date format', '## Do First\n- [ ] A\n  - Due: 24/12/2026', 'Line 2: Due date must be a real date'],
    ['a repeated property', '## Do First\n- [ ] A\n  - Tags: a\n  - Tags: b', 'Line 4: This task already has'],
    ['an empty title', '## Do First\n- [ ] ', 'Line 2: Task title is required'],
    ['an oversized title', `## Do First\n- [ ] ${'x'.repeat(256)}`, 'Line 2: Task title must be 255'],
    ['a file without tasks', '# Work\n', 'contains no tasks'],
    ['an empty file', '', 'contains no tasks'],
    ['a v2 export', '# Project Kanso — Work Workspace Export\n', 'older version'],
  ])('rejects %s', (_case, text, message) => {
    expect(() => parseMarkdown(text)).toThrow(message)
  })

  it('lists several problems at once, up to a limit', () => {
    expect(() => parseMarkdown('x\n'.repeat(8))).toThrow(/^Line 1:[^]*Line 5:[^]*…and 3 more problems$/)
  })

  it('is not confused by a property name in the title', () => {
    expect(task('- [ ] Due: tomorrow').title).toBe('Due: tomorrow')
  })

  it('parses a large file quickly', () => {
    const text = `## Do First\n${'- [ ] A\n  - Tags: a\\,b, c\n  > n\n'.repeat(20_000)}`
    const start = performance.now()
    expect(parseMarkdown(text).drafts).toHaveLength(20_000)
    expect(performance.now() - start).toBeLessThan(5_000)
  })
})
