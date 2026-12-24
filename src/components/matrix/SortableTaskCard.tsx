// A task in the matrix: drag handle, checkbox, title that opens it, and menu

import { useSortable } from '@dnd-kit/react/sortable'
import { ArrowRight, GripVertical, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { QUADRANT_META, QUADRANTS, type Quadrant, type Task } from '@/db'
import { Menu } from '@/components/ui/Menu'
import { cn } from '@/lib/utils'
import { TaskCard } from '../TaskCard'

const NO_PLUGINS: [] = []
const neverCollides = () => null

export interface TaskActions {
  onToggleComplete: (task: Task) => void
  onOpen: (task: Task) => void
  onDelete: (task: Task) => void
  /** To the end of another quadrant. */
  onMoveTo: (task: Task, quadrant: Quadrant) => void
}

interface SortableTaskCardProps extends TaskActions {
  task: Task
  quadrant: Quadrant
  index: number
}

const smallControl =
  'shrink-0 inline-flex items-center justify-center size-7 pointer-coarse:size-10 rounded text-muted hover:text-ink hover:bg-raised transition-colors'

export function SortableTaskCard({
  task,
  quadrant,
  index,
  onToggleComplete,
  onOpen,
  onDelete,
  onMoveTo,
}: SortableTaskCardProps) {
  // EisenhowerCanvas decides where a task goes: quadrants are the only drop targets, and
  // the plugins that would reorder cards on their own are left out.
  const { ref, handleRef, isDragSource } = useSortable({
    id: task.id,
    index,
    group: quadrant,
    plugins: NO_PLUGINS,
    collisionDetector: neverCollides,
  })

  return (
    <li ref={ref} data-task-id={task.id} className={cn('rounded-lg', isDragSource && 'outline outline-dashed outline-control')}>
      <TaskCard
        task={task}
        className="hover:border-line-strong transition-colors"
        handle={
          <button
            ref={handleRef}
            type="button"
            aria-label={`Reorder ${task.title}`}
            className={cn(smallControl, 'cursor-grab select-none [-webkit-touch-callout:none]')}
          >
            <GripVertical size={15} aria-hidden />
          </button>
        }
        checkbox={
          <span className="shrink-0 inline-flex items-center justify-center size-6 pointer-coarse:size-9">
            <input
              type="checkbox"
              checked={task.isCompleted}
              onChange={() => onToggleComplete(task)}
              aria-label={`Complete ${task.title}`}
              className="size-4 pointer-coarse:size-5 cursor-pointer"
              style={{ accentColor: QUADRANT_META[quadrant].accent }}
            />
          </span>
        }
        title={
          <button
            type="button"
            data-task-title
            onClick={() => onOpen(task)}
            className="w-full min-h-7 pointer-coarse:min-h-10 py-1 text-left rounded hover:underline underline-offset-2"
          >
            {task.title}
          </button>
        }
        menu={
          <Menu
            label={`Options for ${task.title}`}
            className={smallControl}
            groups={[
              {
                items: [
                  {
                    id: 'edit',
                    label: 'Edit',
                    icon: <Pencil size={13} aria-hidden />,
                    onSelect: () => onOpen(task),
                  },
                ],
              },
              {
                label: 'Move to',
                items: QUADRANTS.filter((target) => target !== quadrant).map((target) => ({
                  id: target,
                  label: QUADRANT_META[target].label,
                  icon: <ArrowRight size={13} aria-hidden />,
                  onSelect: () => onMoveTo(task, target),
                })),
              },
              {
                items: [
                  {
                    id: 'delete',
                    label: 'Delete',
                    icon: <Trash2 size={13} aria-hidden />,
                    isDanger: true,
                    onSelect: () => onDelete(task),
                  },
                ],
              },
            ]}
          >
            <MoreHorizontal size={15} aria-hidden />
          </Menu>
        }
      />
    </li>
  )
}
