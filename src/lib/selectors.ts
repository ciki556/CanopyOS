/** Pure helpers that derive things from saved rows, plus the two task actions shared by several views. */
import { addDays, daysBetween, fmtDay, today, ymd } from './dates'
import { patch } from './store'
import type { Goal, Habit, ID, Project, Task, TaskStatus } from './types'

export const byCreated = <T extends { createdAt?: number }>(a: T, b: T): number => (a.createdAt ?? 0) - (b.createdAt ?? 0)

/** A copy sorted oldest first. */
export const sorted = <T extends { createdAt?: number }>(rows: readonly T[]): T[] => [...rows].sort(byCreated)

export const findById = <T extends { id: ID }>(rows: readonly T[], id: ID | null | undefined): T | undefined =>
  id ? rows.find((r) => r.id === id) : undefined

/** Soonest due date first; tasks without a date last. */
export const sortDue = (a: Task, b: Task): number => (a.due ?? '9999').localeCompare(b.due ?? '9999') || byCreated(a, b)

/* ---------- habits ---------- */

export const doneOn = (h: Habit, day: string): boolean => !!h.log?.[day]

/** Consecutive days done, ending today (or yesterday while today is still open). */
export function streak(h: Habit, now: Date = new Date()): number {
  let n = 0
  let d = now
  if (!doneOn(h, ymd(d))) d = addDays(d, -1)
  while (doneOn(h, ymd(d))) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export function bestStreak(h: Habit): number {
  const days = Object.keys(h.log ?? {}).filter((k) => h.log[k]).sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const k of days) {
    run = prev && daysBetween(prev, k) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = k
  }
  return best
}

/** Share of the last 30 days (or of the days since the habit was created) it was done, 0-100. */
export function rate30(h: Habit, now: Date = new Date()): number {
  const since = h.createdAt ? Math.max(1, Math.min(30, daysBetween(ymd(new Date(h.createdAt)), ymd(now)) + 1)) : 30
  let n = 0
  for (let i = 0; i < since; i++) if (doneOn(h, ymd(addDays(now, -i)))) n++
  return Math.round((n / since) * 100)
}

/* ---------- tasks ---------- */

export interface DueInfo {
  label: string
  tone: '' | 'late' | 'soon'
  full: string
}

export function dueInfo(t: Task, day: string = today()): DueInfo | null {
  if (!t.due) return null
  const n = daysBetween(day, t.due)
  let label = fmtDay(t.due)
  let tone: DueInfo['tone'] = ''
  if (t.status !== 'done') {
    if (n < 0) {
      label = `${-n}d late`
      tone = 'late'
    } else if (n === 0) {
      label = 'Today'
      tone = 'soon'
    } else if (n === 1) {
      label = 'Tomorrow'
      tone = 'soon'
    }
  }
  return { label, tone, full: fmtDay(t.due) }
}

export const newTask = (o: Partial<Omit<Task, 'id'>>): Omit<Task, 'id'> => ({
  title: '', projectId: null, status: 'todo', priority: null, due: null, tags: [], blockedBy: [], notes: '',
  createdAt: Date.now(), doneAt: null, ...o,
})

/** Sets a task's status and keeps its completion time in step. */
export function setStatus(t: Task, status: TaskStatus): void {
  patch('tasks', t.id, { status, doneAt: status === 'done' ? (t.doneAt ?? Date.now()) : null })
}

export const projectOf = (projects: readonly Project[], t: Task): Project | undefined => findById(projects, t.projectId)

/* ---------- goals ---------- */

export function quarterStat(goals: readonly Goal[], year: number, q: number): { total: number; done: number; pct: number } {
  const gs = goals.filter((g) => g.year === year && g.q === q)
  const done = gs.filter((g) => g.done).length
  return { total: gs.length, done, pct: gs.length ? Math.round((done / gs.length) * 100) : 0 }
}
