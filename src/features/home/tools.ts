/**
 * Home's tool cards: which cards each chip shows, and what each card says about its tool (pure functions of
 * the saved data and the day, so the cards themselves only draw).
 */
import type { IconName } from '../../components/Icon'
import { addDaysYmd, daysBetween, MON, parseYmd, QUARTER_NAMES, startOfWeek, WEEKDAYS, ymd } from '../../lib/dates'
import { doneOn, dueInfo, quarterStat, sortDue, sorted, streak } from '../../lib/selectors'
import type { ColorName, EventItem, Goal, Habit, Project, Quest, StatRun, Task, TrainingDoc } from '../../lib/types'
import { className, level } from '../stats/logic/scoring'
import { activeQuests, cycleDay, CYCLE_DAYS, questDone } from '../stats/logic/training'
import { whenText } from './search'

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/* ---------- chips and cards ---------- */

/** The chips over the cards ("Show on Home"). */
export type HomeChip = 'all' | 'today' | 'habits' | 'tasks' | 'focus' | 'plans' | 'stats'
/** The tool cards, in the order they are shown. */
export type ToolId = 'today' | 'focus' | 'habits' | 'tasks' | 'reminders' | 'projects' | 'goals' | 'stats' | 'time'
/** Home's detail screens (#home-<id>), where a card's full tool lives. */
export type HomeDetail = 'today' | 'focus' | 'habits' | 'tasks' | 'reminders' | 'time'

export const HOME_CHIPS: readonly { id: HomeChip; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'today', label: 'Today' },
  { id: 'habits', label: 'Habits' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'focus', label: 'Focus' },
  { id: 'plans', label: 'Plans' },
  { id: 'stats', label: 'Stats' },
]

export const TOOL_ORDER: readonly ToolId[] = ['today', 'focus', 'habits', 'tasks', 'reminders', 'projects', 'goals', 'stats', 'time']

const CHIP_TOOLS: Record<Exclude<HomeChip, 'all'>, readonly ToolId[]> = {
  today: ['today', 'tasks', 'habits', 'reminders', 'time'],
  habits: ['habits', 'stats'],
  tasks: ['tasks', 'projects'],
  focus: ['focus', 'time'],
  plans: ['projects', 'goals'],
  stats: ['stats'],
}

export const HOME_DETAILS: readonly HomeDetail[] = ['today', 'focus', 'habits', 'tasks', 'reminders', 'time']

/** "#home-focus" etc. gives "focus"; anything else (no sub-view, or an unknown one) is Home itself. */
export const homeDetail = (sub: string | null): HomeDetail | null => (HOME_DETAILS as readonly string[]).includes(sub ?? '') ? (sub as HomeDetail) : null

/** The cards a chip shows, in Home's order; a running focus timer moves its card to the top. */
export function toolsFor(chip: HomeChip, focusRunning = false): ToolId[] {
  const ids = chip === 'all' ? [...TOOL_ORDER] : TOOL_ORDER.filter((id) => CHIP_TOOLS[chip].includes(id))
  if (focusRunning && ids.includes('focus')) return ['focus', ...ids.filter((id) => id !== 'focus')]
  return ids
}

/** The icon and title of each card. */
export const TOOL_META: Record<ToolId, { title: string; icon: IconName }> = {
  today: { title: 'Today', icon: 'sun' },
  focus: { title: 'Focus timer', icon: 'clock' },
  habits: { title: 'Habits', icon: 'habit' },
  tasks: { title: 'Tasks', icon: 'check' },
  reminders: { title: 'Reminders', icon: 'bell' },
  projects: { title: 'Projects', icon: 'target' },
  goals: { title: 'Goals', icon: 'flag' },
  stats: { title: 'Stat Check', icon: 'stats' },
  time: { title: 'Time', icon: 'cal' },
}

/* ---------- today ---------- */

/** "Fri 11 Dec" */
export const shortDate = (day: string): string => {
  const d = parseYmd(day)
  return `${WEEKDAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MON[d.getMonth()]}`
}

