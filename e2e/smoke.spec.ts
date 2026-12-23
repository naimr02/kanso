import { expect, test } from '@playwright/test'
import { quadrant } from './app'

test('a new task survives a reload', async ({ page }) => {
  const pageErrors: Error[] = []
  page.on('pageerror', (error) => pageErrors.push(error))

  await page.goto('/')
  await page.getByRole('button', { name: 'Load Demo Workspace' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Finalize Q3 Product Roadmap')).toBeVisible()

  await page.getByRole('button', { name: 'Quick add' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Task title')).toBeFocused()
  await dialog.getByLabel('Task title').fill('Written by the smoke test')
  await dialog.getByRole('button', { name: 'Create task' }).click()
  await expect(dialog).toHaveCount(0)

  await page.reload()

  await expect(quadrant(page, 'Do First').getByText('Written by the smoke test')).toBeVisible()
  expect(pageErrors).toEqual([])
})
