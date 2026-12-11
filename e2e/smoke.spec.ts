import { expect, test, type Page } from '@playwright/test'
import { enter, open, saved, seed, seedData, TEST_PIN, today } from './seed'

const noSidewaysScroll = async (page: Page) => {
  // The app scrolls inside #root, so that is where content wider than the screen would show up.
  const [content, viewport] = await page.evaluate(() => {
    const root = document.getElementById('root')!
    return [Math.max(root.scrollWidth, document.documentElement.scrollWidth), window.innerWidth]
  })
  expect(content, 'the page must not scroll sideways').toBeLessThanOrEqual(viewport)
}

test.beforeEach(async ({ page }) => {
  await seed(page)
})

test.describe('bottom bar', () => {
  test('has the five tabs and switches between them', async ({ page }) => {
    await open(page)
    const bar = page.getByRole('navigation', { name: 'Sections' })
    await expect(bar.getByRole('link')).toHaveCount(5)
    await expect(bar.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')

    for (const [tab, heading] of [
      ['Habits', 'Habits'],
      ['Projects', 'Projects'],
      ['Goals', 'Goals'],
      ['Stats', 'Stat Check'],
    ] as const) {
      await bar.getByRole('link', { name: tab }).click()
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      await expect(bar.getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'page')
      await noSidewaysScroll(page)
    }
    await bar.getByRole('link', { name: 'Home' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Havoc' })).toBeVisible()
    await noSidewaysScroll(page)
  })

  test('is a floating capsule in the middle, and the open section shows its name', async ({ page }) => {
    await open(page)
    const bar = page.getByRole('navigation', { name: 'Sections' })
    const names = await bar.getByRole('link').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
    expect(names).toEqual(['Home', 'Habits', 'Projects', 'Goals', 'Stats'])
    const pill = (await page.locator('.dock-in').boundingBox())!
    const width = page.viewportSize()!.width
    expect(Math.abs(pill.x + pill.width / 2 - width / 2)).toBeLessThan(2)
    expect(pill.x).toBeGreaterThan(0)
    // a name is shown (wider than the visually hidden 1px) only for the open section; below 360px wide there
    // is no room, and the open section is a light circle like the others
    const shown = (link: string) => bar.getByRole('link', { name: link }).locator('.dock-label').evaluate((el) => el.getBoundingClientRect().width > 8)
    const room = width >= 360
    expect([await shown('Home'), await shown('Habits')]).toEqual([room, false])
    await bar.getByRole('link', { name: 'Goals' }).click()
    await expect(bar.getByRole('link', { name: 'Goals' })).toHaveAttribute('aria-current', 'page')
    expect([await shown('Goals'), await shown('Home')]).toEqual([room, false])
  })

  test('stays on screen while the page scrolls', async ({ page }) => {
    await open(page, '#projects')
    await page.evaluate(() => document.getElementById('root')!.scrollTo(0, 1e6))
    await expect(page.getByRole('navigation', { name: 'Sections' })).toBeInViewport()
  })
})

test.describe('habits', () => {
  test('ticking a habit on Home is saved and survives a reload', async ({ page }) => {
    await open(page)
    const box = page.getByRole('checkbox', { name: 'Read 20 pages' })
    await expect(box).not.toBeChecked()
    await box.check()
    expect((await saved(page)).habits.find((h: { id: string }) => h.id === 'h1').log[today()]).toBe(1)
    await page.reload()
    await enter(page)
    await expect(page.getByRole('checkbox', { name: 'Read 20 pages' })).toBeChecked()
  })

  test('the weekly grid adds a habit', async ({ page }) => {
    await open(page, '#habits')
    await page.locator('#habit-add').fill('Stretch for 10 minutes')
    await page.locator('#habit-add').press('Enter')
    await expect(page.getByRole('button', { name: 'Stretch for 10 minutes' })).toBeVisible()
    expect((await saved(page)).habits).toHaveLength(3)
  })
})

test.describe('projects', () => {
  test('adds a task, edits it in the dialog and shows the change', async ({ page }) => {
    await open(page, '#projects')
    await page.locator('#task-add-p1').fill('Write about page')
    await page.locator('#task-add-p1').press('Enter')
    await page.getByRole('button', { name: 'Write about page' }).first().click()
    await page.locator('#task-priority').selectOption('high')
    await page.locator('#task-tags').fill('Writing, Launch')
    await page.getByRole('button', { name: 'Save task' }).click()
    const task = (await saved(page)).tasks.find((t: { title: string }) => t.title === 'Write about page')
    expect(task).toMatchObject({ projectId: 'p1', priority: 'high', tags: ['Writing', 'Launch'], status: 'todo' })
  })

  test('marking a task done records when', async ({ page }) => {
    await open(page, '#projects')
    await page.getByRole('checkbox', { name: 'Done: Buy running shoes' }).check()
    const task = (await saved(page)).tasks.find((t: { id: string }) => t.id === 't4')
    expect(task.status).toBe('done')
    expect(task.doneAt).toBeGreaterThan(0)
  })

  test('the board and throughput tabs render', async ({ page }) => {
    await open(page, '#projects')
    await page.getByRole('tab', { name: 'Board' }).click()
    await expect(page.locator('.lane')).toHaveCount(3)
    await noSidewaysScroll(page)
    await page.getByRole('tab', { name: 'Throughput' }).click()
    await expect(page.getByText('Weekly throughput')).toBeVisible()
    await noSidewaysScroll(page)
  })
})

test.describe('goals', () => {
  test('adds and completes a goal in the current quarter', async ({ page }) => {
    await open(page, '#goals')
    const q = Math.floor(new Date().getMonth() / 3) + 1
    await page.locator(`#goal-add-${q}`).fill('Read 6 books')
    await page.locator(`#goal-add-${q}`).press('Enter')
    await page.getByRole('checkbox', { name: 'Read 6 books' }).check()
    const goal = (await saved(page)).goals.find((g: { title: string }) => g.title === 'Read 6 books')
    expect(goal).toMatchObject({ q, done: true })
  })
})

test.describe('focus timer', () => {
  test('counts down and keeps running on another tab', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Focus', exact: true }).click()
    await page.getByRole('button', { name: 'Start' }).click()
    await expect(page.locator('.time')).not.toHaveText('25:00', { timeout: 4000 })
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Goals' }).click()
    await expect(page.locator('.chip.live')).toContainText('Focus')
  })
})

test.describe('Stat Check', () => {
  const answerAll = async (page: Page, from = 0) => {
    for (let i = from; i < 32; i++) {
      await expect(page.getByText(`Question ${i + 1} of 32`)).toBeVisible()
      await page.locator('.opt').first().click()
    }
  }

  test('takes the test, shows the result, keeps it after a reload and lists it in History', async ({ page }) => {
    await open(page, '#stats')
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await answerAll(page)
    await expect(page.getByText(/^Lv\. \d+$/).first()).toBeVisible()
    await expect(page.locator('.stat-row')).toHaveCount(10)
    await expect(page.locator('.path')).toHaveCount(4)
    await noSidewaysScroll(page)

    const data = await saved(page)
    expect(data.statRuns).toHaveLength(1)
    expect(data.statRuns[0].answers).toHaveLength(32)
    expect(data.statQuiz.active).toBe(false)

    await page.reload()
    await enter(page)
    await expect(page.locator('.stat-row')).toHaveCount(10)
    await page.getByRole('tab', { name: 'History' }).click()
    await expect(page.getByRole('button', { name: 'Open' })).toHaveCount(1)
    await noSidewaysScroll(page)
  })

  test('progress survives closing the app mid-test, and Back returns to the previous question', async ({ page }) => {
    await open(page, '#stats')
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    for (let i = 0; i < 5; i++) await page.locator('.opt').first().click()
    await expect(page.getByText('Question 6 of 32')).toBeVisible()
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page.getByText('Question 5 of 32')).toBeVisible()
    await expect(page.locator('.opt.on')).toHaveCount(1)

    await page.reload()
    await enter(page)
    await page.getByRole('button', { name: /^Continue/ }).click()
    await expect(page.getByText('Question 5 of 32')).toBeVisible()
    await answerAll(page, 4)
    expect((await saved(page)).statRuns).toHaveLength(1)
  })

  test('a second run shows the change since the first', async ({ page }) => {
    await open(page, '#stats')
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await answerAll(page)
    await page.getByRole('button', { name: 'Retake' }).click()
    await page.getByRole('button', { name: 'Retake the test' }).click()
    await answerAll(page)
    expect((await saved(page)).statRuns).toHaveLength(2)
    await expect(page.locator('.stat-row .delta').first()).toBeVisible()
  })

  test('draws the share card', async ({ page }) => {
    await open(page, '#stats')
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await answerAll(page)
    await page.getByRole('button', { name: 'Share card' }).click()
    const img = page.getByRole('dialog').locator('img')
    await expect(img).toBeVisible({ timeout: 15000 })
    const size = await img.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight])
    expect(size).toEqual([1080, 1350])
  })
})

