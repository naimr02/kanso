// The life of a task, with the keyboard only

import { expect, test, type Locator, type Page } from '@playwright/test'
import { addTask, card, expectMatrix, openEmptyApp, titleButton } from './app'

/** Reach a control the way a keyboard user does, so an unreachable one fails. */
async function tabTo(page: Page, target: Locator, key: 'Tab' | 'Shift+Tab' = 'Tab') {
  for (let presses = 0; presses < 60; presses++) {
    if (await target.evaluate((element) => element === document.activeElement)) return
    await page.keyboard.press(key)
  }
  await expect(target).toBeFocused()
}

const checkbox = (page: Page, title: string) =>
  page.getByRole('checkbox', { name: `Complete ${title}`, exact: true })
const options = (page: Page, title: string) =>
  page.getByRole('button', { name: `Options for ${title}`, exact: true })

test('create, open, edit, complete, delete and undo', async ({ page }) => {
  await openEmptyApp(page)
  const dialog = page.getByRole('dialog')

  await page.keyboard.press('c')
  await expect(dialog.getByLabel('Task title')).toBeFocused()
  await page.keyboard.type('Water plants')
  await page.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expectMatrix(page, { 'Do First': ['Water plants'] })

  await tabTo(page, titleButton(page, 'Water plants'))
  await page.keyboard.press('Enter')
  await expect(dialog.getByLabel('Task title')).toBeFocused()
  await page.keyboard.press('End')
  await page.keyboard.type(' twice')
  await tabTo(page, dialog.getByRole('radio', { name: 'Do First' }))
  await page.keyboard.press('ArrowRight')
  await tabTo(page, dialog.getByLabel('Notes'))
  await page.keyboard.type('The fern too')
  await page.keyboard.press('Control+Enter')
  await expect(dialog).toHaveCount(0)
  await expectMatrix(page, { Schedule: ['Water plants twice'] })
  // The card is a new element in another quadrant, and still has focus.
  await expect(titleButton(page, 'Water plants twice')).toBeFocused()

  await tabTo(page, checkbox(page, 'Water plants twice'), 'Shift+Tab')
  await page.keyboard.press('Space')
  await expect(checkbox(page, 'Water plants twice')).toBeChecked()

  await tabTo(page, options(page, 'Water plants twice'))
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('menuitem', { name: 'Delete' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expectMatrix(page, {})
  await expect(page.getByRole('button', { name: 'Add task to Schedule' })).toBeFocused()

  await expect(page.getByRole('status').filter({ hasText: 'Deleted “Water plants twice”' })).toBeVisible()
  await tabTo(page, page.getByRole('button', { name: 'Undo' }))
  await page.keyboard.press('Enter')
  await expect(titleButton(page, 'Water plants twice')).toBeFocused()
  await expect(checkbox(page, 'Water plants twice')).toBeChecked()

  await page.reload()
  await expectMatrix(page, { Schedule: ['Water plants twice'] })
  await titleButton(page, 'Water plants twice').click()
  await expect(dialog.getByLabel('Notes')).toHaveValue('The fern too')
})

test('undo puts a task back where it was', async ({ page }) => {
  await openEmptyApp(page)
  for (const title of ['A', 'B', 'C']) await addTask(page, title)
  await options(page, 'B').click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expectMatrix(page, { 'Do First': ['A', 'C'] })
  await expect(titleButton(page, 'C')).toBeFocused()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expectMatrix(page, { 'Do First': ['A', 'B', 'C'] })
})

test('the menu moves a task to the end of another quadrant', async ({ page }) => {
  await openEmptyApp(page)
  await addTask(page, 'A')
  await addTask(page, 'X', 'Delegate')
  await options(page, 'A').focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('d')
  await expect(page.getByRole('menuitem', { name: 'Delegate' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expectMatrix(page, { Delegate: ['X', 'A'] })
  await expect(titleButton(page, 'A')).toBeFocused()
  await expect(page.getByText("Moved 'A' to Delegate, position 2 of 2.")).toBeAttached()
})

test('a form starts fresh each time and keeps its input on an error', async ({ page }) => {
  await openEmptyApp(page)
  const title = page.getByLabel('Task title')

  await page.keyboard.press('c')
  await title.fill('Abandoned')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('c')
  await expect(title).toHaveValue('')

  await page.getByLabel('Notes').fill('Kept')
  await page.getByRole('button', { name: 'Create task' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Task title is required.' })).toBeVisible()
  await expect(title).toBeFocused()
  await expect(page.getByLabel('Notes')).toHaveValue('Kept')
  await title.fill('A')
  await title.press('Enter')

  await addTask(page, 'B')
  for (const name of ['A', 'B']) {
    await titleButton(page, name).click()
    await expect(title).toHaveValue(name)
    await page.keyboard.press('Escape')
  }
})

test('shortcuts never replace an open dialog', async ({ page }) => {
  await openEmptyApp(page)
  await page.keyboard.press('c')
  await page.getByLabel('Task title').fill('Half-written')
  await page.keyboard.press('Control+k')
  await page.getByRole('radio', { name: 'Schedule' }).press('c')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(page.getByLabel('Task title')).toHaveValue('Half-written')
})

test('on a phone, tasks can be added, filtered and opened', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openEmptyApp(page)
  await page.getByRole('button', { name: 'Quick add' }).click()
  await page.getByLabel('Task title').fill('No date')
  await page.getByRole('button', { name: 'Create task' }).click()
  await expect(card(page, 'No date')).toBeVisible()

  await page.getByRole('button', { name: 'Timeframe: Any time' }).click()
  await page.getByRole('menuitemradio', { name: 'Today' }).click()
  await expectMatrix(page, {})
  await page.getByRole('button', { name: 'Timeframe: Today' }).click()
  await page.getByRole('menuitemradio', { name: 'Any time' }).click()
  await expectMatrix(page, { 'Do First': ['No date'] })

  // Quadrants grow with their content: nothing is cut off, only the page scrolls.
  for (let i = 0; i < 8; i++) await addTask(page, `Task ${i}`)
  const box = await page
    .getByRole('region', { name: /^Do First:/ })
    .evaluate((section) => section.scrollHeight - section.clientHeight)
  expect(box).toBeLessThanOrEqual(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
