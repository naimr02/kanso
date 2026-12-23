// Dexie versions, and the conversion of v1/v2 data to v3.
//
// `convertLegacyData` is shared by the database upgrade and the JSON import of old
// backups, so a restored v2 backup and an upgraded v2 database end up the same.

import { type Dexie, type Transaction } from 'dexie'
import { toLocalDate } from '@/lib/dates'
import { z } from '@/lib/zod'
import { type Collection, type Profile, type Quadrant, type Task, type WorkspaceData } from './schema'

const WORK_PROFILE_ID = 'default-work'

export const DEFAULT_PROFILES: Profile[] = [
  {
    id: WORK_PROFILE_ID,
    name: 'Work',
    avatarInitials: 'W',
    color: '#38bdf8',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'default-personal',
    name: 'Personal',
    avatarInitials: 'P',
    color: '#ec4899',
    createdAt: new Date().toISOString(),
  },
]

// ── Records as written by v1 and v2 ────────────────────────────────────────

export interface LegacyCollection {
  id: string
  profileId?: string
  /** Usually starts with `#`. */
  name: string
  slug: string
  color?: string
  createdAt: string
}

export interface LegacyTask {
  id: string
  profileId?: string
  title: string
  description?: string
  quadrant: Quadrant
  collectionId?: string | null
  /** An instant, normally the end of the due day. */
  dueDate?: string | null
  isCompleted: boolean
  order: number
  priority?: 'p0' | 'p1' | 'p2'
  tags?: string[]
  createdAt: string
  updatedAt: string
}

export interface LegacyData {
  profiles: Profile[]
  collections: LegacyCollection[]
  tasks: LegacyTask[]
}

// ── Conversion ─────────────────────────────────────────────────────────────

/**
 * v2 stored the local end of the due day as a UTC instant, so its local day is the
 * day the user picked. Demo data was the exception: it wrote the literal text
 * `<date>T23:59:59.999Z`, which already spells out the intended day. (For users in
 * UTC the two agree.) Returns undefined for values that were never a date.
 */
export function legacyDueDateToLocal(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const [datePart, timePart] = value.split('T')
  if (timePart === undefined || timePart === '23:59:59.999Z') {
    return z.iso.date().safeParse(datePart).data
  }
  const instant = new Date(value)
  return Number.isNaN(instant.getTime()) ? undefined : z.iso.date().safeParse(toLocalDate(instant)).data
}

