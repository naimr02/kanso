// src/utils/demoData.ts — Demo Data Engine and Workspace Seeder for Project Kanso

import { db, type Task, type Collection, DEFAULT_PROFILES } from '@/db'

/**
 * Default demonstration collections for initial workspace onboarding.
 */
export const DEMO_COLLECTIONS = (profileId: string): Collection[] => [
  {
    id: 'col-strat',
    profileId,
    name: 'Strategy',
    slug: 'strategy',
    color: '#f43f5e',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'col-eng',
    profileId,
    name: 'Engineering',
    slug: 'engineering',
    color: '#38bdf8',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'col-des',
    profileId,
    name: 'Design',
    slug: 'design',
    color: '#34d399',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'col-devops',
    profileId,
    name: 'DevOps',
    slug: 'devops',
    color: '#fbbf24',
    createdAt: new Date().toISOString(),
  },
]

/**
 * Realistic demonstration tasks spanning all 4 Eisenhower quadrants.
 */
export const DEMO_TASKS = (profileId: string): Task[] => {
  const now = new Date()
  const todayStr = now.toISOString().split('T')[0]
  const tomorrow = new Date(now.getTime() + 86400000)
  const tomorrowStr = tomorrow.toISOString().split('T')[0]

  return [
    {
      id: 'task-demo-1',
      profileId,
      title: 'Finalize Q3 Product Roadmap',
      description: 'Align strategic milestones with engineering and design team capacity.',
      quadrant: 'q1',
      collectionId: 'col-strat',
      dueDate: `${todayStr}T23:59:59.999Z`,
      isCompleted: false,
      order: 0,
      priority: 'p0',
      tags: ['Strategy', 'Roadmap'],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: 'task-demo-2',
      profileId,
      title: 'Review API documentation updates',
      description: 'Audit REST endpoints and update OpenAPI specifications.',
      quadrant: 'q1',
      collectionId: 'col-eng',
      dueDate: `${tomorrowStr}T23:59:59.999Z`,
      isCompleted: false,
      order: 1,
      priority: 'p1',
      tags: ['Engineering', 'Docs'],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: 'task-demo-3',
      profileId,
      title: 'Draft user research interview script',
      description: 'Prepare open-ended questions for user experience discovery sessions.',
      quadrant: 'q2',
      collectionId: 'col-des',
      dueDate: null,
      isCompleted: false,
      order: 0,
      tags: ['Design', 'Research'],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: 'task-demo-4',
      profileId,
      title: 'Update dependency versions in package.json',
      description: 'Run dependency vulnerability scan and upgrade core packages.',
      quadrant: 'q3',
      collectionId: 'col-devops',
      dueDate: null,
      isCompleted: false,
      order: 0,
      tags: ['DevOps', 'Maintenance'],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: 'task-demo-5',
      profileId,
      title: 'Explore new animation libraries',
      description: 'Evaluate performance and bundle size impacts for micro-interactions.',
      quadrant: 'q4',
      collectionId: 'col-eng',
      dueDate: null,
      isCompleted: false,
      order: 0,
      tags: ['Research'],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
  ]
}

/**
 * Seeds realistic demonstration records across all 4 quadrants.
 */
export async function loadDemoWorkspace(profileId: string = 'default-work'): Promise<void> {
  const profileCount = await db.profiles.count()
  if (profileCount === 0) {
    await db.profiles.bulkPut(DEFAULT_PROFILES)
  }

  const collections = DEMO_COLLECTIONS(profileId)
  const tasks = DEMO_TASKS(profileId)

  await db.transaction('rw', [db.collections, db.tasks], async () => {
    await db.collections.bulkPut(collections)
    await db.tasks.bulkPut(tasks)
  })
}

/**
 * Initializes a clean-slate workspace with default collections but no tasks.
 */
export async function loadCleanSlateWorkspace(profileId: string = 'default-work'): Promise<void> {
  const profileCount = await db.profiles.count()
  if (profileCount === 0) {
    await db.profiles.bulkPut(DEFAULT_PROFILES)
  }

  const collections = DEMO_COLLECTIONS(profileId)

  await db.transaction('rw', [db.collections, db.tasks], async () => {
    await db.collections.bulkPut(collections)
  })
}
