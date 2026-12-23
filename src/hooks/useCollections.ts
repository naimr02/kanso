// Live collections of one workspace, sorted by name

import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/database'
import { type Collection } from '@/db/schema'

export function useCollections(profileId: string): { collections: Collection[]; isLoading: boolean } {
  const result = useLiveQuery(
    async () => ({
      profileId,
      collections: await db.collections.where('profileId').equals(profileId).sortBy('name'),
    }),
    [profileId]
  )

  // The previous workspace's result is returned until the new query finishes.
  const isLoading = result?.profileId !== profileId
  return { collections: isLoading ? [] : result.collections, isLoading }
}
