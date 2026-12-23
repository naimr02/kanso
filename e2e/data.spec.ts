// Data loss and wrong-data bugs that only show up in the running app

import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

async function openEmptyApp(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /Start Empty Matrix/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

async function addTask(page: Page, title: string, quadrant = 'Do First') {
  await page.getByRole('button', { name: `Add task to ${quadrant}`, exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Task title').fill(title)
  await dialog.getByRole('button', { name: 'Create Task' }).click()
  await expect(dialog).toHaveCount(0)
}

async function addCollection(page: Page, name: string) {
  await page.getByRole('button', { name: 'Add collection' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Collection name').fill(name)
  await dialog.getByLabel('Collection name').press('Enter')
  await expect(dialog).toHaveCount(0)
}

const openWorkspaces = (page: Page) => page.getByRole('button', { name: /^Current Workspace/ }).click()

async function switchWorkspace(page: Page, name: string) {
  await openWorkspaces(page)
  await page.getByRole('menuitem', { name }).click()
  await expect(page.getByRole('button', { name: `Current Workspace: ${name}` })).toBeVisible()
}

const card = (page: Page, title: string) => page.getByRole('article', { name: `Task: ${title}` })
const quadrant = (page: Page, label: string) => page.getByLabel(new RegExp(`^${label} quadrant`))

test('deleting a workspace asks first and says what is lost', async ({ page }) => {
  await openEmptyApp(page)
  await addTask(page, 'Precious')

  await openWorkspaces(page)
  await page.getByRole('menuitem', { name: 'Work' }).hover()
  await page.getByRole('button', { name: 'Delete Work' }).click()
  const confirm = page.getByRole('alertdialog')
  await expect(confirm).toContainText('Delete Work with its 1 task and 0 collections?')
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(card(page, 'Precious')).toBeVisible()

  await page.getByRole('button', { name: 'Delete Work' }).click()
  await confirm.getByRole('button', { name: 'Delete workspace' }).click()
  await expect(page.getByRole('button', { name: 'Current Workspace: Personal' })).toBeVisible()
  await expect(card(page, 'Precious')).toHaveCount(0)
})

test('a new workspace becomes active and stays active after a reload', async ({ page }) => {
  await openEmptyApp(page)
  await openWorkspaces(page)
  await page.getByRole('button', { name: 'New', exact: true }).click()
  await page.getByPlaceholder(/Side Project/).first().fill('Zen garden')
  await page.getByPlaceholder(/Side Project/).first().press('Enter')
  const trigger = page.getByRole('button', { name: 'Current Workspace: Zen garden' })
  await expect(trigger).toBeVisible()
  await addTask(page, 'Rake the gravel')
  await page.reload()
  await expect(trigger).toBeVisible()
  await expect(card(page, 'Rake the gravel')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('workspaces do not leak into each other', async ({ page }) => {
  await openEmptyApp(page)
  await addCollection(page, 'Engineering')
  await addTask(page, 'Secret work task')

  await switchWorkspace(page, 'Personal')
  await expect(card(page, 'Secret work task')).toHaveCount(0)
  await page.keyboard.press('Control+k')
  await page.getByPlaceholder(/^Search tasks/).fill('Secret')
  await expect(page.getByText('No results found')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.keyboard.press('c')
  await expect(page.getByLabel('Select collection').getByRole('option')).toHaveText([
    'No Collection (Inbox)',
  ])
  await page.keyboard.press('Escape')
  await addCollection(page, 'Engineering')
  await expect(page.getByRole('button', { name: 'Edit Engineering' })).toBeAttached()
})

test('typing in the task form survives a change made in another tab', async ({ page, context }) => {
  await openEmptyApp(page)
  await page.keyboard.press('c')
  await page.getByLabel('Task title').fill('Half-written thought')

  const otherTab = await context.newPage()
  await otherTab.goto('/')
  await addCollection(otherTab, 'Fresh')
  await expect(page.getByLabel('Select collection').getByRole('option', { name: 'Fresh' })).toBeAttached()
  await expect(page.getByLabel('Task title')).toHaveValue('Half-written thought')
})

test('dragging keeps both quadrants in the order shown', async ({ page }) => {
  await openEmptyApp(page)
  for (const title of ['A', 'B', 'C']) await addTask(page, title)
  for (const title of ['X', 'Y']) await addTask(page, title, 'Schedule')

  const drag = async (title: string, onto: string) => {
    await card(page, title).hover()
    const from = (await card(page, title).getByLabel('Drag to reorder').boundingBox())!
    const to = (await card(page, onto).boundingBox())!
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(to.x + 10, to.y + to.height / 2, { steps: 15 })
    await page.mouse.up()
  }
  const doFirst = quadrant(page, 'Do First').getByRole('heading', { level: 3 })
  const schedule = quadrant(page, 'Schedule').getByRole('heading', { level: 3 })

  await drag('A', 'C')
  await expect(doFirst).toHaveText(['B', 'C', 'A'])
  await drag('B', 'X')
  await expect(doFirst).toHaveText(['C', 'A'])
  await expect(schedule).toHaveText(['B', 'X', 'Y'])
  await page.reload()
  await expect(doFirst).toHaveText(['C', 'A'])
  await expect(schedule).toHaveText(['B', 'X', 'Y'])
})

test.describe('due dates', () => {
  for (const [timezoneId, now] of [
    ['America/New_York', '2026-12-24T21:00:00-05:00'],
    ['Asia/Kuala_Lumpur', '2026-12-24T07:00:00+08:00'],
  ]) {
    test.describe(timezoneId, () => {
      test.use({ timezoneId })

      test('"Today" is the local day and does not move when saved', async ({ page }) => {
        await page.clock.setFixedTime(now)
        await openEmptyApp(page)
        await page.keyboard.press('c')
        const dialog = page.getByRole('dialog')
        await dialog.getByLabel('Task title').fill('Call home')
        await dialog.getByRole('button', { name: 'Today' }).click()
        await dialog.getByRole('button', { name: 'Create Task' }).click()

        for (let save = 0; save < 3; save++) {
          await expect(card(page, 'Call home')).toContainText('Today')
          await card(page, 'Call home').getByRole('heading').click()
          await expect(dialog.getByLabel('Custom due date')).toHaveValue('2026-12-24')
          await dialog.getByRole('button', { name: 'Save Task' }).click()
          await expect(dialog).toHaveCount(0)
        }
      })
    })
  }
})

test('backups: a 50-character name exports, and importing previews before it replaces', async ({ page }) => {
  await openEmptyApp(page)
  await addCollection(page, 'n'.repeat(50))
  await addTask(page, 'In the backup')

  await page.getByRole('button', { name: 'Export data' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Full Backup \(JSON\)/ }).click()
  const backup = await (await download).path()
  expect(JSON.parse(await readFile(backup, 'utf8'))).toMatchObject({ version: 3, type: 'full_workspace' })
  await page.getByRole('button', { name: 'Done' }).click()
  await addTask(page, 'Added later')

  await page.getByRole('button', { name: 'Export data' }).click()
  const preview = page.getByRole('group', { name: 'Import preview' })
  await page.getByLabel('JSON backup file').setInputFiles(backup)
  await expect(preview).toContainText('Restore 2 workspaces, 1 collection and 1 task?')
  await expect(preview).toContainText('2 workspaces, 1 collection and 2 tasks will be deleted')
  await preview.getByRole('button', { name: 'Cancel' }).click()
  await expect(preview).toHaveCount(0)
  await expect(card(page, 'Added later')).toBeAttached()

  await page.getByLabel('JSON backup file').setInputFiles(backup)
  await preview.getByRole('button', { name: 'Replace everything' }).click()
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('Restored 2 workspaces')
  await expect(card(page, 'Added later')).toHaveCount(0)
  await expect(card(page, 'In the backup')).toBeAttached()

  await page.getByLabel('JSON backup file').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":3}'),
  })
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('This backup is damaged')
  await expect(card(page, 'In the backup')).toBeAttached()
})

test('Markdown import only adds, after a preview', async ({ page }) => {
  // The page's security policy blocks eval, which Zod must not attempt.
  const violations: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text())
  })

  await openEmptyApp(page)
  await addTask(page, 'Already here')
  await page.getByRole('button', { name: 'Export data' }).click()
  await page.getByLabel('Markdown file').setInputFiles({
    name: 'tasks.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('## Schedule\n\n- [x] From a file\n  - Collection: Design\n  > Notes\n'),
  })
  const preview = page.getByRole('group', { name: 'Import preview' })
  await expect(preview).toContainText('Add 1 task to "Work"?')
  await expect(preview).toContainText('Creates 1 collection: Design.')
  await preview.getByRole('button', { name: 'Add tasks' }).click()
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('Added 1 task')
  await expect(quadrant(page, 'Schedule').getByText('From a file')).toBeAttached()
  await expect(card(page, 'Already here')).toBeAttached()
  expect(violations).toEqual([])
})
