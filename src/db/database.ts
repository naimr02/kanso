// src/db/database.ts — Dexie database with KansoDatabase class, multi-profile support, and seed data

import Dexie, { type EntityTable } from 'dexie'
import { type Task, type Collection, type Profile } from './schema'

export const DEFAULT_PROFILES: Profile[] = [
  {
    id: 'default-work',
    name: 'Work',
    avatarInitials: 'W',
    color: '#38bdf8', // sky-400
    createdAt: new Date().toISOString(),
  },
  {
    id: 'default-personal',
    name: 'Personal',
    avatarInitials: 'P',
    color: '#ec4899', // pink-500
    createdAt: new Date().toISOString(),
  },
]

export class KansoDatabase extends Dexie {
  profiles!: EntityTable<Profile, 'id'>
  tasks!: EntityTable<Task, 'id'>
  collections!: EntityTable<Collection, 'id'>

  constructor() {
    super('KansoDB')

    this.version(1).stores({
      tasks: [
        'id',
        'quadrant',
        'collectionId',
        'dueDate',
        'isCompleted',
        'order',
        '[quadrant+collectionId]',
        '[quadrant+order]',
      ].join(', '),
      collections: 'id, &slug, name',
    })

    this.version(2).stores({
      profiles: 'id, name, createdAt',
      tasks: [
        'id',
        'profileId',
        'quadrant',
        'collectionId',
        'dueDate',
        'isCompleted',
        'order',
        '[profileId+quadrant]',
        '[profileId+collectionId]',
        '[quadrant+collectionId]',
        '[quadrant+order]',
      ].join(', '),
      collections: 'id, profileId, &slug, name',
    }).upgrade(async (trans) => {
      // Migrate existing records to default 'default-work' profile
      await trans.table('profiles').bulkPut(DEFAULT_PROFILES)
      await trans.table('tasks').toCollection().modify((task: Task) => {
        if (!task.profileId) task.profileId = 'default-work'
      })
      await trans.table('collections').toCollection().modify((col: Collection) => {
        if (!col.profileId) col.profileId = 'default-work'
      })
    })
  }
}

export const db = new KansoDatabase()

// ── Seed data (exported so exportImport.ts can use them for reset) ─────────
export const SEED_COLLECTIONS: Collection[] = [
  {
    id: '00000000-0000-0000-0000-000000000001',
    profileId: 'default-work',
    name: '#engineering',
    slug: 'engineering',
    color: '#f87171', // red-400
    createdAt: new Date().toISOString(),
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    profileId: 'default-work',
    name: '#design',
    slug: 'design',
    color: '#38bdf8', // sky-400
    createdAt: new Date().toISOString(),
  },
  {
    id: '00000000-0000-0000-0000-000000000003',
    profileId: 'default-personal',
    name: '#habits',
    slug: 'habits',
    color: '#34d399', // emerald-400
    createdAt: new Date().toISOString(),
  },
]

const _seedNow = new Date()
const _seedTomorrow = new Date(_seedNow.getTime() + 86400000)
const _seedIn3Days = new Date(_seedNow.getTime() + 3 * 86400000)
const _seedNextWeek = new Date(_seedNow.getTime() + 7 * 86400000)

export const SEED_TASKS: Task[] = [
  {
    id: '10000000-0000-0000-0000-000000000001',
    profileId: 'default-work',
    title: 'Finalize Q3 Product Roadmap',
    quadrant: 'q1',
    collectionId: '00000000-0000-0000-0000-000000000001',
    dueDate: _seedNow.toISOString(),
    isCompleted: false,
    order: 0,
    priority: 'p0',
    tags: ['Strategy'],
    createdAt: _seedNow.toISOString(),
    updatedAt: _seedNow.toISOString(),
  },
  {
    id: '10000000-0000-0000-0000-000000000002',
    profileId: 'default-work',
    title: 'Review API documentation updates',
    quadrant: 'q1',
    collectionId: '00000000-0000-0000-0000-000000000001',
    dueDate: _seedTomorrow.toISOString(),
    isCompleted: false,
    order: 1,
    tags: ['Engineering'],
    createdAt: _seedNow.toISOString(),
    updatedAt: _seedNow.toISOString(),
  },
  {
    id: '10000000-0000-0000-0000-000000000003',
    profileId: 'default-work',
    title: 'Draft user research interview script',
    quadrant: 'q2',
    collectionId: '00000000-0000-0000-0000-000000000002',
    dueDate: _seedIn3Days.toISOString(),
    isCompleted: false,
    order: 0,
    tags: ['Design'],
    createdAt: _seedNow.toISOString(),
    updatedAt: _seedNow.toISOString(),
  },
  {
    id: '10000000-0000-0000-0000-000000000004',
    profileId: 'default-work',
    title: 'Q4 Budget Planning Meeting',
    quadrant: 'q2',
    dueDate: _seedNextWeek.toISOString(),
    isCompleted: false,
    order: 1,
    tags: ['Finance'],
    createdAt: _seedNow.toISOString(),
    updatedAt: _seedNow.toISOString(),
  },
  {
    id: '10000000-0000-0000-0000-000000000005',
    profileId: 'default-work',
    title: 'Update dependency versions in package.json',
    quadrant: 'q3',
    collectionId: '00000000-0000-0000-0000-000000000001',
    dueDate: _seedTomorrow.toISOString(),
    isCompleted: false,
    order: 0,
    tags: ['DevOps'],
    createdAt: _seedNow.toISOString(),
    updatedAt: _seedNow.toISOString(),
  },
  {
    id: '10000000-0000-0000-0000-000000000006',
    profileId: 'default-work',
    title: 'Explore new animation libraries',
    quadrant: 'q4',
    isCompleted: false,
    order: 0,
    tags: ['Research'],
    createdAt: _seedNow.toISOString(),
    updatedAt: _seedNow.toISOString(),
  },
  {
    id: '10000000-0000-0000-0000-000000000007',
    profileId: 'default-work',
    title: 'Clean up old branching strategy docs',
    quadrant: 'q4',
    collectionId: '00000000-0000-0000-0000-000000000001',
    isCompleted: false,
    order: 1,
    createdAt: _seedNow.toISOString(),
    updatedAt: _seedNow.toISOString(),
  },
  // Personal profile seed tasks
  {
    id: '20000000-0000-0000-0000-000000000001',
    profileId: 'default-personal',
    title: 'Schedule annual health checkup',
    quadrant: 'q1',
    dueDate: _seedTomorrow.toISOString(),
    isCompleted: false,
    order: 0,
    tags: ['Health'],
    createdAt: _seedNow.toISOString(),
    updatedAt: _seedNow.toISOString(),
  },
  {
    id: '20000000-0000-0000-0000-000000000002',
    profileId: 'default-personal',
    title: 'Morning 5km run & hydration',
    quadrant: 'q2',
    collectionId: '00000000-0000-0000-0000-000000000003',
    isCompleted: false,
    order: 0,
    tags: ['Fitness'],
    createdAt: _seedNow.toISOString(),
    updatedAt: _seedNow.toISOString(),
  },
]

export async function seedDatabaseIfEmpty(): Promise<void> {
  const profileCount = await db.profiles.count()
  if (profileCount === 0) {
    await db.profiles.bulkPut(DEFAULT_PROFILES)
  }
}
