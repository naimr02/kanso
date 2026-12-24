// Live, filtered tasks of one workspace

import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, tasksOfWorkspace } from '@/db/database'
import { type Quadrant, type Task } from '@/db/schema'
import { matchesTimeframe, type TimeframeFilter } from '@/lib/dates'
import { type CompletedTaskVisibility } from './usePreferences'

const NO_TASKS: Task[] = []

export interface TaskFilter {
  profileId: string
  collectionId?: string | null
  timeframe?: TimeframeFilter
  completedTaskVisibility?: CompletedTaskVisibility
}

export interface UseTasksReturn {
  tasks: Task[]
  tasksByQuadrant: Record<Quadrant, Task[]>
  isLoading: boolean
}

export function useTasks({
  profileId,
  collectionId = null,
  timeframe = 'all',
  completedTaskVisibility = 'keep',
}: TaskFilter): UseTasksReturn {
  const result = useLiveQuery(async () => {
    const stored =
      collectionId === null
        ? await tasksOfWorkspace(profileId).toArray()
        : await db.tasks.where('[profileId+collectionId]').equals([profileId, collectionId]).toArray()

    const tasks = stored
      .filter((task) => completedTaskVisibility !== 'hide' || !task.isCompleted)
      .filter((task) => matchesTimeframe(task, timeframe))
      .sort((a, b) => a.order - b.order)
    return { profileId, tasks }
  }, [profileId, collectionId, timeframe, completedTaskVisibility])

  // After a workspace switch, useLiveQuery returns the previous workspace's result
  // until the new query finishes.
  const isLoading = result?.profileId !== profileId
  const tasks = isLoading ? NO_TASKS : result.tasks

  // Keeps its identity until the stored tasks change, which the canvas relies on.
  const tasksByQuadrant = useMemo(() => {
    const inQuadrant = (quadrant: Quadrant) => {
      const list = tasks.filter((task) => task.quadrant === quadrant)
      if (completedTaskVisibility !== 'bottom') return list
      return [...list.filter((task) => !task.isCompleted), ...list.filter((task) => task.isCompleted)]
    }
    return {
      q1: inQuadrant('q1'),
      q2: inQuadrant('q2'),
      q3: inQuadrant('q3'),
      q4: inQuadrant('q4'),
    }
  }, [tasks, completedTaskVisibility])

  return { tasks, tasksByQuadrant, isLoading }
}
