// src/db/schemas/backup.schema.ts — Zod validation schemas for multi-profile backup and data portability

import { z } from 'zod'

export const QuadrantSchema = z.enum(['q1', 'q2', 'q3', 'q4'])
export type Quadrant = z.infer<typeof QuadrantSchema>

/**
 * Validates alphanumeric, UUID, and slug format identifiers (max 100 chars).
 */
export const IDSchema = z
  .string()
  .trim()
  .min(1, 'ID cannot be empty')
  .max(100, 'ID must be 100 characters or fewer')
  .regex(/^[a-zA-Z0-9_-]+$/, 'ID contains invalid characters')

export const ProfileSchema = z
  .object({
    id: IDSchema,
    name: z
      .string()
      .trim()
      .min(1, 'Profile name is required')
      .max(50, 'Profile name must be 50 characters or fewer'),
    avatarInitials: z.string().trim().max(4).optional(),
    color: z.string().trim().max(30).optional(),
    createdAt: z.string().datetime(),
  })
  .strict()

export type Profile = z.infer<typeof ProfileSchema>

export const CollectionSchema = z
  .object({
    id: IDSchema,
    profileId: IDSchema.optional(),
    name: z
      .string()
      .trim()
      .min(1, 'Collection name is required')
      .max(50, 'Collection name must be 50 characters or fewer'),
    slug: z.string().trim().min(1).max(50),
    color: z.string().trim().max(30).optional(),
    createdAt: z.string().datetime(),
  })
  .strict()

export type Collection = z.infer<typeof CollectionSchema>

export const TaskSchema = z
  .object({
    id: IDSchema,
    profileId: IDSchema.optional(),
    title: z
      .string()
      .trim()
      .min(1, 'Task title is required')
      .max(255, 'Task title must be 255 characters or fewer'),
    description: z
      .string()
      .max(5000, 'Description must be 5000 characters or fewer')
      .optional(),
    quadrant: QuadrantSchema,
    collectionId: IDSchema.nullable().optional(),
    dueDate: z.string().nullable().optional(),
    isCompleted: z.boolean(),
    order: z.number().int().nonnegative(),
    priority: z.enum(['p0', 'p1', 'p2']).optional(),
    tags: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(30, 'Tag must be 30 characters or fewer')
      )
      .max(10, 'Maximum 10 tags permitted')
      .optional(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict()

export type Task = z.infer<typeof TaskSchema>

// ── Single Profile Backup Format ───────────────────────────────────────────
export const SingleProfileBackupSchema = z
  .object({
    version: z.literal(2),
    type: z.literal('single_profile'),
    exportedAt: z.string().datetime(),
    profile: ProfileSchema,
    collections: z.array(CollectionSchema),
    tasks: z.array(TaskSchema),
  })
  .strict()

export type SingleProfileBackup = z.infer<typeof SingleProfileBackupSchema>

// ── Full Workspace Backup Format (All Profiles) ────────────────────────────
export const FullWorkspaceBackupSchema = z
  .object({
    version: z.literal(2),
    type: z.literal('full_workspace'),
    exportedAt: z.string().datetime(),
    profiles: z.array(ProfileSchema),
    collections: z.array(CollectionSchema),
    tasks: z.array(TaskSchema),
  })
  .strict()

export type FullWorkspaceBackup = z.infer<typeof FullWorkspaceBackupSchema>

// ── Legacy V1 Backup Schema (for backward compatibility) ───────────────────
export const LegacyV1BackupSchema = z
  .object({
    version: z.literal(1),
    exportedAt: z.string().datetime(),
    profiles: z.array(ProfileSchema).optional(),
    collections: z.array(CollectionSchema),
    tasks: z.array(TaskSchema),
  })
  .strict()

export type LegacyV1Backup = z.infer<typeof LegacyV1BackupSchema>

// ── Discriminated Union for V2 Backups ─────────────────────────────────────
export const KansoBackupSchema = z.discriminatedUnion('type', [
  SingleProfileBackupSchema,
  FullWorkspaceBackupSchema,
])

export type KansoBackup = z.infer<typeof KansoBackupSchema>

