// Writes for workspaces ("profiles" in the database), alone and with their contents

import { pickColor, PROFILE_COLORS } from '@/lib/palette'
import { db, tasksOfWorkspace } from '../database'
import {
  parseOrThrow,
  ProfileSchema,
  ValidationError,
  type Collection,
  type Profile,
  type Task,
  type WorkspaceData,
} from '../schema'

export function computeAvatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'W'
  const initials = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]
  // Upper-casing can lengthen text ("ß" becomes "SS"); the schema allows 4.
  return initials.toUpperCase().slice(0, 4)
}

export function createProfile(name: string, color?: string): Promise<string> {
  return db.transaction('rw', db.profiles, async () => {
    const profile = parseOrThrow(ProfileSchema, {
      id: crypto.randomUUID(),
      name,
      avatarInitials: computeAvatarInitials(name),
      color: color ?? pickColor(PROFILE_COLORS, await db.profiles.count()),
      createdAt: new Date().toISOString(),
    })
    await db.profiles.add(profile)
    return profile.id
  })
}

export function updateProfile(id: string, updates: { name?: string; color?: string }): Promise<void> {
  return db.transaction('rw', db.profiles, async () => {
    const existing = await db.profiles.get(id)
    if (!existing) throw new ValidationError('This workspace no longer exists.')
    await db.profiles.put(
      parseOrThrow(ProfileSchema, {
        ...existing,
        ...(updates.name !== undefined && {
          name: updates.name,
          avatarInitials: computeAvatarInitials(updates.name),
        }),
        ...(updates.color !== undefined && { color: updates.color }),
      })
    )
  })
}

/** Delete a workspace with all its tasks and collections. */
export function deleteProfile(id: string): Promise<void> {
  return db.transaction('rw', [db.profiles, db.collections, db.tasks], async () => {
    if ((await db.profiles.count()) <= 1) {
      throw new ValidationError('Cannot delete the last remaining workspace.')
    }
    await clearWorkspace(id)
    await db.profiles.delete(id)
  })
}

async function clearWorkspace(profileId: string): Promise<void> {
  await tasksOfWorkspace(profileId).delete()
  await db.collections.where('profileId').equals(profileId).delete()
}

/** A consistent snapshot of one workspace, or of all of them. */
export function readWorkspaces(profileId?: string): Promise<WorkspaceData> {
  return db.transaction('r', [db.profiles, db.collections, db.tasks], async () => {
    if (profileId === undefined) {
      return {
        profiles: await db.profiles.toArray(),
        collections: await db.collections.toArray(),
        tasks: await db.tasks.toArray(),
      }
    }
    const profile = await db.profiles.get(profileId)
    if (!profile) throw new ValidationError('This workspace no longer exists.')
    return {
      profiles: [profile],
      collections: await db.collections.where('profileId').equals(profileId).toArray(),
      tasks: await tasksOfWorkspace(profileId).toArray(),
    }
  })
}

export async function countWorkspace(
  profileId?: string
): Promise<{ profiles: number; collections: number; tasks: number }> {
  const data = await readWorkspaces(profileId)
  return {
    profiles: data.profiles.length,
    collections: data.collections.length,
    tasks: data.tasks.length,
  }
}

/** Replace the entire database. */
export function replaceAllWorkspaces(data: WorkspaceData): Promise<void> {
  return db.transaction('rw', [db.profiles, db.collections, db.tasks], async () => {
    await Promise.all([db.tasks.clear(), db.collections.clear(), db.profiles.clear()])
    await db.profiles.bulkAdd(data.profiles)
    await db.collections.bulkAdd(data.collections)
    await db.tasks.bulkAdd(data.tasks)
  })
}

/** Replace the contents of one workspace, creating it if needed. Others are untouched. */
export function replaceWorkspace(data: WorkspaceData): Promise<void> {
  const [profile] = data.profiles
  return db.transaction('rw', [db.profiles, db.collections, db.tasks], async () => {
    await clearWorkspace(profile.id)

    // An ID that is still taken belongs to another workspace, whose record would be
    // overwritten. This happens in practice: v2 demo data used the same IDs everywhere.
    const takenCollections = await db.collections.bulkGet(data.collections.map((c) => c.id))
    const takenTasks = await db.tasks.bulkGet(data.tasks.map((t) => t.id))
    const newCollectionIds = new Map<string, string>()
    const collections = data.collections.map((collection, i): Collection => {
      if (!takenCollections[i]) return collection
      const id = crypto.randomUUID()
      newCollectionIds.set(collection.id, id)
      return { ...collection, id }
    })
    const tasks = data.tasks.map((task, i): Task => {
      const collectionId = task.collectionId && newCollectionIds.get(task.collectionId)
      return {
        ...task,
        ...(takenTasks[i] && { id: crypto.randomUUID() }),
        ...(collectionId && { collectionId }),
      }
    })

    await db.profiles.put(profile)
    await db.collections.bulkAdd(collections)
    await db.tasks.bulkAdd(tasks)
  })
}

export function findWorkspace(id: string): Promise<Profile | undefined> {
  return db.profiles.get(id)
}
