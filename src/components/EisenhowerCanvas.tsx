// src/components/EisenhowerCanvas.tsx — 2x2 matrix canvas with DnD context

import { useCallback, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { QuadrantPanel } from './QuadrantPanel'
import { TaskCard } from './TaskCard'
import { type Task, type Quadrant } from '@/db'
import { type CompletedTaskVisibility } from '@/hooks/usePreferences'
import { findBeforeId } from '@/lib/reorder'

type QuadrantTasksMap = Record<Quadrant, Task[]>

interface EisenhowerCanvasProps {
  tasksByQuadrant: QuadrantTasksMap
  completedTaskVisibility?: CompletedTaskVisibility
  onToggleComplete: (id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
  /** Without `beforeId`, the task goes to the end of the quadrant. */
  onMove: (id: string, toQuadrant: Quadrant, beforeId?: string | null) => Promise<void>
  onCreateTask: (quadrant: Quadrant, title: string) => Promise<void>
  onOpenCreateModal?: (quadrant: Quadrant) => void
  onTaskClick: (task: Task) => void
}

export function EisenhowerCanvas({
  tasksByQuadrant,
  completedTaskVisibility = 'keep',
  onToggleComplete,
  onDelete,
  onMove,
  onCreateTask,
  onOpenCreateModal,
  onTaskClick,
}: EisenhowerCanvasProps) {
  const [activeTask, setActiveTask] = useState<Task | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const findQuadrantForTask = useCallback(
    (taskId: string): Quadrant | null => {
      for (const [q, tasks] of Object.entries(tasksByQuadrant)) {
        if (tasks.some((t) => t.id === taskId)) return q as Quadrant
      }
      return null
    },
    [tasksByQuadrant]
  )

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const taskId = event.active.id as string
      const quadrant = findQuadrantForTask(taskId)
      if (quadrant) {
        const task = tasksByQuadrant[quadrant].find((t) => t.id === taskId)
        setActiveTask(task ?? null)
      }
    },
    [findQuadrantForTask, tasksByQuadrant]
  )

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      setActiveTask(null)
      const { active, over } = event
      if (!over) return

      const taskId = active.id as string
      const sourceQuadrant = findQuadrantForTask(taskId)
      if (!sourceQuadrant) return

      // Dropped on a droppable container (different quadrant)
      const overId = over.id as string
      if (overId.startsWith('droppable-')) {
        const targetQuadrant = overId.replace('droppable-', '') as Quadrant
        if (targetQuadrant !== sourceQuadrant) {
          await onMove(taskId, targetQuadrant)
        }
        return
      }

      // Dropped on another task (reorder within or across quadrant)
      const targetQuadrant = findQuadrantForTask(overId)
      if (!targetQuadrant) return

      if (taskId === overId) return

      // With completed tasks at the bottom, each quadrant shows two separate lists,
      // so a position is only meaningful among tasks in the same state.
      const task = tasksByQuadrant[sourceQuadrant].find((t) => t.id === taskId)
      const visible = tasksByQuadrant[targetQuadrant].filter(
        (t) => completedTaskVisibility !== 'bottom' || t.isCompleted === task?.isCompleted
      )
      await onMove(taskId, targetQuadrant, findBeforeId(visible.map((t) => t.id), taskId, overId))
    },
    [findQuadrantForTask, tasksByQuadrant, completedTaskVisibility, onMove]
  )

  const quadrants: Quadrant[] = ['q1', 'q2', 'q3', 'q4']

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      {/* 2x2 grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 grid-rows-[1fr_1fr] gap-4 h-full min-h-0">
        {quadrants.map((q) => (
          <QuadrantPanel
            key={q}
            quadrant={q}
            tasks={tasksByQuadrant[q]}
            completedTaskVisibility={completedTaskVisibility}
            onToggleComplete={onToggleComplete}
            onDelete={onDelete}
            onMove={onMove}
            onCreateTask={onCreateTask}
            onOpenCreateModal={onOpenCreateModal}
            onTaskClick={onTaskClick}
          />
        ))}
      </div>

      {/* Drag overlay — renders the ghost while dragging */}
      <DragOverlay
        dropAnimation={{
          duration: 180,
          easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)',
        }}
      >
        {activeTask ? (
          <TaskCard
            task={activeTask}
            onToggleComplete={onToggleComplete}
            onDelete={onDelete}
            onMove={onMove}
            onClick={onTaskClick}
            isOverlay
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
