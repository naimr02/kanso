// Writes for collections

import { pickColor, COLLECTION_COLORS } from '@/lib/palette'
import { db } from '../database'
import { stripHash } from '../migrations'
import {
  CollectionSchema,
  parseOrThrow,
  ValidationError,
  type Collection,
  type TaskDraft,
} from '../schema'

/** Two names with the same slug count as the same collection. */
export function slugify(name: string): string {
  return stripHash(name).toLowerCase().replace(/\s+/g, '-')
}

async function assertNameIsFree(collection: Collection): Promise<void> {
  const existing = await db.collections
    .where('[profileId+slug]')
    .equals([collection.profileId, collection.slug])
    .first()
  if (existing && existing.id !== collection.id) {
    throw new ValidationError(`This workspace already has a collection named "${existing.name}".`)
  }
}

export function createCollection(input: {
  profileId: string
  name: string
  color?: string
}): Promise<string> {
  return db.transaction('rw', [db.profiles, db.collections], async () => {
    const { profileId } = input
    if (!(await db.profiles.get(profileId))) {
      throw new ValidationError('This workspace no longer exists.')
    }
    const count = await db.collections.where('profileId').equals(profileId).count()
    const collection = parseOrThrow(CollectionSchema, {
      id: crypto.randomUUID(),
      profileId,
      name: stripHash(input.name),
      slug: slugify(input.name) || '-',
      color: input.color ?? pickColor(COLLECTION_COLORS, count),
      createdAt: new Date().toISOString(),
    })
    await assertNameIsFree(collection)
    await db.collections.add(collection)
    return collection.id
  })
}

export function updateCollection(id: string, updates: { name?: string; color?: string }): Promise<void> {
  return db.transaction('rw', db.collections, async () => {
    const existing = await db.collections.get(id)
    if (!existing) throw new ValidationError('This collection no longer exists.')
    const next = parseOrThrow(CollectionSchema, {
      ...existing,
      ...(updates.name !== undefined && {
        name: stripHash(updates.name),
        slug: slugify(updates.name) || '-',
      }),
      ...(updates.color !== undefined && { color: updates.color }),
    })
    await assertNameIsFree(next)
    await db.collections.put(next)
  })
}

/** Delete a collection. Its tasks stay, without a collection. */
export function deleteCollection(id: string): Promise<void> {
  return db.transaction('rw', [db.collections, db.tasks], async () => {
    await db.tasks.where('collectionId').equals(id).modify({ collectionId: undefined })
    await db.collections.delete(id)
  })
}

/** Names used by `drafts` that have no matching collection yet, one per slug. */
export function findNewCollectionNames(
  drafts: readonly TaskDraft[],
  existing: readonly Collection[]
): string[] {
  const known = new Set(existing.map((collection) => collection.slug))
  const names: string[] = []
  for (const { collection } of drafts) {
    if (collection === undefined || known.has(slugify(collection))) continue
    known.add(slugify(collection))
    names.push(collection)
  }
  return names
}