test.describe('training mode', () => {
  const withRun = () => {
    const data = seedData()
    const values = { cre: 40, com: 60, cha: 40, log: 64, tec: 80, vis: 60, dis: 50, lrn: 30, grt: 30, biz: 60 }
    return { ...data, statRuns: [{ id: 'run1', date: Date.now() - 864e5, values, answers: Array.from({ length: 32 }, () => 1) }] }
  }

  test('picks quests for the three weakest stats, checks in, and keeps the chain after a reload', async ({ page }) => {
    await seed(page, withRun())
    await open(page, '#stats')
    await page.getByRole('tab', { name: 'Training' }).click()
    await expect(page.getByText('Missing two in a row breaks the chain.').first()).toBeVisible()
    await page.getByRole('button', { name: 'Start training' }).click()

    let data = await saved(page)
    expect(data.quests).toHaveLength(3)
    expect(new Set(data.quests.map((q: { stat: string }) => q.stat))).toEqual(new Set(['cha', 'grt', 'lrn']))
    expect(data.training).toMatchObject({ cycleStart: today(), baselineRunId: 'run1' })
    await expect(page.getByText('Day 1 of 30')).toBeVisible()
    await noSidewaysScroll(page)

    const daily = data.quests.find((q: { kind: string }) => q.kind === 'daily')
    await page.locator(`#quest-check-full-${daily.id}`).check()
    data = await saved(page)
    expect(data.quests.find((q: { id: string }) => q.id === daily.id).log[today()]).toBe(1)

    await page.reload()
    await enter(page)
    await page.getByRole('tab', { name: 'Training' }).click()
    await expect(page.locator(`#quest-check-full-${daily.id}`)).toBeChecked()

    // the same check-in shows on Home
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Home' }).click()
    await page.getByRole('link', { name: "Tick today's habits" }).click()
    await expect(page.getByRole('heading', { name: "Today's quests" })).toBeVisible()
    await expect(page.locator(`#quest-check-compact-${daily.id}`)).toBeChecked()
  })

  test('a counter quest adds up towards its weekly target', async ({ page }) => {
    const data = withRun()
    const quest = {
      id: 'qc', stat: 'cha', title: 'Start 3 conversations with strangers this week (gym, class, shop).', custom: false, kind: 'count',
      unit: 'conversations started', weeklyTarget: 3, log: {}, startedAt: today(), runId: 'run1', active: true, endedAt: null, createdAt: Date.now(),
    }
    await seed(page, { ...data, quests: [quest], training: { cycleStart: today(), baselineRunId: 'run1', retakeDismissed: null } })
    await open(page, '#stats')
    await page.getByRole('tab', { name: 'Training' }).click()
    await page.locator('#count-full-plus-qc').click()
    await page.locator('#count-full-plus-qc').click()
    expect((await saved(page)).quests[0].log[today()]).toBe(2)
    await expect(page.getByText('2 / 3').first()).toBeVisible()
  })
})

