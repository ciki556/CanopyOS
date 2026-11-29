/** Pure helpers behind the Projects view: grouping tasks under projects and the Throughput numbers. */
import { addDays, daysBetween, startOfWeek, today, ymd } from '../../lib/dates'
import { findById, sorted } from '../../lib/selectors'
import type { Project, Task, TaskStatus } from '../../lib/types'

/** True when a task has no project, or points at one that has since been deleted. */
export const isLoose = (projects: readonly Project[], t: Task): boolean => !findById(projects, t.projectId)

export const isOverdue = (t: Task, day: string = today()): boolean => t.status !== 'done' && !!t.due && t.due < day

export const countStatus = (tasks: readonly Task[], status: TaskStatus): number => tasks.filter((t) => t.status === status).length

export interface WeekCount {
  /** Monday of the week, at local midnight */
  start: Date
  /** tasks finished that week */
  n: number
}

/** Tasks finished per week (Monday to Sunday) for the last `count` weeks, oldest first; the last entry is this week. */
export function weeklyDone(tasks: readonly Task[], now: Date = new Date(), count = 8): WeekCount[] {
  const thisWeek = startOfWeek(now)
  thisWeek.setHours(0, 0, 0, 0)
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(thisWeek, -7 * (count - 1 - i))
    const from = start.getTime()
    const to = addDays(start, 7).getTime()
    return { start, n: tasks.filter((t) => t.status === 'done' && t.doneAt != null && t.doneAt >= from && t.doneAt < to).length }
  })
}

export interface Punctuality {
  /** finished tasks that had a due date */
  timed: number
  /** how many of those were finished on or before the due date */
  onTime: number
  /** mean days late across the timed tasks (0 for the ones on time) */
  avgDelay: number
}

export function punctuality(tasks: readonly Task[]): Punctuality {
  let timed = 0
  let onTime = 0
  let late = 0
  for (const t of tasks) {
    if (t.status !== 'done' || !t.due || !t.doneAt) continue
    const finished = ymd(new Date(t.doneAt))
    timed++
    if (finished <= t.due) onTime++
    late += Math.max(0, daysBetween(t.due, finished))
  }
  return { timed, onTime, avgDelay: timed ? late / timed : 0 }
}

export interface LoadRow {
  /** null for the "No project" row */
  project: Project | null
  tasks: Task[]
}

/** One row per project that has tasks (oldest project first), then the tasks without a project. */
export function loadRows(projects: readonly Project[], tasks: readonly Task[]): LoadRow[] {
  const rows: LoadRow[] = sorted(projects).map((project) => ({ project, tasks: tasks.filter((t) => t.projectId === project.id) }))
  rows.push({ project: null, tasks: tasks.filter((t) => isLoose(projects, t)) })
  return rows.filter((r) => r.tasks.length)
}
