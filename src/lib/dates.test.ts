import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addDays,
  daysBetween,
  formatRelativeDate,
  isUrgentDate,
  matchesTimeframe,
  toLocalDate,
  today,
} from './dates'

afterEach(() => {
  vi.useRealTimers()
})

it('runs in the timezone its Vitest project asks for', () => {
  expect(process.env.TZ).toBeTruthy()
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(process.env.TZ)
})

describe('today', () => {
  // Before 08:00 in Kuala Lumpur and after 19:00 in New York, the UTC date is a different day.
  it.each([
    [0, 5],
    [7, 59],
    [12, 0],
    [19, 30],
    [23, 55],
  ])('is the local calendar day at %i:%i', (hour, minute) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24, hour, minute) })
    expect(today()).toBe('2026-12-24')
  })

  it('pads years, months and days', () => {
    expect(toLocalDate(new Date(2027, 0, 5))).toBe('2027-01-05')
  })
})

describe('calendar arithmetic', () => {
  it('crosses months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })

  it('counts every day of a year once, including the DST changes', () => {
    let date = '2026-01-01'
    for (let n = 1; n <= 365; n++) {
      const next = addDays(date, 1)
      expect(daysBetween(date, next)).toBe(1)
      expect(daysBetween('2026-01-01', next)).toBe(n)
      date = next
    }
    expect(date).toBe('2027-01-01')
  })
})

describe('formatRelativeDate', () => {
  it.each([
    ['2026-12-24', 'Today'],
    ['2026-12-25', 'Tomorrow'],
    ['2026-12-23', 'Yesterday'],
    ['2026-12-21', '3d ago'],
    ['2026-12-27', 'In 3 days'],
    ['2027-01-02', 'Next Week'],
    ['2026-12-01', 'Dec 1'],
    ['2027-03-01', 'Mar 1'],
  ])('%s reads as %s', (date, label) => {
    expect(formatRelativeDate(date, '2026-12-24')).toBe(label)
  })
})

it('treats today and earlier as urgent', () => {
  expect(isUrgentDate('2026-12-23', '2026-12-24')).toBe(true)
  expect(isUrgentDate('2026-12-24', '2026-12-24')).toBe(true)
  expect(isUrgentDate('2026-12-25', '2026-12-24')).toBe(false)
})

describe('matchesTimeframe', () => {
  const due = (dueDate?: string, isCompleted = false) => ({ dueDate, isCompleted })
  const thursday = '2026-12-24'

  it('shows everything for "all" and hides undated tasks otherwise', () => {
    expect(matchesTimeframe(due(), 'all', thursday)).toBe(true)
    expect(matchesTimeframe(due(), 'today', thursday)).toBe(false)
  })

  it('"today" includes overdue tasks', () => {
    expect(matchesTimeframe(due('2026-12-20'), 'today', thursday)).toBe(true)
    expect(matchesTimeframe(due('2026-12-24'), 'today', thursday)).toBe(true)
    expect(matchesTimeframe(due('2026-12-25'), 'today', thursday)).toBe(false)
  })

  it('"overdue" excludes today and completed tasks', () => {
    expect(matchesTimeframe(due('2026-12-23'), 'overdue', thursday)).toBe(true)
    expect(matchesTimeframe(due('2026-12-24'), 'overdue', thursday)).toBe(false)
    expect(matchesTimeframe(due('2026-12-23', true), 'overdue', thursday)).toBe(false)
  })

  it('"this_week" runs from Monday to Sunday, whichever day it is', () => {
    for (const now of ['2026-12-21', '2026-12-24', '2026-12-27']) {
      expect(matchesTimeframe(due('2026-12-20'), 'this_week', now)).toBe(false)
      expect(matchesTimeframe(due('2026-12-21'), 'this_week', now)).toBe(true)
      expect(matchesTimeframe(due('2026-12-27'), 'this_week', now)).toBe(true)
      expect(matchesTimeframe(due('2026-12-28'), 'this_week', now)).toBe(false)
    }
  })
})
