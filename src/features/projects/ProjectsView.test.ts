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
  it('shows the header counts, both buttons, four tabs and the hide-done toggle', () => {
    const out = html(ProjectsView, {})
    expect(out).toContain('<h2>Projects &amp; Tasks</h2>')
    expect(out).toContain('2 projects · 5 open tasks · 1 overdue')
    expect(out).toContain('New project</button>')
    expect(out).toContain('New task</button>')
    expect([...out.matchAll(/role="tab" aria-selected="(true|false)"><svg[^>]*>.*?<\/svg>([^<]+)</g)].map((m) => [m[2], m[1]])).toEqual([
      ['By project', 'true'],
      ['Board', 'false'],
      ['All', 'false'],
      ['Throughput', 'false'],
    ])
    expect(out).toContain('<input id="hide-done" type="checkbox" class="ck"/>Hide done</label>')
  })

  it('leaves out "overdue" when nothing is late', () => {
    resetForTests({ projects, tasks: tasks.filter((t) => t.id !== 't4') })
    expect(html(ProjectsView, {})).toContain('2 projects · 4 open tasks</p>')
  })
})

describe('ByProject', () => {
  it('groups tasks under their project and puts project-less and orphaned tasks under "No project"', () => {
    const out = html(ByProject, { hideDone: false })
    expect(count(out, '<section class="group">')).toBe(3)
    expect(out).toContain('aria-expanded="true" aria-label="Collapse Portfolio"')
    expect(out).toContain('<h3 class="c-moss"><i class="dotc"></i><button class="linkish" style="font-weight:600">Portfolio</button></h3><span class="count num">3</span>')
    expect(out).toContain('<h3><i class="dotc"></i>No project</h3><span class="count num">2</span>')
    expect(out).toContain('<span>COMPLETE</span><b class="num">1/3</b>')
    expect(out).toContain('id="task-add-p1" type="text" placeholder="New task in Portfolio"')
    expect(out).toContain('id="task-add-p2"')
    expect(out).toContain('id="task-add-none" type="text" placeholder="New task"')
    // Sorted by due date inside a group; the full table has no Project column.
    expect(out.indexOf('Design mockup')).toBeLessThan(out.indexOf('Write case study'))
    expect(out).toContain('<th>Is blocking</th>')
    expect(out).not.toContain('<th>Project</th>')
  })

  it('hides done tasks but still counts them in the footer', () => {
    const out = html(ByProject, { hideDone: true })
    expect(out).not.toContain('Design mockup')
    expect(out).toContain('<b class="num">1/3</b>')
    resetForTests({ projects, tasks: [tasks[0]] })
    const done = html(ByProject, { hideDone: true })
    expect(done).toContain('Everything here is done.')
    expect(done).toContain('No tasks yet. Add the first one below.')
    expect(count(done, '<section class="group">')).toBe(2)
  })

  it('shows the empty state, or a lone "No project" group when there are tasks but no projects', () => {
    resetForTests()
    expect(html(ByProject, { hideDone: false })).toContain('No projects yet. Create one with “New project”, then break it into tasks')
    resetForTests({ tasks: [tasks[4]] })
    expect(count(html(ByProject, { hideDone: false }), '<section class="group">')).toBe(1)
  })
})

describe('Board', () => {
  it('has three lanes with counts, draggable cards, a status dropdown and the Blocked pill', () => {
    const out = html(Board, { hideDone: false })
    expect(count(out, '<section class="lane">')).toBe(3)
    expect([...out.matchAll(/<span class="pill t-\w+ dot">([^<]+)<\/span><span class="num muted">(\d+)<\/span>/g)].map((m) => `${m[1]} ${m[2]}`)).toEqual([
      'Not started 4',
      'In progress 1',
      'Done 1',
    ])
    expect(count(out, '<article class="kard" draggable="true">')).toBe(6)
    expect(count(out, 'aria-label="Status of ')).toBe(6)
    expect(count(out, '<span class="pill t-red">Blocked</span>')).toBe(1)
    expect(out).toContain('<span class="pill t-red">High</span>')
    expect(out).toContain('<span class="num due late">2d late</span>')
  })

  it('empties the Done lane when done tasks are hidden, and stops flagging a task once its blocker is done', () => {
    const out = html(Board, { hideDone: true })
    expect(out).toContain('Done tasks are hidden.')
    expect(out).not.toContain('Design mockup')
    expect(out).toContain('<span class="num muted">1</span></div><p class="empty">Done tasks are hidden.</p>')
    resetForTests({ projects, tasks: tasks.map((t) => (t.id === 't2' ? { ...t, status: 'done', doneAt: 5 } : t)) })
    const unblocked = html(Board, { hideDone: false })
    expect(unblocked).not.toContain('Blocked</span>')
    expect(unblocked).toContain('Drag a task here.')
  })
})

describe('AllTasks', () => {
  it('lists every task with its project, open ones first', () => {
    const out = html(AllTasks, { hideDone: false })
    expect(out).toContain('<th>Project</th>')
    expect(count(out, '<tr class="')).toBe(6)
    expect(out.indexOf('Reply to landlord')).toBeLessThan(out.indexOf('Design mockup'))
    expect(html(AllTasks, { hideDone: true })).not.toContain('Design mockup')
    resetForTests()
    expect(html(AllTasks, { hideDone: false })).toContain('No tasks to show. Add one with “New task”.')
  })
})

describe('Insights', () => {
  it('shows the four tiles, eight weekly bars and one stacked bar per project', () => {
    const out = html(Insights, {})
    expect([...out.matchAll(/<div class="kpi"><b>([^<]*)<\/b><span>([^<]*)<\/span>/g)].map((m) => `${m[1]} ${m[2]}`)).toEqual([
      '1 Done this week',
      '5 Open tasks',
      '1 Overdue',
      '0% Finished on time · avg delay 9.0d',
    ])
    expect(count(out, 'class="bcol')).toBe(8)
    expect(count(out, 'class="bcol cur"')).toBe(1)
    expect(out).toContain('<div class="bars-y"><span>4</span><span>2</span><span>0</span></div>')
    expect(out).toContain('<div class="bars-plot" style="--step:85px">')
    expect(out).toMatch(/aria-label="Week of \w{3} \d+: 1 tasks done"><b style="bottom:25%">1<\/b><i style="height:25%"><\/i>/)
    expect(count(out, '<div class="load-row">')).toBe(3)
    expect(out).toContain('aria-label="Portfolio: 1 done, 1 in progress, 1 not started"')
    expect(out).toContain('<i class="s-done" style="flex:1" title="Done: 1"></i>')
    expect(out).toContain('aria-label="No project: 0 done, 0 in progress, 2 not started"')
    expect(out).toContain('<div class="stack" style="width:33.33333333333333%"')
  })

  it('shows a dash and an empty state without data', () => {
    resetForTests()
    const out = html(Insights, {})
    expect(out).toContain('<b>–</b><span>Finished on time</span>')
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