test.describe('review regressions', () => {
  test('a very long project name never makes the page scroll sideways', async ({ page }) => {
    const data = seedData()
    data.projects[0].name = 'Community sports club website redesign, phase two and three'
    await seed(page, data)
    await open(page, '#projects')
    await noSidewaysScroll(page)
    await page.getByRole('tab', { name: 'Board' }).click()
    await noSidewaysScroll(page)
    await page.getByRole('tab', { name: 'Throughput' }).click()
    await noSidewaysScroll(page)
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Home' }).click()
    await noSidewaysScroll(page)
  })

  test('a dialog keeps keyboard focus inside and hands it back when closed', async ({ page }) => {
    await open(page)
    const opener = page.locator('.app-head').getByRole('button', { name: 'Add', exact: true })
    await opener.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
  })

  test('"#stats-training" opens the Training screen, and the Home link goes there', async ({ page }) => {
    const data = seedData()
    const quest = {
      id: 'qd', stat: 'dis', title: 'Plan tomorrow the night before', custom: false, kind: 'daily', unit: '', weeklyTarget: 0,
      log: {}, startedAt: today(), runId: null, active: true, endedAt: null, createdAt: Date.now(),
    }
    await seed(page, { ...data, quests: [quest], training: { cycleStart: today(), baselineRunId: null, retakeDismissed: null } })
    await open(page, '#stats-training')
    await expect(page.getByRole('tab', { name: 'Training' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByText('Day 1 of 30')).toBeVisible()

    await page.getByRole('tab', { name: 'History' }).click()
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Home' }).click()
    await page.getByRole('link', { name: "Tick today's habits" }).click()
    await page.getByRole('link', { name: 'Training' }).click()
    await expect(page.getByText('Day 1 of 30')).toBeVisible()
  })

  test('two tabs stay in step instead of overwriting each other', async ({ page, context }) => {
    await open(page)
    const other = await context.newPage()
    await open(other)
    await other.getByRole('checkbox', { name: 'Read 20 pages' }).check()
    await expect(page.getByRole('checkbox', { name: 'Read 20 pages' })).toBeChecked()
    await page.getByRole('checkbox', { name: 'Drink 2 L of water' }).check()
    const data = await saved(page)
    expect(data.habits.find((h: { id: string }) => h.id === 'h1').log[today()]).toBe(1)
    expect(data.habits.find((h: { id: string }) => h.id === 'h2').log[today()]).toBe(1)
  })

  test('the four Stat Check sub-tabs fit a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await open(page, '#stats')
    const tab = page.getByRole('tab', { name: 'Training' })
    const box = await tab.boundingBox()
    expect(box!.x + box!.width).toBeLessThanOrEqual(360)
    await noSidewaysScroll(page)
  })
})

test('a double-tap on the last answer still lands on the results', async ({ page }) => {
  await seed(page)
  await open(page, '#stats')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  for (let i = 0; i < 31; i++) {
    await expect(page.getByText(`Question ${i + 1} of 32`)).toBeVisible()
    await page.locator('.opt').first().click()
  }
  await expect(page.getByText('Question 32 of 32')).toBeVisible()
  await page.locator('.opt').first().dblclick()
  await expect(page.locator('.stat-row')).toHaveCount(10)
  await expect(page.getByRole('tab', { name: 'Results' })).toHaveAttribute('aria-selected', 'true')
  expect((await saved(page)).statRuns).toHaveLength(1)
})

test.describe('PIN lock', () => {
  test('there is no setup: only the app\'s PIN opens it, and every fresh start asks again', async ({ page }) => {
    await page.goto('./')
    // nothing of the app is reachable before the PIN
    await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
    await expect(page.getByText(/Set a PIN|PIN again|Change PIN/)).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0)
    await expect(page.getByText('Read 20 pages')).toHaveCount(0)

    await page.locator('#pin').fill('135790')
    await page.getByRole('button', { name: 'Unlock' }).click()
    await expect(page.getByText(/Wrong PIN\. 4 tries left/)).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('canopy-os:vault'))).toBeNull()

    await enter(page)
    await expect(page.getByRole('checkbox', { name: 'Read 20 pages' })).toBeVisible()
    // what was saved before is now encrypted, and no readable copy is left
    const raw = await page.evaluate(() => ({ plain: localStorage.getItem('canopy-os:data'), all: JSON.stringify(Object.entries(localStorage)) }))
    expect(raw.plain).toBeNull()
    expect(raw.all).not.toContain('Read 20 pages')
    expect(raw.all).not.toContain('landlord')
    expect(raw.all).not.toContain(TEST_PIN)
    expect((await saved(page)).habits).toHaveLength(2)

    // switching away and back does not lock it
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(page.getByRole('checkbox', { name: 'Read 20 pages' })).toBeVisible()

    // a fresh start always asks
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
    await expect(page.getByText('Read 20 pages')).toHaveCount(0)
    await enter(page)
    await expect(page.getByRole('checkbox', { name: 'Read 20 pages' })).toBeVisible()
  })

  test('five wrong tries force a wait', async ({ page }) => {
    await open(page)
    await page.reload()
    for (let i = 0; i < 5; i++) {
      await page.locator('#pin').fill(`00000${i}`)
      await page.getByRole('button', { name: 'Unlock' }).click()
      await expect(page.locator('#pin')).toHaveValue('')
    }
    await expect(page.getByText(/Too many wrong tries\. Try again in \d+ seconds\./)).toBeVisible()
    // the field keeps focus; only Unlock is held back
    await expect(page.locator('#pin')).toBeFocused()
    await page.locator('#pin').fill(TEST_PIN)
    await expect(page.getByRole('button', { name: 'Unlock' })).toBeDisabled()
    // the wait survives a reload
    await page.reload()
    await page.locator('#pin').fill(TEST_PIN)
    await expect(page.getByRole('button', { name: 'Unlock' })).toBeDisabled()
  })

  test('"Lock now" locks, and there is no way to change or erase the PIN from the app', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Change PIN' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Lock now' }).click()
    await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
    await expect(page.getByText(/Forgot your PIN|Erase this device/)).toHaveCount(0)
    await enter(page)
    await expect(page.getByRole('checkbox', { name: 'Read 20 pages' })).toBeVisible()
  })
})

