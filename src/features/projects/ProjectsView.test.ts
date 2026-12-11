import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { addDays, ymd } from '../../lib/dates'
import { newTask } from '../../lib/selectors'
import { resetForTests } from '../../lib/store'
import type { Project, Task } from '../../lib/types'
import { AllTasks } from './AllTasks'
import { Board } from './Board'
import { ByProject } from './ByProject'
import { Insights } from './Insights'
import { loadRows, punctuality, weeklyDone } from './logic'
import { ProjectsView } from './ProjectsView'

const html = <P extends object>(view: FunctionComponent<P>, props: P): string => renderToStaticMarkup(createElement(view, props))
const count = (text: string, part: string): number => text.split(part).length - 1

const day = (offset: number): string => ymd(addDays(new Date(), offset))
const task = (id: string, o: Partial<Omit<Task, 'id'>>): Task => ({ ...newTask({ title: id, ...o }), id })

const projects: Project[] = [
  { id: 'p1', name: 'Portfolio', color: 'moss', createdAt: 1 },
  { id: 'p2', name: 'Marathon', color: 'amber', createdAt: 2 },
]
const tasks: Task[] = [
  task('t1', { title: 'Design mockup', projectId: 'p1', status: 'done', due: day(-9), doneAt: Date.now(), createdAt: 1 }),
  task('t2', { title: 'Write case study', projectId: 'p1', status: 'doing', priority: 'high', due: day(0), createdAt: 2 }),
  task('t3', { title: 'Build pages', projectId: 'p1', priority: 'med', due: day(3), blockedBy: ['t2'], createdAt: 3 }),
  task('t4', { title: 'Buy shoes', projectId: 'p2', due: day(-2), createdAt: 4 }),
  task('t5', { title: 'Reply to landlord', createdAt: 5 }),
  task('t6', { title: 'Orphaned task', projectId: 'deleted', createdAt: 6 }),
]

beforeEach(() => resetForTests({ projects, tasks }))

describe('ProjectsView', () => {
  it('shows the screen header with the new-task button, the counts, four chip tabs, "New project" and the hide-done switch', () => {
    const out = html(ProjectsView, {})
    expect(out).toContain('<h1>Projects</h1>')
    expect(out).toContain('aria-label="Back to Home"')
    expect(out).toMatch(/<button type="button" class="round-btn green" aria-label="New task" title="New task">/)
    expect(out).toContain('<p class="title-1"><span class="pv-sum">2 projects · 5 open tasks<span class="late"> · 1 overdue</span></span></p>')
    expect(out).toContain('New project</button>')
    expect(out).toContain('<div class="tabs pv-tabs" role="tablist"')
    expect([...out.matchAll(/role="tab" aria-selected="(true|false)"><svg[^>]*>.*?<\/svg>([^<]+)</g)].map((m) => [m[2], m[1]])).toEqual([
      ['By project', 'true'],
      ['Board', 'false'],
      ['All', 'false'],
      ['Throughput', 'false'],
    ])
    expect(out).toContain('<label class="pv-toggle">Hide done<input id="hide-done" type="checkbox" class="switch pv-switch"/></label>')
    // the old table layout is gone
    expect(out).not.toContain('<table')
  })

  it('leaves out "overdue" when nothing is late', () => {
    resetForTests({ projects, tasks: tasks.filter((t) => t.id !== 't4') })
    expect(html(ProjectsView, {})).toContain('<p class="title-1"><span class="pv-sum">2 projects · 4 open tasks</span></p>')
  })
})

