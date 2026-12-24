// The one sample dataset, used by onboarding and by "Reset"

import { addDays, today } from '@/lib/dates'
import { db } from './database'
import { DEFAULT_PROFILES } from './migrations'
import { addDrafts } from './repositories/tasks'
import { replaceAllWorkspaces } from './repositories/profiles'
import { type TaskDraft } from './schema'

function sampleDrafts(): TaskDraft[] {
  return [
    {
      title: 'Finalize Q3 Product Roadmap',
      description: 'Align strategic milestones with engineering and design team capacity.',
      quadrant: 'q1',
      collection: 'Strategy',
      dueDate: today(),
      isCompleted: false,
      tags: ['Strategy', 'Roadmap'],
    },
    {
      title: 'Review API documentation updates',
      description: 'Audit REST endpoints and update OpenAPI specifications.',
      quadrant: 'q1',
      collection: 'Engineering',
      dueDate: addDays(today(), 1),
      isCompleted: false,
      tags: ['Engineering', 'Docs'],
    },
    {
      title: 'Draft user research interview script',
      description: 'Prepare open-ended questions for user experience discovery sessions.',
      quadrant: 'q2',
      collection: 'Design',
      isCompleted: false,
      tags: ['Design', 'Research'],
    },
    {
      title: 'Update dependency versions in package.json',
      description: 'Run dependency vulnerability scan and upgrade core packages.',
      quadrant: 'q3',
      collection: 'DevOps',
      isCompleted: false,
      tags: ['DevOps', 'Maintenance'],
    },
    {
      title: 'Explore new animation libraries',
      description: 'Evaluate performance and bundle size impacts for micro-interactions.',
      quadrant: 'q4',
      collection: 'Engineering',
      isCompleted: false,
      tags: ['Research'],
    },
  ]
}

/** Add the sample tasks to a workspace, next to whatever it already holds. */
export async function addSampleTasks(profileId: string): Promise<void> {
  await addDrafts(profileId, sampleDrafts())
}

/** Delete everything and start again with the default workspaces and sample tasks. */
export function resetToSampleData(): Promise<void> {
  return db.transaction('rw', [db.profiles, db.collections, db.tasks], async () => {
    await replaceAllWorkspaces({ profiles: DEFAULT_PROFILES, collections: [], tasks: [] })
    await addSampleTasks(DEFAULT_PROFILES[0].id)
  })
}
