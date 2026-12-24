// One quadrant of the matrix

import { CollisionPriority, CollisionType, type CollisionDetector } from '@dnd-kit/abstract'
import { useDroppable } from '@dnd-kit/react'
import { CalendarDays, Flame, Inbox, Plus, Users, type LucideIcon } from 'lucide-react'
import { type Task, type Quadrant, QUADRANT_META } from '@/db'
import { cn } from '@/lib/utils'
import { ariaKeys, keysLabel } from '@/shortcuts/registry'
import { SortableTaskCard, type TaskActions } from './matrix/SortableTaskCard'
import { iconButton } from './ui/styles'

const ICONS: Record<Quadrant, LucideIcon> = { q1: Flame, q2: CalendarDays, q3: Users, q4: Inbox }

/**
 * A quadrant is the target when the pointer is in it, wherever the dragged card itself
 * overlaps. Cards are as wide as a quadrant, so they usually overlap two.
 */
const pointerInside: CollisionDetector = ({ dragOperation, droppable }) =>
  droppable.shape?.containsPoint(dragOperation.position.current)
    ? {
        id: droppable.id,
        value: 1,
        type: CollisionType.PointerIntersection,
        priority: CollisionPriority.Normal,
      }
    : null

interface QuadrantPanelProps extends TaskActions {
  quadrant: Quadrant
  tasks: Task[]
  /** Completed tasks shown in a list of their own; empty unless that preference is on. */
  completedTasks: Task[]
  onAddTask: (quadrant: Quadrant) => void
}

export function QuadrantPanel({
  quadrant,
  tasks,
  completedTasks,
  onAddTask,
  ...actions
}: QuadrantPanelProps) {
  const meta = QUADRANT_META[quadrant]
  const Icon = ICONS[quadrant]
  const { ref, isDropTarget } = useDroppable({ id: quadrant, collisionDetector: pointerInside })

  const openCount = tasks.filter((task) => !task.isCompleted).length

  const list = (listed: Task[], name: string, label: string) => (
    <ul data-task-list={name} aria-label={label} className="flex flex-col gap-2">
      {listed.map((task, index) => (
        <SortableTaskCard key={task.id} task={task} quadrant={quadrant} index={index} {...actions} />
      ))}
    </ul>
  )

  return (
    <section
      ref={ref}
      data-quadrant={quadrant}
      aria-label={`${meta.label}: ${meta.subtitle}`}
      className={cn(
        'flex flex-col min-h-36 lg:min-h-0 rounded-lg border p-3 gap-3 transition-colors',
        isDropTarget ? 'bg-raised' : 'bg-panel'
      )}
      style={{ borderColor: meta.border }}
    >
      <header className="flex items-center gap-2 border-b border-line pb-2 shrink-0">
        <Icon size={18} aria-hidden style={{ color: meta.accent }} />
        <h2 className="text-[15px] font-medium tracking-tight">{meta.label}</h2>
        {openCount > 0 && (
          <span
            className="text-[11px] font-medium px-1.5 rounded-full"
            style={{ backgroundColor: meta.accentLight }}
          >
            {openCount}
            <span className="sr-only"> open</span>
          </span>
        )}
        <button
          type="button"
          data-add-task
          onClick={() => onAddTask(quadrant)}
          className={cn(iconButton, 'ml-auto')}
          aria-label={`Add task to ${meta.label}`}
          aria-keyshortcuts={ariaKeys(`new-task-${quadrant}`)}
          title={`Add task to ${meta.label} (${keysLabel(`new-task-${quadrant}`)})`}
        >
          <Plus size={16} aria-hidden />
        </button>
      </header>

      {/* The padding leaves room for focus outlines, which the scrolling edge would cut. */}
      <div className="flex-1 flex flex-col gap-2 p-1 -m-1 lg:min-h-0 lg:overflow-y-auto scrollbar-kanso">
        {tasks.length > 0 && list(tasks, 'main', `${meta.label} tasks`)}
        {completedTasks.length > 0 && (
          <>
            <p aria-hidden className="mt-1 text-[11px] font-medium text-muted">
              Completed
            </p>
            {list(completedTasks, 'completed', `${meta.label} completed tasks`)}
          </>
        )}
        {tasks.length + completedTasks.length === 0 && (
          <p className="m-auto text-xs text-muted">No tasks</p>
        )}
      </div>
    </section>
  )
}