/** "Friday, 11 Dec" */
export const longDate = (day: string): string => {
  const d = parseYmd(day)
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`
}

/** The greeting for the hour. */
export const greeting = (hour: number): string => (hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening')

/**
 * The tasks of day `d`: those due that day and, when `d` is today, the late ones still open (and late ones
 * ticked off today).
 */
export function dayTasks(tasks: readonly Task[], d: string, day: string): Task[] {
  const isToday = d === day
  return tasks.filter((t) => {
    if (t.due === d) return true
    if (!isToday || !t.due || t.due >= d) return false
    return t.status !== 'done' || (t.doneAt != null && ymd(new Date(t.doneAt)) === day)
  })
}

export interface NextItem {
  kind: 'task' | 'habit' | 'reminder'
  title: string
}

export interface TodayInfo {
  tasks: number
  overdue: number
  habits: number
  reminders: number
  /** ticked off today: tasks of today done and habits done */
  done: number
  total: number
  /** what is still open today, tasks first, then reminders, then habits (at most 3) */
  next: NextItem[]
}

export function todayInfo(s: { tasks: readonly Task[]; habits: readonly Habit[]; events: readonly EventItem[] }, day: string): TodayInfo {
  const tasks = dayTasks(s.tasks, day, day)
  const habits = sorted(s.habits)
  const reminders = s.events.filter((e) => e.date === day)
  const openTasks = tasks.filter((t) => t.status !== 'done').sort(sortDue)
  const done = tasks.length - openTasks.length + habits.filter((h) => doneOn(h, day)).length
  const next: NextItem[] = [
    ...openTasks.map((t): NextItem => ({ kind: 'task', title: t.title })),
    ...reminders.map((e): NextItem => ({ kind: 'reminder', title: e.title })),
    ...habits.filter((h) => !doneOn(h, day)).map((h): NextItem => ({ kind: 'habit', title: h.name })),
  ].slice(0, 3)
  return {
    tasks: tasks.length,
    overdue: openTasks.filter((t) => t.due != null && t.due < day).length,
    habits: habits.length,
    reminders: reminders.length,
    done,
    total: tasks.length + habits.length,
    next,
  }
}

/* ---------- habits ---------- */

export type DotState = 'done' | 'missed' | 'future'

export interface HabitsInfo {
  total: number
  doneToday: number
  /** the longest streak running now, over all habits */
  bestStreak: number
  /** share of this week's days so far (Monday to today) the habits were done, 0-100 */
  weekPct: number
  /** Monday to Sunday, index of today */
  todayIndex: number
  /** up to four habits, each with its week (Monday to Sunday) */
  rows: { name: string; color: ColorName; days: DotState[] }[]
  /** habits beyond the four shown */
  more: number
}

export function habitsInfo(habits: readonly Habit[], day: string): HabitsInfo {
  const list = sorted(habits)
  const monday = ymd(startOfWeek(parseYmd(day)))
  const todayIndex = daysBetween(monday, day)
  const week = Array.from({ length: 7 }, (_, i) => addDaysYmd(monday, i))
  const now = parseYmd(day)
  let cells = 0
  for (const h of list) for (const d of week.slice(0, todayIndex + 1)) if (doneOn(h, d)) cells++
  const possible = list.length * (todayIndex + 1)
  return {
    total: list.length,
    doneToday: list.filter((h) => doneOn(h, day)).length,
    bestStreak: list.reduce((m, h) => Math.max(m, streak(h, now)), 0),
    weekPct: possible ? Math.round((cells / possible) * 100) : 0,
    todayIndex,
    rows: list.slice(0, 4).map((h) => ({
      name: h.name,
      color: h.color || 'moss',
      days: week.map((d, i): DotState => (i > todayIndex ? 'future' : doneOn(h, d) ? 'done' : 'missed')),
    })),
    more: Math.max(0, list.length - 4),
  }
}

/* ---------- tasks ---------- */

export interface TasksInfo {
  open: number
  thisWeek: number
  overdue: number
  high: number
  quick: number
  /** the next three open tasks, soonest due first */
  next: { title: string; due: string | null; tone: '' | 'late' | 'soon' }[]
}

export function tasksInfo(tasks: readonly Task[], day: string): TasksInfo {
  const open = tasks.filter((t) => t.status !== 'done')
  const weekEnd = addDaysYmd(ymd(startOfWeek(parseYmd(day))), 6)
  return {
    open: open.length,
    thisWeek: open.filter((t) => t.due != null && t.due <= weekEnd).length,
    overdue: open.filter((t) => t.due != null && t.due < day).length,
    high: open.filter((t) => t.priority === 'high').length,
    quick: open.filter((t) => !t.projectId).length,
    next: [...open]
      .sort(sortDue)
      .slice(0, 3)
      .map((t) => {
        const due = dueInfo(t, day)
        return { title: t.title, due: due?.label ?? null, tone: due?.tone ?? '' }
      }),
  }
}

/* ---------- reminders ---------- */

export interface RemindersInfo {
  upcoming: number
  /** the next three, soonest first */
  next: { title: string; date: string; when: string; days: number }[]
  /** days until the next one, null when there is none */
  inDays: number | null
}

export function remindersInfo(events: readonly EventItem[], day: string): RemindersInfo {
  const up = events.filter((e) => e.date >= day).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
  const next = up.slice(0, 3).map((e) => ({ title: e.title, date: e.date, when: whenText(day, e.date), days: daysBetween(day, e.date) }))
  return { upcoming: up.length, next, inDays: next.length ? next[0].days : null }
}

/* ---------- projects ---------- */

export interface ProjectsInfo {
  count: number
  openTasks: number
  /** share of all tasks done, 0-100 */
  pct: number
  /** every project with its tasks done and total, oldest first */
  rows: { name: string; color: ColorName; done: number; total: number }[]
}

export function projectsInfo(projects: readonly Project[], tasks: readonly Task[]): ProjectsInfo {
  const done = tasks.filter((t) => t.status === 'done').length
  return {
    count: projects.length,
    openTasks: tasks.filter((t) => t.projectId && t.status !== 'done' && projects.some((p) => p.id === t.projectId)).length,
    pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    rows: sorted(projects).map((p) => {
      const own = tasks.filter((t) => t.projectId === p.id)
      return { name: p.name, color: p.color, done: own.filter((t) => t.status === 'done').length, total: own.length }
    }),
  }
}

/* ---------- goals ---------- */

export interface GoalsInfo {
  year: number
  quarter: 1 | 2 | 3 | 4
  /** "Oct – Dec" */
  months: string
  /** this quarter */
  total: number
  done: number
  pct: number
  /** done this year */
  doneYear: number
  daysLeft: number
  /** each quarter's share done, Q1-Q4 (null: no goals set) */
  quarters: (number | null)[]
}

export function goalsInfo(goals: readonly Goal[], day: string): GoalsInfo {
  const d = parseYmd(day)
  const year = d.getFullYear()
  const quarter = (Math.floor(d.getMonth() / 3) + 1) as 1 | 2 | 3 | 4
  const now = quarterStat(goals, year, quarter)
  const end = ymd(new Date(year, quarter * 3, 0))
  return {
    year,
    quarter,
    months: QUARTER_NAMES[quarter - 1],
    total: now.total,
    done: now.done,
    pct: now.pct,
    doneYear: goals.filter((g) => g.year === year && g.done).length,
    daysLeft: daysBetween(day, end),
    quarters: [1, 2, 3, 4].map((q) => {
      const st = quarterStat(goals, year, q)
      return st.total ? st.pct : null
    }),
  }
}

/* ---------- Stat Check ---------- */

export interface StatsInfo {
  runs: number
  latest: StatRun | null
  level: number | null
  className: string | null
  /** day of the 30-day training cycle, null when none runs */
  cycleDay: number | null
  quests: number
  questsLeft: number
}

export function statsInfo(s: { statRuns: readonly StatRun[]; quests: readonly Quest[]; training: TrainingDoc }, day: string): StatsInfo {
  const latest = s.statRuns.reduce<StatRun | null>((a, r) => (!a || r.date > a.date ? r : a), null)
  const quests = activeQuests(s.quests)
  const cd = cycleDay(s.training, day)
  return {
    runs: s.statRuns.length,
    latest,
    level: latest ? level(latest.values) : null,
    className: latest ? className(latest.values) : null,
    cycleDay: cd != null && cd >= 1 && cd <= CYCLE_DAYS ? cd : null,
    quests: quests.length,
    questsLeft: quests.filter((q) => !questDone(q, day)).length,
  }
}

/* ---------- the bell ---------- */

/** The bell shows a dot when a reminder falls today or in the next three days, or quests wait for today's check-in. */
export function hasAlerts(s: { events: readonly EventItem[]; quests: readonly Quest[] }, day: string): boolean {
  const soon = s.events.some((e) => {
    const n = daysBetween(day, e.date)
    return n >= 0 && n <= 3
  })
  return soon || activeQuests(s.quests).some((q) => !questDone(q, day))
}

/* ---------- time ---------- */

/** How much of the year, month and week has gone at `now`, 0-100. */
export function timeGone(now: Date): { year: number; month: number; week: number } {
  const y = now.getFullYear()
  const frac = (a: Date, b: Date): number => Math.max(0, Math.min(1, (now.getTime() - a.getTime()) / (b.getTime() - a.getTime())))
  const ws = startOfWeek(now)
  ws.setHours(0, 0, 0, 0)
  const we = new Date(ws)
  we.setDate(we.getDate() + 7)
  return {
    year: Math.round(frac(new Date(y, 0, 1), new Date(y + 1, 0, 1)) * 100),
    month: Math.round(frac(new Date(y, now.getMonth(), 1), new Date(y, now.getMonth() + 1, 1)) * 100),
    week: Math.round(frac(ws, we) * 100),
  }
}

export { plural }
