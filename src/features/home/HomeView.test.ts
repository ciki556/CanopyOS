import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { addDaysYmd, today } from '../../lib/dates'
import { newTask } from '../../lib/selectors'
import { resetForTests } from '../../lib/store'
import type { EventItem, Goal, Habit, Project, Quest, Task } from '../../lib/types'
import { HomeDetailScreen, HomeView } from './HomeView'
import { searchHome } from './search'
import type { HomeChip, HomeDetail } from './tools'

const Home: FunctionComponent<{ initial?: HomeChip }> = HomeView

/** Static HTML with React's escaped apostrophes turned back into plain ones. */
const clean = (html: string): string => html.replaceAll('&#x27;', "'")
/** Home itself, on the given chip. */
const render = (initial?: HomeChip): string => clean(renderToStaticMarkup(createElement(Home, { initial })))
/** One of Home's detail screens (#home-<id>). */
const detail = (id: HomeDetail): string => clean(renderToStaticMarkup(createElement(HomeDetailScreen, { id })))
/** The tool cards shown, in order. */
const cards = (html: string): string[] => [...html.matchAll(/data-tool="([a-z]+)"/g)].map((m) => m[1])

const day = today()
const task = (id: string, o: Partial<Omit<Task, 'id'>>): Task => ({ ...newTask(o), id })
const habit = (id: string, name: string, log: Record<string, number> = {}): Habit => ({ id, name, color: 'moss', createdAt: 1, log })
const project = (id: string, name: string): Project => ({ id, name, color: 'sky', createdAt: 1 })
const event = (id: string, title: string, date: string): EventItem => ({ id, title, date, createdAt: 1 })

beforeEach(() => resetForTests())

