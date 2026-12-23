// Calendar dates without a time or timezone, stored as `YYYY-MM-DD`.
//
// A due date is a day on the user's calendar, not an instant. Never read or write
// one through `toISOString()` or `new Date('YYYY-MM-DD')`: both use UTC and shift
// the day for anyone not in it.

export type TimeframeFilter = 'all' | 'today' | 'this_week' | 'overdue'

const MS_PER_DAY = 86_400_000

/** The calendar day of an instant, in the device's timezone. */
export function toLocalDate(instant: Date): string {
  const year = String(instant.getFullYear()).padStart(4, '0')
  const month = String(instant.getMonth() + 1).padStart(2, '0')
  const day = String(instant.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function today(): string {
  return toLocalDate(new Date())
}

/** Milliseconds at UTC midnight. Only for calendar arithmetic, where DST must not interfere. */
function toUtcMs(date: string): number {
  return Date.parse(`${date}T00:00:00Z`)
}

export function addDays(date: string, days: number): string {
  return new Date(toUtcMs(date) + days * MS_PER_DAY).toISOString().slice(0, 10)
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return (toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY
}

export function formatRelativeDate(date: string, now: string = today()): string {
  const diff = daysBetween(now, date)

  if (diff === -1) return 'Yesterday'
  if (diff < 0 && diff > -7) return `${-diff}d ago`
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff > 0 && diff <= 6) return `In ${diff} days`
  if (diff > 0 && diff <= 13) return 'Next Week'
  return new Date(toUtcMs(date)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/** Due today or earlier. */
export function isUrgentDate(date: string, now: string = today()): boolean {
  return date <= now
}

export function matchesTimeframe(
  task: { dueDate?: string; isCompleted: boolean },
  timeframe: TimeframeFilter,
  now: string = today()
): boolean {
  if (timeframe === 'all') return true
  if (!task.dueDate) return false

  switch (timeframe) {
    case 'overdue':
      return !task.isCompleted && task.dueDate < now
    case 'today':
      return task.dueDate <= now
    case 'this_week': {
      const daysSinceMonday = (new Date(toUtcMs(now)).getUTCDay() + 6) % 7
      const monday = addDays(now, -daysSinceMonday)
      return task.dueDate >= monday && task.dueDate <= addDays(monday, 6)
    }
  }
}
