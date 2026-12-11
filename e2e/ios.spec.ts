/**
 * Safari / iOS behaviour that Chromium can stand in for: safe areas (emulated insets), the bottom bar staying put,
 * sheets on a short screen (the keyboard takes about half of it), 16px inputs everywhere (so iOS never zooms),
 * no sideways scrolling at any phone width, no layout shift on load and no console errors.
 * What only a real iPhone can confirm is listed in docs/design/glass-spec.md (d) 14 and docs/design/native-migration.md.
 */
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { enter, open, seed, seedData } from './seed'

test.beforeEach(async ({ page }) => {
  await seed(page)
})

const SCREENS = [
  '#home',
  '#home-today',
  '#home-focus',
  '#home-habits',
  '#home-tasks',
  '#home-reminders',
  '#home-time',
  '#habits',
  '#projects',
  '#goals',
  '#stats-test',
  '#stats-results',
  '#stats-history',
  '#stats-training',
]

const go = async (page: Page, hash: string) => {
  await page.evaluate((h) => (location.hash = h), hash)
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
}

/** A phone-sized page whose safe-area insets are emulated like an iPhone with Face ID. */
async function notchedPhone(ctx: BrowserContext, insets = { top: 47, bottom: 34, left: 0, right: 0 }) {
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets })
  await seed(page)
  return page
}

test('safe areas: the header clears the status bar, the bottom bar clears the home indicator, sheets pad the bottom', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await notchedPhone(ctx)
  await open(page)
  for (const hash of ['#home', '#habits', '#projects', '#goals', '#stats']) {
    await go(page, hash)
    const m = await page.evaluate(() => {
      const head = document.querySelector('.app-head, .screen-head')!.getBoundingClientRect()
      const bar = document.querySelector('.dock-in')!.getBoundingClientRect()
      return { headTop: head.top, barGap: innerHeight - bar.bottom }
    })
    // 47 + 8 for the header; max(14, 34 - 10) = 24 under the bar
    expect(m.headTop, hash).toBeGreaterThanOrEqual(55)
    expect(Math.round(m.barGap), hash).toBe(24)
  }
  await page.getByRole('button', { name: 'Settings' }).first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  const pad = await sheet.evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom))
  expect(pad).toBe(20 + 34)
  // the sheet never runs up under the status bar
  expect((await sheet.boundingBox())!.y).toBeGreaterThanOrEqual(47)
  await ctx.close()
})

test('safe areas: the status-bar fade shows only once the header buttons have gone up behind the status bar', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await notchedPhone(ctx, { top: 59, bottom: 34, left: 0, right: 0 })
  await open(page)
  const state = () =>
    page.evaluate(() => {
      const cs = getComputedStyle(document.body, '::before')
      const btns = [...document.querySelectorAll('.app-head .round-btn, .screen-head .round-btn')].map((b) => b.getBoundingClientRect())
      return {
        position: cs.position,
        opacity: cs.opacity,
        scrolled: document.documentElement.classList.contains('scrolled'),
        btnTop: Math.min(...btns.map((b) => b.top)),
        btnBottom: Math.max(...btns.map((b) => b.bottom)),
      }
    })
  for (const hash of ['#home', '#habits', '#goals']) {
    await go(page, hash)
    // at rest: no fade, and the buttons sit below the status bar
    const rest = await state()
    expect(rest, hash).toMatchObject({ position: 'fixed', scrolled: false })
    await expect.poll(async () => (await state()).opacity, { message: hash }).toBe('0')
    expect(rest.btnTop, hash).toBeGreaterThanOrEqual(59)
    // walk the page up a few px at a time: whenever the fade is on, every header button is already up behind the status bar
    for (let y = 0; y <= 160; y += 4) {
      await page.evaluate((top) => {
        const root = document.getElementById('root')!
        root.scrollTo(0, top)
        root.dispatchEvent(new Event('scroll'))
      }, y)
      const s = await state()
      if (s.scrolled) expect(s.btnBottom, `${hash} at ${y}px`).toBeLessThanOrEqual(59)
    }
    // far down the page the fade is on
    expect((await state()).scrolled, hash).toBe(true)
    await expect.poll(async () => (await state()).opacity, { message: hash }).toBe('1')
    await page.evaluate(() => document.getElementById('root')!.scrollTo(0, 0))
  }
  await ctx.close()
})

test('safe areas: in landscape the side insets push the content in', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })
  const page = await notchedPhone(ctx, { top: 0, bottom: 21, left: 47, right: 47 })
  await open(page, '#habits')
  const m = await page.evaluate(() => {
    const head = document.querySelector('.screen-head')!.getBoundingClientRect()
    return { left: head.left, right: innerWidth - head.right }
  })
  expect(m.left).toBeGreaterThanOrEqual(47)
  expect(m.right).toBeGreaterThanOrEqual(47)
  await ctx.close()
})

test('the bottom bar stays at the bottom of the screen while #root scrolls, and the page itself never scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '#projects')
  const at = () =>
    page.evaluate(() => ({
      gap: Math.round(innerHeight - document.querySelector('.dock-in')!.getBoundingClientRect().bottom),
      page: window.scrollY,
    }))
  const before = await at()
  for (const y of [300, 100_000]) {
    await page.evaluate((top) => document.getElementById('root')!.scrollTo(0, top), y)
    await page.waitForTimeout(100)
    expect(await at()).toEqual(before)
  }
  expect(await page.evaluate(() => document.getElementById('root')!.scrollTop)).toBeGreaterThan(100)
  expect(before.page).toBe(0)
})

