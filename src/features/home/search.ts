/** Home's search: finds tasks, habits, projects, goals and reminders whose text contains the query. */
import { daysBetween, fmtDay } from '../../lib/dates'
import { dueInfo, findById, streak } from '../../lib/selectors'
import type { EventItem, Goal, Habit, ID, Project, Task } from '../../lib/types'

export type HitKind = 'task' | 'habit' | 'project' | 'goal' | 'reminder'

export interface Hit {
  kind: HitKind
  id: ID
  title: string
  /** one grey line under the title */
  detail: string
}

export interface SearchData {
  tasks: readonly Task[]
  habits: readonly Habit[]
  projects: readonly Project[]
  goals: readonly Goal[]
  events: readonly EventItem[]
}

/** Lower case without accents, so "espanol" finds "Español". */
const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** "Today", "Tomorrow", "In 3 days", or the date. */
export function whenText(day: string, date: string): string {
  const n = daysBetween(day, date)
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 && n < 7 ? `In ${n} days` : fmtDay(date)
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/**
 * Everything matching `query` (in titles, and in task tags), grouped by kind: tasks, habits, projects, goals,
 * reminders. Within a group open tasks, open goals and upcoming reminders come first, then titles that start
 * with the query. An empty query finds nothing.
 */
export function searchHome(data: SearchData, query: string, day: string): Hit[] {
  const q = fold(query.trim())
  if (!q) return []
  const has = (...texts: string[]): boolean => texts.some((t) => fold(t).includes(q))
  /** Keeps the data order, except that `first` (then a title starting with the query) moves a row up. */
  const order = <T>(rows: readonly T[], title: (r: T) => string, first: (r: T) => number = () => 0): T[] =>
    rows
      .map((r, i) => ({ r, i, k: first(r), s: fold(title(r)).startsWith(q) ? 0 : 1 }))
      .sort((a, b) => a.k - b.k || a.s - b.s || a.i - b.i)
      .map((x) => x.r)

  const tasks = order(
    data.tasks.filter((t) => has(t.title, ...(t.tags ?? []))),
    (t) => t.title,
    (t) => (t.status === 'done' ? 1 : 0),
  ).map((t): Hit => {
    const project = findById(data.projects, t.projectId)
    const due = dueInfo(t, day)
    const parts = [project?.name ?? 'Quick to-do', due ? due.label : 'No date']
    if (t.status === 'done') parts.push('Done')
    return { kind: 'task', id: t.id, title: t.title, detail: parts.join(' · ') }
  })
  const habits = order(
    data.habits.filter((h) => has(h.name)),
    (h) => h.name,
  ).map((h): Hit => {
    const n = streak(h)
    return { kind: 'habit', id: h.id, title: h.name, detail: `Habit · ${n ? `${plural(n, 'day')} in a row` : 'No streak yet'}` }
  })
  const projects = order(
    data.projects.filter((p) => has(p.name)),
    (p) => p.name,
  ).map((p): Hit => {
    const open = data.tasks.filter((t) => t.projectId === p.id && t.status !== 'done').length
    return { kind: 'project', id: p.id, title: p.name, detail: `Project · ${plural(open, 'open task')}` }
  })
  const goals = order(
    data.goals.filter((g) => has(g.title)),
    (g) => g.title,
    (g) => (g.done ? 1 : 0),
  ).map((g): Hit => ({ kind: 'goal', id: g.id, title: g.title, detail: `Goal · Q${g.q} ${g.year}${g.done ? ' · Reached' : ''}` }))
  const reminders = order(
    [...data.events].filter((e) => has(e.title)).sort((a, b) => a.date.localeCompare(b.date)),
    (e) => e.title,
    // upcoming first, then ones whose day has passed
    (e) => (e.date < day ? 1 : 0),
  ).map((e): Hit => ({ kind: 'reminder', id: e.id, title: e.title, detail: `Reminder · ${whenText(day, e.date)}` }))
  return [...tasks, ...habits, ...projects, ...goals, ...reminders]
}