test.describe('layout', () => {
  test('the greeting header and clock are only on Home, and there is no search; other tabs get a back button', async ({ page }) => {
    await open(page)
    await expect(page.locator('.app-head')).toContainText('Havoc')
    await expect(page.getByRole('searchbox')).toHaveCount(0)
    await expect(page.getByRole('img', { name: /^Clock showing/ })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Home' })).toHaveCount(0)

    // The round button on the right is Settings, except on Projects, where it adds a task.
    for (const [tab, heading, action] of [
      ['Habits', 'Habits', 'Settings'],
      ['Projects', 'Projects', 'New task'],
      ['Goals', 'Goals', 'Settings'],
      ['Stats', 'Stat Check', 'Settings'],
    ] as const) {
      await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: tab }).click()
      await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to Home' })).toBeVisible()
      await expect(page.getByRole('button', { name: action, exact: true })).toBeVisible()
      await expect(page.locator('.app-head')).toHaveCount(0)
      await expect(page.getByRole('searchbox')).toHaveCount(0)
      await expect(page.getByRole('img', { name: /^Clock showing/ })).toHaveCount(0)
    }
    await page.getByRole('link', { name: 'Back to Home' }).click()
    await expect(page.locator('.app-head')).toBeVisible()
  })

  test('every tab’s header sits exactly where Home’s does, the same height, so nothing jumps between tabs', async ({ page }) => {
    await open(page)
    const box = async (selector: string) => {
      const b = (await page.locator(selector).boundingBox())!
      return { top: b.y, height: b.height }
    }
    const home = await box('.app-head')
    for (const [tab, heading] of [
      ['Habits', 'Habits'],
      ['Projects', 'Projects'],
      ['Goals', 'Goals'],
      ['Stats', 'Stat Check'],
    ] as const) {
      await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: tab }).click()
      await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible()
      expect(await box('.screen-head'), tab).toEqual(home)
    }
  })

  test('the design is dark glass, and the default accent is the monochrome Graphite', async ({ page }) => {
    await open(page)
    const m = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement)
      const body = getComputedStyle(document.body)
      return { accent: css.getPropertyValue('--accent').trim(), color: body.backgroundColor, image: body.backgroundImage }
    })
    expect(m.accent).toBe('#e8e8e8')
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-scheme'))).toBeNull()
    // background-color is the colour of the top of the screen (an iPhone fills the strip behind the
    // clock with it); the page's own near-black is the last picture layer.
    expect(m.color).toBe('rgb(16, 16, 16)')
    expect(m.image.startsWith('linear-gradient(rgb(16, 16, 16) 0px')).toBe(true)
    expect(m.image.endsWith('linear-gradient(rgb(15, 15, 15), rgb(15, 15, 15))')).toBe(true)
  })

  test('a colour scheme picked in Settings recolours everything, the browser bar too, and is kept on this device', async ({ page }) => {
    const look = () =>
      page.evaluate(() => ({
        scheme: document.documentElement.getAttribute('data-scheme'),
        accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
        // what an iPhone shows behind the clock, read with no dialog open (a dialog dims it)
        top: document.querySelector('[role=dialog]') ? 'dimmed' : getComputedStyle(document.body).backgroundColor,
        bar: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content,
      }))
    await open(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    const graphite = page.getByRole('button', { name: /^Graphite/ })
    const dusk = page.getByRole('button', { name: /^Dusk/ })
    await expect(graphite).toHaveAttribute('aria-pressed', 'true')
    await dusk.click()
    await expect(dusk).toHaveAttribute('aria-pressed', 'true')
    await expect(graphite).toHaveAttribute('aria-pressed', 'false')
    expect(await look()).toEqual({ scheme: 'dusk', accent: '#c99be0', top: 'dimmed', bar: '#110f12' })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    expect(await look()).toEqual({ scheme: 'dusk', accent: '#c99be0', top: 'rgb(17, 15, 18)', bar: '#110f12' })

    // A fresh start shows it from the first frame, on the PIN screen too (before anything is unlocked).
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
    expect(await look()).toEqual({ scheme: 'dusk', accent: '#c99be0', top: 'rgb(17, 15, 18)', bar: '#110f12' })

    // Back to the default: nothing is left behind.
    await enter(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    await graphite.click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    expect(await look()).toEqual({ scheme: null, accent: '#e8e8e8', top: 'rgb(16, 16, 16)', bar: '#101010' })
    expect(await page.evaluate(() => localStorage.getItem('canopy-os:theme'))).toBeNull()
  })

  test('the icon style switches every icon between thick and thin lines, and is kept on a fresh start', async ({ page }) => {
    const look = () =>
      page.evaluate(() => {
        const ic = (sel: string) => getComputedStyle(document.querySelector(sel)!).strokeWidth
        return {
          attr: document.documentElement.getAttribute('data-icons'),
          dock: ic('.dock .ic'),
          header: ic('.app-head .ic'),
          stored: localStorage.getItem('canopy-os:icons'),
        }
      })
    await open(page)
    expect(await look()).toEqual({ attr: null, dock: '2.4px', header: '2.4px', stored: null })
    await page.getByRole('button', { name: 'Settings' }).click()
    const bold = page.getByRole('button', { name: /^Rounded Bold/ })
    const line = page.getByRole('button', { name: /^Soft Line/ })
    await expect(bold).toHaveAttribute('aria-pressed', 'true')
    // each card previews its own weight, whatever is chosen
    const preview = (b: typeof bold) => b.locator('.ic').first().evaluate((el) => getComputedStyle(el).strokeWidth)
    expect([await preview(bold), await preview(line)]).toEqual(['2.4px', '1.4px'])
    await line.click()
    await expect(line).toHaveAttribute('aria-pressed', 'true')
    await expect(bold).toHaveAttribute('aria-pressed', 'false')
    expect([await preview(bold), await preview(line)]).toEqual(['2.4px', '1.4px'])
    await page.keyboard.press('Escape')
    expect(await look()).toEqual({ attr: 'line', dock: '1.4px', header: '1.4px', stored: 'line' })

    // A fresh start shows it from the first frame: already set on the PIN screen, before anything is unlocked.
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-icons'))).toBe('line')
    await enter(page)
    expect(await look()).toEqual({ attr: 'line', dock: '1.4px', header: '1.4px', stored: 'line' })

    // Back to the default: nothing is left behind.
    await page.getByRole('button', { name: 'Settings' }).click()
    await bold.click()
    await page.keyboard.press('Escape')
    expect(await look()).toEqual({ attr: null, dock: '2.4px', header: '2.4px', stored: null })
  })

  test('the logo next to the name is the shattered H in every colour scheme, on Home and on the PIN screen', async ({ page }) => {
    const logo = (sel: string) =>
      page.locator(`${sel} .logo img`).evaluate(async (img: HTMLImageElement) => {
        await img.decode()
        return `${img.getAttribute('src')} ${img.naturalWidth}`
      })
    await open(page)
    expect(await logo('.app-head')).toBe('img/logo.png 240')
    for (const [name, id] of [['Sage', 'sage'], ['Dusk', 'dusk'], ['Lagoon', 'lagoon'], ['Mist', 'mist'], ['Volt', 'volt']] as const) {
      await page.getByRole('button', { name: 'Settings' }).click()
      await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
      await page.keyboard.press('Escape')
      expect(await logo('.app-head'), id).toBe('img/logo.png 240')
    }
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
    expect(await logo('.lock-brand')).toBe('img/logo.png 240')
  })

  test('the icon on the phone and in the browser tab is the white H on black', async ({ page }) => {
    await open(page)
    const icons = await page.evaluate(async () => {
      const look = async (href: string) => {
        const img = new Image()
        img.src = href
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.naturalWidth
        c.height = img.naturalHeight
        const ctx = c.getContext('2d')!
        ctx.drawImage(img, 0, 0)
        const d = ctx.getImageData(0, 0, c.width, c.height).data
        let r = 0, g = 0, b = 0
        for (let i = 0; i < d.length; i += 4) [r, g, b] = [r + d[i], g + d[i + 1], b + d[i + 2]]
        const n = d.length / 4
        // mostly black, with a white mark: no colour, low average brightness, some bright pixels
        let white = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 200 && d[i + 2] > 200) white++
        const grey = Math.abs(r - g) / n < 4 && Math.abs(g - b) / n < 4
        return { size: img.naturalWidth, blackAndWhite: grey && (r + g + b) / 3 / n < 90 && white / n > 0.05 }
      }
      const link = (rel: string) => document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)!.getAttribute('href')!
      return { phone: await look(link('apple-touch-icon')), tab: await look(link('icon')) }
    })
    expect(icons).toEqual({ phone: { size: 180, blackAndWhite: true }, tab: { size: 64, blackAndWhite: true } })
  })

  test('an unknown icon style is ignored', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('canopy-os:icons', 'x" onload="alert(1)'))
    await open(page)
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-icons'))).toBeNull()
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.dock .ic')!).strokeWidth)).toBe('2.4px')
  })

  test('the dark scheme turns the whole app dark, the browser bar and the strip behind an iPhone clock too', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('button', { name: /^Volt/ }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    const m = await page.evaluate(() => {
      const css = (el: Element) => getComputedStyle(el)
      const card = document.querySelector('.tool, .proj-card, .card')
      return {
        scheme: document.documentElement.getAttribute('data-scheme'),
        colorScheme: css(document.documentElement).colorScheme,
        strip: css(document.body).backgroundColor,
        bar: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content,
        text: css(document.body).color,
        card: card ? css(card).backgroundColor : null,
      }
    })
    expect(m).toEqual({ scheme: 'volt', colorScheme: 'dark', strip: 'rgb(11, 11, 9)', bar: '#0b0b09', text: 'rgb(245, 245, 245)', card: expect.any(String) })
    expect(m.card).not.toBe('rgb(255, 255, 255)')
    // and it is still the scheme after a fresh start
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(11, 11, 9)')
    // the disabled Unlock button is greyed out, not a dim mustard, and stays grey under the pointer (or a tap)
    const go = page.locator('.lock-go')
    await expect(go).toBeDisabled()
    await go.hover()
    expect(await go.evaluate((el) => getComputedStyle(el).filter)).toBe('grayscale(1) brightness(0.8)')
  })

  test('an unknown or tampered scheme name falls back to the default colours', async ({ page }) => {
    const scheme = () => page.evaluate(() => document.documentElement.getAttribute('data-scheme'))
    await page.addInitScript(() => {
      if (sessionStorage.getItem('tampered')) return
      sessionStorage.setItem('tampered', '1')
      localStorage.setItem('canopy-os:theme', 'x" onload="alert(1)')
    })
    await open(page)
    expect(await scheme()).toBeNull()
    // A well-formed name the app does not know: the start-up script may set it, and the app then clears it.
    await page.evaluate(() => localStorage.setItem('canopy-os:theme', 'neon'))
    await page.reload()
    await enter(page)
    expect(await scheme()).toBeNull()
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe('#e8e8e8')
  })

  test('with a dialog open, the colour behind an iPhone clock is dimmed like the page, and comes back after', async ({ page }) => {
    const strip = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    await open(page)
    expect(await strip()).toBe('rgb(16, 16, 16)')
    await page.getByRole('button', { name: 'Settings' }).click()
    const dialog = page.getByRole('dialog', { name: 'Settings' })
    await expect(dialog).toBeVisible()
    // the scrim colour mixed over the top colour, the same as the veil over the page: darker than before
    const rgb = (await strip()).match(/[\d.]+/g)!.map(Number).slice(0, 3)
    for (const c of rgb) expect(c).toBeLessThan(12)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toBeHidden()
    expect(await strip()).toBe('rgb(16, 16, 16)')
  })

  test('on a small phone a tall sheet stops short of the top of the screen and scrolls inside', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 647 })
    await open(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    const dialog = page.getByRole('dialog', { name: 'Settings' })
    await expect(dialog).toBeVisible()
    const m = await dialog.evaluate((el) => ({ top: el.getBoundingClientRect().top, scrolls: el.scrollHeight > el.clientHeight }))
    expect(m.top).toBeGreaterThanOrEqual(47)
    expect(m.scrolls).toBe(true)
    await dialog.getByRole('button', { name: 'Lock now' }).scrollIntoViewIfNeeded()
    await expect(dialog.getByRole('button', { name: 'Lock now' })).toBeInViewport()
  })

  test('the page itself cannot scroll, so it cannot be dragged past its top or bottom', async ({ page }) => {
    await open(page, '#projects')
    const m = await page.evaluate(() => {
      const root = document.getElementById('root')!
      const css = (el: Element) => getComputedStyle(el)
      window.scrollTo(0, 500)
      return {
        docScrolls: document.documentElement.scrollHeight > window.innerHeight || window.scrollY !== 0,
        htmlOver: css(document.documentElement).overscrollBehaviorY,
        bodyOver: css(document.body).overscrollBehaviorY,
        rootOver: css(root).overscrollBehaviorY,
        rootScrolls: root.scrollHeight > root.clientHeight,
      }
    })
    expect(m).toEqual({ docScrolls: false, htmlOver: 'none', bodyOver: 'none', rootOver: 'none', rootScrolls: true })
  })
})

