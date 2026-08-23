// src/hooks/useWorkspaceAnalytics.ts — Analytics and velocity metric calculation hook for Project Kanso

import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Task, type Collection, type Quadrant, QUADRANT_META } from '@/db'

export interface DayVelocity {
  date: string
  dayLabel: string
  isToday: boolean
  completedCount: number
  tasks: Task[]
}

export interface QuadrantStat {
  quadrant: Quadrant
  label: string
  subtitle: string
  accent: string
  count: number
  percentage: number
}

export interface WorkspaceAnalytics {
  totalTasks: number
  activeTasksCount: number
  completedTasksCount: number
  completedThisWeek: number
  focusLoad: number
  completionRatio: number
  quadrantDistribution: QuadrantStat[]
  dominantQuadrantInsight: string
  dailyVelocity: DayVelocity[]
  recentlyCompleted: Task[]
  collectionsMap: Map<string, Collection>
  isLoading: boolean
  toggleComplete: (taskId: string) => Promise<void>
}

export function useWorkspaceAnalytics(profileId: string): WorkspaceAnalytics {
  const data = useLiveQuery(async () => {
    // 1. Fetch profile's tasks and collections
    const [allTasks, allCollections] = await Promise.all([
      db.tasks.toArray(),
      db.collections.toArray(),
    ])

    const scopedTasks = allTasks.filter((t) => (t.profileId || 'default-work') === profileId)
    const scopedCollections = allCollections.filter((c) => (c.profileId || 'default-work') === profileId)
    const collectionsMap = new Map(scopedCollections.map((c) => [c.id, c]))

    const totalTasks = scopedTasks.length
    const completedTasks = scopedTasks.filter((t) => t.isCompleted)
    const activeTasks = scopedTasks.filter((t) => !t.isCompleted)

    // 2. Metrics: Completed This Week (Last 7 Days)
    const now = new Date()
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

    const completedThisWeek = completedTasks.filter((t) => {
      const completionDate = new Date(t.updatedAt || t.createdAt)
      return completionDate >= sevenDaysAgo
    }).length

    // 3. Metrics: Focus Load (Active Q1 + Q2)
    const focusLoad = activeTasks.filter((t) => t.quadrant === 'q1' || t.quadrant === 'q2').length

    // 4. Metrics: Completion Ratio
    const completionRatio = totalTasks === 0 ? 0 : Math.round((completedTasks.length / totalTasks) * 100)

    // 5. Quadrant Distribution Breakdown (Active Tasks or Total Tasks)
    const baseDistributionTasks = activeTasks.length > 0 ? activeTasks : scopedTasks
    const baseCount = baseDistributionTasks.length

    const quadrants: Quadrant[] = ['q1', 'q2', 'q3', 'q4']
    const quadrantDistribution: QuadrantStat[] = quadrants.map((q) => {
      const meta = QUADRANT_META[q]
      const count = baseDistributionTasks.filter((t) => t.quadrant === q).length
      const percentage = baseCount === 0 ? 0 : Math.round((count / baseCount) * 100)
      return {
        quadrant: q,
        label: meta.label,
        subtitle: meta.subtitle,
        accent: meta.accent,
        count,
        percentage,
      }
    })

    // Insight tag generation
    let dominantQuadrantInsight = 'Balanced distribution across all quadrants.'
    if (scopedTasks.length === 0) {
      dominantQuadrantInsight = 'No tasks in this workspace yet. Add tasks to see energy insights.'
    } else if (activeTasks.length === 0) {
      dominantQuadrantInsight = '100% of your workspace tasks are completed! All caught up.'
    } else {
      const q1 = quadrantDistribution.find((q) => q.quadrant === 'q1')!
      const q2 = quadrantDistribution.find((q) => q.quadrant === 'q2')!
      const q3 = quadrantDistribution.find((q) => q.quadrant === 'q3')!
      const q4 = quadrantDistribution.find((q) => q.quadrant === 'q4')!

      if (q2.percentage >= 40) {
        dominantQuadrantInsight = `${q2.percentage}% of your active energy is in Q2 (Schedule) — excellent proactive focus on high-impact goals.`
      } else if (q1.percentage >= 40) {
        dominantQuadrantInsight = `${q1.percentage}% of your active tasks are in Q1 (Do First) — high urgency mode. Consider scheduling rest periods.`
      } else if (q3.percentage >= 35) {
        dominantQuadrantInsight = `${q3.percentage}% of your tasks are in Q3 (Delegate) — look for opportunities to automate or hand off.`
      } else if (q4.percentage >= 40) {
        dominantQuadrantInsight = `${q4.percentage}% of your tasks are in Q4 (Backlog) — consider pruning inactive items.`
      } else {
        dominantQuadrantInsight = 'Evenly balanced energy allocation across urgent and strategic priorities.'
      }
    }

    // 6. 7-Day Velocity Trend (Mon to Sun or Last 7 days)
    const dailyVelocity: DayVelocity[] = []
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      d.setHours(0, 0, 0, 0)

      const nextDay = new Date(d)
      nextDay.setDate(nextDay.getDate() + 1)

      const dateStr = d.toISOString().slice(0, 10)
      const dayLabel = dayNames[d.getDay()]
      const isToday = i === 0

      const tasksCompletedOnDay = completedTasks.filter((t) => {
        const updateDate = new Date(t.updatedAt || t.createdAt)
        return updateDate >= d && updateDate < nextDay
      })

      dailyVelocity.push({
        date: dateStr,
        dayLabel,
        isToday,
        completedCount: tasksCompletedOnDay.length,
        tasks: tasksCompletedOnDay,
      })
    }

    // 7. Recently Completed Archive (Last 10 completed)
    const recentlyCompleted = [...completedTasks]
      .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
      .slice(0, 10)

    return {
      totalTasks,
      activeTasksCount: activeTasks.length,
      completedTasksCount: completedTasks.length,
      completedThisWeek,
      focusLoad,
      completionRatio,
      quadrantDistribution,
      dominantQuadrantInsight,
      dailyVelocity,
      recentlyCompleted,
      collectionsMap,
    }
  }, [profileId])

  const toggleComplete = async (taskId: string) => {
    const task = await db.tasks.get(taskId)
    if (!task) return
    const isCompleted = !task.isCompleted
    await db.tasks.update(taskId, {
      isCompleted,
      updatedAt: new Date().toISOString(),
    })
  }

  const defaultQuadrants: QuadrantStat[] = (['q1', 'q2', 'q3', 'q4'] as Quadrant[]).map((q) => ({
    quadrant: q,
    label: QUADRANT_META[q].label,
    subtitle: QUADRANT_META[q].subtitle,
    accent: QUADRANT_META[q].accent,
    count: 0,
    percentage: 0,
  }))

  return {
    totalTasks: data?.totalTasks ?? 0,
    activeTasksCount: data?.activeTasksCount ?? 0,
    completedTasksCount: data?.completedTasksCount ?? 0,
    completedThisWeek: data?.completedThisWeek ?? 0,
    focusLoad: data?.focusLoad ?? 0,
    completionRatio: data?.completionRatio ?? 0,
    quadrantDistribution: data?.quadrantDistribution ?? defaultQuadrants,
    dominantQuadrantInsight: data?.dominantQuadrantInsight ?? 'Loading analytics…',
    dailyVelocity: data?.dailyVelocity ?? [],
    recentlyCompleted: data?.recentlyCompleted ?? [],
    collectionsMap: data?.collectionsMap ?? new Map(),
    isLoading: data === undefined,
    toggleComplete,
  }
}
