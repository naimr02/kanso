// Markdown export and import.
//
//   # Work                                  one H1 per workspace
//
//   ## Do First                             Do First, Schedule, Delegate or Backlog
//
//   - [ ] Finalize the roadmap              `[x]` when done
//     - Collection: Strategy
//     - Due: 2026-12-24
//     - Tags: Planning, Q3\, Q4             `\,` is a comma inside a tag, `\\` a backslash
//     > Notes, one quoted line
//     > per line of text
//
// Blank lines and one-line HTML comments are ignored. Any other line is an error, so
// that import never drops something silently. Everything above survives a round trip,
// except that a line break inside a title, tag or name becomes a space.

import { readWorkspaces } from '@/db/repositories/profiles'
import {
  QUADRANT_META,
  QUADRANTS,
  TaskDraftSchema,
  TaskSchema,
  ValidationError,
  parseOrThrow,
  type Quadrant,
  type Task,
  type TaskDraft,
  type WorkspaceData,
} from '@/db/schema'
import { today } from '@/lib/dates'

// ── Export ─────────────────────────────────────────────────────────────────

const oneLine = (text: string) => text.replace(/\s*[\r\n]+\s*/g, ' ').trim()
const escapeTag = (tag: string) => oneLine(tag).replace(/[\\,]/g, '\\$&')

function serializeTask(task: Task, collectionName: string | undefined): string {
  const lines = [`- [${task.isCompleted ? 'x' : ' '}] ${oneLine(task.title)}`]
  if (collectionName) lines.push(`  - Collection: ${oneLine(collectionName)}`)
  if (task.dueDate) lines.push(`  - Due: ${task.dueDate}`)
  if (task.tags?.length) lines.push(`  - Tags: ${task.tags.map(escapeTag).join(', ')}`)
  if (task.description) {
    for (const line of task.description.split(/\r\n|\r|\n/)) lines.push(line ? `  > ${line}` : '  >')
  }
  return lines.join('\n')
}

export function serializeMarkdown({ profiles, collections, tasks }: WorkspaceData): string {
  const collectionNames = new Map(collections.map((c) => [c.id, c.name]))
  const blocks = [`<!-- Exported from Kanso on ${today()} -->`]

  for (const profile of profiles) {
    blocks.push(`# ${oneLine(profile.name)}`)
    for (const quadrant of QUADRANTS) {
      const inQuadrant = tasks
        .filter((task) => task.profileId === profile.id && task.quadrant === quadrant)
        .sort((a, b) => a.order - b.order)
      if (inQuadrant.length === 0) continue
      blocks.push(`## ${QUADRANT_META[quadrant].label}`)
      for (const task of inQuadrant) {
        const valid = parseOrThrow(TaskSchema, task)
        blocks.push(serializeTask(valid, collectionNames.get(valid.collectionId ?? '')))
      }
    }
  }
  return `${blocks.join('\n\n')}\n`
}

/** Export one workspace, or all of them when no ID is given. */
export async function createMarkdown(profileId?: string): Promise<string> {
  return serializeMarkdown(await readWorkspaces(profileId))
}

// ── Import ─────────────────────────────────────────────────────────────────

export interface ParsedMarkdown {
  drafts: TaskDraft[]
  /** H1 headings: a full export has one per workspace. */
  workspaceNames: string[]
}

const QUADRANT_BY_LABEL = new Map<string, Quadrant>(
  QUADRANTS.map((quadrant) => [QUADRANT_META[quadrant].label.toLowerCase(), quadrant])
)

const HEADING = /^(#{1,6})\s+([^]+)$/
const TASK = /^[-*+] \[([ xX])\] ([^]*)$/
const PROPERTY = /^\s+[-*+] (Collection|Due|Tags):([^]*)$/i
const NOTE = /^\s+>( ?)([^]*)$/

/** Split on commas that are not escaped, then remove the escaping. */
function parseTags(text: string): string[] {
  return [...text.matchAll(/(?:\\[^]|[^\\,]|\\$)+/g)]
    .map(([tag]) => tag.replace(/\\([\\,])/g, '$1').trim())
    .filter(Boolean)
}

/** Parse a whole file, or throw listing the lines that are wrong. */
export function parseMarkdown(text: string): ParsedMarkdown {
  if (/^\uFEFF?# Project Kanso — /.test(text)) {
    throw new ValidationError(
      'This file was exported by an older version of Kanso, whose Markdown cannot be imported. Use a JSON backup instead.'
    )
  }

  interface Pending {
    line: number
    fields: Record<string, unknown>
    notes: string[]
  }
  const pending: Pending[] = []
  const workspaceNames: string[] = []
  const problems: string[] = []
  let quadrant: Quadrant | undefined
  let current: Pending | undefined

  text
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\r|\n/)
    .forEach((content, index) => {
      const line = index + 1
      const fail = (message: string) => problems.push(`Line ${line}: ${message}`)

      if (content.trim() === '' || /^<!--.*-->\s*$/.test(content)) return

      const heading = HEADING.exec(content)
      if (heading) {
        const title = heading[2].trim()
        current = undefined
        quadrant = undefined
        if (heading[1] === '#') {
          workspaceNames.push(title)
        } else {
          quadrant = QUADRANT_BY_LABEL.get(title.toLowerCase())
          if (!quadrant) fail(`"${title}" is not a quadrant. Use Do First, Schedule, Delegate or Backlog.`)
        }
        return
      }

      const task = TASK.exec(content)
      if (task) {
        if (!quadrant) fail('This task is not under a quadrant heading.')
        current = {
          line,
          fields: { title: task[2], quadrant, isCompleted: task[1] !== ' ' },
          notes: [],
        }
        pending.push(current)
        return
      }

      const property = PROPERTY.exec(content)
      if (property && current) {
        const key = property[1].toLowerCase()
        const value = property[2].trim()
        const field = key === 'due' ? 'dueDate' : key
        if (field in current.fields) fail(`This task already has a "${property[1]}" line.`)
        current.fields[field] = key === 'tags' ? parseTags(value) : value
        return
      }

      const note = NOTE.exec(content)
      if (note && current) {
        current.notes.push(note[2])
        return
      }

      fail('Not recognised. Tasks are written as "- [ ] Title".')
    })

  const drafts: TaskDraft[] = []
  for (const { line, fields, notes } of pending) {
    // Already reported above, with a better message.
    if (fields.quadrant === undefined) continue
    const result = TaskDraftSchema.safeParse({
      ...fields,
      ...(notes.length > 0 && { description: notes.join('\n') }),
    })
    if (result.success) drafts.push(result.data)
    else problems.push(`Line ${line}: ${result.error.issues.map((issue) => issue.message).join('. ')}`)
  }

  if (problems.length > 0) {
    const more = problems.length > 5 ? `\n…and ${problems.length - 5} more problems` : ''
    throw new ValidationError(problems.slice(0, 5).join('\n') + more)
  }
  if (drafts.length === 0) throw new ValidationError('This file contains no tasks.')
  return { drafts, workspaceNames }
}
