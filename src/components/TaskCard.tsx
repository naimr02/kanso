// src/components/TaskCard.tsx — High-density task card with drag handle and animations

import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  GripVertical, Calendar, CheckCircle2, Circle,
  Trash2, ArrowRightLeft, MoreHorizontal
} from 'lucide-react'
import { type Task, QUADRANT_META, type Quadrant } from '@/db'
import { formatRelativeDate, isUrgentDate, cn } from '@/lib/utils'

interface TaskCardProps {
  task: Task
  onToggleComplete: (id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onMove: (id: string, toQuadrant: Quadrant) => Promise<void>
  onClick: (task: Task) => void
  isOverlay?: boolean
}

const QUADRANT_LABELS: Record<Quadrant, string> = {
  q1: 'Do First',
  q2: 'Schedule',
  q3: 'Delegate',
  q4: 'Backlog',
}

export function TaskCard({
  task,
  onToggleComplete,
  onDelete,
  onMove,
  onClick,
  isOverlay = false,
}: TaskCardProps) {
  const [showMenu, setShowMenu] = useState(false)
  const [isCompleting, setIsCompleting] = useState(false)

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { type: 'task', task },
  })

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      }

  const meta = QUADRANT_META[task.quadrant]

  const handleToggle = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation()
      setIsCompleting(true)
      await onToggleComplete(task.id)
      setIsCompleting(false)
    },
    [onToggleComplete, task.id]
  )

  const handleDelete = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation()
      setShowMenu(false)
      await onDelete(task.id)
    },
    [onDelete, task.id]
  )

  const handleMove = useCallback(
    async (toQuadrant: Quadrant) => {
      setShowMenu(false)
      await onMove(task.id, toQuadrant)
    },
    [onMove, task.id]
  )

  const otherQuadrants = (['q1', 'q2', 'q3', 'q4'] as Quadrant[]).filter(
    (q) => q !== task.quadrant
  )

  const urgent = task.dueDate ? isUrgentDate(task.dueDate) : false

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="h-[72px] rounded bg-[#27272a] border border-dashed border-[#3f3f46] opacity-50"
        aria-hidden
      />
    )
  }

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: task.isCompleted ? 0.55 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={cn(
        'group/card relative bg-[#09090b] border rounded p-3 flex flex-col gap-2',
        'transition-colors duration-150 cursor-pointer select-none',
        isOverlay
          ? 'border-[#3f3f46] shadow-[0_20px_40px_rgba(0,0,0,0.6)] scale-[1.02]'
          : 'border-[#27272a] hover:border-[#3f3f46]',
        task.isCompleted && 'opacity-55'
      )}
      onClick={() => onClick(task)}
      role="article"
      aria-label={`Task: ${task.title}${task.isCompleted ? ' (completed)' : ''}`}
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className={cn(
          'absolute left-1.5 top-1/2 -translate-y-1/2 opacity-0',
          'group-hover/card:opacity-100 transition-opacity duration-150',
          'text-zinc-600 hover:text-zinc-400 cursor-grab active:cursor-grabbing',
          'p-0.5 rounded'
        )}
        onClick={(e) => e.stopPropagation()}
        aria-label="Drag to reorder"
        tabIndex={-1}
      >
        <GripVertical size={14} />
      </button>

      {/* Header row */}
      <div className="flex items-start gap-2 pl-4">
        {/* Checkbox */}
        <button
          className="shrink-0 mt-0.5 text-zinc-500 hover:text-zinc-300 transition-colors"
          onClick={handleToggle}
          aria-label={task.isCompleted ? 'Mark incomplete' : 'Mark complete'}
        >
          {task.isCompleted ? (
            <CheckCircle2 size={15} style={{ color: meta.accent }} className="opacity-80" />
          ) : isCompleting ? (
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              className="w-[15px] h-[15px] rounded-full border-2 border-current"
            />
          ) : (
            <Circle size={15} />
          )}
        </button>

        {/* Title */}
        <h3
          className={cn(
            'flex-1 text-[14px] font-medium leading-tight text-on-surface',
            task.isCompleted && 'line-through text-zinc-500'
          )}
        >
          {task.title}
        </h3>

        {/* Due date badge */}
        {task.dueDate && (
          <div
            className={cn(
              'shrink-0 flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium',
              urgent && !task.isCompleted
                ? 'bg-rose-400/10 border border-rose-400/25 text-rose-400'
                : 'border border-[#27272a] text-zinc-500'
            )}
          >
            <Calendar size={11} />
            <span>{formatRelativeDate(task.dueDate)}</span>
          </div>
        )}

        {/* Context menu trigger */}
        <div className="relative shrink-0">
          <button
            className={cn(
              'opacity-0 group-hover/card:opacity-100 transition-opacity duration-150',
              'text-zinc-500 hover:text-zinc-300 p-0.5 rounded'
            )}
            onClick={(e) => { e.stopPropagation(); setShowMenu((v) => !v) }}
            aria-label="Task options"
            aria-haspopup="true"
            aria-expanded={showMenu}
          >
            <MoreHorizontal size={14} />
          </button>

          <AnimatePresence>
            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={(e) => { e.stopPropagation(); setShowMenu(false) }}
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.12 }}
                  className={cn(
                    'absolute right-0 top-6 z-50 w-48',
                    'bg-[#1c1c1f] border border-[#27272a] rounded-lg shadow-2xl',
                    'py-1 text-[13px]'
                  )}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-2 py-1 text-[10px] font-medium tracking-widest uppercase text-zinc-500">
                    Move to
                  </div>
                  {otherQuadrants.map((q) => (
                    <button
                      key={q}
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#27272a] text-zinc-300 transition-colors"
                      onClick={() => handleMove(q)}
                    >
                      <ArrowRightLeft size={12} className="text-zinc-500" />
                      {QUADRANT_LABELS[q]}
                    </button>
                  ))}
                  <div className="h-px bg-[#27272a] my-1" />
                  <button
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-rose-500/10 text-rose-400 transition-colors"
                    onClick={handleDelete}
                  >
                    <Trash2 size={12} />
                    Delete
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Footer metadata */}
      {(task.tags && task.tags.length > 0) || task.priority ? (
        <div className="flex items-center gap-2 pl-8 flex-wrap">
          {task.tags?.map((tag) => (
            <span
              key={tag}
              className="text-[11px] font-medium text-zinc-500 flex items-center gap-1"
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: meta.accent }}
              />
              {tag}
            </span>
          ))}
          {task.priority && (
            <span className="text-[11px] font-mono bg-[#27272a] px-1.5 py-0.5 rounded text-zinc-300 tracking-wider">
              {task.priority.toUpperCase()}
            </span>
          )}
        </div>
      ) : null}
    </motion.div>
  )
}
