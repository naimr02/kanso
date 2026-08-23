// src/utils/exportImport.ts — Diagnostic and multi-profile data-portability utilities for Project Kanso

import {
  db,
  type Profile,
  DEFAULT_PROFILES,
  SEED_COLLECTIONS,
  SEED_TASKS,
  SingleProfileBackupSchema,
  FullWorkspaceBackupSchema,
  LegacyV1BackupSchema,
  KansoBackupSchema,
  type SingleProfileBackup,
  type FullWorkspaceBackup,
  type KansoBackup,
  QUADRANT_META,
  type Quadrant,
} from '@/db'
import { downloadJSON } from '@/lib/utils'

export interface ImportResult {
  success: boolean
  type?: 'single_profile' | 'full_workspace' | 'legacy_v1'
  taskCount?: number
  collectionCount?: number
  profileCount?: number
  profileName?: string
  error?: string
}

function getFormattedTimestamp(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hours = String(d.getHours()).padStart(2, '0')
  const mins = String(d.getMinutes()).padStart(2, '0')
  const secs = String(d.getSeconds()).padStart(2, '0')
  return `${year}${month}${day}-${hours}${mins}${secs}`
}

/**
 * Exports a Single Profile (Workspace) as a JSON backup payload.
 */
export async function exportCurrentProfileJSON(profileId: string): Promise<void> {
  const [profile, tasks, collections] = await Promise.all([
    db.profiles.get(profileId),
    db.tasks.toArray(),
    db.collections.toArray(),
  ])

  const targetProfile = profile || DEFAULT_PROFILES.find((p) => p.id === profileId) || DEFAULT_PROFILES[0]
  const scopedTasks = tasks.filter((t) => (t.profileId || 'default-work') === targetProfile.id)
  const scopedCollections = collections.filter((c) => (c.profileId || 'default-work') === targetProfile.id)

  const backup: SingleProfileBackup = {
    version: 2,
    type: 'single_profile',
    exportedAt: new Date().toISOString(),
    profile: targetProfile,
    collections: scopedCollections,
    tasks: scopedTasks,
  }

  SingleProfileBackupSchema.parse(backup)

  const slug = targetProfile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const filename = `kanso-${slug}-backup-${getFormattedTimestamp()}.json`
  downloadJSON(backup, filename)
}

/**
 * Exports the Full Workspace (All Profiles, Collections, and Tasks) as a JSON backup payload.
 */
export async function exportFullWorkspaceJSON(): Promise<void> {
  const [profiles, tasks, collections] = await Promise.all([
    db.profiles.toArray(),
    db.tasks.toArray(),
    db.collections.toArray(),
  ])

  const backup: FullWorkspaceBackup = {
    version: 2,
    type: 'full_workspace',
    exportedAt: new Date().toISOString(),
    profiles: profiles.length > 0 ? profiles : DEFAULT_PROFILES,
    collections,
    tasks,
  }

  FullWorkspaceBackupSchema.parse(backup)

  const filename = `kanso-full-backup-${getFormattedTimestamp()}.json`
  downloadJSON(backup, filename)
}

/**
 * Legacy wrapper: Exports full workspace JSON.
 */
export async function exportToJSON(): Promise<void> {
  return exportFullWorkspaceJSON()
}

/**
 * Exports a Single Profile as a clean Markdown checklist organized by Quadrant.
 */
