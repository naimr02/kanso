// Automated accessibility checks, focus handling and focus outlines

import { expect, test, type Page } from '@playwright/test'
import { expectNoViolations, openEmptyApp, titleButton } from './app'

async function openDemo(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load Demo Workspace' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(titleButton(page, 'Finalize Q3 Product Roadmap')).toBeVisible()
}

const openSettings = async (page: Page, tab: string) => {
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('tab', { name: tab }).click()
}

/** Each opens from the matrix with sample tasks. The last click is on the opener. */
const overlays: Record<string, (page: Page) => Promise<void>> = {
  'new task': (page) => page.getByRole('button', { name: 'Quick add' }).click(),
  'edit task': (page) => titleButton(page, 'Finalize Q3 Product Roadmap').click(),
  'new collection': (page) => page.getByRole('button', { name: 'Add collection' }).click(),
  'edit collection': (page) => page.getByRole('button', { name: 'Edit Design' }).click(),
  'command palette': (page) => page.getByRole('button', { name: 'Search and commands' }).click(),
  settings: (page) => page.getByRole('button', { name: 'Settings' }).click(),
  'navigation, on a phone': async (page) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: 'Open navigation' }).click()
  },
  'new workspace': async (page) => {
    await openSettings(page, 'Workspaces')
    await page.getByRole('button', { name: 'New workspace' }).click()
  },
  'delete workspace': async (page) => {
    await openSettings(page, 'Workspaces')
    await page.getByRole('button', { name: 'Delete Work' }).click()
    // It opens once the contents of the workspace have been counted.
    await expect(page.getByRole('dialog', { name: 'Delete workspace' })).toBeVisible()
  },
}

test.describe('axe finds nothing', () => {
  test('on the first visit', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectNoViolations(page)
  })

  test('on the matrix, at both sizes, and in an open menu', async ({ page }) => {
    await openDemo(page)
    await page.getByRole('checkbox', { name: 'Complete Explore new animation libraries' }).click()
    await expectNoViolations(page)
    await page.getByRole('button', { name: 'Options for Finalize Q3 Product Roadmap' }).click()
    await expect(page.getByRole('menu')).toBeVisible()
    await expectNoViolations(page)
    await page.getByRole('menuitem', { name: 'Delete' }).click()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
    await expectNoViolations(page)

    await page.setViewportSize({ width: 390, height: 844 })
    await expectNoViolations(page)
  })

  test('while a task is moved by keyboard', async ({ page }) => {
    await openDemo(page)
    await page.getByRole('button', { name: 'Reorder Finalize Q3 Product Roadmap' }).press('Space')
    await expect(page.getByText(/^Picked up/)).toBeAttached()
    await expectNoViolations(page)
  })

  for (const [name, open] of Object.entries(overlays)) {
    test(`in the dialog: ${name}`, async ({ page }) => {
      await openDemo(page)
      await open(page)
      await expect(page.getByRole('dialog').last()).toBeVisible()
      await expectNoViolations(page)
    })
  }

  test('in the shortcut help', async ({ page }) => {
    await openDemo(page)
    await page.keyboard.press('?')
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
    await expectNoViolations(page)
  })

  test('in each settings tab', async ({ page }) => {
    await openDemo(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByRole('tab', { name: 'Data & Backup' })).toHaveAttribute('aria-selected', 'true')
    await page.getByRole('tab', { name: 'Data & Backup' }).focus()
    for (const tab of ['Workspaces', 'Collections', 'Preferences']) {
      await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('tab', { name: tab })).toBeFocused()
      await expect(page.getByRole('tabpanel', { name: tab })).toBeVisible()
      await expectNoViolations(page)
    }
  })
})

test.describe('focus stays in the dialog and returns to its opener', () => {
  for (const [name, open] of Object.entries(overlays)) {
    test(name, async ({ page }) => {
      await openDemo(page)
      // Remember what was clicked last: that is the opener.
      await page.evaluate(() => {
        document.addEventListener(
          'click',
          (event) => {
            document.querySelector('[data-opener]')?.removeAttribute('data-opener')
            ;(event.target as Element).closest('button')?.setAttribute('data-opener', '')
          },
          true
        )
      })
      await open(page)
      const dialog = page.getByRole('dialog').last()
      await expect(dialog).toBeVisible()

      for (const key of ['Tab', 'Shift+Tab']) {
        for (let i = 0; i < 25; i++) {
          await page.keyboard.press(key)
          // Focus may leave the page for the browser's own controls, never for the app. When
          // it comes back, WebKit first stops at each open dialog itself, not at a control.
          const isContained = await dialog.evaluate(
            (element) => element.contains(document.activeElement) || document.activeElement!.matches('body, dialog')
          )
          expect(isContained).toBe(true)
        }
      }

      const count = await page.getByRole('dialog').count()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(count - 1)
      await expect(page.locator('[data-opener]')).toBeFocused()
    })
  }
})

test('Escape closes a menu but not the dialog or page behind it', async ({ page }) => {
  await openDemo(page)
  const trigger = page.getByRole('button', { name: /^Workspace:/ })
  await trigger.click()
  await expect(page.getByRole('menuitemradio', { name: 'Work' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('clicking outside closes a dialog, except the first one', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Start Empty Matrix' }).click()
  await page.keyboard.press('c')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

for (const forcedColors of ['none', 'active'] as const) {
  test(`every focused control has an outline (forced colours: ${forcedColors})`, async ({ page }) => {
    await page.emulateMedia({ forcedColors })
    await openDemo(page)

    const expectOutlines = async (minimum: number) => {
      const seen = new Set<string>()
      const missing: string[] = []
      let timesLeft = 0
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press('Tab')
        const focused = await page.evaluate(() => {
          const element = document.activeElement
          if (!element || element === document.body) return null
          // A colour swatch hides its radio button and outlines the label around it.
          const shown = [element, element.closest('label')].some((candidate) => {
            if (!candidate) return false
            const { outlineStyle, outlineWidth, opacity } = getComputedStyle(candidate)
            return outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2 && opacity !== '0'
          })
          // The calendar button inside a date field, where the browser draws its own outline.
          const isInnerControl = !element.matches(':focus')
          const name = element.getAttribute('aria-label') ?? element.outerHTML.slice(0, 120)
          return { name, shown: shown || isInnerControl, isDialog: element.matches('dialog') }
        })
        if (!focused) {
          // Focus is on the browser's own controls. The second time, all have been seen.
          timesLeft += 1
          if (timesLeft === 2) break
          continue
        }
        // WebKit stops at the dialog itself, which is not a control.
        if (focused.isDialog) continue
        seen.add(focused.name)
        if (!focused.shown) missing.push(focused.name)
      }
      expect(missing).toEqual([])
      expect(seen.size).toBeGreaterThanOrEqual(minimum)
    }

    await expectOutlines(20)
    for (const [name, minimum] of [['edit task', 8], ['new collection', 5], ['command palette', 1]] as const) {
      await overlays[name](page)
      await expect(page.getByRole('dialog')).toBeVisible()
      await expectOutlines(minimum)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  })
}

test('nothing slides or fades when reduced motion is requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openEmptyApp(page)
  await page.keyboard.press('c')
  const duration = await page
    .getByRole('dialog')
    .evaluate((dialog) => parseFloat(getComputedStyle(dialog).animationDuration))
  expect(duration).toBeLessThan(0.001)
})
