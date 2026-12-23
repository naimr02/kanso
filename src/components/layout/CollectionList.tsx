// "All tasks" and the collections, for filtering the matrix. Used by the sidebar and by
// the drawer on small screens.

import { LayoutGrid, MoreHorizontal, Plus } from 'lucide-react'
import { type Collection } from '@/db'
import { iconButton } from '@/components/ui/styles'
import { cn } from '@/lib/utils'

export interface CollectionListProps {
  collections: Collection[]
  activeCollectionId: string | null
  /** Icons only. Names stay available to screen readers and as tooltips. */
  isCollapsed?: boolean
  onSelect: (id: string | null) => void
  onAdd: () => void
  onEdit: (collection: Collection) => void
}

export function CollectionList({
  collections,
  activeCollectionId,
  isCollapsed = false,
  onSelect,
  onAdd,
  onEdit,
}: CollectionListProps) {
  const itemClass = cn(
    'flex-1 min-w-0 flex items-center gap-2.5 min-h-9 pointer-coarse:min-h-11 rounded-lg text-[13px] text-left text-muted',
    'hover:text-ink hover:bg-panel aria-[current]:bg-panel aria-[current]:text-ink aria-[current]:font-medium',
    isCollapsed ? 'justify-center' : 'px-3'
  )
  const labelClass = isCollapsed ? 'sr-only' : 'truncate'

  return (
    <div className="flex flex-col gap-1 min-h-0">
      <button
        type="button"
        aria-current={activeCollectionId === null ? 'true' : undefined}
        onClick={() => onSelect(null)}
        title={isCollapsed ? 'All tasks' : undefined}
        className={cn(itemClass, 'flex-none')}
      >
        <LayoutGrid size={17} aria-hidden className="shrink-0" />
        <span className={labelClass}>All tasks</span>
      </button>

      <div className={cn('flex items-center mt-3', isCollapsed ? 'justify-center' : 'pl-3 justify-between')}>
        <h2 id="collections-heading" className={cn('text-[11px] font-medium text-muted', isCollapsed && 'sr-only')}>
          Collections
        </h2>
        <button type="button" onClick={onAdd} className={iconButton} aria-label="Add collection" title="Add collection">
          <Plus size={15} aria-hidden />
        </button>
      </div>

      {collections.length === 0 && !isCollapsed && (
        <p className="px-3 text-xs text-muted">Group related tasks across quadrants.</p>
      )}
      <ul aria-labelledby="collections-heading" className="flex flex-col gap-0.5 p-0.5 -m-0.5 overflow-y-auto scrollbar-kanso">
        {collections.map((collection) => (
          <li key={collection.id} className="flex items-center gap-0.5">
            <button
              type="button"
              aria-current={activeCollectionId === collection.id ? 'true' : undefined}
              onClick={() => onSelect(collection.id)}
              title={isCollapsed ? collection.name : undefined}
              className={itemClass}
            >
              <span
                aria-hidden
                className="size-2.5 rounded-full shrink-0"
                style={{ backgroundColor: collection.color }}
              />
              <span className={labelClass}>{collection.name}</span>
            </button>
            {!isCollapsed && (
              <button
                type="button"
                onClick={() => onEdit(collection)}
                className={iconButton}
                aria-label={`Edit ${collection.name}`}
                title={`Edit ${collection.name}`}
              >
                <MoreHorizontal size={14} aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