describe('HomeView', () => {
  it('shows the header row, the title, the chips and every tool card on a fresh workspace', () => {
    const html = render()
    // header row: the logo with the app's name for screen readers, then bell, add and settings
    expect(html).toMatch(/<header class="app-head">.*<span class="sr-only">Havoc<\/span>/)
    expect(html).toContain('href="#home-reminders" aria-label="Reminders"')
    expect(html).toContain('aria-label="Add"')
    expect(html).toContain('class="round-btn" aria-label="Settings"')
    // the logo shows once, on the left; Settings is the gear, not a second logo
    const head = html.match(/<header class="app-head">.*?<\/header>/)![0]
    expect(head.match(/img\/logo\.png/g) ?? []).toHaveLength(1)
    expect(html).not.toContain('avatar-btn')
    // title block
    expect(html).toMatch(/<div class="title-block big">.*<h1>Havoc<\/h1>/)
    expect(html).toMatch(/Good (morning|afternoon|evening)|Late night/)
    // no search on Home
    expect(html).not.toContain('home-search')
    expect(html).not.toContain('type="search"')
    const chips = [...html.matchAll(/<button type="button" class="chip-tab" aria-pressed="(true|false)">([^<]+)<\/button>/g)]
    expect(chips.map((m) => [m[2], m[1]])).toEqual([
      ['All', 'true'],
      ['Today', 'false'],
      ['Habits', 'false'],
      ['Tasks', 'false'],
      ['Focus', 'false'],
      ['Plans', 'false'],
      ['Stats', 'false'],
    ])
    expect(cards(html)).toEqual(['today', 'focus', 'habits', 'tasks', 'reminders', 'projects', 'goals', 'stats', 'time'])
    // each card opens its tool with a light pill named after it
    for (const [href, name] of [
      ['#home-today', "See today's schedule"],
      ['#home-focus', 'Open the focus timer'],
      ['#home-habits', "Tick today's habits"],
      ['#home-tasks', 'See tasks'],
      ['#home-reminders', 'See reminders'],
      ['#projects', 'Open projects'],
      ['#goals', 'Open goals'],
      ['#stats-test', 'Take the Stat Check test'],
      ['#home-time', 'See how much time has gone'],
    ])
      expect(html).toContain(`<a class="tool-go" href="${href}" aria-label="${name}">`)
    // the focus card starts the timer itself; the time card keeps the clock
    expect(html).toContain('aria-label="Start focus timer"')
    expect(html).toMatch(/<span class="time num" role="timer" aria-label="Focus time left">\d\d:\d\d<\/span>/)
    expect(html).toContain('aria-label="Clock showing')
    expect(html).toContain('No result yet')
    expect(html).not.toContain('example data')
  })

  it('shows only the cards of the chosen chip', () => {
    expect(cards(render('today'))).toEqual(['today', 'habits', 'tasks', 'reminders', 'time'])
    expect(cards(render('habits'))).toEqual(['habits', 'stats'])
    expect(cards(render('tasks'))).toEqual(['tasks', 'projects'])
    expect(cards(render('focus'))).toEqual(['focus', 'time'])
    expect(cards(render('plans'))).toEqual(['projects', 'goals'])
    expect(cards(render('stats'))).toEqual(['stats'])
  })

  it('fills the cards from the data, and today\'s habit dots are checkboxes named after the habit', () => {
    resetForTests({
      projects: [project('p1', 'Website')],
      habits: [habit('h1', 'Read', { [day]: 1 }), habit('h2', 'Walk')],
      tasks: [
        task('t1', { title: 'Pay rent', due: day, projectId: 'p1', priority: 'high' }),
        task('t2', { title: 'Old bill', due: addDaysYmd(day, -2) }),
        task('t4', { title: 'Shipped', status: 'done', doneAt: 1, projectId: 'p1' }),
      ],
      events: [event('e1', 'Dentist', addDaysYmd(day, 2))],
    })
    const html = render()
    // Today: 1 habit done of 2 tasks + 2 habits; the overdue tag
    expect(html).toContain('<b class="num">1 of 4</b> done today')
    expect(html).toContain('<li class="fact t-red">1 overdue</li>')
    // Habits: a checkbox for today per habit
    expect(html).toContain('<input type="checkbox" class="v-dot-ck" aria-label="Read" checked=""/>')
    expect(html).toContain('<input type="checkbox" class="v-dot-ck" aria-label="Walk"/>')
    // Tasks, Reminders, Projects
    expect(html).toContain('Old bill')
    expect(html).toContain('<b>In 2 days</b>: Dentist')
    expect(html).toContain('<li class="fact">Website 1/2</li>')
    // the bell has a dot: a reminder within three days
    expect(html).toContain('aria-label="Reminders: something is due soon"')
    expect(html).toContain('class="badge-dot"')
  })

  it('offers to clear example data on Home and on Today', () => {
    resetForTests({ habits: [{ ...habit('h1', 'Read'), example: true }] })
    expect(render()).toContain('>Clear examples</button>')
    expect(detail('today')).toContain('>Clear examples</button>')
  })
})

