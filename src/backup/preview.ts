// What an import will do, worked out before anything changes

import { findNewCollectionNames } from '@/db/repositories/collections'
import { countWorkspace, findWorkspace, readWorkspaces } from '@/db/repositories/profiles'
import { addDrafts } from '@/db/repositories/tasks'
import { plural } from '@/lib/utils'
import { applyBackup, parseBackup, readImportFile } from './json'
import { parseMarkdown } from './markdown'

/** A validated file, waiting for the user to confirm. */
export interface PendingImport {
  title: string
  details: string[]
  /** Whether existing data will be removed. */
  isDestructive: boolean
  confirmLabel: string
  successMessage: string
  apply: () => Promise<unknown>
}

export async function previewJson(file: File): Promise<PendingImport> {
  const backup = parseBackup(await readImportFile(file))
  const { profiles, collections, tasks } = backup.data
  const contents = `${plural(collections.length, 'collection')} and ${plural(tasks.length, 'task')}`
  const warnings =
    backup.unreadableDueDates > 0
      ? [`${plural(backup.unreadableDueDates, 'due date')} could not be read and will be left empty.`]
      : []
  const apply = () => applyBackup(backup)

  if (backup.scope === 'all') {
    const current = await countWorkspace()
    const restored = `${plural(profiles.length, 'workspace')}, ${contents}`
    return {
      title: `Restore ${restored}?`,
      details: [
        `This replaces everything in Kanso now: ${plural(current.profiles, 'workspace')}, ${plural(current.collections, 'collection')} and ${plural(current.tasks, 'task')} will be deleted.`,
        ...warnings,
      ],
      isDestructive: true,
      confirmLabel: 'Replace everything',
      successMessage: `Restored ${restored}.`,
      apply,
    }
  }

  const [profile] = profiles
  const existing = await findWorkspace(profile.id)
  const current = existing && (await countWorkspace(existing.id))
  return {
    title: `Import workspace "${profile.name}" with ${contents}?`,
    details: [
      existing && current
        ? `This replaces your workspace "${existing.name}": its ${plural(current.collections, 'collection')} and ${plural(current.tasks, 'task')} will be deleted. Other workspaces are not affected.`
        : 'It is added as a new workspace. Nothing you have now is changed.',
      ...warnings,
    ],
    isDestructive: existing !== undefined,
    confirmLabel: existing ? 'Replace workspace' : 'Add workspace',
    successMessage: `Imported workspace "${profile.name}" with ${contents}.`,
    apply,
  }
}

/** Markdown import only ever adds to the given workspace. */
export async function previewMarkdown(file: File, profileId: string): Promise<PendingImport> {
  const { drafts, workspaceNames } = parseMarkdown(await readImportFile(file))
  const { profiles, collections } = await readWorkspaces(profileId)
  const { name } = profiles[0]
  const newCollections = findNewCollectionNames(drafts, collections)
  const details = ['Tasks you already have are not changed or removed.']
  if (workspaceNames.length > 1) {
    details.unshift(
      `The file covers ${workspaceNames.length} workspaces. All of their tasks go into "${name}".`
    )
  }
  if (newCollections.length > 0) {
    details.unshift(`Creates ${plural(newCollections.length, 'collection')}: ${newCollections.join(', ')}.`)
  }
  return {
    title: `Add ${plural(drafts.length, 'task')} to "${name}"?`,
    details,
    isDestructive: false,
    confirmLabel: 'Add tasks',
    successMessage: `Added ${plural(drafts.length, 'task')} to "${name}".`,
    apply: () => addDrafts(profileId, drafts),
  }
}