describe('ByProject', () => {
  it('groups task cards under their project and puts project-less and orphaned tasks under "No project"', () => {
    const out = html(ByProject, { hideDone: false })
    expect(count(out, '<section class="pg ')).toBe(3)
    expect(out).toContain('<section class="pg c-moss"><div class="pg-head"><i class="dotc"></i><h2 class="pg-name"><button type="button" class="linkish">Portfolio</button></h2><span class="pg-count num">3</span>')
    expect(out).toContain('<section class="pg c-stone"><div class="pg-head"><i class="dotc"></i><h2 class="pg-name">No project</h2><span class="pg-count num">2</span>')
    expect(out).toContain('aria-expanded="true" aria-label="Collapse Portfolio"')
    expect(out).toContain('<i style="width:33.33333333333333%"></i></div><span class="num">1 of 3 done</span>')
    expect(out).toContain('id="task-add-p1" type="text" placeholder="New task in Portfolio"')
    expect(out).toContain('id="task-add-p2"')
    expect(out).toContain('id="task-add-none" type="text" placeholder="New task"')
    // every task is a card with a "Done: <title>" checkbox; sorted by due date inside a group; no project line inside a project
    expect(count(out, '<article class="task-card')).toBe(6)
    expect(count(out, 'aria-label="Done: ')).toBe(6)
    expect(out.indexOf('Design mockup')).toBeLessThan(out.indexOf('Write case study'))
    expect(out).not.toContain('<table')
    expect(out).not.toMatch(/<span><svg[^>]*>.*?<\/svg>Portfolio<\/span>/)
  })

  it('hides done tasks but still counts them in the progress line', () => {
    const out = html(ByProject, { hideDone: true })
    expect(out).not.toContain('Design mockup')
    expect(out).toContain('1 of 3 done')
    resetForTests({ projects, tasks: [tasks[0]] })
    const done = html(ByProject, { hideDone: true })
    expect(done).toContain('Everything here is done.')
    expect(done).toContain('No tasks yet. Add the first one below.')
    expect(count(done, '<section class="pg ')).toBe(2)
  })

  it('shows the empty state, or a lone "No project" group when there are tasks but no projects', () => {
    resetForTests()
    expect(html(ByProject, { hideDone: false })).toContain('No projects yet. Create one with “New project”, then break it into tasks')
    resetForTests({ tasks: [tasks[4]] })
    expect(count(html(ByProject, { hideDone: false }), '<section class="pg ')).toBe(1)
  })
})

describe('Board', () => {
  it('has three lanes with counts, draggable compact cards, a status menu and the Blocked pill', () => {
    const out = html(Board, { hideDone: false })
    expect(count(out, '<section class="lane"')).toBe(3)
    expect([...out.matchAll(/<span class="pill t-\w+ dot">([^<]+)<\/span><span class="lane-n num">(\d+)<\/span>/g)].map((m) => `${m[1]} ${m[2]}`)).toEqual([
      'Not started 4',
      'In progress 1',
      'Done 1',
    ])
    expect(count(out, '<article class="kard bar-l c-')).toBe(6)
    expect(count(out, 'draggable="true"')).toBe(6)
    expect(count(out, 'aria-label="Status of ')).toBe(6)
    expect(count(out, '<span class="pill t-red">Blocked</span>')).toBe(1)
    expect(out).toContain('<span class="pill t-red">High</span>')
    expect(out).toMatch(/<span class="meta due late" title="[^"]+"><svg[^>]*>.*?<\/svg>2d late<\/span>/)
    expect(out).toContain('<span class="pill kard-proj c-moss" title="Portfolio"><i class="dotc"></i><span>Portfolio</span></span>')
    // orphaned and project-less tasks get the neutral colour bar and no project chip
    expect(count(out, '<article class="kard bar-l c-stone"')).toBe(2)
  })

  it('empties the Done lane when done tasks are hidden, and stops flagging a task once its blocker is done', () => {
    const out = html(Board, { hideDone: true })
    expect(out).toContain('Done tasks are hidden.')
    expect(out).not.toContain('Design mockup')
    expect(out).toContain('<span class="lane-n num">1</span></div><p class="empty lane-empty">Done tasks are hidden.</p>')
    resetForTests({ projects, tasks: tasks.map((t) => (t.id === 't2' ? { ...t, status: 'done', doneAt: 5 } : t)) })
    const unblocked = html(Board, { hideDone: false })
    expect(unblocked).not.toContain('Blocked</span>')
    expect(unblocked).toContain('Drag a task here.')
  })
})

describe('AllTasks', () => {
  it('lists every task as a card with its project, open ones first', () => {
    const out = html(AllTasks, { hideDone: false })
    expect(count(out, '<article class="task-card')).toBe(6)
    expect(out).toContain('<h2>Open</h2><span class="link num">5</span>')
    expect(out).toContain('<h2>Done</h2><span class="link num">1</span>')
    expect(out).toMatch(/<span><svg[^>]*>.*?<\/svg>Marathon<\/span>/)
    expect(out.indexOf('Reply to landlord')).toBeLessThan(out.indexOf('Design mockup'))
    // open tasks soonest due first
    expect(out.indexOf('Buy shoes')).toBeLessThan(out.indexOf('Write case study'))
    const open = html(AllTasks, { hideDone: true })
    expect(open).not.toContain('Design mockup')
    expect(open).not.toContain('<h2>Done</h2>')
    resetForTests()
    expect(html(AllTasks, { hideDone: false })).toContain('No tasks to show. Add one with “New task”.')
  })
})

