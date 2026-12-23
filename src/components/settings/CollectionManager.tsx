// The collections of the active workspace

import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { type Collection } from '@/db'
import { CollectionModal } from '@/components/matrix/CollectionModal'
import { iconButton, secondaryButton } from '@/components/ui/styles'
import { useCollections } from '@/hooks/useCollections'
import { useTasks } from '@/hooks/useTasks'
import { plural } from '@/lib/utils'

export function CollectionManager({ profileId }: { profileId: string }) {
  const { collections } = useCollections(profileId)
  const { tasks } = useTasks({ profileId })
  const [editing, setEditing] = useState<Collection | 'new' | null>(null)

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] text-muted">Collections group related tasks across the four quadrants.</p>
        <button type="button" onClick={() => setEditing('new')} className={secondaryButton}>
          <Plus size={14} aria-hidden />
          New collection
        </button>
      </div>

      {collections.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-muted">No collections yet.</p>
      ) : (
        <ul className="rounded-lg border border-line-strong divide-y divide-line-strong">
          {collections.map((collection) => (
            <li key={collection.id} className="flex items-center gap-3 pl-3 pr-1.5 py-1.5">
              <span
                aria-hidden
                className="size-3 rounded-full shrink-0"
                style={{ backgroundColor: collection.color }}
              />
              <span className="flex-1 min-w-0 truncate text-[13px]">{collection.name}</span>
              <span className="shrink-0 text-xs text-muted">
                {plural(tasks.filter((task) => task.collectionId === collection.id).length, 'task')}
              </span>
              <button
                type="button"
                onClick={() => setEditing(collection)}
                className={iconButton}
                aria-label={`Edit ${collection.name}`}
              >
                <Pencil size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <CollectionModal
          key={editing === 'new' ? 'new' : editing.id}
          profileId={profileId}
          collection={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
