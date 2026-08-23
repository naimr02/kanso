// src/hooks/useTasks.ts — Reactive task management hook with Dexie live queries & profile scoping

import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback } from 'react'
import { db } from '@/db/database'
import { type Task, type Quadrant } from '@/db/schema'
import { type TimeframeFilter } from './useMatrixFilter'
import { type CompletedTaskVisibility } from './usePreferences'
import { trackDatabaseSave } from './useSaveStatus'

export interface TaskFilter {
  profileId?: string
  quadrant?: Quadrant
  collectionId?: string | null
  isCompleted?: boolean
  timeframe?: TimeframeFilter
  searchQuery?: string
  completedTaskVisibility?: CompletedTaskVisibility
}

export interface UseTasksReturn {
  tasks: Task[]
  tasksByQuadrant: Record<Quadrant, Task[]>
  isLoading: boolean
  createTask: (data: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'order'>) => Promise<string>
  updateTask: (id: string, data: Partial<Omit<Task, 'id' | 'createdAt'>>) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  toggleComplete: (id: string) => Promise<void>
  moveTask: (id: string, toQuadrant: Quadrant, toOrder?: number) => Promise<void>
  reorderTasks: (quadrant: Quadrant, orderedIds: string[]) => Promise<void>
}

function matchesTimeframe(task: Task, timeframe?: TimeframeFilter): boolean {
  if (!timeframe || timeframe === 'all') return true
  if (!task.dueDate) return false

  const taskDate = new Date(task.dueDate)
  const now = new Date()

  // Start of today: 00:00:00.000
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
  // End of today: 23:59:59.999
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)

  if (timeframe === 'overdue') {
    return !task.isCompleted && taskDate < startOfToday
  }

  if (timeframe === 'today') {
    return taskDate <= endOfToday
  }

  if (timeframe === 'this_week') {
    const day = now.getDay() // 0 = Sunday, 1 = Monday, ...
    const distanceToMonday = (day === 0 ? -6 : 1) - day
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + distanceToMonday, 0, 0, 0, 0)
    const endOfWeek = new Date(startOfWeek.getFullYear(), startOfWeek.getMonth(), startOfWeek.getDate() + 6, 23, 59, 59, 999)

    return taskDate >= startOfWeek && taskDate <= endOfWeek
  }

  return true
}

export function useTasks(filter: TaskFilter = {}): UseTasksReturn {
  const currentProfileId = filter.profileId ?? 'default-work'

  const tasks = useLiveQuery(async () => {
    const allTasks = await db.tasks.orderBy('[quadrant+order]').toArray()

    const searchLower = filter.searchQuery?.trim().toLowerCase()

    return allTasks.filter((task) => {
      // Profile isolation check (fallback to 'default-work' for unassigned tasks)
      const taskProfile = task.profileId || 'default-work'
      if (taskProfile !== currentProfileId) return false

      if (filter.quadrant && task.quadrant !== filter.quadrant) return false

      if (filter.collectionId !== undefined) {
        if (filter.collectionId === null) {
          // All tasks
        } else {
          if (task.collectionId !== filter.collectionId) return false
        }
      }

      if (filter.isCompleted !== undefined && task.isCompleted !== filter.isCompleted) return false

      if (filter.completedTaskVisibility === 'hide' && task.isCompleted) return false

      if (!matchesTimeframe(task, filter.timeframe)) return false

      if (searchLower) {
        const titleMatch = task.title.toLowerCase().includes(searchLower)
        const descMatch = task.description?.toLowerCase().includes(searchLower)
        const tagMatch = task.tags?.some((t) => t.toLowerCase().includes(searchLower))
        if (!titleMatch && !descMatch && !tagMatch) return false
      }

      return true
    })
  }, [
    currentProfileId,
    filter.quadrant,
    filter.collectionId,
    filter.isCompleted,
    filter.timeframe,
    filter.searchQuery,
    filter.completedTaskVisibility,
  ]) ?? []

  const sortQuadrantTasks = (taskList: Task[]) => {
    if (filter.completedTaskVisibility === 'bottom') {
      const active = taskList.filter((t) => !t.isCompleted).sort((a, b) => a.order - b.order)
      const completed = taskList.filter((t) => t.isCompleted).sort((a, b) => a.order - b.order)
      return [...active, ...completed]
    }
    return taskList.sort((a, b) => a.order - b.order)
  }

  const tasksByQuadrant: Record<Quadrant, Task[]> = {
    q1: sortQuadrantTasks(tasks.filter((t) => t.quadrant === 'q1')),
    q2: sortQuadrantTasks(tasks.filter((t) => t.quadrant === 'q2')),
    q3: sortQuadrantTasks(tasks.filter((t) => t.quadrant === 'q3')),
    q4: sortQuadrantTasks(tasks.filter((t) => t.quadrant === 'q4')),
  }

  const createTask = useCallback(async (
    data: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'order'>
  ): Promise<string> => {
    return trackDatabaseSave((async () => {
      const existing = await db.tasks
        .where('quadrant')
        .equals(data.quadrant)
        .count()

      const id = crypto.randomUUID()
      const now = new Date().toISOString()

      await db.tasks.add({
        ...data,
        profileId: data.profileId || currentProfileId,
        id,
        order: existing,
        createdAt: now,
        updatedAt: now,
      })

      return id
    })())
  }, [currentProfileId])

  const updateTask = useCallback(async (
    id: string,
    data: Partial<Omit<Task, 'id' | 'createdAt'>>
  ): Promise<void> => {
    return trackDatabaseSave(
      db.tasks.update(id, {
        ...data,
        updatedAt: new Date().toISOString(),
      }).then(() => {})
    )
  }, [])

  const deleteTask = useCallback(async (id: string): Promise<void> => {
    return trackDatabaseSave(db.tasks.delete(id))
  }, [])

  const toggleComplete = useCallback(async (id: string): Promise<void> => {
    return trackDatabaseSave((async () => {
      const task = await db.tasks.get(id)
      if (!task) return
      await db.tasks.update(id, {
        isCompleted: !task.isCompleted,
        updatedAt: new Date().toISOString(),
      })
    })())
  }, [])

  const moveTask = useCallback(async (
    id: string,
    toQuadrant: Quadrant,
    toOrder?: number
  ): Promise<void> => {
    return trackDatabaseSave((async () => {
      const existingCount = await db.tasks
        .where('quadrant')
        .equals(toQuadrant)
        .count()

      await db.tasks.update(id, {
        quadrant: toQuadrant,
        order: toOrder ?? existingCount,
        updatedAt: new Date().toISOString(),
      })
    })())
  }, [])

  const reorderTasks = useCallback(async (
    _quadrant: Quadrant,
    orderedIds: string[]
  ): Promise<void> => {
    return trackDatabaseSave(
      db.transaction('rw', db.tasks, async () => {
        await Promise.all(
          orderedIds.map((id, index) =>
            db.tasks.update(id, { order: index, updatedAt: new Date().toISOString() })
          )
        )
      })
    )
  }, [])

  return {
    tasks,
    tasksByQuadrant,
    isLoading: tasks === undefined,
    createTask,
    updateTask,
    deleteTask,
    toggleComplete,
    moveTask,
    reorderTasks,
  }
}
