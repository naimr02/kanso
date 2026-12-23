// Zod schemas and types for every stored record

import { z } from '@/lib/zod'

export const QuadrantSchema = z.enum(['q1', 'q2', 'q3', 'q4'])
export type Quadrant = z.infer<typeof QuadrantSchema>

export const QUADRANTS: readonly Quadrant[] = QuadrantSchema.options

export const IDSchema = z
  .string()
  .trim()
  .min(1, 'ID cannot be empty')
  .max(100, 'ID must be 100 characters or fewer')
  .regex(/^[a-zA-Z0-9_-]+$/, 'ID contains invalid characters')

export const TimestampSchema = z.iso.datetime()

const ColorSchema = z.string().trim().max(30)

export const ProfileSchema = z.strictObject({
  id: IDSchema,
  name: z
    .string()
    .trim()
    .min(1, 'Workspace name is required')
    .max(50, 'Workspace name must be 50 characters or fewer'),
  avatarInitials: z.string().trim().max(4).optional(),
  color: ColorSchema.optional(),
  createdAt: TimestampSchema,
})
export type Profile = z.infer<typeof ProfileSchema>

/** Stored without a leading `#`. */
export const CollectionNameSchema = z
  .string()
  .trim()
  .min(1, 'Collection name is required')
  .max(50, 'Collection name must be 50 characters or fewer')

export const CollectionSchema = z.strictObject({
  id: IDSchema,
  profileId: IDSchema,
  name: CollectionNameSchema,
  // Lower-casing can lengthen a name ("İ" becomes two characters), hence more than 50.
  slug: z.string().trim().min(1).max(100),
  color: ColorSchema.optional(),
  createdAt: TimestampSchema,
})
export type Collection = z.infer<typeof CollectionSchema>

/** The fields a user fills in, shared by stored tasks and Markdown import. */
export const taskContentShape = {
  title: z
    .string()
    .trim()
    .min(1, 'Task title is required')
    .max(255, 'Task title must be 255 characters or fewer'),
  description: z.string().max(5000, 'Description must be 5000 characters or fewer').optional(),
  quadrant: QuadrantSchema,
  /** A calendar day in the user's timezone, `YYYY-MM-DD`. */
  dueDate: z.iso.date('Due date must be a real date written as YYYY-MM-DD').optional(),
  isCompleted: z.boolean(),
  tags: z
    .array(z.string().trim().min(1, 'Tags cannot be empty').max(30, 'Tag must be 30 characters or fewer'))
    .max(10, 'Maximum 10 tags permitted')
    .optional(),
}

export const TaskSchema = z.strictObject({
  ...taskContentShape,
  id: IDSchema,
  profileId: IDSchema,
  collectionId: IDSchema.optional(),
  order: z.number().int().nonnegative(),
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
})
export type Task = z.infer<typeof TaskSchema>

/** A task that is not stored yet and names its collection instead of referencing one. */
export const TaskDraftSchema = z.strictObject({
  ...taskContentShape,
  collection: CollectionNameSchema.optional(),
})
export type TaskDraft = z.infer<typeof TaskDraftSchema>

export interface WorkspaceData {
  profiles: Profile[]
  collections: Collection[]
  tasks: Task[]
}

/** An error whose message is safe to show to the user as is. */
export class ValidationError extends Error {
  override name = 'ValidationError'
}

/** Validate before writing, with a readable message instead of Zod's JSON dump. */
export function parseOrThrow<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value)
  if (result.success) return result.data
  const messages = new Set(result.error.issues.map((issue) => issue.message))
  throw new ValidationError([...messages].join('. '))
}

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
