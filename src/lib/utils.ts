// src/lib/utils.ts — Shared utility functions

/**
 * Join class names, filtering falsy values.
 */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
}

/** `plural(1, 'task')` is "1 task"; `plural(3, 'task')` is "3 tasks". */
export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
