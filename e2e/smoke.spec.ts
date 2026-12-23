import { expect, test } from '@playwright/test'

test('a new task survives a reload', async ({ page }) => {
  const pageErrors: Error[] = []
  page.on('pageerror', (error) => pageErrors.push(error))

  await page.goto('/')
  await page.getByRole('button', { name: /Load Demo Workspace/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Finalize Q3 Product Roadmap')).toBeVisible()

  await page.getByRole('button', { name: /Quick add task/ }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Task title')).toBeFocused()
  await dialog.getByLabel('Task title').fill('Written by the smoke test')
  await dialog.getByRole('button', { name: 'Create Task' }).click()
  await expect(dialog).toHaveCount(0)

  await page.reload()

  const doFirst = page.getByLabel(/^Do First quadrant/)
  await expect(doFirst.getByText('Written by the smoke test')).toBeVisible()
  expect(pageErrors).toEqual([])
})
