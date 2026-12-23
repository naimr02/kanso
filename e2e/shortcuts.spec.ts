// Keyboard shortcuts, their help, and the command palette

import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { addTask, card, expectMatrix, openEmptyApp, titleButton } from './app'

const paletteInput = (page: Page) => page.getByRole('combobox', { name: 'Command palette' })

async function search(page: Page, text: string) {
  await page.keyboard.press('Control+k')
  await paletteInput(page).fill(text)
}

test('1 to 4 create a task in that quadrant', async ({ page }) => {
  await openEmptyApp(page)
  const quadrants = ['Do First', 'Schedule', 'Delegate', 'Backlog']
  for (const [index, label] of quadrants.entries()) {
    await page.keyboard.press(String(index + 1))
    await expect(page.getByRole('radio', { name: label })).toBeChecked()
    // The digit itself is not typed into the form.
    await expect(page.getByLabel('Task title')).toHaveValue('')
    await page.keyboard.type(`In ${label}`)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await expectMatrix(page, Object.fromEntries(quadrants.map((label) => [label, [`In ${label}`]])))
})

test('[ toggles the sidebar', async ({ page }) => {
  await openEmptyApp(page)
  const toggle = page.getByRole('button', { name: 'Sidebar' })
  const before = await toggle.getAttribute('aria-expanded')
  await page.keyboard.press('[')
  await expect(toggle).toHaveAttribute('aria-expanded', before === 'true' ? 'false' : 'true')
  await page.keyboard.press('[')
  await expect(toggle).toHaveAttribute('aria-expanded', before!)
})

test('? shows every shortcut, also from the palette and in the preferences', async ({ page }) => {
  await openEmptyApp(page)
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  const keys = ['C', '1', '2', '3', '4', 'Ctrl K or ⌘ K', '[', '?']

  await page.keyboard.press('?')
  for (const key of keys) await expect(help.getByRole('term').getByText(key, { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(help).toHaveCount(0)

  await page.keyboard.press('Control+k')
  await page.getByRole('option', { name: 'Keyboard shortcuts…' }).click()
  await expect(help).toBeVisible()
  await page.keyboard.press('Escape')

  await page.keyboard.press('Control+k')
  await page.getByRole('option', { name: 'Preferences…' }).click()
  const preferences = page.getByRole('tabpanel', { name: 'Preferences' })
  for (const key of keys) await expect(preferences.getByRole('term').getByText(key, { exact: true })).toBeAttached()
})

test('single keys do nothing while typing or in a dialog, and work after ticking a task', async ({ page }) => {
  await openEmptyApp(page)
  await page.keyboard.press('Control+k')
  await page.keyboard.type('c1[?')
  await expect(paletteInput(page)).toHaveValue('c1[?')
  await page.keyboard.press('Escape')

  await page.keyboard.press('?')
  await page.keyboard.press('c')
  await page.keyboard.press('2')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
  await page.keyboard.press('Escape')

  await addTask(page, 'A')
  await page.getByRole('checkbox', { name: 'Complete A' }).click()
  await page.keyboard.press('c')
  await expect(page.getByRole('dialog', { name: 'New task' })).toBeVisible()
})

test('Ctrl K opens the palette and closes it again', async ({ page }) => {
  await openEmptyApp(page)
  await page.keyboard.press('Control+k')
  await expect(paletteInput(page)).toBeFocused()
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('choosing a task in the palette opens it', async ({ page }) => {
  await openEmptyApp(page)
  await addTask(page, 'Write report')
  await addTask(page, 'Write letter', 'Schedule')
  const dialog = page.getByRole('dialog', { name: 'Edit task' })
  const title = page.getByLabel('Task title')

  // With the keyboard: the second of two results.
  await search(page, 'write')
  await expect(page.getByRole('option')).toHaveText([/Write report/, /Write letter/])
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(title).toBeFocused()
  await expect(title).toHaveValue('Write letter')
  await title.fill('Write long letter')
  await page.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expectMatrix(page, { 'Do First': ['Write report'], Schedule: ['Write long letter'] })

  // With the mouse.
  await search(page, 'report')
  await page.getByRole('option', { name: /Write report/ }).click()
  await expect(title).toHaveValue('Write report')
})

test('closing a task opened from the palette returns focus to where it was', async ({ page }) => {
  await openEmptyApp(page)
  await addTask(page, 'A')
  await addTask(page, 'B')
  await titleButton(page, 'B').focus()
  await search(page, 'a')
  // One letter is not enough to search.
  await expect(page.getByText('No results found')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(titleButton(page, 'B')).toBeFocused()

  await page.getByRole('button', { name: 'Options for A' }).click()
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  await page.getByLabel('Task title').fill('Alpha')
  await page.keyboard.press('Enter')
  await expect(card(page, 'Alpha')).toBeVisible()

  await titleButton(page, 'B').focus()
  await search(page, 'alpha')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Task title')).toHaveValue('Alpha')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(titleButton(page, 'B')).toBeFocused()
})

test('the export commands save a file', async ({ page }) => {
  await openEmptyApp(page)
  await addTask(page, 'Keep me')
  for (const [command, filename] of [
    ['Export this workspace as JSON', /^kanso-work-backup-.*\.json$/],
    ['Export this workspace as Markdown', /^kanso-work-tasks-.*\.md$/],
  ] as const) {
    await page.keyboard.press('Control+k')
    const downloading = page.waitForEvent('download')
    await page.getByRole('option', { name: command }).click()
    const download = await downloading
    expect(download.suggestedFilename()).toMatch(filename)
    expect(await readFile(await download.path(), 'utf8')).toContain('Keep me')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})
