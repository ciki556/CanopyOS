import { describe, expect, it } from 'vitest'
import { addDaysYmd } from '../../lib/dates'
import { newTask } from '../../lib/selectors'
import type { EventItem, Goal, Habit, Project, Quest, StatRun, Task } from '../../lib/types'
import {
  dayTasks,
  goalsInfo,
  greeting,
  habitsInfo,
  hasAlerts,
  homeDetail,
  projectsInfo,
  remindersInfo,
  statsInfo,
  tasksInfo,
  timeGone,
  todayInfo,
  toolsFor,
  TOOL_ORDER,
} from './tools'

// A Friday: its week runs Monday 7 to Sunday 13 December 2026.
const day = '2026-12-11'
const task = (id: string, o: Partial<Omit<Task, 'id'>>): Task => ({ ...newTask(o), id, createdAt: Number(id.replace(/\D/g, '')) || 1 })
const habit = (id: string, name: string, days: string[] = []): Habit => ({ id, name, color: 'moss', createdAt: 1, log: Object.fromEntries(days.map((d) => [d, 1])) })
const event = (id: string, title: string, date: string): EventItem => ({ id, title, date, createdAt: 1 })
const quest = (id: string, log: Record<string, number> = {}): Quest => ({
  id, stat: 'dis', title: 'Plan', custom: false, kind: 'daily', unit: '', weeklyTarget: 0, log, startedAt: day, runId: null, active: true, endedAt: null, createdAt: 1,
})

describe('chips and cards', () => {
  it('All shows every card in order; each chip its own; a running timer moves Focus to the top', () => {
    expect(toolsFor('all')).toEqual([...TOOL_ORDER])
    expect(toolsFor('today')).toEqual(['today', 'tasks', 'habits', 'reminders', 'time'].sort((a, b) => TOOL_ORDER.indexOf(a as never) - TOOL_ORDER.indexOf(b as never)))
    expect(toolsFor('plans')).toEqual(['projects', 'goals'])
    expect(toolsFor('stats')).toEqual(['stats'])
    expect(toolsFor('all', true)[0]).toBe('focus')
    expect(toolsFor('focus', true)).toEqual(['focus', 'time'])
    // a chip without the Focus card stays as it is
    expect(toolsFor('plans', true)).toEqual(['projects', 'goals'])
  })

  it('knows the detail screens and nothing else', () => {
    expect(homeDetail('focus')).toBe('focus')
    expect(homeDetail('time')).toBe('time')
    expect(homeDetail(null)).toBeNull()
    expect(homeDetail('nope')).toBeNull()
  })

  it('greets by the hour', () => {
    expect([greeting(3), greeting(9), greeting(14), greeting(20)]).toEqual(['Late night', 'Good morning', 'Good afternoon', 'Good evening'])
  })
})

describe('today', () => {
  const tasks = [
    task('t1', { title: 'Due today', due: day }),
    task('t2', { title: 'Late', due: addDaysYmd(day, -2) }),
    task('t3', { title: 'Later', due: addDaysYmd(day, 3) }),
    task('t4', { title: 'Done today', due: day, status: 'done', doneAt: 1 }),
  ]
  it("takes today's and late tasks, with habits, for the ring and the next items", () => {
    expect(dayTasks(tasks, day, day).map((t) => t.id)).toEqual(['t1', 't2', 't4'])
    expect(dayTasks(tasks, addDaysYmd(day, 3), day).map((t) => t.id)).toEqual(['t3'])
    const info = todayInfo({ tasks, habits: [habit('h1', 'Read', [day]), habit('h2', 'Walk')], events: [event('e1', 'Dentist', day)] }, day)
    expect(info).toMatchObject({ tasks: 3, overdue: 1, habits: 2, reminders: 1, done: 2, total: 5 })
    expect(info.next).toEqual([
      { kind: 'task', title: 'Late' },
      { kind: 'task', title: 'Due today' },
      { kind: 'reminder', title: 'Dentist' },
    ])
  })
})

describe('habits', () => {
  it("draws this week's dots, the best running streak and the week's share", () => {
    const info = habitsInfo([habit('h1', 'Read', ['2026-12-08', '2026-12-09', '2026-12-10', day]), habit('h2', 'Walk', ['2026-12-07'])], day)
    expect(info).toMatchObject({ total: 2, doneToday: 1, bestStreak: 4, todayIndex: 4, more: 0 })
    // 5 of 10 possible days so far (Monday to Friday, two habits)
    expect(info.weekPct).toBe(50)
    expect(info.rows[0].days).toEqual(['missed', 'done', 'done', 'done', 'done', 'future', 'future'])
    expect(info.rows[1].days).toEqual(['done', 'missed', 'missed', 'missed', 'missed', 'future', 'future'])
  })

  it('shows four habits and counts the rest', () => {
    const many = Array.from({ length: 6 }, (_, i) => habit(`h${i}`, `H${i}`))
    expect(habitsInfo(many, day)).toMatchObject({ total: 6, more: 2 })
    expect(habitsInfo(many, day).rows).toHaveLength(4)
    expect(habitsInfo([], day)).toMatchObject({ total: 0, weekPct: 0, bestStreak: 0 })
  })
})