/** Remove the `#` that v2 stored as part of the name. */
export function stripHash(name: string): string {
  return name.trim().replace(/^#+/, '').trim()
}

function convertCollection(legacy: LegacyCollection): Collection {
  return {
    id: legacy.id,
    profileId: legacy.profileId ?? WORK_PROFILE_ID,
    name: stripHash(legacy.name).slice(0, 50).trim() || 'Untitled',
    slug: legacy.slug,
    ...(legacy.color !== undefined && { color: legacy.color }),
    createdAt: legacy.createdAt,
  }
}

function convertTask(legacy: LegacyTask): Task {
  const dueDate = legacyDueDateToLocal(legacy.dueDate)
  return {
    id: legacy.id,
    profileId: legacy.profileId ?? WORK_PROFILE_ID,
    title: legacy.title,
    ...(legacy.description && { description: legacy.description }),
    quadrant: legacy.quadrant,
    ...(legacy.collectionId && { collectionId: legacy.collectionId }),
    ...(dueDate && { dueDate }),
    isCompleted: legacy.isCompleted,
    order: legacy.order,
    ...(legacy.tags?.length && { tags: legacy.tags }),
    createdAt: legacy.createdAt,
    updatedAt: legacy.updatedAt,
  }
}

/** Sort by `order`, breaking ties by ID: the order v2 showed them in. */
function byOrder(a: Task, b: Task): number {
  return a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

/**
 * Make a set of records consistent with each other:
 * - records of an unknown workspace move to a known one instead of being invisible;
 * - a task keeps its collection only if that collection is in the same workspace;
 * - slugs are unique per workspace;
 * - `order` is 0…n-1 within each quadrant.
 */
export function normalizeData(data: WorkspaceData): WorkspaceData {
  const profiles = data.profiles.length > 0 ? data.profiles : DEFAULT_PROFILES
  const profileIds = new Set(profiles.map((profile) => profile.id))
  const fallbackId = profiles[0].id
  const resolveProfileId = (id: string) => (profileIds.has(id) ? id : fallbackId)

  const usedSlugs = new Set<string>()
  const collections = data.collections.map((collection) => {
    const profileId = resolveProfileId(collection.profileId)
    let slug = collection.slug
    for (let n = 2; usedSlugs.has(`${profileId}/${slug}`); n++) slug = `${collection.slug.slice(0, 90)}-${n}`
    usedSlugs.add(`${profileId}/${slug}`)
    return { ...collection, profileId, slug }
  })
  const collectionOwner = new Map(collections.map((collection) => [collection.id, collection.profileId]))

  const nextOrder = new Map<string, number>()
  const tasks = [...data.tasks].sort(byOrder).map(({ collectionId, ...task }) => {
    const profileId = resolveProfileId(task.profileId)
    const quadrantKey = `${profileId}/${task.quadrant}`
    const order = nextOrder.get(quadrantKey) ?? 0
    nextOrder.set(quadrantKey, order + 1)
    const keepsCollection = collectionId !== undefined && collectionOwner.get(collectionId) === profileId
    return { ...task, profileId, order, ...(keepsCollection && { collectionId }) }
  })

  return { profiles, collections, tasks }
}

export function convertLegacyData(legacy: LegacyData): WorkspaceData {
  return normalizeData({
    profiles: legacy.profiles,
    collections: legacy.collections.map(convertCollection),
    tasks: legacy.tasks.map(convertTask),
  })
}

// ── Dexie versions ─────────────────────────────────────────────────────────

async function upgradeToV2(tx: Transaction): Promise<void> {
  await tx.table('profiles').bulkPut(DEFAULT_PROFILES)
  for (const table of ['tasks', 'collections']) {
    await tx
      .table<{ profileId?: string }>(table)
      .toCollection()
      .modify((record) => {
        record.profileId ??= WORK_PROFILE_ID
      })
  }
}

async function upgradeToV3(tx: Transaction): Promise<void> {
  const converted = convertLegacyData({
    profiles: await tx.table<Profile>('profiles').toArray(),
    collections: await tx.table<LegacyCollection>('collections').toArray(),
    tasks: await tx.table<LegacyTask>('tasks').toArray(),
  })
  await tx.table('profiles').bulkPut(converted.profiles)
  await tx.table('collections').bulkPut(converted.collections)
  await tx.table('tasks').bulkPut(converted.tasks)
}

/** Versions 1 and 2 have shipped, and users upgrade from them: never edit those. */
export function defineVersions(db: Dexie): void {
  db.version(1).stores({
    tasks:
      'id, quadrant, collectionId, dueDate, isCompleted, order, [quadrant+collectionId], [quadrant+order]',
    collections: 'id, &slug, name',
  })

  db.version(2)
    .stores({
      profiles: 'id, name, createdAt',
      tasks:
        'id, profileId, quadrant, collectionId, dueDate, isCompleted, order, [profileId+quadrant], [profileId+collectionId], [quadrant+collectionId], [quadrant+order]',
      collections: 'id, profileId, &slug, name',
    })
    .upgrade(upgradeToV2)

  // `isCompleted` is no longer indexed: IndexedDB cannot index booleans, so that
  // index was always empty. To query by `profileId` alone, see `tasksOfWorkspace`.
  db.version(3)
    .stores({
      profiles: 'id, name',
      collections: 'id, profileId, &[profileId+slug]',
      tasks: 'id, collectionId, [profileId+quadrant+order], [profileId+collectionId]',
    })
    .upgrade(upgradeToV3)
}
