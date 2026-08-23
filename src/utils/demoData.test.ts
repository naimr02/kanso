// src/utils/demoData.test.ts — Unit tests for demo data generator and workspace initializers

import { describe, it, expect, beforeEach } from 'vitest'
import {
  DEMO_COLLECTIONS,
  DEMO_TASKS,
} from './demoData'
import { TaskSchema, CollectionSchema } from '@/db/schema'
import {
  isOnboardingCompleted,
  markOnboardingCompleted,
  ONBOARDING_STORAGE_KEY,
} from '@/components/onboarding/OnboardingModal'

const mockStorage = new Map<string, string>()
const localStorageMock = {
  getItem: (key: string) => mockStorage.get(key) ?? null,
  setItem: (key: string, value: string) => mockStorage.set(key, value),
  removeItem: (key: string) => mockStorage.delete(key),
  clear: () => mockStorage.clear(),
}

describe('Demo Data Engine & Onboarding Helper', () => {
  beforeEach(() => {
    mockStorage.clear()
    if (typeof globalThis.window === 'undefined') {
      ;(globalThis as unknown as { window: unknown }).window = { localStorage: localStorageMock }
    } else {
      Object.defineProperty(globalThis.window, 'localStorage', {
        value: localStorageMock,
        writable: true,
      })
    }
  })

  describe('Demo Data Definitions', () => {
    it('produces valid Collections conforming to strict schema', () => {
      const collections = DEMO_COLLECTIONS('default-work')
      expect(collections.length).toBeGreaterThanOrEqual(4)

      for (const col of collections) {
        const result = CollectionSchema.safeParse(col)
        expect(result.success).toBe(true)
        expect(col.profileId).toBe('default-work')
      }
    })

    it('produces valid Tasks conforming to strict schema with all 4 quadrants represented', () => {
      const tasks = DEMO_TASKS('default-work')
      expect(tasks.length).toBeGreaterThanOrEqual(5)

      const quadrants = new Set(tasks.map((t) => t.quadrant))
      expect(quadrants.has('q1')).toBe(true)
      expect(quadrants.has('q2')).toBe(true)
      expect(quadrants.has('q3')).toBe(true)
      expect(quadrants.has('q4')).toBe(true)

      for (const task of tasks) {
        const result = TaskSchema.safeParse(task)
        expect(result.success).toBe(true)
        expect(task.profileId).toBe('default-work')
        expect(task.title.length).toBeLessThanOrEqual(255)
      }
    })
  })

  describe('Onboarding State Persistence', () => {
    it('detects when onboarding has not been completed', () => {
      expect(isOnboardingCompleted()).toBe(false)
    })

    it('records completion in localStorage', () => {
      markOnboardingCompleted()
      expect(localStorageMock.getItem(ONBOARDING_STORAGE_KEY)).toBe('true')
      expect(isOnboardingCompleted()).toBe(true)
    })
  })
})