test('no screen or sheet scrolls sideways at 320, 375, 390, 430 and 440 points', async ({ page }) => {
  test.setTimeout(180_000)
  const sideways = () =>
    page.evaluate(() => {
      const root = document.getElementById('root')!
      const sheet = document.querySelector('.modal')
      const own = sheet ? sheet.scrollWidth - sheet.clientWidth : 0
      return Math.max(root.scrollWidth, document.documentElement.scrollWidth) - window.innerWidth + Math.max(0, own)
    })
  await open(page)
  for (const width of [320, 375, 390, 430, 440]) {
    await page.setViewportSize({ width, height: 800 })
    for (const hash of SCREENS) {
      await go(page, hash)
      expect(await sideways(), `${hash} at ${width}`).toBeLessThanOrEqual(0)
    }
    await go(page, '#home')
    for (const opens of ['Settings', 'Add']) {
      await page.getByRole('button', { name: opens, exact: true }).first().click()
      await expect(page.getByRole('dialog')).toBeVisible()
      expect(await sideways(), `${opens} sheet at ${width}`).toBeLessThanOrEqual(0)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
    }
  }
})

test('every text field, select and textarea is at least 16px, so iOS never zooms in on focus', async ({ page }) => {
  const small = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('input, select, textarea')]
        .filter((el) => !['checkbox', 'radio', 'file', 'range', 'hidden'].includes((el as HTMLInputElement).type))
        .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
        .map((el) => `${el.tagName.toLowerCase()}#${el.id || el.getAttribute('aria-label') || el.className}`),
    )
  await page.goto('./')
  expect(await small(), 'lock screen').toEqual([])
  await enter(page)
  for (const hash of SCREENS) {
    await go(page, hash)
    expect(await small(), hash).toEqual([])
  }
  await go(page, '#home')
  for (const item of ['New task', 'New habit', 'New project', 'New goal', 'New reminder']) {
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${item}`) }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(await small(), item).toEqual([])
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
  }
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  expect(await small(), 'settings').toEqual([])
})

test('with the keyboard up (a 390 x 420 screen) a sheet still fits, scrolls inside, and its main button can be reached', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, '#home')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^New task/ }).click()
  await page.locator('#task-title').fill('Typed with the keyboard up')
  // the keyboard opens: the visible viewport shrinks (dvh follows it)
  await page.setViewportSize({ width: 390, height: 420 })
  await page.waitForTimeout(200)
  const sheet = page.locator('.modal')
  const box = (await sheet.boundingBox())!
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(420 + 1)
  expect(await sheet.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
  await expect(page.locator('#task-title')).toBeInViewport()
  const add = page.getByRole('button', { name: 'Add task' })
  await add.scrollIntoViewIfNeeded()
  await expect(add).toBeInViewport()
  await add.click()
  await expect(page.getByRole('dialog')).toBeHidden()
  // the keyboard goes away again
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '#home-tasks')
  await expect(page.getByText('Typed with the keyboard up')).toBeVisible()
})

test('the lock screen fits a short screen and Unlock stays reachable', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 400 })
  await page.goto('./')
  await page.locator('#pin').fill('246810')
  const unlock = page.getByRole('button', { name: 'Unlock' })
  await unlock.scrollIntoViewIfNeeded()
  await expect(unlock).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await unlock.click()
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible()
})

test('nothing shifts once the app has drawn, and no screen logs an error', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  await page.evaluate(() => document.fonts.ready)
  // watch for layout shifts from here (fonts, data and the cards' entry have all arrived)
  await page.evaluate(() => {
    const w = window as unknown as { shift: number }
    w.shift = 0
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) w.shift += e.value
    }).observe({ type: 'layout-shift', buffered: false })
  })
  await page.waitForTimeout(1500)
  expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.02)
  for (const hash of SCREENS) await go(page, hash)
  expect(errors).toEqual([])
})

test('the quiz hides the bottom bar; pausing brings it back', async ({ page }) => {
  await open(page, '#stats-test')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Stat Check test' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeHidden()
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible()
})

test('app notices sit under the header row, above the title', async ({ page }) => {
  const day = new Date()
  const ymd = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
  const quest = { id: 'q1', stat: 'grt', title: 'Do one hard thing', custom: false, kind: 'daily', unit: '', weeklyTarget: 0, log: {} }
  await seed(page, { ...seedData(), quests: [{ ...quest, startedAt: ymd, runId: null, active: true, endedAt: null, createdAt: Date.now() }] })
  await page.addInitScript(() => localStorage.setItem('canopy-os:reminder', JSON.stringify({ enabled: true, time: '00:00', lastShown: null })))
  await open(page)
  for (const hash of ['#home', '#habits', '#stats-training']) {
    await go(page, hash)
    const notice = page.locator('.rem-notice')
    await expect(notice, hash).toHaveCount(1)
    const m = await notice.evaluate((el) => {
      const head = document.querySelector('.app-head, .screen-head')!.getBoundingClientRect()
      const h1 = document.querySelector('h1')!.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      return { underHead: r.top >= head.bottom, aboveTitle: r.bottom <= h1.top }
    })
    expect(m, hash).toEqual({ underHead: true, aboveTitle: true })
  }
})