test('the built site ships a content security policy and nothing violates it', async ({ page }) => {
  const violations: string[] = []
  page.on('console', (msg) => {
    if (/Content Security Policy|Refused to/i.test(msg.text())) violations.push(msg.text())
  })
  await open(page)
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(csp).toContain("script-src 'self'")
  expect(csp).toContain("object-src 'none'")
  expect(csp).toContain("connect-src 'self'")
  expect(csp).toContain("font-src 'self'")
  for (const tab of ['Habits', 'Projects', 'Goals', 'Stats']) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: tab }).click()
  }
  expect(violations).toEqual([])
})

test.describe('PIN lock, after review', () => {
  test('the PIN field is not a password field, so password managers do not offer to save it', async ({ page }) => {
    await page.goto('./')
    const field = page.locator('#pin')
    await expect(field).toHaveAttribute('type', 'text')
    await expect(field).toHaveAttribute('inputmode', 'numeric')
    expect(await field.evaluate((el) => getComputedStyle(el).getPropertyValue('-webkit-text-security'))).toBe('disc')
    expect(await page.locator('input[type="password"]').count()).toBe(0)
  })

  test('locking keeps the page and a half-written dialog where they were', async ({ page }) => {
    await open(page, '#projects')
    await page.getByRole('button', { name: 'New task' }).first().click()
    await page.locator('#task-title').fill('Half-written task')
    // lock with the dialog open (the browser restoring the page from its back/forward cache locks it)
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
    await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
    // nothing of the app can be reached while locked, and its keyboard shortcuts are off
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.getByRole('navigation', { name: 'Sections' })).toBeHidden()
    await page.keyboard.press('Escape')
    await enter(page)
    await expect(page.locator('#task-title')).toHaveValue('Half-written task')
  })

  test('a swipe or wheel that starts on the bottom bar still scrolls the page', async ({ page }) => {
    await open(page, '#projects')
    const pill = page.locator('.dock-in')
    const box = (await pill.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, 600)
    await expect.poll(() => page.evaluate(() => document.getElementById('root')!.scrollTop)).toBeGreaterThan(100)
    await expect(page.getByRole('navigation', { name: 'Sections' })).toBeInViewport()
  })
})

