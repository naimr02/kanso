// The JSON backup format. v3 is written; v1, v2 and v3 are read.

import { z } from '@/lib/zod'
import {
  CollectionSchema,
  IDSchema,
  ProfileSchema,
  QuadrantSchema,
  taskContentShape,
  TaskSchema,
  TimestampSchema,
} from '@/db/schema'

export const BACKUP_VERSION = 3

/** Two records with one ID would silently overwrite each other on import. */
const uniqueIds = <T extends { id: string }>(schema: z.ZodType<T>) =>
  z.array(schema).refine((records) => new Set(records.map((r) => r.id)).size === records.length, {
    error: 'Contains two records with the same ID',
  })

// ── v3 ─────────────────────────────────────────────────────────────────────

const v3Shape = {
  version: z.literal(BACKUP_VERSION),
  exportedAt: TimestampSchema,
  collections: uniqueIds(CollectionSchema),
  tasks: uniqueIds(TaskSchema),
}

const BackupV3Schema = z.discriminatedUnion('type', [
  z.strictObject({ ...v3Shape, type: z.literal('single_profile'), profile: ProfileSchema }),
  z.strictObject({
    ...v3Shape,
    type: z.literal('full_workspace'),
    profiles: uniqueIds(ProfileSchema).min(1, 'A full backup needs at least one workspace'),
  }),
])
export type BackupV3 = z.infer<typeof BackupV3Schema>

// ── v1 and v2 ──────────────────────────────────────────────────────────────

const LegacyCollectionSchema = z.strictObject({
  ...CollectionSchema.shape,
  profileId: IDSchema.optional(),
  // 50 characters plus the `#` that v2 stored in front.
  name: z.string().trim().min(1).max(51),
})

const LegacyTaskSchema = z.strictObject({
  ...taskContentShape,
  id: IDSchema,
  profileId: IDSchema.optional(),
  quadrant: QuadrantSchema,
  collectionId: IDSchema.nullable().optional(),
  // Old versions accepted any text here. Unreadable dates are reported, not rejected.
  dueDate: z.string().nullable().optional(),
  order: TaskSchema.shape.order,
  priority: z.enum(['p0', 'p1', 'p2']).optional(),
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
})

const legacyShape = {
  exportedAt: TimestampSchema,
  collections: uniqueIds(LegacyCollectionSchema),
  tasks: uniqueIds(LegacyTaskSchema),
}

const BackupV2Schema = z.discriminatedUnion('type', [
  z.strictObject({
    ...legacyShape,
    version: z.literal(2),
    type: z.literal('single_profile'),
    profile: ProfileSchema,
  }),
  z.strictObject({
    ...legacyShape,
    version: z.literal(2),
    type: z.literal('full_workspace'),
    profiles: uniqueIds(ProfileSchema),
  }),
])

const BackupV1Schema = z.strictObject({
  ...legacyShape,
  version: z.literal(1),
  profiles: uniqueIds(ProfileSchema).optional(),
})

export const BackupSchema = z.discriminatedUnion('version', [
  BackupV1Schema,
  BackupV2Schema,
  BackupV3Schema,
])
export { BackupV3Schema }