describe("Home's detail screens", () => {
  it('each has a header back to Home and its own title', () => {
    for (const [id, title] of [
      ['today', 'Today'],
      ['focus', 'Focus timer'],
      ['habits', "Today's habits"],
      ['tasks', 'Tasks'],
      ['reminders', 'Reminders'],
      ['time', 'Time'],
    ] as const) {
      const html = detail(id)
      expect(html, id).toContain('<header class="screen-head"><a class="round-btn" href="#home" aria-label="Back to Home"')
      expect(html, id).toContain(`<h1>${title}</h1>`)
    }
  })

  it('Today: projects and the schedule, empty on a fresh workspace', () => {
    const html = detail('today')
    expect(html).toContain('>Projects</h2>')
    expect(html).toContain('href="#projects" aria-label="All projects"')
    expect(html).toContain('Start your first project')
    expect(html).toContain('>Schedule</h2>')
    expect(html.match(/class="date-pill/g)).toHaveLength(7)
    expect(html).toContain('Nothing planned for today.')
    expect(html).toContain('>Open schedule</a>')
  })

  it("Today: the projects and the day's tasks, reminders and habits", () => {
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
    const html = detail('today')
    expect(html).toContain('<a class="pc-title" href="#projects">Website</a>')
    expect(html).toContain('aria-label="Edit Website"')
    expect(html).toContain('Next: Today')
    expect(html).toContain('2 open tasks')
    expect(html).toContain('>1/3</span>')
    expect(html).toContain('aria-label="Done: Pay rent"')
    expect(html).toContain('aria-label="Done: Old bill"')
    expect(html).toContain('2d late')
    expect(html).not.toContain('Done: Next week thing')
    expect(html).toContain('Dentist')
    expect(html).not.toContain('Birthday')
    expect(html).toContain('<input type="checkbox" class="ck lg" aria-label="Read" checked=""/>')
    expect(html).toContain('<input type="checkbox" class="ck lg" aria-label="Walk"/>')
    expect(html).toContain('aria-label="1 of 4 done today"')
    expect(html).toMatch(/aria-label="[A-Za-z]+ \d+ [A-Za-z]+, 1 thing planned"/)
  })

  it("Habits: today's checklist, and today's quests with the Training link while quests run", () => {
    resetForTests({ habits: [habit('h1', 'Read', { [day]: 1 }), habit('h2', 'Walk')] })
    let html = detail('habits')
    expect(html).toContain('<p class="title-1">1 of 2 done</p>')
    expect(html).toContain('<b class="num">1</b> of <span class="num">2</span> done today')
    expect(html).toContain('aria-label="Read"')
    expect(html).toContain('aria-label="Walk"')
    expect(html).not.toContain("Today's quests")

    const quest: Quest = {
      id: 'q1', stat: 'dis', title: 'Plan tomorrow', custom: false, kind: 'daily', unit: '', weeklyTarget: 0,
      log: {}, startedAt: day, runId: null, active: true, endedAt: null, createdAt: 1,
    }
    resetForTests({ quests: [quest] })
    html = detail('habits')
    expect(html).toContain("Today's quests</h2>")
    expect(html).toContain('<a href="#stats-training">Training</a>')
    expect(html).toContain('id="quest-check-compact-q1"')
    expect(html).toContain('No habits yet. Add the first one and tick it off here every day.')
  })

  it('Tasks: quick to-dos with their add row, and the week as task cards', () => {
    let html = detail('tasks')
    expect(html).toContain("Small things that don't belong to a project land here.")
    expect(html).toContain('id="quick-add"')
    expect(html).toContain('Nothing due this week. Tasks with a due date up to Sunday appear here.')

    resetForTests({
      tasks: [
        task('t1', { title: 'Pay rent', due: day }),
        task('t2', { title: 'Old chore', status: 'done', doneAt: 1 }),
      ],
    })
    html = detail('tasks')
    expect(html).toContain('<button type="button" aria-pressed="true">This week</button>')
    expect(html).toContain('class="task-card bar-l c-stone"')
    // the quick list and the card each have a checkbox for it
    expect(html.match(/aria-label="Done: Pay rent"/g)).toHaveLength(2)
    expect(html).not.toContain('Old chore')
  })

  it('Reminders: upcoming ones with when they are, and the add row', () => {
    resetForTests({ events: [event('e1', 'Dentist', addDaysYmd(day, 1)), event('e2', 'Gone', addDaysYmd(day, -1))] })
    const html = detail('reminders')
    expect(html).toContain('<p class="title-1">1 coming up</p>')
    expect(html).toContain('Dentist')
    expect(html).toContain('Tomorrow')
    expect(html).not.toContain('Gone')
    expect(html).toContain('aria-label="Remove Dentist"')
    expect(html).toContain('id="event-add"')
    expect(html).toContain('id="event-add-date"')
  })

  it('Focus: the timer card with its time, mode chips and Start button', () => {
    const html = detail('focus')
    expect(html).toContain('aria-label="Focus timer"')
    expect(html).toMatch(/<div class="time" role="timer" aria-label="Focus time left">\d\d:\d\d<\/div>/)
    expect(html).toMatch(/<\/svg>Start<\/button>/)
    expect(html).toContain('aria-label="Timer lengths"')
    expect(html).toContain('>Short break</button>')
  })

  it('Time: the clock and the bars', () => {
    const html = detail('time')
    expect(html).toContain('aria-label="Clock showing')
    expect(html).toContain('aria-label="Year ')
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
