// src/components/QuadrantPanel.tsx — Eisenhower matrix quadrant panel with configurable completed task visibility

import { useCallback, useState, useRef } from 'react'
import { useDroppable } from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { AnimatePresence, motion } from 'framer-motion'
import { Flame, CalendarDays, Users, Inbox, Plus } from 'lucide-react'
import { type Task, type Quadrant, QUADRANT_META } from '@/db'
import { type CompletedTaskVisibility } from '@/hooks/usePreferences'
import { TaskCard } from './TaskCard'
import { cn } from '@/lib/utils'

const QUADRANT_ICONS: Record<Quadrant, React.FC<{ size?: number; style?: React.CSSProperties }>> = {
  q1: ({ size, style }) => <Flame size={size} style={style} />,
  q2: ({ size, style }) => <CalendarDays size={size} style={style} />,
  q3: ({ size, style }) => <Users size={size} style={style} />,
  q4: ({ size, style }) => <Inbox size={size} style={style} />,
}

interface QuadrantPanelProps {
  quadrant: Quadrant
  tasks: Task[]
  completedTaskVisibility?: CompletedTaskVisibility
  onToggleComplete: (id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onMove: (id: string, toQuadrant: Quadrant) => Promise<void>
  onCreateTask: (quadrant: Quadrant, title: string) => Promise<void>
  onOpenCreateModal?: (quadrant: Quadrant) => void
  onTaskClick: (task: Task) => void
}

export function QuadrantPanel({
  quadrant,
  tasks,
  completedTaskVisibility = 'keep',
  onToggleComplete,
  onDelete,
  onMove,
  onCreateTask,
  onOpenCreateModal,
  onTaskClick,
}: QuadrantPanelProps) {
  const meta = QUADRANT_META[quadrant]
  const Icon = QUADRANT_ICONS[quadrant]

  const [isInlineCreating, setIsInlineCreating] = useState(false)
  const [draftTitle, setDraftTitle] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const { isOver, setNodeRef } = useDroppable({
    id: `droppable-${quadrant}`,
    data: { quadrant },
  })

  const handleAddClick = useCallback(() => {
    if (onOpenCreateModal) {
      onOpenCreateModal(quadrant)
    } else {
      setIsInlineCreating(true)
      setDraftTitle('')
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [onOpenCreateModal, quadrant])

  const handleInlineSubmit = useCallback(async () => {
    const trimmed = draftTitle.trim()
    if (trimmed) {
      await onCreateTask(quadrant, trimmed)
    }
    setDraftTitle('')
    setIsInlineCreating(false)
  }, [draftTitle, onCreateTask, quadrant])

  const handleInlineKeyDown = useCallback(
    async (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        await handleInlineSubmit()
      }
      if (e.key === 'Escape') {
        setDraftTitle('')
        setIsInlineCreating(false)
      }
    },
    [handleInlineSubmit]
  )

  const activeTasks = tasks.filter((t) => !t.isCompleted)
  const completedTasks = tasks.filter((t) => t.isCompleted)

  // Determine tasks to render in the primary sortable context
  const primaryTasks =
    completedTaskVisibility === 'keep'
      ? tasks
      : activeTasks

  const primaryTaskIds = primaryTasks.map((t) => t.id)
  const showBottomCompleted = completedTaskVisibility === 'bottom' && completedTasks.length > 0
  const isListEmpty =
    completedTaskVisibility === 'hide'
      ? activeTasks.length === 0
      : tasks.length === 0

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex flex-col rounded-lg p-4 gap-3 relative overflow-hidden',
        'bg-[#18181b] transition-all duration-200',
        isOver && 'ring-1 ring-white/10 bg-[#1f1f22]'
      )}
      style={{
        border: `1px solid ${meta.border}`,
        boxShadow: `0 0 15px ${meta.shadow}`,
      }}
      aria-label={`${meta.label} quadrant — ${meta.subtitle}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#27272a] pb-3 shrink-0">
        <div className="flex items-center gap-2">
          <Icon size={18} style={{ color: meta.accent }} />
          <h2 className="text-[15px] font-medium text-on-surface tracking-tight">
            {meta.label}
          </h2>
          {activeTasks.length > 0 && (
            <span
              className="text-[10px] font-medium px-1.5 py-0.5 rounded-full"
              style={{
                backgroundColor: meta.accentLight,
                color: meta.accent,
              }}
            >
              {activeTasks.length}
            </span>
          )}
        </div>
        <button
          className="text-zinc-500 hover:text-on-surface p-1 rounded transition-colors cursor-pointer"
          onClick={handleAddClick}
          aria-label={`Add task to ${meta.label}`}
          title={`Add task to ${meta.label}`}
        >
          <Plus size={16} />
        </button>
      </div>

      {/* Task list — scrollable */}
      <div className="flex-1 flex flex-col gap-2 overflow-y-auto scrollbar-kanso min-h-0">
        <SortableContext items={primaryTaskIds} strategy={verticalListSortingStrategy}>
          <AnimatePresence mode="popLayout">
            {primaryTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onToggleComplete={onToggleComplete}
                onDelete={onDelete}
                onMove={onMove}
                onClick={onTaskClick}
              />
            ))}
          </AnimatePresence>
        </SortableContext>

        {/* Completed section (only shown when 'Move to Bottom' setting is active) */}
        <AnimatePresence>
          {showBottomCompleted && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-2"
            >
              <div className="flex items-center gap-2 mt-1">
                <div className="h-px flex-1 bg-[#27272a]" />
                <span className="text-[10px] font-medium tracking-widest uppercase text-zinc-600">
                  Completed
                </span>
                <div className="h-px flex-1 bg-[#27272a]" />
              </div>
              {completedTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggleComplete={onToggleComplete}
                  onDelete={onDelete}
                  onMove={onMove}
                  onClick={onTaskClick}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Inline create input */}
        <AnimatePresence>
          {isInlineCreating && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.15 }}
              className="overflow-hidden"
            >
              <div className="bg-[#09090b] border border-[#27272a] rounded p-3 flex items-center gap-2">
                <div
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: meta.accent }}
                />
                <input
                  ref={inputRef}
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onKeyDown={handleInlineKeyDown}
                  onBlur={() => { void handleInlineSubmit() }}
                  placeholder="Task title…"
                  className="flex-1 bg-transparent text-[14px] font-medium text-on-surface placeholder-zinc-600 outline-none"
                  aria-label="New task title"
                  maxLength={255}
                />
                <kbd className="text-[10px] text-zinc-600 font-mono bg-[#27272a] px-1 py-0.5 rounded">
                  ↵
                </kbd>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty state */}
        {isListEmpty && !isInlineCreating && (
          <div className="flex-1 flex items-center justify-center min-h-[80px]">
            <button
              onClick={handleAddClick}
              className="text-[12px] text-zinc-600 hover:text-zinc-400 transition-colors flex items-center gap-1.5 cursor-pointer"
              aria-label={`Add first task to ${meta.label}`}
            >
              <Plus size={12} />
              Add task
            </button>
          </div>
        )}

        {/* Drop indicator */}
        {isOver && (
          <div
            className="h-1 rounded-full transition-all"
            style={{ backgroundColor: meta.accent, opacity: 0.4 }}
          />
        )}
      </div>
    </div>
  )
}