export async function exportCurrentProfileMarkdown(profileId: string): Promise<void> {
  const [profile, tasks, collections] = await Promise.all([
    db.profiles.get(profileId),
    db.tasks.toArray(),
    db.collections.toArray(),
  ])

  const targetProfile = profile || DEFAULT_PROFILES.find((p) => p.id === profileId) || DEFAULT_PROFILES[0]
  const scopedTasks = tasks.filter((t) => (t.profileId || 'default-work') === targetProfile.id)
  const scopedCollections = collections.filter((c) => (c.profileId || 'default-work') === targetProfile.id)
  const collectionsMap = new Map(scopedCollections.map((c) => [c.id, c.name]))

  const quadrants: Quadrant[] = ['q1', 'q2', 'q3', 'q4']

  let md = `# Project Kanso — ${targetProfile.name} Workspace Export\n*Exported on ${new Date().toLocaleString()}*\n\n`

  for (const q of quadrants) {
    const meta = QUADRANT_META[q]
    const qTasks = scopedTasks.filter((t) => t.quadrant === q).sort((a, b) => a.order - b.order)

    md += `## ${meta.label} (${meta.subtitle})\n\n`

    if (qTasks.length === 0) {
      md += `*No tasks in this quadrant.*\n\n`
      continue
    }

    for (const task of qTasks) {
      const checkbox = task.isCompleted ? '- [x]' : '- [ ]'
      const colName = task.collectionId ? collectionsMap.get(task.collectionId) : null
      const colTag = colName ? ` \`${colName}\`` : ''
      const due = task.dueDate ? ` 📅 ${new Date(task.dueDate).toLocaleDateString()}` : ''
      const tags = task.tags && task.tags.length > 0 ? ` (${task.tags.map((t) => `#${t}`).join(' ')})` : ''

      md += `${checkbox} ${task.title}${colTag}${due}${tags}\n`
      if (task.description) {
        md += `  > ${task.description.split('\n').join('\n  > ')}\n`
      }
    }
    md += '\n'
  }

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  const slug = targetProfile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  a.download = `kanso-${slug}-tasks-${getFormattedTimestamp()}.md`
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Exports All Workspaces as a combined Markdown document.
 */
export async function exportFullWorkspaceMarkdown(): Promise<void> {
  const [profiles, tasks, collections] = await Promise.all([
    db.profiles.toArray(),
    db.tasks.toArray(),
    db.collections.toArray(),
  ])

  const allProfiles = profiles.length > 0 ? profiles : DEFAULT_PROFILES
  const collectionsMap = new Map(collections.map((c) => [c.id, c.name]))
  const quadrants: Quadrant[] = ['q1', 'q2', 'q3', 'q4']

  let md = `# Project Kanso — Full Workspace Export\n*Exported on ${new Date().toLocaleString()}*\n\n`

  for (const profile of allProfiles) {
    const pTasks = tasks.filter((t) => (t.profileId || 'default-work') === profile.id)
    md += `# 📁 Workspace: ${profile.name}\n\n`

    for (const q of quadrants) {
      const meta = QUADRANT_META[q]
      const qTasks = pTasks.filter((t) => t.quadrant === q).sort((a, b) => a.order - b.order)

      md += `### ${meta.label} (${meta.subtitle})\n\n`

      if (qTasks.length === 0) {
        md += `*No tasks in this quadrant.*\n\n`
        continue
      }

      for (const task of qTasks) {
        const checkbox = task.isCompleted ? '- [x]' : '- [ ]'
        const colName = task.collectionId ? collectionsMap.get(task.collectionId) : null
        const colTag = colName ? ` \`${colName}\`` : ''
        const due = task.dueDate ? ` 📅 ${new Date(task.dueDate).toLocaleDateString()}` : ''
        const tags = task.tags && task.tags.length > 0 ? ` (${task.tags.map((t) => `#${t}`).join(' ')})` : ''

        md += `${checkbox} ${task.title}${colTag}${due}${tags}\n`
        if (task.description) {
          md += `  > ${task.description.split('\n').join('\n  > ')}\n`
        }
      }
      md += '\n'
    }
    md += '---\n\n'
  }

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `kanso-all-workspaces-${getFormattedTimestamp()}.md`
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Legacy wrapper: Exports Markdown for full workspace.
 */
export async function exportToMarkdown(): Promise<void> {
  return exportFullWorkspaceMarkdown()
}

import {
  MAX_IMPORT_FILE_SIZE_BYTES,
  checkStorageCapacity,
} from '@/lib/security'

/**
 * Validates a JSON backup file (supporting Single Profile, Full Workspace, and Legacy v1),
 * applies strict size, storage, and relational integrity sanitization, and imports it atomically into IndexedDB.
 */
export async function importFromJSONFile(file: File): Promise<ImportResult> {
  // 1. File Size Verification (Defense against JSON bombs and memory exhaustion)
  if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
    return {
      success: false,
      error: `File size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the maximum allowed upload limit of 10MB.`,
    }
  }

  // 2. Storage Quota Check (Defense against disk/IndexedDB exhaustion)
  const hasStorage = await checkStorageCapacity(file.size * 2)
  if (!hasStorage) {
    return {
      success: false,
      error: 'Insufficient browser storage quota available to complete import safely.',
    }
  }

  try {
    const text = await file.text()
    let raw: unknown

    try {
      raw = JSON.parse(text)
    } catch {
      return { success: false, error: 'File is not valid JSON.' }
    }

    // 3. Try V2 Discriminated Union (single_profile or full_workspace)
    const v2Validation = KansoBackupSchema.safeParse(raw)

    if (v2Validation.success) {
      const data: KansoBackup = v2Validation.data

      if (data.type === 'single_profile') {
        const { profile, collections, tasks } = data

        // Relational integrity sanitization:
        // Ensure collections and tasks strictly inherit the profile's ID
        const validCollectionIds = new Set(collections.map((c) => c.id))

        const sanitizedCollections = collections.map((c) => ({
          ...c,
          profileId: profile.id,
        }))

        const sanitizedTasks = tasks.map((t) => ({
          ...t,
          profileId: profile.id,
          // Prevent orphan task references if collectionId is not in imported collection set
          collectionId:
            t.collectionId && validCollectionIds.has(t.collectionId)
              ? t.collectionId
              : undefined,
        }))

        await db.transaction('rw', [db.profiles, db.tasks, db.collections], async () => {
          // Upsert the profile
          await db.profiles.put(profile)
          // Cleanly replace the profile's previous collections and tasks
          await db.collections.where('profileId').equals(profile.id).delete()
          await db.tasks.where('profileId').equals(profile.id).delete()
          await db.collections.bulkPut(sanitizedCollections)
          await db.tasks.bulkPut(sanitizedTasks)
        })

        return {
          success: true,
          type: 'single_profile',
          profileName: profile.name,
          profileCount: 1,
          collectionCount: sanitizedCollections.length,
          taskCount: sanitizedTasks.length,
        }
      }

      if (data.type === 'full_workspace') {
        const { profiles, collections, tasks } = data
        const safeProfiles = profiles.length > 0 ? profiles : DEFAULT_PROFILES
        const validProfileIds = new Set(safeProfiles.map((p) => p.id))
        const defaultProfileId = safeProfiles[0].id

        const sanitizedCollections = collections.map((c) => ({
          ...c,
          profileId: c.profileId && validProfileIds.has(c.profileId) ? c.profileId : defaultProfileId,
        }))

        const validCollectionIds = new Set(sanitizedCollections.map((c) => c.id))

        const sanitizedTasks = tasks.map((t) => ({
          ...t,
          profileId: t.profileId && validProfileIds.has(t.profileId) ? t.profileId : defaultProfileId,
          collectionId:
            t.collectionId && validCollectionIds.has(t.collectionId)
              ? t.collectionId
              : undefined,
        }))

        await db.transaction('rw', [db.profiles, db.tasks, db.collections], async () => {
          await db.tasks.clear()
          await db.collections.clear()
          await db.profiles.clear()
          await db.profiles.bulkPut(safeProfiles)
          await db.collections.bulkPut(sanitizedCollections)
          await db.tasks.bulkPut(sanitizedTasks)
        })

        return {
          success: true,
          type: 'full_workspace',
          profileCount: safeProfiles.length,
          collectionCount: sanitizedCollections.length,
          taskCount: sanitizedTasks.length,
        }
      }
    }

    // 4. Try Legacy V1 Schema as fallback
    const v1Validation = LegacyV1BackupSchema.safeParse(raw)
    if (v1Validation.success) {
      const { tasks, collections, profiles } = v1Validation.data
      const importedProfiles: Profile[] =
        profiles && profiles.length > 0 ? profiles : DEFAULT_PROFILES
      const validProfileIds = new Set(importedProfiles.map((p) => p.id))
      const defaultProfileId = importedProfiles[0].id

      const sanitizedCollections = collections.map((c) => ({
        ...c,
        profileId: c.profileId && validProfileIds.has(c.profileId) ? c.profileId : defaultProfileId,
      }))

      const validCollectionIds = new Set(sanitizedCollections.map((c) => c.id))

      const sanitizedTasks = tasks.map((t) => ({
        ...t,
        profileId: t.profileId && validProfileIds.has(t.profileId) ? t.profileId : defaultProfileId,
        collectionId:
          t.collectionId && validCollectionIds.has(t.collectionId)
            ? t.collectionId
            : undefined,
      }))

      await db.transaction('rw', [db.profiles, db.tasks, db.collections], async () => {
        await db.tasks.clear()
        await db.collections.clear()
        await db.profiles.clear()
        await db.profiles.bulkPut(importedProfiles)
        await db.collections.bulkPut(sanitizedCollections)
        await db.tasks.bulkPut(sanitizedTasks)
      })

      return {
        success: true,
        type: 'legacy_v1',
        profileCount: importedProfiles.length,
        collectionCount: sanitizedCollections.length,
        taskCount: sanitizedTasks.length,
      }
    }

    // Report schema errors
    const issues = v2Validation.error?.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ')
    return { success: false, error: `Invalid backup schema: ${issues ?? 'unknown'}` }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'An unexpected error occurred during import.',
    }
  }
}

/**
 * Clears all data and re-seeds with default template profiles, collections, and tasks.
 */
export async function resetDatabaseToDefaults(): Promise<void> {
  await db.transaction('rw', [db.profiles, db.tasks, db.collections], async () => {
    await db.tasks.clear()
    await db.collections.clear()
    await db.profiles.clear()
    await db.profiles.bulkPut(DEFAULT_PROFILES)
    await db.collections.bulkPut(SEED_COLLECTIONS)
    await db.tasks.bulkPut(SEED_TASKS)
  })
}