describe('tasks', () => {
  it('counts open, this week, overdue, high and quick to-dos, and lists the next three', () => {
    const info = tasksInfo(
      [
        task('t1', { title: 'A', due: day, projectId: 'p1', priority: 'high' }),
        task('t2', { title: 'B', due: addDaysYmd(day, -1) }),
        task('t3', { title: 'C', due: addDaysYmd(day, 10), projectId: 'p1' }),
        task('t4', { title: 'D' }),
        task('t5', { title: 'E', status: 'done', doneAt: 1, due: day }),
      ],
      day,
    )
    expect(info).toMatchObject({ open: 4, thisWeek: 2, overdue: 1, high: 1, quick: 2 })
    expect(info.next).toEqual([
      { title: 'B', due: '1d late', tone: 'late' },
      { title: 'A', due: 'Today', tone: 'soon' },
      { title: 'C', due: 'Dec 21', tone: '' },
    ])
  })
})

describe('reminders, projects, goals, Stat Check', () => {
  it('lists upcoming reminders soonest first', () => {
    const info = remindersInfo([event('e1', 'Later', addDaysYmd(day, 4)), event('e2', 'Gone', addDaysYmd(day, -1)), event('e3', 'Soon', addDaysYmd(day, 1))], day)
    expect(info.upcoming).toBe(2)
    expect(info.inDays).toBe(1)
    expect(info.next.map((n) => [n.title, n.when])).toEqual([
      ['Soon', 'Tomorrow'],
      ['Later', 'In 4 days'],
    ])
    expect(remindersInfo([], day)).toEqual({ upcoming: 0, next: [], inDays: null })
  })

  it('adds up each project and all tasks', () => {
    const projects: Project[] = [
      { id: 'p1', name: 'Site', color: 'sky', createdAt: 1 },
      { id: 'p2', name: 'Gym', color: 'amber', createdAt: 2 },
    ]
    const info = projectsInfo(projects, [
      task('t1', { projectId: 'p1', status: 'done', doneAt: 1 }),
      task('t2', { projectId: 'p1' }),
      task('t3', { projectId: 'p2' }),
      task('t4', {}),
    ])
    expect(info).toMatchObject({ count: 2, openTasks: 2, pct: 25 })
    expect(info.rows).toEqual([
      { name: 'Site', color: 'sky', done: 1, total: 2 },
      { name: 'Gym', color: 'amber', done: 0, total: 1 },
    ])
  })

  it("sums up this quarter's goals and the year", () => {
    const goals: Goal[] = [
      { id: 'g1', title: 'A', year: 2026, q: 4, done: true, createdAt: 1 },
      { id: 'g2', title: 'B', year: 2026, q: 4, done: false, createdAt: 1 },
      { id: 'g3', title: 'C', year: 2026, q: 1, done: true, createdAt: 1 },
      { id: 'g4', title: 'D', year: 2025, q: 4, done: true, createdAt: 1 },
    ]
    expect(goalsInfo(goals, day)).toEqual({
      year: 2026, quarter: 4, months: 'Oct – Dec', total: 2, done: 1, pct: 50, doneYear: 2, daysLeft: 20, quarters: [100, null, null, 50],
    })
  })

  it('reads the latest Stat Check run and the training cycle', () => {
    const values = { cre: 40, com: 60, cha: 40, log: 64, tec: 80, vis: 60, dis: 50, lrn: 30, grt: 30, biz: 60 }
    const runs: StatRun[] = [
      { id: 'r1', date: 1, values: { ...values, tec: 10 }, answers: [] },
      { id: 'r2', date: 2, values, answers: [] },
    ]
    const info = statsInfo({ statRuns: runs, quests: [quest('q1', { [day]: 1 }), quest('q2')], training: { cycleStart: addDaysYmd(day, -4), baselineRunId: 'r1', retakeDismissed: null } }, day)
    expect(info).toMatchObject({ runs: 2, level: 51, cycleDay: 5, quests: 2, questsLeft: 1 })
    expect(info.latest?.id).toBe('r2')
    expect(info.className).toContain(' / ')
    expect(statsInfo({ statRuns: [], quests: [], training: { cycleStart: null, baselineRunId: null, retakeDismissed: null } }, day)).toMatchObject({
      runs: 0, latest: null, level: null, cycleDay: null,
    })
  })
})

describe('the bell', () => {
  it('rings for a reminder within three days or a quest waiting for today', () => {
    expect(hasAlerts({ events: [event('e1', 'A', addDaysYmd(day, 3))], quests: [] }, day)).toBe(true)
    expect(hasAlerts({ events: [event('e1', 'A', addDaysYmd(day, 4)), event('e2', 'B', addDaysYmd(day, -1))], quests: [] }, day)).toBe(false)
    expect(hasAlerts({ events: [], quests: [quest('q1')] }, day)).toBe(true)
    expect(hasAlerts({ events: [], quests: [quest('q1', { [day]: 1 })] }, day)).toBe(false)
  })
})

describe('time', () => {
  it('says how much of the year, month and week has gone', () => {
    // Friday 11 December 2026, noon
    expect(timeGone(new Date(2026, 11, 11, 12))).toEqual({ year: 94, month: 34, week: 64 })
  })
})
