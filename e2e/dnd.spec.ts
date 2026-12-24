// Moving tasks by keyboard, mouse and touch

import { expect, test, type Page } from '@playwright/test'
import { addTask, card, expectMatrix, handle, openEmptyApp, quadrant } from './app'

const announcement = (page: Page, text: string) =>
  expect(page.locator('[aria-live="assertive"]').filter({ hasText: text })).toBeAttached()

async function openMatrix(page: Page, tasks: Record<string, string[]>) {
  await openEmptyApp(page)
  for (const [label, titles] of Object.entries(tasks)) {
    for (const title of titles) await addTask(page, title, label)
  }
}

async function pickUp(page: Page, title: string, place: string) {
  await handle(page, title).focus()
  await page.keyboard.press('Space')
  await announcement(page, `Picked up '${title}' from ${place}.`)
}

async function press(page: Page, key: string, title: string, place: string) {
  await page.keyboard.press(key)
  await announcement(page, `'${title}' is now in ${place}. Not dropped yet.`)
}

async function center(page: Page, title: string) {
  const box = (await handle(page, title).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function grab(page: Page, title: string) {
  await handle(page, title).scrollIntoViewIfNeeded()
  const { x, y } = await center(page, title)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 8, y + 8, { steps: 3 })
  await announcement(page, `Picked up '${title}'`)
}

test.describe('keyboard', () => {
  test('reorders within a quadrant', async ({ page }) => {
    await openMatrix(page, { 'Do First': ['A', 'B', 'C'] })
    await pickUp(page, 'A', 'Do First, position 1 of 3')
    await press(page, 'ArrowDown', 'A', 'Do First, position 2 of 3')
    await press(page, 'ArrowDown', 'A', 'Do First, position 3 of 3')
    await page.keyboard.press('Space')
    await announcement(page, "Moved 'A' to Do First, position 3 of 3.")
    await expect(handle(page, 'A')).toBeFocused()
    await expectMatrix(page, { 'Do First': ['B', 'C', 'A'] })
    await page.reload()
    await expectMatrix(page, { 'Do First': ['B', 'C', 'A'] })
  })

  test('moves between quadrants, keeping focus', async ({ page }) => {
    await openMatrix(page, { 'Do First': ['A', 'B'], Schedule: ['X', 'Y'] })
    await pickUp(page, 'B', 'Do First, position 2 of 2')
    await press(page, 'ArrowRight', 'B', 'Schedule, position 2 of 3')
    await expect(handle(page, 'B')).toBeFocused()
    await press(page, 'ArrowUp', 'B', 'Schedule, position 1 of 3')
    await page.keyboard.press('Enter')
    await announcement(page, "Moved 'B' to Schedule, position 1 of 3.")
    await expect(handle(page, 'B')).toBeFocused()
    await page.reload()
    await expectMatrix(page, { 'Do First': ['A'], Schedule: ['B', 'X', 'Y'] })
  })

  test('visits empty quadrants, in every direction', async ({ page }) => {
    // Backlog has a task, which a search for the nearest card would jump to.
    await openMatrix(page, { 'Do First': ['A'], Backlog: ['Z'] })
    await pickUp(page, 'A', 'Do First, position 1 of 1')
    await press(page, 'ArrowRight', 'A', 'Schedule, position 1 of 1')
    await press(page, 'ArrowLeft', 'A', 'Do First, position 1 of 1')
    await press(page, 'ArrowDown', 'A', 'Delegate, position 1 of 1')
    await press(page, 'ArrowUp', 'A', 'Do First, position 1 of 1')
    await page.keyboard.press('ArrowUp')
    await announcement(page, "'A' cannot move further. It is in Do First, position 1 of 1.")
    await press(page, 'ArrowDown', 'A', 'Delegate, position 1 of 1')
    await page.keyboard.press('Space')
    await announcement(page, "Moved 'A' to Delegate, position 1 of 1.")
    await page.reload()
    await expectMatrix(page, { Delegate: ['A'], Backlog: ['Z'] })
  })

  test('Escape puts the task back', async ({ page }) => {
    await openMatrix(page, { 'Do First': ['A', 'B', 'C'], Schedule: ['X'] })
    await pickUp(page, 'B', 'Do First, position 2 of 3')
    await press(page, 'ArrowDown', 'B', 'Do First, position 3 of 3')
    await press(page, 'ArrowRight', 'B', 'Schedule, position 2 of 2')
    await expectMatrix(page, { 'Do First': ['A', 'C'], Schedule: ['X', 'B'] })
    await page.keyboard.press('Escape')
    await announcement(page, "Move cancelled. 'B' is back in Do First, position 2 of 3.")
    await expectMatrix(page, { 'Do First': ['A', 'B', 'C'], Schedule: ['X'] })
    await expect(handle(page, 'B')).toBeFocused()
    await page.reload()
    await expectMatrix(page, { 'Do First': ['A', 'B', 'C'], Schedule: ['X'] })
  })

  test('the dragged copy follows the task into another quadrant', async ({ page }) => {
    await openMatrix(page, { 'Do First': ['A'] })
    await pickUp(page, 'A', 'Do First, position 1 of 1')
    await press(page, 'ArrowRight', 'A', 'Schedule, position 1 of 1')
    const area = (await quadrant(page, 'Schedule').boundingBox())!
    await expect
      .poll(async () => {
        const copy = await page.locator('[data-dnd-overlay] h3').boundingBox()
        return copy !== null && copy.x > area.x && copy.x < area.x + area.width
      })
      .toBe(true)
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-dnd-overlay] h3')).toHaveCount(0)
  })

  test('shortcuts wait until the task is dropped', async ({ page }) => {
    await openMatrix(page, { 'Do First': ['A'] })
    await pickUp(page, 'A', 'Do First, position 1 of 1')
    await page.keyboard.press('c')
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.keyboard.press('Space')
    await announcement(page, "Dropped 'A' where it was, in Do First, position 1 of 1.")
    await page.keyboard.press('c')
    await expect(page.getByRole('dialog')).toBeVisible()
  })
})

