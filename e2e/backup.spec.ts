// Taking data out of Kanso and bringing it back, through real files

import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { addTask, card, expectMatrix, openEmptyApp, titleButton } from './app'

const settings = (page: Page) => page.getByRole('dialog', { name: 'Settings' })
const preview = (page: Page) => page.getByRole('group', { name: 'Import preview' })

const openDataTab = (page: Page) => page.getByRole('button', { name: 'Export', exact: true }).click()

async function closeSettings(page: Page) {
  await settings(page).getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

/** Export from the open Data & Backup tab, and return the path of the file. */
async function exportFile(page: Page, button: string): Promise<string> {
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: button }).click()
  return (await downloading).path()
}

type ImportFile = string | { name: string; mimeType: string; buffer: Buffer }

const chooseFile = (page: Page, label: 'JSON backup file' | 'Markdown file', file: ImportFile) =>
  page.getByLabel(label).setInputFiles(file)

const textFile = (name: string, text: string) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) })

async function confirmImport(page: Page, button: string, message: string) {
  await preview(page).getByRole('button', { name: button }).click()
  await expect(settings(page).getByRole('status')).toContainText(message)
  await closeSettings(page)
}

async function switchWorkspace(page: Page, from: string, to: string) {
  await page.getByRole('button', { name: `Workspace: ${from}` }).click()
  await page.getByRole('menuitemradio', { name: to }).click()
  await expect(page.getByRole('button', { name: `Workspace: ${to}` })).toBeVisible()
}