describe('Insights', () => {
  it('shows the four tiles, eight weekly bars and one stacked bar per project', () => {
    const out = html(Insights, {})
    const tiles = [...out.matchAll(/<div class="(kpi[^"]*)"><span class="kpi-ic">.*?<\/span><b class="num">([^<]*)<\/b><span class="kpi-l">([^<]*)<\/span>(?:<small>([^<]*)<\/small>)?/g)]
    expect(tiles.map((m) => [m[1], m[2], m[3], m[4] ?? ''])).toEqual([
      ['kpi on', '1', 'Done this week', ''],
      ['kpi', '5', 'Open tasks', ''],
      ['kpi warn', '1', 'Overdue', ''],
      ['kpi', '0%', 'Finished on time', 'avg delay 9.0d'],
    ])
    expect(out).toContain('Weekly throughput')
    expect(count(out, 'class="bcol')).toBe(8)
    expect(count(out, 'class="bcol cur"')).toBe(1)
    expect(out).toContain('<div class="bars-y" aria-hidden="true"><span>4</span><span>2</span><span>0</span></div>')
    expect(out).toContain('<div class="bars-plot" style="--step:85px">')
    expect(out).toMatch(/aria-label="Week of \w{3} \d+: 1 tasks done"><b style="bottom:25%">1<\/b><i style="height:25%"><\/i>/)
    expect(out).toMatch(/<span class="cur"><small>\w{3}<\/small><b>\d+<\/b><\/span><\/div>/)
    expect(count(out, '<div class="load-row">')).toBe(3)
    expect(out).toContain('aria-label="Portfolio: 1 done, 1 in progress, 1 not started"')
    expect(out).toContain('<i class="s-done" style="flex:1" title="Done: 1"></i>')
    expect(out).toContain('aria-label="No project: 0 done, 0 in progress, 2 not started"')
    expect(out).toContain('<div class="stack" style="width:33.33333333333333%"')
  })

  it('shows a dash and an empty state without data', () => {
    resetForTests()
    const out = html(Insights, {})
    expect(out).toContain('<b class="num">–</b><span class="kpi-l">Finished on time</span></div>')
    expect(out).toContain('<div class="kpi"><span class="kpi-ic">')
    expect(out).not.toContain('kpi warn')
    expect(out).toContain('Once projects have tasks, each one gets a bar here.')
  })
})

describe('logic', () => {
  it('counts finished tasks per Monday-to-Sunday week', () => {
    const now = new Date(2026, 10, 29, 15) // Sunday
    const at = (y: number, m: number, d: number, h = 12) => new Date(y, m, d, h).getTime()
    const weeks = weeklyDone(
      [
        task('a', { status: 'done', doneAt: at(2026, 10, 23, 0) }), // Monday 00:00 of this week
        task('b', { status: 'done', doneAt: at(2026, 10, 29, 23) }),
        task('c', { status: 'done', doneAt: at(2026, 10, 22, 23) }), // Sunday of last week
        task('d', { status: 'done', doneAt: at(2026, 9, 5) }), // first of the eight weeks
        task('e', { status: 'done', doneAt: at(2026, 9, 4) }), // too old
        task('f', { status: 'todo', doneAt: null }),
      ],
      now,
    )
    expect(weeks.map((w) => w.n)).toEqual([1, 0, 0, 0, 0, 0, 1, 2])
    expect(ymd(weeks[7].start)).toBe('2026-11-23')
    expect(ymd(weeks[0].start)).toBe('2026-10-05')
  })

  it('measures how many dated tasks were finished on time', () => {
    const noon = (s: string) => new Date(`${s}T12:00:00`).getTime()
    const p = punctuality([
      task('a', { status: 'done', due: '2026-11-10', doneAt: noon('2026-11-10') }),
      task('b', { status: 'done', due: '2026-11-10', doneAt: noon('2026-11-13') }),
      task('c', { status: 'done', due: null, doneAt: noon('2026-11-13') }),
      task('d', { status: 'todo', due: '2026-11-01' }),
    ])
    expect(p).toEqual({ timed: 2, onTime: 1, avgDelay: 1.5 })
    expect(punctuality([])).toEqual({ timed: 0, onTime: 0, avgDelay: 0 })
  })

  it('builds one load row per project with tasks, then the loose tasks', () => {
    const rows = loadRows([...projects, { id: 'p3', name: 'Empty', color: 'sky', createdAt: 3 }], tasks)
    expect(rows.map((r) => [r.project?.name ?? null, r.tasks.length])).toEqual([
      ['Portfolio', 3],
      ['Marathon', 1],
      [null, 2],
    ])
  })
})