for (const width of [1400, 390]) {
  test.describe(`mouse at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('drops between two cards, not at the end', async ({ page }) => {
      await openMatrix(page, { 'Do First': ['A'], Schedule: ['X', 'Y', 'Z'] })
      await grab(page, 'A')
      // The middle of the quadrant, in the gap between two cards.
      const moveBelow = async (title: string) => {
        const box = (await card(page, title).boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height + 3, { steps: 12 })
      }
      await moveBelow('X')
      await announcement(page, "'A' is now in Schedule")
      // Where quadrants are stacked, the one that lost the task has shrunk by now.
      await moveBelow('X')
      await announcement(page, "'A' is now in Schedule, position 2 of 4.")
      await page.mouse.up()
      await expectMatrix(page, { Schedule: ['X', 'A', 'Y', 'Z'] })
      await page.reload()
      await expectMatrix(page, { Schedule: ['X', 'A', 'Y', 'Z'] })
    })

    test('drops in an empty quadrant, and Escape cancels', async ({ page }) => {
      await openMatrix(page, { 'Do First': ['A', 'B'] })
      for (const cancel of [true, false]) {
        await grab(page, 'A')
        const area = (await quadrant(page, 'Schedule').boundingBox())!
        await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2, { steps: 12 })
        await announcement(page, "'A' is now in Schedule, position 1 of 1.")
        if (cancel) {
          await page.keyboard.press('Escape')
          await announcement(page, "Move cancelled. 'A' is back in Do First, position 1 of 2.")
          await expectMatrix(page, { 'Do First': ['A', 'B'] })
        }
        await page.mouse.up()
      }
      await announcement(page, "Moved 'A' to Schedule, position 1 of 1.")
      await page.reload()
      await expectMatrix(page, { 'Do First': ['B'], Schedule: ['A'] })
    })
  })

  test.describe(`touch at ${width} px`, () => {
    test.use({ viewport: { width, height: 900 }, hasTouch: true })

    test('a long press drags, a swipe does not', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Touches are sent through the Chrome DevTools Protocol')
      await openMatrix(page, { 'Do First': ['A', 'B'] })
      const touch = await page.context().newCDPSession(page)
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] })
      const slide = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
        for (let step = 1; step <= 12; step++) {
          const part = step / 12
          await send('touchMove', { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part })
        }
      }
      const area = (await quadrant(page, 'Schedule').boundingBox())!
      const target = { x: area.x + area.width / 2, y: area.y + area.height / 2 }
      const start = await center(page, 'A')

      await send('touchStart', start)
      await slide(start, target)
      await send('touchEnd')
      await expect(page.locator('[aria-live="assertive"]')).toBeEmpty()

      await page.locator('main').evaluate((main) => main.scrollTo(0, 0))
      await send('touchStart', start)
      await announcement(page, "Picked up 'A' from Do First, position 1 of 2.")
      await slide(start, target)
      await announcement(page, "'A' is now in Schedule, position 1 of 1.")
      await send('touchEnd')
      await announcement(page, "Moved 'A' to Schedule, position 1 of 1.")
      await page.reload()
      await expectMatrix(page, { 'Do First': ['B'], Schedule: ['A'] })
    })
  })
}

test('with completed tasks at the bottom, open tasks are moved among themselves', async ({ page }) => {
  await openMatrix(page, { 'Do First': ['A', 'B', 'C'] })
  await page.getByRole('checkbox', { name: 'Complete A' }).click()
  await page.keyboard.press('Control+k')
  await page.getByRole('option', { name: /^Preferences/ }).click()
  await page.getByRole('radio', { name: 'Move to bottom' }).check()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expectMatrix(page, { 'Do First': ['B', 'C', 'A'] })

  await pickUp(page, 'B', 'Do First, position 1 of 2')
  await press(page, 'ArrowDown', 'B', 'Do First, position 2 of 2')
  await page.keyboard.press('Space')
  await announcement(page, "Moved 'B' to Do First, position 2 of 2.")
  await expectMatrix(page, { 'Do First': ['C', 'B', 'A'] })
  await page.reload()
  await expectMatrix(page, { 'Do First': ['C', 'B', 'A'] })
})

test('a second drag can follow at once', async ({ page }) => {
  await openMatrix(page, { 'Do First': ['A', 'B', 'C'] })
  await pickUp(page, 'A', 'Do First, position 1 of 3')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  await announcement(page, "Moved 'A' to Schedule, position 1 of 1.")
  await expect(handle(page, 'A')).toBeFocused()
  await page.keyboard.press('Space')
  await announcement(page, "Picked up 'A' from Schedule, position 1 of 1.")
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Space')
  await announcement(page, "Moved 'A' to Backlog, position 1 of 1.")
})