test('installed as an app, the page is exactly screen-tall and the page itself still cannot scroll', async ({ browser }) => {
  // The iOS bug itself cannot be reproduced in this browser; this checks the fix leaves a correct screen alone.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } })
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }))
  await seed(page)
  await open(page)
  const m = await page.evaluate(() => {
    const html = document.documentElement
    const root = document.getElementById('root')!.getBoundingClientRect()
    window.scrollTo(0, 500)
    return {
      standalone: html.classList.contains('standalone'),
      html: Math.round(html.getBoundingClientRect().height),
      root: [Math.round(root.top), Math.round(root.bottom)],
      pageScrolled: window.scrollY,
      // the header starts below the status bar
      head: Math.round(document.querySelector('.app-head')!.getBoundingClientRect().top) >= 47,
    }
  })
  expect(m).toEqual({ standalone: true, html: 844, root: [0, 844], pageScrolled: 0, head: true })
  await ctx.close()
})

test('zooming is blocked', async ({ page }) => {
  await open(page)
  const m = await page.evaluate(() => ({
    viewport: document.querySelector('meta[name="viewport"]')!.getAttribute('content'),
    touchAction: getComputedStyle(document.documentElement).touchAction,
  }))
  expect(m.viewport).toContain('maximum-scale=1')
  expect(m.viewport).toContain('user-scalable=no')
  expect(m.touchAction).toBe('pan-x pan-y')
  // a pinch gesture is cancelled
  const cancelled = await page.evaluate(() => {
    const e = new Event('gesturestart', { cancelable: true })
    document.dispatchEvent(e)
    return e.defaultPrevented
  })
  expect(cancelled).toBe(true)
})
