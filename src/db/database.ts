// The IndexedDB database. Only repositories and read hooks use it directly.

import Dexie, { type EntityTable } from 'dexie'
import { DEFAULT_PROFILES, defineVersions } from './migrations'
import { type Collection, type Profile, type Task } from './schema'

export class KansoDatabase extends Dexie {
  profiles!: EntityTable<Profile, 'id'>
  tasks!: EntityTable<Task, 'id'>
  collections!: EntityTable<Collection, 'id'>

  constructor() {
    super('KansoDB')
    defineVersions(this)
    // Runs once, when the database is first created; never on an upgrade.
    this.on('populate', (tx) => tx.table('profiles').bulkAdd(DEFAULT_PROFILES))
  }
}

export const db = new KansoDatabase()

/**
 * Every task of a workspace. Do not write `where('profileId')` instead: Dexie may
 * answer that from `[profileId+collectionId]`, and IndexedDB leaves tasks without a
 * collection out of that index.
 */
export function tasksOfWorkspace(profileId: string) {
  return db.tasks
    .where('[profileId+quadrant+order]')
    .between([profileId], [profileId, Dexie.maxKey])
}
