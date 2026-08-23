// src/db/index.ts — Public barrel export for the data layer
export { db, seedDatabaseIfEmpty, type KansoDatabase, DEFAULT_PROFILES, SEED_COLLECTIONS, SEED_TASKS } from './database'
export type {
  Task,
  Collection,
  Quadrant,
  Profile,
  SingleProfileBackup,
  FullWorkspaceBackup,
  LegacyV1Backup,
  KansoBackup,
} from './schema'
export {
  TaskSchema,
  CollectionSchema,
  ProfileSchema,
  SingleProfileBackupSchema,
  FullWorkspaceBackupSchema,
  LegacyV1BackupSchema,
  KansoBackupSchema,
  QuadrantSchema,
  QUADRANT_META,
} from './schema'
