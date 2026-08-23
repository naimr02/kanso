// src/db/schema.ts — Zod schemas and constants for data validation

export {
  QuadrantSchema,
  type Quadrant,
  ProfileSchema,
  type Profile,
  TaskSchema,
  type Task,
  CollectionSchema,
  type Collection,
  SingleProfileBackupSchema,
  type SingleProfileBackup,
  FullWorkspaceBackupSchema,
  type FullWorkspaceBackup,
  LegacyV1BackupSchema,
  type LegacyV1Backup,
  KansoBackupSchema,
  type KansoBackup,
} from './schemas/backup.schema'

export const QUADRANT_META = {
  q1: {
    label: 'Do First',
    subtitle: 'Urgent & Important',
    accent: '#f43f5e',   // rose-500
    accentLight: 'rgba(244, 63, 94, 0.15)',
    border: 'rgba(244, 63, 94, 0.35)',
    shadow: 'rgba(244, 63, 94, 0.05)',
    iconName: 'Flame',
  },
  q2: {
    label: 'Schedule',
    subtitle: 'Not Urgent & Important',
    accent: '#38bdf8',   // sky-400
    accentLight: 'rgba(56, 189, 248, 0.15)',
    border: 'rgba(56, 189, 248, 0.35)',
    shadow: 'rgba(56, 189, 248, 0.05)',
    iconName: 'CalendarDays',
  },
  q3: {
    label: 'Delegate',
    subtitle: 'Urgent & Not Important',
    accent: '#f59e0b',   // amber-400
    accentLight: 'rgba(245, 158, 11, 0.15)',
    border: 'rgba(245, 158, 11, 0.35)',
    shadow: 'rgba(245, 158, 11, 0.05)',
    iconName: 'Users',
  },
  q4: {
    label: 'Backlog',
    subtitle: 'Not Urgent & Not Important',
    accent: '#71717a',   // zinc-500
    accentLight: 'rgba(113, 113, 122, 0.15)',
    border: 'rgba(113, 113, 122, 0.3)',
    shadow: 'rgba(113, 113, 122, 0.05)',
    iconName: 'Inbox',
  },
} as const
