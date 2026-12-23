// Installing, working offline, and updating to a new version

import { cp, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, test as base, type Page } from '@playwright/test'
import { preview } from 'vite'
import { addTask, card, expectNoViolations, openEmptyApp } from './app'

interface Release {
  url: string
  /** Replace the served build by one whose page title is `title`. */
  publish: (title: string) => Promise<void>
}

// A copy of the build on its own server, so that a test can change it.
const test = base.extend<{ release: Release }>({
  // Playwright reads the needed fixtures from this argument, so it must be a pattern.
  // eslint-disable-next-line no-empty-pattern
  release: async ({}, use, testInfo) => {
    const outDir = testInfo.outputPath('dist')
    await cp('dist', outDir, { recursive: true })
    const server = await preview({
      configFile: false,
      logLevel: 'error',
      build: { outDir },
      preview: { port: 4200 + testInfo.workerIndex },
    })

    const edit = async (file: string, pattern: RegExp, replacement: string) => {
      const before = await readFile(path.join(outDir, file), 'utf8')
      const after = before.replace(pattern, replacement)
      expect(after, `${file} should contain ${pattern}`).not.toBe(before)
      await writeFile(path.join(outDir, file), after)
    }
    await use({
      url: server.resolvedUrls!.local[0],
      publish: async (title) => {
        await edit('index.html', /<title>.*<\/title>/, `<title>${title}</title>`)
        await edit('sw.js', /(url:"index\.html",revision:")[^"]*/, `$1${title}`)
      },
    })
    await server.close()
    await rm(outDir, { recursive: true })
  },
})

/** Until then, the files are not all stored yet. */
const waitForServiceWorker = (page: Page) =>
  page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready
    if (active?.state === 'activated') return
    await new Promise<void>((resolve) =>
      active?.addEventListener('statechange', () => active.state === 'activated' && resolve())
    )
  })

/** What the browser does by itself when a page of the app is opened. */
const checkForUpdate = (page: Page) =>
  page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update()
  })

/** Open a release for the first time, then reload: from then on its service worker is in control. */
async function openRelease(page: Page, release: Release) {
  await page.goto(release.url)
  await page.getByRole('button', { name: 'Start Empty Matrix' }).click()
  await waitForServiceWorker(page)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Quick add' })).toBeVisible()
}

const updateMessage = (page: Page) => page.getByRole('status').filter({ hasText: 'Update available' })

test('works offline after one visit, and keeps what was added offline', async ({ page, context }) => {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`))

  await openEmptyApp(page)
  await addTask(page, 'Added online')
  await waitForServiceWorker(page)

  await context.setOffline(true)
  const first = await page.reload()
  expect(first?.fromServiceWorker()).toBe(true)
  await expect(card(page, 'Added online')).toBeVisible()
  await addTask(page, 'Added offline', 'Schedule')

  const second = await page.reload()
  expect(second?.fromServiceWorker()).toBe(true)
  await expect(card(page, 'Added online')).toBeVisible()
  await expect(card(page, 'Added offline')).toBeVisible()
  // The font is part of the app too.
  expect(await page.evaluate(async () => (await document.fonts.load('14px "Geist Variable"')).length)).toBe(1)
  expect(problems).toEqual([])
})

test('nothing is loaded from another server', async ({ page, baseURL }) => {
  const origins = new Set<string>()
  page.on('request', (request) => {
    const { protocol, origin } = new URL(request.url())
    if (protocol.startsWith('http')) origins.add(origin)
  })
  await openEmptyApp(page)
  await waitForServiceWorker(page)
  expect([...origins]).toEqual([baseURL])
})

test('every icon exists, as a PNG of the size it declares', async ({ page, request }) => {
  await page.goto('/')
  const manifestUrl = await page.locator('link[rel="manifest"]').evaluate((link: HTMLLinkElement) => link.href)
  const manifest = (await (await request.get(manifestUrl)).json()) as {
    icons: { src: string; sizes: string; type: string; purpose?: string }[]
  }
  expect(manifest.icons.map(({ sizes, purpose }) => [sizes, purpose ?? 'any'])).toEqual([
    ['64x64', 'any'],
    ['192x192', 'any'],
    ['512x512', 'any'],
    ['512x512', 'maskable'],
  ])

  const icons = manifest.icons.map(({ src, sizes }) => ({ url: new URL(src, manifestUrl).href, sizes }))
  const appleIcon = page.locator('link[rel="apple-touch-icon"]')
  icons.push({ url: await appleIcon.evaluate((link: HTMLLinkElement) => link.href), sizes: '180x180' })
  for (const { url, sizes } of icons) {
    const response = await request.get(url)
    // The type too: a missing file is answered with the page itself and status 200.
    expect([url, response.status(), response.headers()['content-type']]).toEqual([url, 200, 'image/png'])
    const png = await response.body()
    expect(png.subarray(0, 8).toString('latin1')).toBe('\x89PNG\r\n\x1a\n')
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes)
  }

  for (const link of await page.locator('link[rel="icon"]').all()) {
    const url = await link.evaluate((element: HTMLLinkElement) => element.href)
    const response = await request.get(url)
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toMatch(/^image\//)
  }
})

test('an update can be accepted on the first visit, before the service worker is in control', async ({
  page,
  release,
}) => {
  await page.goto(release.url)
  await page.getByRole('button', { name: 'Start Empty Matrix' }).click()
  await waitForServiceWorker(page)
  await release.publish('Second version')
  await checkForUpdate(page)
  await updateMessage(page).getByRole('button', { name: 'Reload' }).click()
  await expect(page).toHaveTitle('Second version')
  await expect(updateMessage(page)).toHaveCount(0)
})

test('an update waits until it is accepted', async ({ page, release }) => {
  await openRelease(page, release)
  await expect(updateMessage(page)).toHaveCount(0)

  await release.publish('Second version')
  await checkForUpdate(page)
  await expect(updateMessage(page)).toBeVisible()
  await expect(page).toHaveTitle('Kanso')

  await expectNoViolations(page)

  await page.getByRole('button', { name: 'Update later' }).click()
  await expect(updateMessage(page)).toHaveCount(0)
  // It is offered again the next time Kanso is opened.
  await page.reload()
  await expect(page).toHaveTitle('Kanso')
  await updateMessage(page).getByRole('button', { name: 'Reload' }).click()
  await expect(page).toHaveTitle('Second version')
  await expect(updateMessage(page)).toHaveCount(0)
})

test('an update never reloads a page with an open form', async ({ page, context, release }) => {
  await openRelease(page, release)
  await page.getByRole('button', { name: 'Quick add' }).click()
  const title = page.getByLabel('Task title')
  await title.fill('Half-written thought')

  await release.publish('Second version')
  await checkForUpdate(page)
  await expect(updateMessage(page)).toBeAttached()

  // Accepting the update in another tab leaves this one alone.
  const otherTab = await context.newPage()
  await otherTab.goto(release.url)
  await updateMessage(otherTab).getByRole('button', { name: 'Reload' }).click()
  await expect(otherTab).toHaveTitle('Second version')
  await expect(page).toHaveTitle('Kanso')
  await expect(title).toHaveValue('Half-written thought')

  await title.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await updateMessage(page).getByRole('button', { name: 'Reload' }).click()
  await expect(page).toHaveTitle('Second version')
  await expect(card(page, 'Half-written thought')).toBeVisible()
})
