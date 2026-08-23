// src/utils/security.test.ts — Comprehensive security and input sanitization tests

import { describe, it, expect } from 'vitest'
import {
  isSafeUrl,
  sanitizeUrl,
  isValidIdentifier,
  MAX_IMPORT_FILE_SIZE_BYTES,
} from '@/lib/security'
import {
  TaskSchema,
  CollectionSchema,
  ProfileSchema,
  KansoBackupSchema,
} from '@/db/schema'
import { importFromJSONFile } from './exportImport'

describe('Security & Input Sanitization Suite', () => {
  describe('Safe URL Sanitizer', () => {
    it('allows valid https and http URLs', () => {
      expect(isSafeUrl('https://kanso.app')).toBe(true)
      expect(isSafeUrl('http://localhost:5173')).toBe(true)
      expect(isSafeUrl('https://github.com/user/project#section')).toBe(true)
      expect(sanitizeUrl('https://kanso.app')).toBe('https://kanso.app')
    })

    it('allows mailto links', () => {
      expect(isSafeUrl('mailto:support@kanso.app')).toBe(true)
      expect(sanitizeUrl('mailto:support@kanso.app')).toBe('mailto:support@kanso.app')
    })

    it('rejects and neutralizes javascript: XSS vectors', () => {
      expect(isSafeUrl('javascript:alert(1)')).toBe(false)
      expect(isSafeUrl('javascript:/*--></title></style></textarea></script>alert(1)')).toBe(false)
      expect(isSafeUrl('JAVASCRIPT:alert(document.domain)')).toBe(false)
      expect(isSafeUrl(' java\nscript:alert(1)')).toBe(false)
      expect(sanitizeUrl('javascript:alert(1)')).toBeNull()
    })

    it('rejects data: URI scheme exploits', () => {
      expect(isSafeUrl('data:text/html,<script>alert(1)</script>')).toBe(false)
      expect(isSafeUrl('DATA:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==')).toBe(false)
      expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBeNull()
    })

    it('rejects vbscript: and file: schemes', () => {
      expect(isSafeUrl('vbscript:msgbox("hello")')).toBe(false)
      expect(isSafeUrl('file:///etc/passwd')).toBe(false)
    })

    it('handles empty or malformed strings gracefully', () => {
      expect(isSafeUrl('')).toBe(false)
      expect(isSafeUrl('not a url')).toBe(false)
      expect(sanitizeUrl('')).toBeNull()
      expect(sanitizeUrl(null)).toBeNull()
      expect(sanitizeUrl(undefined)).toBeNull()
    })
  })

  describe('Identifier Validation', () => {
    it('accepts valid alphanumeric, UUID, and slug IDs', () => {
      expect(isValidIdentifier('10000000-0000-0000-0000-000000000001')).toBe(true)
      expect(isValidIdentifier('default-work')).toBe(true)
      expect(isValidIdentifier('my_collection_123')).toBe(true)
    })

    it('rejects malicious or invalid ID strings', () => {
      expect(isValidIdentifier('')).toBe(false)
      expect(isValidIdentifier('<script>alert(1)</script>')).toBe(false)
      expect(isValidIdentifier('../../etc/passwd')).toBe(false)
      expect(isValidIdentifier('id with spaces')).toBe(false)
      expect(isValidIdentifier('id" OR "1"="1')).toBe(false)
    })
  })

  describe('Strict Zod Schema Hardening', () => {
    const baseTask = {
      id: 'task-1',
      title: 'Valid Task Title',
      quadrant: 'q1' as const,
      isCompleted: false,
      order: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    it('rejects task titles exceeding 255 characters', () => {
      const longTitle = 'a'.repeat(256)
      const result = TaskSchema.safeParse({ ...baseTask, title: longTitle })
      expect(result.success).toBe(false)
    })

    it('accepts task titles within 255 characters', () => {
      const validTitle = 'a'.repeat(255)
      const result = TaskSchema.safeParse({ ...baseTask, title: validTitle })
      expect(result.success).toBe(true)
    })

    it('rejects task descriptions exceeding 5,000 characters', () => {
      const longDesc = 'a'.repeat(5001)
      const result = TaskSchema.safeParse({ ...baseTask, description: longDesc })
      expect(result.success).toBe(false)
    })

    it('accepts task descriptions up to 5,000 characters', () => {
      const validDesc = 'a'.repeat(5000)
      const result = TaskSchema.safeParse({ ...baseTask, description: validDesc })
      expect(result.success).toBe(true)
    })

    it('rejects collection names exceeding 50 characters', () => {
      const longName = 'a'.repeat(51)
      const result = CollectionSchema.safeParse({
        id: 'col-1',
        name: longName,
        slug: 'col-slug',
        createdAt: new Date().toISOString(),
      })
      expect(result.success).toBe(false)
    })

    it('rejects profile names exceeding 50 characters', () => {
      const longName = 'a'.repeat(51)
      const result = ProfileSchema.safeParse({
        id: 'profile-1',
        name: longName,
        createdAt: new Date().toISOString(),
      })
      expect(result.success).toBe(false)
    })

    it('strictly rejects unauthorized/unknown properties (Prototype Pollution / Field Injection)', () => {
      const maliciousPayload = {
        ...baseTask,
        __proto__: { injected: true },
        admin: true,
        injectedScript: '<script>alert(1)</script>',
      }
      const result = TaskSchema.safeParse(maliciousPayload)
      expect(result.success).toBe(false)
    })

    it('rejects full backup payloads containing prototype pollution keys in KansoBackupSchema', () => {
      const maliciousBackup = {
        version: 2,
        type: 'single_profile',
        exportedAt: new Date().toISOString(),
        profile: {
          id: 'default-work',
          name: 'Work',
          createdAt: new Date().toISOString(),
        },
        collections: [],
        tasks: [],
        __proto__: { isAdmin: true },
        evilKey: 'malicious',
      }
      const result = KansoBackupSchema.safeParse(maliciousBackup)
      expect(result.success).toBe(false)
    })

    it('rejects invalid ID format in task', () => {
      const result = TaskSchema.safeParse({
        ...baseTask,
        id: '<script>alert(1)</script>',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('Backup Import Security Limits', () => {
    it('rejects files larger than 10MB', async () => {
      const oversizedBlob = new Blob(['x'], { type: 'application/json' })
      Object.defineProperty(oversizedBlob, 'size', { value: MAX_IMPORT_FILE_SIZE_BYTES + 1 })

      const oversizedFile = new File([oversizedBlob], 'huge-backup.json', {
        type: 'application/json',
      })
      Object.defineProperty(oversizedFile, 'size', { value: MAX_IMPORT_FILE_SIZE_BYTES + 1 })

      const result = await importFromJSONFile(oversizedFile)
      expect(result.success).toBe(false)
      expect(result.error).toContain('exceeds the maximum allowed upload limit')
    })

    it('rejects non-JSON files or malformed JSON payloads', async () => {
      const corruptFile = new File(['{ invalid: json ::: '], 'corrupt.json', {
        type: 'application/json',
      })
      const result = await importFromJSONFile(corruptFile)
      expect(result.success).toBe(false)
      expect(result.error).toBe('File is not valid JSON.')
    })

    it('rejects unrecognized schemas with arbitrary structures', async () => {
      const arbitraryFile = new File(
        [JSON.stringify({ evilKey: 'evilValue', hacked: true })],
        'malicious.json',
        { type: 'application/json' }
      )
      const result = await importFromJSONFile(arbitraryFile)
      expect(result.success).toBe(false)
      expect(result.error).toContain('Invalid backup schema')
    })
  })
})
