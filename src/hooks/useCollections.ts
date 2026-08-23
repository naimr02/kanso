// src/hooks/useCollections.ts — Reactive collections hook with full CRUD and profile scoping

import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback } from 'react'
import { db } from '@/db/database'
import { type Collection } from '@/db/schema'
import { trackDatabaseSave } from './useSaveStatus'

export const PRIMARY_COLLECTION_COLORS = [
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Red', hex: '#f87171' },
  { name: 'Orange', hex: '#fb923c' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Mint', hex: '#34d399' },
  { name: 'Sky', hex: '#38bdf8' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Violet', hex: '#a855f7' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Zinc', hex: '#71717a' },
]

export interface UseCollectionsReturn {
  collections: Collection[]
  createCollection: (name: string, color?: string) => Promise<string>
  updateCollection: (id: string, updates: { name?: string; color?: string }) => Promise<void>
  deleteCollection: (id: string) => Promise<void>
}

export function useCollections(profileId?: string): UseCollectionsReturn {
  const currentProfileId = profileId ?? 'default-work'

  const collections = useLiveQuery(async () => {
    const list = await db.collections.orderBy('name').toArray()
    return list.filter((c) => (c.profileId || 'default-work') === currentProfileId)
  }, [currentProfileId]) ?? []

  const createCollection = useCallback(
    async (name: string, customColor?: string): Promise<string> => {
      return trackDatabaseSave((async () => {
        const trimmed = name.trim()
        const formattedName = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
        const slug = trimmed.replace(/^#/, '').toLowerCase().replace(/\s+/g, '-')
        
        const colorIndex = collections.length % PRIMARY_COLLECTION_COLORS.length
        const color = customColor || PRIMARY_COLLECTION_COLORS[colorIndex]?.hex || '#38bdf8'

        const id = crypto.randomUUID()
        await db.collections.add({
          id,
          profileId: currentProfileId,
          name: formattedName,
          slug,
          color,
          createdAt: new Date().toISOString(),
        })

        return id
      })())
    },
    [collections.length, currentProfileId]
  )

  const updateCollection = useCallback(
    async (id: string, updates: { name?: string; color?: string }): Promise<void> => {
      return trackDatabaseSave((async () => {
        const existing = await db.collections.get(id)
        if (!existing) return

        const patch: Partial<Collection> = {}

        if (updates.name !== undefined) {
          const trimmed = updates.name.trim()
          patch.name = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
          patch.slug = trimmed.replace(/^#/, '').toLowerCase().replace(/\s+/g, '-')
        }

        if (updates.color !== undefined) {
          patch.color = updates.color
        }

        await db.collections.update(id, patch)
      })())
    },
    []
  )

  const deleteCollection = useCallback(async (id: string): Promise<void> => {
    return trackDatabaseSave(
      db.transaction('rw', [db.collections, db.tasks], async () => {
        await db.collections.delete(id)
        // Unlink tasks from deleted collection
        const linkedTasks = await db.tasks.where('collectionId').equals(id).toArray()
        await Promise.all(
          linkedTasks.map((t) =>
            db.tasks.update(t.id, { collectionId: undefined, updatedAt: new Date().toISOString() })
          )
        )
      })
    )
  }, [])

  return { collections, createCollection, updateCollection, deleteCollection }
}
