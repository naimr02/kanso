// JSON backup: export, and import as parse → preview → apply.
// Parsing never touches the database, so a bad file changes nothing.

import { convertLegacyData, legacyDueDateToLocal, normalizeData } from '@/db/migrations'
import {
  readWorkspaces,
  replaceAllWorkspaces,
  replaceWorkspace,
} from '@/db/repositories/profiles'
import { ValidationError, type WorkspaceData } from '@/db/schema'
import { z } from '@/lib/zod'
import { BACKUP_VERSION, BackupSchema, BackupV3Schema, type BackupV3 } from './schema'

export const MAX_IMPORT_BYTES = 10 * 1024 * 1024

/** Read an import file, refusing ones large enough to freeze the page. */
export async function readImportFile(file: File): Promise<string> {
  if (file.size > MAX_IMPORT_BYTES) {
    const megabytes = (file.size / (1024 * 1024)).toFixed(1)
    throw new ValidationError(`This file is ${megabytes} MB. The limit is 10 MB.`)
  }
  return file.text()
}

/** The first few problems with their locations; a broken file can have thousands. */
export function describeIssues(issues: readonly z.core.$ZodIssue[]): string {
  const shown = z.prettifyError({ issues: issues.slice(0, 3) })
  return issues.length > 3 ? `${shown}\n…and ${issues.length - 3} more problems` : shown
}

// ── Export ─────────────────────────────────────────────────────────────────

/** Back up one workspace, or all of them when no ID is given. */
export async function createBackup(profileId?: string): Promise<BackupV3> {
  const { profiles, collections, tasks } = await readWorkspaces(profileId)
  const content = { version: BACKUP_VERSION, exportedAt: new Date().toISOString(), collections, tasks }
  const result = BackupV3Schema.safeParse(
    profileId === undefined
      ? { ...content, type: 'full_workspace', profiles }
      : { ...content, type: 'single_profile', profile: profiles[0] }
  )
  if (!result.success) {
    throw new ValidationError(`Some stored data is invalid:\n${describeIssues(result.error.issues)}`)
  }
  return result.data
}

// ── Import ─────────────────────────────────────────────────────────────────

export interface ParsedBackup {
  /** `all` replaces the whole database, `workspace` only the one it contains. */
  scope: 'all' | 'workspace'
  data: WorkspaceData
  /** Due dates in an old backup that could not be read and will be left empty. */
  unreadableDueDates: number
}

export function parseBackup(text: string): ParsedBackup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new ValidationError('This file is not valid JSON.')
  }

  const version = z.object({ version: z.number() }).safeParse(raw).data?.version
  if (version === undefined) throw new ValidationError('This file is not a Kanso backup.')
  if (version > BACKUP_VERSION) {
    throw new ValidationError('This backup was made by a newer version of Kanso.')
  }

  const result = BackupSchema.safeParse(raw)
  if (!result.success) {
    throw new ValidationError(`This backup is damaged:\n${describeIssues(result.error.issues)}`)
  }

  const backup = result.data
  const profiles = 'profile' in backup ? [backup.profile] : (backup.profiles ?? [])
  const scope = 'profile' in backup ? 'workspace' : 'all'
  if (backup.version === 3) {
    const { collections, tasks } = backup
    return { scope, data: normalizeData({ profiles, collections, tasks }), unreadableDueDates: 0 }
  }
  return {
    scope,
    data: convertLegacyData({ profiles, collections: backup.collections, tasks: backup.tasks }),
    unreadableDueDates: backup.tasks.filter(
      (task) => task.dueDate && legacyDueDateToLocal(task.dueDate) === undefined
    ).length,
  }
}

export function applyBackup({ scope, data }: ParsedBackup): Promise<void> {
  return scope === 'all' ? replaceAllWorkspaces(data) : replaceWorkspace(data)
}
