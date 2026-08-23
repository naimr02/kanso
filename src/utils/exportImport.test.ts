// src/utils/exportImport.test.ts — Unit tests for multi-profile Zod import/export schema validator

import { describe, it, expect } from 'vitest'
import {
  KansoBackupSchema,
  SingleProfileBackupSchema,
  FullWorkspaceBackupSchema,
  LegacyV1BackupSchema,
  TaskSchema,
  CollectionSchema,
  ProfileSchema,
} from '@/db/schema'

describe('Multi-Profile Backup Schema Validation', () => {
  const validProfile = {
    id: 'default-work',
    name: 'Work',
    avatarInitials: 'W',
    color: '#38bdf8',
    createdAt: new Date().toISOString(),
  }

  const validCollection = {
    id: '00000000-0000-0000-0000-000000000001',
    profileId: 'default-work',
    name: '#engineering',
    slug: 'engineering',
    color: '#f87171',
    createdAt: new Date().toISOString(),
  }

  const validTask = {
    id: '10000000-0000-0000-0000-000000000001',
    profileId: 'default-work',
    title: 'Implement Settings Modal',
    description: 'Build complete settings with tabs and storage reporting',
    quadrant: 'q1' as const,
    collectionId: '00000000-0000-0000-0000-000000000001',
    dueDate: new Date().toISOString(),
    isCompleted: false,
    order: 0,
    priority: 'p0' as const,
    tags: ['Frontend', 'Vite'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  const validSingleBackup = {
    version: 2,
    type: 'single_profile' as const,
    exportedAt: new Date().toISOString(),
    profile: validProfile,
    tasks: [validTask],
    collections: [validCollection],
  }

  const validFullBackup = {
    version: 2,
    type: 'full_workspace' as const,
    exportedAt: new Date().toISOString(),
    profiles: [validProfile],
    tasks: [validTask],
    collections: [validCollection],
  }

  describe('SingleProfileBackupSchema', () => {
    it('validates a well-formed single profile backup payload', () => {
      const result = SingleProfileBackupSchema.safeParse(validSingleBackup)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.version).toBe(2)
        expect(result.data.type).toBe('single_profile')
        expect(result.data.profile.name).toBe('Work')
        expect(result.data.tasks).toHaveLength(1)
        expect(result.data.collections).toHaveLength(1)
      }
    })

    it('rejects single profile payload if profile field is missing', () => {
      const { profile, ...withoutProfile } = validSingleBackup
      const result = SingleProfileBackupSchema.safeParse(withoutProfile)
      expect(result.success).toBe(false)
    })
  })

  describe('FullWorkspaceBackupSchema', () => {
    it('validates a well-formed full workspace backup payload', () => {
      const result = FullWorkspaceBackupSchema.safeParse(validFullBackup)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.version).toBe(2)
        expect(result.data.type).toBe('full_workspace')
        expect(result.data.profiles).toHaveLength(1)
        expect(result.data.tasks).toHaveLength(1)
        expect(result.data.collections).toHaveLength(1)
      }
    })

    it('rejects full workspace payload if profiles is not an array', () => {
      const invalid = { ...validFullBackup, profiles: validProfile }
      const result = FullWorkspaceBackupSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })
  })

  describe('KansoBackupSchema (Discriminated Union)', () => {
    it('correctly discriminates and validates single_profile type', () => {
      const result = KansoBackupSchema.safeParse(validSingleBackup)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.type).toBe('single_profile')
      }
    })

    it('correctly discriminates and validates full_workspace type', () => {
      const result = KansoBackupSchema.safeParse(validFullBackup)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.type).toBe('full_workspace')
      }
    })

    it('rejects payload with invalid type discriminator', () => {
      const invalid = { ...validFullBackup, type: 'unknown_type' }
      const result = KansoBackupSchema.safeParse(invalid)
      expect(result.success).toBe(false)
    })

    it('rejects payload if task has an invalid quadrant', () => {
      const invalidTask = { ...validTask, quadrant: 'q5' }
      const payload = { ...validFullBackup, tasks: [invalidTask] }
      const result = KansoBackupSchema.safeParse(payload)
      expect(result.success).toBe(false)
    })

    it('rejects payload if task title is empty', () => {
      const invalidTask = { ...validTask, title: '' }
      const payload = { ...validFullBackup, tasks: [invalidTask] }
      const result = KansoBackupSchema.safeParse(payload)
      expect(result.success).toBe(false)
    })
  })

  describe('LegacyV1BackupSchema', () => {
    it('validates legacy version 1 backup schema', () => {
      const legacyBackup = {
        version: 1,
        exportedAt: new Date().toISOString(),
        tasks: [validTask],
        collections: [validCollection],
      }
      const result = LegacyV1BackupSchema.safeParse(legacyBackup)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.version).toBe(1)
        expect(result.data.tasks).toHaveLength(1)
      }
    })
  })

  describe('Entity Schemas', () => {
    it('validates single TaskSchema correctly', () => {
      const taskResult = TaskSchema.safeParse(validTask)
      expect(taskResult.success).toBe(true)

      const invalidTask = { ...validTask, id: '' }
      expect(TaskSchema.safeParse(invalidTask).success).toBe(false)
    })

    it('validates single CollectionSchema correctly', () => {
      const colResult = CollectionSchema.safeParse(validCollection)
      expect(colResult.success).toBe(true)

      const invalidCol = { ...validCollection, name: '' }
      expect(CollectionSchema.safeParse(invalidCol).success).toBe(false)
    })

    it('validates single ProfileSchema correctly', () => {
      const profileResult = ProfileSchema.safeParse(validProfile)
      expect(profileResult.success).toBe(true)

      const invalidProfile = { ...validProfile, name: '' }
      expect(ProfileSchema.safeParse(invalidProfile).success).toBe(false)
    })
  })
})
