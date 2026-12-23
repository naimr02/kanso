// src/components/settings/CollectionManager.tsx — Mobile-optimized collection manager reusing CollectionModal

import { useState } from 'react'
import { Plus, Edit3, Folder } from 'lucide-react'
import { type Collection } from '@/db'
import {
  createCollection,
  deleteCollection,
  updateCollection,
} from '@/db/repositories/collections'
import { useCollections } from '@/hooks/useCollections'
import { useTasks } from '@/hooks/useTasks'
import { CollectionModal } from '@/components/matrix/CollectionModal'

export interface CollectionManagerProps {
  profileId: string
  onAddCollection?: () => void
  onEditCollection?: (col: Collection) => void
}

export function CollectionManager({
  profileId,
  onAddCollection,
  onEditCollection,
}: CollectionManagerProps) {
  const { collections } = useCollections(profileId)
  const { tasks } = useTasks({ profileId })

  // Local state for opening the shared CollectionModal dialog
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedCollection, setSelectedCollection] = useState<Collection | null>(null)

  const countTasks = (collectionId: string) =>
    tasks.filter((t) => t.collectionId === collectionId).length

  const handleOpenAdd = () => {
    if (onAddCollection) {
      onAddCollection()
    } else {
      setSelectedCollection(null)
      setIsModalOpen(true)
    }
  }

  const handleOpenEdit = (col: Collection) => {
    if (onEditCollection) {
      onEditCollection(col)
    } else {
      setSelectedCollection(col)
      setIsModalOpen(true)
    }
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setSelectedCollection(null)
  }

  return (
    <div className="space-y-4">
      {/* Header & Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-1.5">
            <Folder size={15} className="text-sky-400" />
            <span>Workspace Collections</span>
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Categorize and filter tasks across your Eisenhower matrix.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenAdd}
          className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white text-zinc-950 hover:bg-zinc-200 active:scale-95 transition-all shadow-sm cursor-pointer"
        >
          <Plus size={14} />
          <span>New Collection</span>
        </button>
      </div>

      {/* Collection List (48px item touch targets) */}
      <div className="divide-y divide-zinc-800/60 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/40">
        {collections.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-500">
            No collections yet. Tap &ldquo;New Collection&rdquo; above to create one.
          </div>
        ) : (
          collections.map((col) => {
            const count = countTasks(col.id)
            return (
              <div
                key={col.id}
                onClick={() => handleOpenEdit(col)}
                className="flex items-center justify-between min-h-[48px] px-4 py-3 hover:bg-zinc-900/60 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                    style={{ backgroundColor: col.color }}
                  />
                  <span className="text-xs font-medium text-zinc-200 truncate group-hover:text-white transition-colors">
                    {col.name}
                  </span>
                  <span className="text-[11px] text-zinc-500 font-normal">
                    ({count} {count === 1 ? 'task' : 'tasks'})
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleOpenEdit(col)
                  }}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
                  title={`Edit ${col.name}`}
                  aria-label={`Edit ${col.name}`}
                >
                  <Edit3 size={15} />
                </button>
              </div>
            )
          })
        )}
      </div>

      {/* Shared Collection Modal Dialog */}
      <CollectionModal
        isOpen={isModalOpen}
        collection={selectedCollection}
        onClose={handleCloseModal}
        onCreate={(name, color) => createCollection({ profileId, name, color })}
        onUpdate={updateCollection}
        onDelete={deleteCollection}
      />
    </div>
  )
}
