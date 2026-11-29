/** A small, realistic data set dated relative to today, loaded into the browser before each test. */
import type { Page } from '@playwright/test'

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const day = (offset: number) => {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + offset)
  return ymd(d)
}
const ms = (offset: number) => Date.now() + offset * 864e5

export function seedData() {
  const base = ms(-40)
  const log = (days: number[]) => Object.fromEntries(days.map((n) => [day(n), 1]))
  return {
    habits: [
      { id: 'h1', name: 'Read 20 pages', color: 'violet', createdAt: base + 1, log: log([-5, -4, -3, -2, -1]) },
      { id: 'h2', name: 'Drink 2 L of water', color: 'sky', createdAt: base + 2, log: log([-3, -1]) },
    ],
    projects: [
      { id: 'p1', name: 'Portfolio website', color: 'moss', createdAt: base + 1 },
      { id: 'p2', name: 'Fitness reset', color: 'amber', createdAt: base + 2 },
    ],
    tasks: [
      { id: 't1', title: 'Design homepage mockup', projectId: 'p1', status: 'done', priority: 'high', due: day(-9), tags: ['Design'], blockedBy: [], notes: '', createdAt: base + 10, doneAt: ms(-8) },
      { id: 't2', title: 'Write case study', projectId: 'p1', status: 'doing', priority: 'high', due: day(0), tags: ['Writing'], blockedBy: [], notes: '', createdAt: base + 20, doneAt: null },
      { id: 't3', title: 'Build project pages', projectId: 'p1', status: 'todo', priority: 'med', due: day(3), tags: ['Code'], blockedBy: ['t2'], notes: '', createdAt: base + 30, doneAt: null },
      { id: 't4', title: 'Buy running shoes', projectId: 'p2', status: 'todo', priority: 'low', due: day(-2), tags: ['Gear'], blockedBy: [], notes: '', createdAt: base + 40, doneAt: null },
      { id: 't5', title: 'Reply to landlord', projectId: null, status: 'todo', priority: null, due: null, tags: [], blockedBy: [], notes: '', createdAt: base + 50, doneAt: null },
    ],
    goals: [
      { id: 'g1', title: 'Launch portfolio website', year: new Date().getFullYear(), q: Math.floor(new Date().getMonth() / 3) + 1, done: false, createdAt: base + 1 },
    ],
    routine: [{ id: 'r1', title: 'Make the bed', lastDone: null, createdAt: base + 1 }],
    events: [{ id: 'e1', title: 'Dentist check-up', date: day(4), createdAt: base + 1 }],
    statRuns: [],
    quests: [],
    focus: { days: {} },
    wheel: { scores: { health: 6, career: 7, money: 5, growth: 8, social: 6, family: 7, lifestyle: 5, mind: 6 }, updated: day(-7) },
    statQuiz: { active: false, index: 0, answers: [], order: [], startedAt: 0 },
    training: { cycleStart: null, baselineRunId: null, retakeDismissed: null },
  }
}

export type Seed = ReturnType<typeof seedData>

let seedCount = 0

/**
 * Loads data into the browser before the app starts, once per browser context (a reload keeps whatever
 * the test changed). Calling it again in a test replaces the default seed with that test's own data.
 */
export async function seed(page: Page, data: object = seedData()): Promise<void> {
  const mark = `seeded:${++seedCount}`
  await page.addInitScript(
    ([json, key]) => {
      if (sessionStorage.getItem(key)) return
      localStorage.setItem('canopy-os:data', json)
      sessionStorage.setItem(key, '1')
    },
    [JSON.stringify(data), mark] as const,
  )
  // Fonts come from Google; tests should not depend on the network.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort())
}

export const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('canopy-os:data') ?? '{}'))

export const today = () => day(0)
