import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { today } from '../../lib/dates'
import { newTask } from '../../lib/selectors'
import { resetForTests } from '../../lib/store'
import type { StatValues } from '../../lib/types'
import { HomeView } from './HomeView'

/** The view as static HTML, with React's escaped apostrophes turned back into plain ones. */
const render = (): string => renderToStaticMarkup(createElement(HomeView)).replaceAll('&#x27;', "'")

const spaceStats = (html: string): string[] => [...html.matchAll(/<span class="space-stat">([^<]*)<\/span>/g)].map((m) => m[1])

beforeEach(() => resetForTests())

describe('HomeView', () => {
  it('shows the four spaces, every panel and its empty state on a fresh workspace', () => {
    const html = render()
    expect([...html.matchAll(/<a class="space" href="(#\w+)">/g)].map((m) => m[1])).toEqual(['#habits', '#projects', '#goals', '#stats'])
    expect(html).toContain('<img src="img/stats.jpg" alt="" loading="lazy"/>')
    expect(spaceStats(html)).toEqual(['Build your daily routine', "Plan what you're working on", "Set this quarter's goals", 'Check your ten stats'])
    for (const label of ["Today's-Habits", "Mini-To-Do's", 'Reminders / Events', 'Task-Manager', 'Wheel-of-Life']) {
      expect(html).toContain(`<span>${label}</span>`)
    }
    expect(html).toContain('No habits yet. Add the first one with “New habit” and tick it off here every day.')
    expect(html).toContain("Small things that don't belong to a project land here.")
    expect(html).toContain('Birthdays, appointments and deadlines show up here until the day passes.')
    expect(html).toContain('Nothing due this week. Tasks with a due date up to Sunday appear here.')
    expect(html).toContain('Rate eight areas of your life from 1 to 10 to see where to put your energy.')
    expect(html).toContain('id="quick-add"')
    expect(html).toContain('id="event-add"')
    expect(html).toContain('id="event-add-date"')
    expect(html).toContain('aria-label="Focus timer"')
  })

  it('summarises each space from saved data', () => {
    const day = today()
    const values: StatValues = { cre: 50, com: 50, cha: 50, log: 80, tec: 90, vis: 50, dis: 50, lrn: 50, grt: 50, biz: 50 }
    resetForTests({
      habits: [
        { id: 'h1', name: 'Read', color: 'moss', createdAt: 1, log: { [day]: 1 } },
        { id: 'h2', name: 'Walk', color: 'amber', createdAt: 2, log: {} },
      ],
      tasks: [
        { ...newTask({ title: 'Pay rent', due: day }), id: 't1' },
        { ...newTask({ title: 'Call the dentist' }), id: 't2' },
        { ...newTask({ title: 'Old chore', status: 'done', doneAt: 1 }), id: 't3' },
      ],
      statRuns: [
        { id: 'r1', date: 1, values: { ...values, tec: 10 }, answers: [] },
        { id: 'r2', date: 2, values, answers: [] },
      ],
      wheel: { scores: { health: 7 } },
    })
    const html = render()
    const stats = spaceStats(html)
    expect(stats[0]).toBe('1 of 2 done today')
    expect(stats[1]).toBe('2 open tasks · 1 due now')
    expect(stats[3]).toBe('Lv. 57 · Builder / Strategist')
    // Quick list: open tasks without a project, but not ones finished on an earlier day.
    expect(html).toContain('aria-label="Done: Pay rent"')
    expect(html).not.toContain('Old chore')
    // A scored wheel swaps the prompt for an "Update" link.
    expect(html).toContain('>Update</a>')
    expect(html).not.toContain('Rate eight areas of your life')
  })
})
