import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { addDaysYmd, today } from '../../lib/dates'
import { newTask } from '../../lib/selectors'
import { resetForTests } from '../../lib/store'
import type { EventItem, Goal, Habit, Project, Quest, Task } from '../../lib/types'
import type { HomeChip } from './chips'
import { HomeView } from './HomeView'
import { searchHome } from './search'

const Home: FunctionComponent<{ initial?: HomeChip }> = HomeView

/** The view (on the given chip) as static HTML, with React's escaped apostrophes turned back into plain ones. */
const render = (initial?: HomeChip): string => renderToStaticMarkup(createElement(Home, { initial })).replaceAll('&#x27;', "'")

const day = today()
const task = (id: string, o: Partial<Omit<Task, 'id'>>): Task => ({ ...newTask(o), id })
const habit = (id: string, name: string, log: Record<string, number> = {}): Habit => ({ id, name, color: 'moss', createdAt: 1, log })
const project = (id: string, name: string): Project => ({ id, name, color: 'sky', createdAt: 1 })
const event = (id: string, title: string, date: string): EventItem => ({ id, title, date, createdAt: 1 })

beforeEach(() => resetForTests())

describe('HomeView', () => {
  it('shows the header, search, chips and an empty Today on a fresh workspace', () => {
    const html = render()
    expect(html).toContain('<b>Harmony OS</b>')
    expect(html).toContain('id="home-search"')
    expect(html).toContain('placeholder="Search tasks, habits, goals…"')
    const chips = [...html.matchAll(/<button type="button" class="chip-tab" aria-pressed="(true|false)">.*?<\/svg>([^<]+)<\/button>/g)]
    expect(chips.map((m) => [m[2], m[1]])).toEqual([
      ['Today', 'true'],
      ['Habits', 'false'],
      ['Tasks', 'false'],
      ['Reminders', 'false'],
      ['Focus', 'false'],
    ])
    expect(html).toContain('>Projects</h2>')
    expect(html).toContain('href="#projects" aria-label="All projects"')
    expect(html).toContain('Start your first project')
    expect(html).toContain('>Schedule</h2>')
    expect(html).toContain('<span>Plan your day,</span> <span>keep your streaks.</span>')
    expect(html.match(/class="date-pill/g)).toHaveLength(7)
    expect(html).toContain('Nothing planned for today.')
    expect(html).toContain('>Open schedule</a>')
    expect(html).toContain('id="home-time-h">Time</h2>')
    // gone from Home: the photo cards and the wheel of life
    expect(html).not.toContain('class="space"')
    expect(html).not.toContain('Wheel')
    expect(html).not.toContain('example data')
  })

  it("fills Today with the projects and the day's tasks, reminders and habits", () => {
    resetForTests({
      projects: [project('p1', 'Website')],
      habits: [habit('h1', 'Read', { [day]: 1 }), habit('h2', 'Walk')],
      tasks: [
        task('t1', { title: 'Pay rent', due: day, projectId: 'p1', priority: 'high' }),
        task('t2', { title: 'Old bill', due: addDaysYmd(day, -2) }),
        task('t3', { title: 'Next week thing', due: addDaysYmd(day, 3), projectId: 'p1' }),
        task('t4', { title: 'Shipped', status: 'done', doneAt: 1, projectId: 'p1' }),
      ],
      events: [event('e1', 'Dentist', day), event('e2', 'Birthday', addDaysYmd(day, 1))],
    })
    const html = render()
    // project card
    expect(html).toContain('<a class="pc-title" href="#projects">Website</a>')
    expect(html).toContain('aria-label="Edit Website"')
    expect(html).toContain('Next: Today')
    expect(html).toContain('2 open tasks')
    expect(html).toContain('>1/3</span>')
    // today's plan: due and late tasks, today's reminder, habits with a checkbox named after the habit
    expect(html).toContain('aria-label="Done: Pay rent"')
    expect(html).toContain('aria-label="Done: Old bill"')
    expect(html).toContain('2d late')
    expect(html).not.toContain('Done: Next week thing')
    expect(html).toContain('Dentist')
    expect(html).not.toContain('Birthday')
    expect(html).toContain('<input type="checkbox" class="ck lg" aria-label="Read" checked=""/>')
    expect(html).toContain('<input type="checkbox" class="ck lg" aria-label="Walk"/>')
    // the ring: 1 habit done out of 2 tasks + 2 habits
    expect(html).toContain('aria-label="1 of 4 done today"')
    // tomorrow's pill is marked as having something planned
    expect(html).toMatch(/aria-label="[A-Za-z]+ \d+ [A-Za-z]+, 1 thing planned"/)
  })

  it('offers to clear example data on Today', () => {
    resetForTests({ habits: [{ ...habit('h1', 'Read'), example: true }] })
    expect(render()).toContain('>Clear examples</button>')
  })

  it("Habits: today's checklist, and today's quests with the Training link while quests run", () => {
    resetForTests({ habits: [habit('h1', 'Read', { [day]: 1 }), habit('h2', 'Walk')] })
    let html = render('habits')
    expect(html).toContain("Today's habits</h2>")
    expect(html).toContain('<b class="num">1</b> of <span class="num">2</span> done today')
    expect(html).toContain('aria-label="Read"')
    expect(html).toContain('aria-label="Walk"')
    expect(html).not.toContain("Today's quests")

    const quest: Quest = {
      id: 'q1', stat: 'dis', title: 'Plan tomorrow', custom: false, kind: 'daily', unit: '', weeklyTarget: 0,
      log: {}, startedAt: day, runId: null, active: true, endedAt: null, createdAt: 1,
    }
    resetForTests({ quests: [quest] })
    html = render('habits')
    expect(html).toContain("Today's quests</h2>")
    expect(html).toContain('<a href="#stats-training">Training</a>')
    expect(html).toContain('id="quest-check-compact-q1"')
    expect(html).toContain('No habits yet. Add the first one and tick it off here every day.')
  })

  it('Tasks: quick to-dos with their add row, and the week as task cards', () => {
    let html = render('tasks')
    expect(html).toContain("Small things that don't belong to a project land here.")
    expect(html).toContain('id="quick-add"')
    expect(html).toContain('Nothing due this week. Tasks with a due date up to Sunday appear here.')

    resetForTests({
      tasks: [
        task('t1', { title: 'Pay rent', due: day }),
        task('t2', { title: 'Old chore', status: 'done', doneAt: 1 }),
      ],
    })
    html = render('tasks')
    expect(html).toContain('<button type="button" aria-pressed="true">This week</button>')
    expect(html).toContain('class="task-card bar-l c-stone"')
    // the quick list and the card each have a checkbox for it
    expect(html.match(/aria-label="Done: Pay rent"/g)).toHaveLength(2)
    expect(html).not.toContain('Old chore')
  })

  it('Reminders: upcoming ones with when they are, and the add row', () => {
    resetForTests({ events: [event('e1', 'Dentist', addDaysYmd(day, 1)), event('e2', 'Gone', addDaysYmd(day, -1))] })
    const html = render('reminders')
    expect(html).toContain('Dentist')
    expect(html).toContain('Tomorrow')
    expect(html).not.toContain('Gone')
    expect(html).toContain('aria-label="Remove Dentist"')
    expect(html).toContain('id="event-add"')
    expect(html).toContain('id="event-add-date"')
  })

  it('Focus: the timer card with its time, mode chips and Start button', () => {
    const html = render('focus')
    expect(html).toContain('aria-label="Focus timer"')
    expect(html).toMatch(/<div class="time" role="timer" aria-label="Focus time left">\d\d:\d\d<\/div>/)
    expect(html).toMatch(/<\/svg>Start<\/button>/)
    expect(html).toContain('aria-label="Timer lengths"')
    expect(html).toContain('>Short break</button>')
  })
})

describe('searchHome', () => {
  const data = {
    tasks: [task('t1', { title: 'Call the bank', tags: ['Money'] }), task('t2', { title: 'Bank statement', status: 'done', doneAt: 1 })],
    habits: [habit('h1', 'Drink water')],
    projects: [project('p1', 'Español B1')],
    goals: [{ id: 'g1', title: 'Save money', year: 2026, q: 4, done: false, createdAt: 1 } satisfies Goal],
    events: [event('e1', 'Bank holiday', addDaysYmd(day, 2))],
  }

  it('finds nothing for an empty query', () => {
    expect(searchHome(data, '  ', day)).toEqual([])
  })

  it('matches titles and tags in every kind, open tasks first', () => {
    expect(searchHome(data, 'bank', day).map((h) => `${h.kind}:${h.id}`)).toEqual(['task:t1', 'task:t2', 'reminder:e1'])
    expect(searchHome(data, 'money', day).map((h) => `${h.kind}:${h.id}`)).toEqual(['task:t1', 'goal:g1'])
  })

  it('ignores case and accents, and says where each hit lives', () => {
    const [p] = searchHome(data, 'ESPANOL', day)
    expect(p).toEqual({ kind: 'project', id: 'p1', title: 'Español B1', detail: 'Project · 0 open tasks' })
    expect(searchHome(data, 'water', day)[0].detail).toBe('Habit · No streak yet')
    expect(searchHome(data, 'holiday', day)[0].detail).toBe('Reminder · In 2 days')
    expect(searchHome(data, 'statement', day)[0].detail).toBe('Quick to-do · No date · Done')
  })
})
