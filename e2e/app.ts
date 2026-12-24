// What the specs share: how to reach and drive the app

import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

export async function openEmptyApp(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start Empty Matrix' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

export async function addTask(page: Page, title: string, quadrant = 'Do First') {
  await page.getByRole('button', { name: `Add task to ${quadrant}`, exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Task title').fill(title)
  await dialog.getByRole('button', { name: 'Create task' }).click()
  await expect(dialog).toHaveCount(0)
}

export const quadrant = (page: Page, label: string) =>
  page.getByRole('region', { name: new RegExp(`^${label}:`) })

export const card = (page: Page, title: string) =>
  page.locator('[data-task-id]').filter({ has: page.getByRole('button', { name: title, exact: true }) })

export const handle = (page: Page, title: string) =>
  page.getByRole('button', { name: `Reorder ${title}`, exact: true })

export const titleButton = (page: Page, title: string) =>
  page.getByRole('button', { name: title, exact: true })

/** Check the titles in each quadrant, top to bottom. Quadrants left out must be empty. */
export async function expectMatrix(page: Page, expected: Record<string, string[]>) {
  for (const label of ['Do First', 'Schedule', 'Delegate', 'Backlog']) {
    await expect(quadrant(page, label).getByRole('heading', { level: 3 })).toHaveText(expected[label] ?? [])
  }
}

/** Automated accessibility check of what is on screen. */
export async function expectNoViolations(page: Page) {
  // A half-transparent dialog would be measured with the wrong colours.
  // Not `animation.finished`, which fails when a transition is cut short by another.
  await page.waitForFunction(() => document.getAnimations().every(({ playState }) => playState !== 'running'))
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }))).toEqual([])
}
