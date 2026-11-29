import { expect, test, type Page } from '@playwright/test'
import { saved, seed, seedData, today } from './seed'

const noSidewaysScroll = async (page: Page) => {
  const [content, viewport] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(content, 'the page must not scroll sideways').toBeLessThanOrEqual(viewport)
}

test.beforeEach(async ({ page }) => {
  await seed(page)
})

test.describe('bottom bar', () => {
  test('has the five tabs and switches between them', async ({ page }) => {
    await page.goto('./')
    const bar = page.getByRole('navigation', { name: 'Sections' })
    await expect(bar.getByRole('link')).toHaveCount(5)
    await expect(bar.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')

    for (const [tab, heading] of [
      ['Habits', 'Habit Tracker'],
      ['Projects', 'Projects & Tasks'],
      ['Goals', 'Goals'],
      ['Stats', 'Stat Check'],
    ] as const) {
      await bar.getByRole('link', { name: tab }).click()
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      await expect(bar.getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'page')
      await noSidewaysScroll(page)
    }
    await bar.getByRole('link', { name: 'Home' }).click()
    await expect(page.getByText("Today's-Habits")).toBeVisible()
    await noSidewaysScroll(page)
  })

  test('stays on screen while the page scrolls', async ({ page }) => {
    await page.goto('./#projects')
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(page.getByRole('navigation', { name: 'Sections' })).toBeInViewport()
  })
})

test.describe('habits', () => {
  test('ticking a habit on Home is saved and survives a reload', async ({ page }) => {
    await page.goto('./')
    const box = page.getByRole('checkbox', { name: 'Read 20 pages' })
    await expect(box).not.toBeChecked()
    await box.check()
    expect((await saved(page)).habits.find((h: { id: string }) => h.id === 'h1').log[today()]).toBe(1)
    await page.reload()
    await expect(page.getByRole('checkbox', { name: 'Read 20 pages' })).toBeChecked()
  })

  test('the weekly grid adds a habit', async ({ page }) => {
    await page.goto('./#habits')
    await page.locator('#habit-add').fill('Stretch for 10 minutes')
    await page.locator('#habit-add').press('Enter')
    await expect(page.getByRole('button', { name: 'Stretch for 10 minutes' })).toBeVisible()
    expect((await saved(page)).habits).toHaveLength(3)
  })
})

test.describe('projects', () => {
  test('adds a task, edits it in the dialog and shows the change', async ({ page }) => {
    await page.goto('./#projects')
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
    await page.goto('./#projects')
    await page.getByRole('checkbox', { name: 'Done: Buy running shoes' }).check()
    const task = (await saved(page)).tasks.find((t: { id: string }) => t.id === 't4')
    expect(task.status).toBe('done')
    expect(task.doneAt).toBeGreaterThan(0)
  })

  test('the board and throughput tabs render', async ({ page }) => {
    await page.goto('./#projects')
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
    await page.goto('./#goals')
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
    await page.goto('./')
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
    await page.goto('./#stats')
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
    await expect(page.locator('.stat-row')).toHaveCount(10)
    await page.getByRole('tab', { name: 'History' }).click()
    await expect(page.getByRole('button', { name: 'Open' })).toHaveCount(1)
    await noSidewaysScroll(page)
  })

  test('progress survives closing the app mid-test, and Back returns to the previous question', async ({ page }) => {
    await page.goto('./#stats')
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    for (let i = 0; i < 5; i++) await page.locator('.opt').first().click()
    await expect(page.getByText('Question 6 of 32')).toBeVisible()
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page.getByText('Question 5 of 32')).toBeVisible()
    await expect(page.locator('.opt.on')).toHaveCount(1)

    await page.reload()
    await page.getByRole('button', { name: /^Continue/ }).click()
    await expect(page.getByText('Question 5 of 32')).toBeVisible()
    await answerAll(page, 4)
    expect((await saved(page)).statRuns).toHaveLength(1)
  })

  test('a second run shows the change since the first', async ({ page }) => {
    await page.goto('./#stats')
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await answerAll(page)
    await page.getByRole('button', { name: 'Retake' }).click()
    await page.getByRole('button', { name: 'Retake the test' }).click()
    await answerAll(page)
    expect((await saved(page)).statRuns).toHaveLength(2)
    await expect(page.locator('.stat-row .delta').first()).toBeVisible()
  })

  test('draws the share card', async ({ page }) => {
    await page.goto('./#stats')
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
    await page.goto('./#stats')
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
    await page.getByRole('tab', { name: 'Training' }).click()
    await expect(page.locator(`#quest-check-full-${daily.id}`)).toBeChecked()

    // the same check-in shows on Home
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Home' }).click()
    await expect(page.getByText("Today's-Quests")).toBeVisible()
    await expect(page.locator(`#quest-check-compact-${daily.id}`)).toBeChecked()
  })

  test('a counter quest adds up towards its weekly target', async ({ page }) => {
    const data = withRun()
    const quest = {
      id: 'qc', stat: 'cha', title: 'Start 3 conversations with strangers this week (gym, class, shop).', custom: false, kind: 'count',
      unit: 'conversations started', weeklyTarget: 3, log: {}, startedAt: today(), runId: 'run1', active: true, endedAt: null, createdAt: Date.now(),
    }
    await seed(page, { ...data, quests: [quest], training: { cycleStart: today(), baselineRunId: 'run1', retakeDismissed: null } })
    await page.goto('./#stats')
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
    await page.goto('./#projects')
    await noSidewaysScroll(page)
    await page.getByRole('tab', { name: 'Board' }).click()
    await noSidewaysScroll(page)
    await page.getByRole('tab', { name: 'Throughput' }).click()
    await noSidewaysScroll(page)
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Home' }).click()
    await noSidewaysScroll(page)
  })

  test('a dialog keeps keyboard focus inside and hands it back when closed', async ({ page }) => {
    await page.goto('./#goals')
    const opener = page.getByRole('button', { name: 'New goal' })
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
    await page.goto('./#stats-training')
    await expect(page.getByRole('tab', { name: 'Training' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByText('Day 1 of 30')).toBeVisible()

    await page.getByRole('tab', { name: 'History' }).click()
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Home' }).click()
    await page.getByRole('link', { name: 'Training' }).click()
    await expect(page.getByText('Day 1 of 30')).toBeVisible()
  })

  test('two tabs stay in step instead of overwriting each other', async ({ page, context }) => {
    await page.goto('./')
    const other = await context.newPage()
    await other.goto('./')
    await other.getByRole('checkbox', { name: 'Read 20 pages' }).check()
    await expect(page.getByRole('checkbox', { name: 'Read 20 pages' })).toBeChecked()
    await page.getByRole('checkbox', { name: 'Drink 2 L of water' }).check()
    const data = await saved(page)
    expect(data.habits.find((h: { id: string }) => h.id === 'h1').log[today()]).toBe(1)
    expect(data.habits.find((h: { id: string }) => h.id === 'h2').log[today()]).toBe(1)
  })

  test('the four Stat Check sub-tabs fit a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.goto('./#stats')
    const tab = page.getByRole('tab', { name: 'Training' })
    const box = await tab.boundingBox()
    expect(box!.x + box!.width).toBeLessThanOrEqual(360)
    await noSidewaysScroll(page)
  })
})

test('a double-tap on the last answer still lands on the results', async ({ page }) => {
  await seed(page)
  await page.goto('./#stats')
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
