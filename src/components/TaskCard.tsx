// How a task looks. The controls are passed in, so the copy under the pointer during a
// drag can show the same card without registering anything twice.

import { type ReactNode } from 'react'
import { Calendar } from 'lucide-react'
import { type Task, QUADRANT_META } from '@/db'
import { formatRelativeDate, isUrgentDate } from '@/lib/dates'
import { cn } from '@/lib/utils'

interface TaskCardProps {
  task: Task
  handle?: ReactNode
  checkbox?: ReactNode
  title?: ReactNode
  menu?: ReactNode
  className?: string
}

export function TaskCard({ task, handle, checkbox, title, menu, className }: TaskCardProps) {
  const isUrgent = task.dueDate !== undefined && !task.isCompleted && isUrgentDate(task.dueDate)

  return (
    <div
      className={cn(
        'flex flex-col gap-1 bg-canvas border border-line rounded-lg py-1.5 pl-1 pr-1.5 text-sm',
        className
      )}
    >
      <div className="flex items-center gap-1">
        {handle}
        {checkbox}
        <h3
          className={cn(
            'flex-1 min-w-0 font-medium leading-snug break-words',
            task.isCompleted ? 'line-through text-muted' : 'text-ink'
          )}
        >
          {title ?? task.title}
        </h3>
        {task.dueDate && (
          <span
            className={cn(
              'shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-medium',
              isUrgent ? 'bg-rose-400/10 border-rose-400/25 text-danger' : 'border-line text-muted'
            )}
          >
            <Calendar size={11} aria-hidden />
            <span className="sr-only">Due </span>
            {formatRelativeDate(task.dueDate)}
          </span>
        )}
        {menu}
      </div>

      {task.tags && task.tags.length > 0 && (
        <ul aria-label="Tags" className="flex flex-wrap gap-x-3 gap-y-1 pl-14 pointer-coarse:pl-20 pb-0.5">
          {task.tags.map((tag) => (
            <li key={tag} className="flex items-center gap-1 text-[11px] font-medium text-muted">
              <span
                aria-hidden
                className="size-1.5 rounded-full shrink-0"
                style={{ backgroundColor: QUADRANT_META[task.quadrant].accent }}
              />
              {tag}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