/** A task that uses every field. */
async function addDetailedTask(page: Page) {
  await page.getByRole('button', { name: 'Add collection' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Collection name').fill('Strategy')
  await dialog.getByLabel('Collection name').press('Enter')
  await expect(dialog).toHaveCount(0)

  await page.getByRole('button', { name: 'Add task to Schedule', exact: true }).click()
  await dialog.getByLabel('Task title').fill('Plan the year')
  await dialog.getByLabel('Collection').selectOption('Strategy')
  await dialog.getByLabel('Due date', { exact: true }).fill('2027-01-15')
  await dialog.getByLabel('Notes').fill('First line\n\n## Not a heading')
  await dialog.getByLabel('Add tag').fill('Q1')
  await dialog.getByRole('button', { name: 'Create task' }).click()
  await expect(dialog).toHaveCount(0)
}

async function expectDetailedTask(page: Page) {
  await titleButton(page, 'Plan the year').click()
  const dialog = page.getByRole('dialog', { name: 'Edit task' })
  await expect(dialog.getByRole('radio', { name: 'Schedule' })).toBeChecked()
  await expect(dialog.getByLabel('Collection').locator('option:checked')).toHaveText('Strategy')
  await expect(dialog.getByLabel('Due date', { exact: true })).toHaveValue('2027-01-15')
  await expect(dialog.getByLabel('Notes')).toHaveValue('First line\n\n## Not a heading')
  await expect(dialog.getByRole('list', { name: 'Tags' }).getByRole('listitem')).toHaveText(['Q1'])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('a full backup moves everything to another browser', async ({ page, browser }) => {
  await openEmptyApp(page)
  await addDetailedTask(page)
  await addTask(page, 'First')
  await addTask(page, 'Second')
  await page.getByRole('checkbox', { name: 'Complete First' }).click()
  await expect(page.getByRole('checkbox', { name: 'Complete First' })).toBeChecked()
  await switchWorkspace(page, 'Work', 'Personal')
  await addTask(page, 'Water the plants', 'Delegate')
  await openDataTab(page)
  const backup = await exportFile(page, 'Full backup (JSON)')

  const otherBrowser = await browser.newContext()
  const other = await otherBrowser.newPage()
  await openEmptyApp(other)
  await openDataTab(other)
  await chooseFile(other, 'JSON backup file', backup)
  await expect(preview(other)).toContainText('Restore 2 workspaces, 1 collection and 4 tasks?')
  await confirmImport(other, 'Replace everything', 'Restored 2 workspaces')

  await other.reload()
  await expectMatrix(other, { 'Do First': ['First', 'Second'], Schedule: ['Plan the year'] })
  await expect(other.getByRole('checkbox', { name: 'Complete First' })).toBeChecked()
  await expect(other.getByRole('checkbox', { name: 'Complete Second' })).not.toBeChecked()
  await expectDetailedTask(other)
  await switchWorkspace(other, 'Work', 'Personal')
  await expectMatrix(other, { Delegate: ['Water the plants'] })
  await otherBrowser.close()
})

test('a workspace backup replaces that workspace and no other', async ({ page }) => {
  await openEmptyApp(page)
  await addTask(page, 'Backed up')
  await openDataTab(page)
  const backup = await exportFile(page, 'Workspace backup (JSON)')
  await closeSettings(page)
  await addTask(page, 'Added later')
  await switchWorkspace(page, 'Work', 'Personal')
  await addTask(page, 'Mine')

  await openDataTab(page)
  await chooseFile(page, 'JSON backup file', backup)
  await expect(preview(page)).toContainText('This replaces your workspace "Work"')
  await expect(preview(page)).toContainText('2 tasks will be deleted. Other workspaces are not affected.')
  await confirmImport(page, 'Replace workspace', 'Imported workspace "Work"')
  await expectMatrix(page, { 'Do First': ['Mine'] })
  await switchWorkspace(page, 'Personal', 'Work')
  await expectMatrix(page, { 'Do First': ['Backed up'] })
})

test('a backup from before version 1.0 can be restored', async ({ page }) => {
  const createdAt = '2026-08-01T08:00:00.000Z'
  const v2 = {
    version: 2,
    type: 'full_workspace',
    exportedAt: createdAt,
    profiles: [{ id: 'default-work', name: 'Work', createdAt }],
    collections: [{ id: 'c1', profileId: 'default-work', name: '#strategy', slug: 'strategy', createdAt }],
    tasks: [
      {
        id: 't1',
        profileId: 'default-work',
        title: 'From the old version',
        quadrant: 'q4',
        collectionId: 'c1',
        dueDate: '2027-01-15T23:59:59.999Z',
        isCompleted: false,
        order: 7,
        priority: 'p1',
        createdAt,
        updatedAt: createdAt,
      },
    ],
  }
  await openEmptyApp(page)
  await openDataTab(page)
  await chooseFile(page, 'JSON backup file', textFile('old.json', JSON.stringify(v2)))
  await expect(preview(page)).toContainText('Restore 1 workspace, 1 collection and 1 task?')
  await confirmImport(page, 'Replace everything', 'Restored 1 workspace')

  await expectMatrix(page, { Backlog: ['From the old version'] })
  await expect(page.getByRole('button', { name: 'Edit strategy', exact: true })).toBeAttached()
  await titleButton(page, 'From the old version').click()
  await expect(page.getByLabel('Due date', { exact: true })).toHaveValue('2027-01-15')
})

test('a Markdown export can be added to another workspace', async ({ page }) => {
  await openEmptyApp(page)
  await addDetailedTask(page)
  await openDataTab(page)
  const checklist = await exportFile(page, 'Workspace checklist (Markdown)')
  await closeSettings(page)
  await switchWorkspace(page, 'Work', 'Personal')
  await addTask(page, 'Already here', 'Schedule')

  await openDataTab(page)
  await chooseFile(page, 'Markdown file', checklist)
  await expect(preview(page)).toContainText('Add 1 task to "Personal"?')
  await expect(preview(page)).toContainText('Creates 1 collection: Strategy.')
  await confirmImport(page, 'Add tasks', 'Added 1 task')
  await expectMatrix(page, { Schedule: ['Already here', 'Plan the year'] })
  await expectDetailedTask(page)
})

test('the example in docs/markdown-format.md can be imported', async ({ page }) => {
  const docs = await readFile('docs/markdown-format.md', 'utf8')
  const example = /```markdown\n([^]*?)```/.exec(docs)![1]
  await openEmptyApp(page)
  await openDataTab(page)
  await chooseFile(page, 'Markdown file', textFile('example.md', example))
  await confirmImport(page, 'Add tasks', 'Added 3 tasks')
  await expectMatrix(page, {
    'Do First': ['Finalize the roadmap', 'Book the meeting room'],
    Backlog: ['Sort old notes'],
  })
  await expect(page.getByRole('checkbox', { name: 'Complete Book the meeting room' })).toBeChecked()
  await expect(card(page, 'Finalize the roadmap').getByRole('listitem')).toHaveText(['Planning', 'Q3, Q4'])
})

test('a file that cannot be read is refused with the reason, and changes nothing', async ({ page }) => {
  await openEmptyApp(page)
  await addTask(page, 'Still here')
  await openDataTab(page)
  const error = settings(page).getByRole('alert')

  await chooseFile(page, 'Markdown file', textFile('notes.md', '## Do First\n- [ ] Fine\nJust a sentence\n'))
  await expect(error).toContainText('Line 3: Not recognised')
  await chooseFile(page, 'JSON backup file', textFile('future.json', '{"version":99}'))
  await expect(error).toContainText('made by a newer version of Kanso')
  await chooseFile(page, 'JSON backup file', textFile('large.json', ' '.repeat(11 * 1024 * 1024)))
  await expect(error).toContainText('This file is 11.0 MB. The limit is 10 MB.')
  await expect(preview(page)).toHaveCount(0)

  await closeSettings(page)
  await expectMatrix(page, { 'Do First': ['Still here'] })
})

test('reset asks first, then brings back the sample tasks', async ({ page }) => {
  await openEmptyApp(page)
  await addTask(page, 'Mine')
  await openDataTab(page)
  await page.getByRole('button', { name: 'Reset Kanso…' }).click()
  await settings(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(card(page, 'Mine')).toBeAttached()

  await page.getByRole('button', { name: 'Reset Kanso…' }).click()
  await page.getByRole('button', { name: 'Delete everything and reset' }).click()
  await expect(settings(page).getByRole('status')).toContainText('Kanso was reset')
  await closeSettings(page)
  await expect(card(page, 'Mine')).toHaveCount(0)
  await expect(card(page, 'Finalize Q3 Product Roadmap')).toBeVisible()
})
