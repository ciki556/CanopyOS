import { expect, test, type Page } from '@playwright/test'
import { enter, open, seed } from './seed'

test.beforeEach(async ({ page }) => {
  await seed(page)
})

const sideways = (page: Page) =>
  page.evaluate(() => {
    const root = document.getElementById('root')!
    return Math.max(root.scrollWidth, document.documentElement.scrollWidth) - window.innerWidth
  })

test.describe('Home', () => {
  test('search finds tasks, habits, goals and projects, and a hit opens its item', async ({ page }) => {
    await open(page)
    const search = page.getByRole('searchbox', { name: 'Search tasks, habits, goals and more' })
    const results = page.getByRole('region', { name: 'Search results' })
    await search.fill('portfolio')
    // the project and the goal both match; the cards make way for the results
    await expect(results.getByText('Portfolio website').first()).toBeVisible()
    await expect(results.getByText('Launch portfolio website')).toBeVisible()
    await expect(page.getByRole('list', { name: 'Tools' })).toBeHidden()
    await search.fill('read 20')
    await expect(results.getByText('Read 20 pages')).toBeVisible()
    await search.fill('zzzz')
    await expect(results.getByText('No matches for “zzzz”.')).toBeVisible()
    await search.fill('case study')
    await results.getByText('Write case study').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(search).toHaveValue('')
    await expect(page.getByRole('list', { name: 'Tools' })).toBeVisible()
  })

  test('the chips filter the tool cards, and each card opens its tool', async ({ page }) => {
    await open(page)
    const chips = page.getByRole('group', { name: 'Show on Home' })
    const tools = page.getByRole('list', { name: 'Tools' })
    const titles = () => tools.locator('h2').allTextContents()
    await expect(chips.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
    expect(await titles()).toEqual(['Today', 'Focus timer', 'Habits', 'Tasks', 'Reminders', 'Projects', 'Goals', 'Stat Check', 'Time'])
    await chips.getByRole('button', { name: 'Plans' }).click()
    await expect(chips.getByRole('button', { name: 'Plans' })).toHaveAttribute('aria-pressed', 'true')
    await expect(chips.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false')
    expect(await titles()).toEqual(['Projects', 'Goals'])
    await chips.getByRole('button', { name: 'Focus' }).click()
    expect(await titles()).toEqual(['Focus timer', 'Time'])

    await page.getByRole('link', { name: 'Open the focus timer' }).click()
    await expect(page).toHaveURL(/#home-focus$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Focus timer' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to Home' }).click()
    // the chosen chip is still chosen
    await expect(chips.getByRole('button', { name: 'Focus' })).toHaveAttribute('aria-pressed', 'true')
    await chips.getByRole('button', { name: 'All' }).click()
    await page.getByRole('link', { name: 'Open projects' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Projects', exact: true })).toBeVisible()
  })

  test('the header buttons all work', async ({ page }) => {
    await open(page)
    const head = page.locator('.app-head')
    await head.getByRole('link', { name: /^Reminders/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Reminders' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to Home' }).click()
    await head.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await head.getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
    // the sheet opens at its top (focus does not jump to the hidden backup file picker at the end)
    await expect(page.getByRole('heading', { name: 'Colour scheme' })).toBeInViewport()
    expect(await page.evaluate(() => document.activeElement?.id)).not.toBe('backup-file')
  })
})

test.describe('colour schemes', () => {
  test('with nothing stored the scheme is Graphite', async ({ page }) => {
    await open(page)
    expect(await page.evaluate(() => [document.documentElement.getAttribute('data-scheme'), localStorage.getItem('canopy-os:theme')])).toEqual([
      null,
      null,
    ])
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByRole('button', { name: /^Graphite/ })).toHaveAttribute('aria-pressed', 'true')
  })

  test('a stored Sage, from before Graphite was the default, is still honoured', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('canopy-os:theme', 'sage'))
    await page.goto('./')
    // already on the PIN screen, from the first frame
    await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-scheme'))).toBe('sage')
    await enter(page)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe('#a8cf86')
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByRole('button', { name: /^Sage/ })).toHaveAttribute('aria-pressed', 'true')
  })
})

test('Poppins comes with the site, and nothing is fetched from another host', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const elsewhere: string[] = []
  const fonts: string[] = []
  page.on('request', (r) => {
    const url = r.url()
    if (url.startsWith('data:') || url.startsWith('blob:')) return
    if (new URL(url).origin !== origin) elsewhere.push(url)
    else if (/\.woff2(\?|$)/.test(url)) fonts.push(url)
  })
  await open(page)
  for (const tab of ['Habits', 'Projects', 'Goals', 'Stats', 'Home']) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: tab }).click()
  }
  const m = await page.evaluate(async () => {
    await document.fonts.ready
    return {
      family: getComputedStyle(document.body).fontFamily,
      loaded: ['300', '400', '500', '600'].map((w) => document.fonts.check(`${w} 16px Poppins`)),
      googleLinks: document.querySelectorAll('link[href*="fonts.g"]').length,
    }
  })
  expect(m.family.startsWith('Poppins')).toBe(true)
  expect(m.loaded).toEqual([true, true, true, true])
  expect(m.googleLinks).toBe(0)
  expect(fonts.length).toBeGreaterThan(0)
  expect(elsewhere).toEqual([])
})

test('no screen scrolls sideways on a phone from 320 to 430 points wide', async ({ page }) => {
  test.setTimeout(120_000)
  const hashes = ['#home', '#home-today', '#home-focus', '#home-habits', '#home-tasks', '#home-reminders', '#home-time', '#habits', '#projects', '#goals', '#stats']
  await open(page)
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 800 })
    for (const hash of hashes) {
      await page.evaluate((h) => (location.hash = h), hash)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      expect(await sideways(page), `${hash} at ${width}`).toBeLessThanOrEqual(0)
      // the bottom bar is always on screen and fits
      const bar = (await page.locator('.dock-in').boundingBox())!
      expect(bar.x, `${hash} at ${width}`).toBeGreaterThanOrEqual(0)
      expect(bar.x + bar.width, `${hash} at ${width}`).toBeLessThanOrEqual(width)
      // every section sits inside the capsule and stays a 44pt touch target (the open one's name is longest on Projects)
      for (const item of await page.locator('.dock-item').all()) {
        const b = (await item.boundingBox())!
        expect(b.x, `${hash} at ${width}`).toBeGreaterThanOrEqual(bar.x)
        expect(b.x + b.width, `${hash} at ${width}`).toBeLessThanOrEqual(bar.x + bar.width + 0.5)
        expect(Math.min(b.width, b.height), `${hash} at ${width}`).toBeGreaterThanOrEqual(44)
      }
      await expect(page.getByRole('navigation', { name: 'Sections' })).toBeInViewport()
    }
  }
})
