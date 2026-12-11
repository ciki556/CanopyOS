/** Pure date and count helpers behind the week strip, the day's habit cards and the month calendar. */
import { addDaysYmd, MON, MONTHS, parseYmd, startOfWeek, WD, WEEKDAYS, ymd } from '../../lib/dates'
import { doneOn } from '../../lib/selectors'
import type { Habit } from '../../lib/types'

/** The seven days (Monday to Sunday) of the week that starts on `weekStart`. */
export const weekDays = (weekStart: string): string[] => WD.map((_, i) => addDaysYmd(weekStart, i))

/** Monday ("YYYY-MM-DD") of the week that contains `day`. */
export const weekStartOf = (day: string): string => ymd(startOfWeek(parseYmd(day)))

/** The same weekday `weeks` weeks away, but never later than `last` (today): days to come can't be ticked. */
export function shiftWeek(day: string, weeks: number, last: string): string {
  const d = addDaysYmd(day, 7 * weeks)
  return d > last ? last : d
}

/** "Tuesday, 1 December 2026" */
export function longDate(day: string): string {
  const d = parseYmd(day)
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** "Tuesday, 1 Dec" for the title line; the year is added outside the current one ("Monday, 29 Dec 2025"). */
export function titleDate(day: string, thisYear: number = new Date().getFullYear()): string {
  const d = parseYmd(day)
  const y = d.getFullYear()
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}${y === thisYear ? '' : ` ${y}`}`
}

/** "Tuesday 1 December", for labels that read out a day. */
export function dayName(day: string): string {
  const d = parseYmd(day)
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

/**
 * The week's first and last day: "23 – 29 Nov", or "30 Nov – 6 Dec" across two months. Outside the current
 * year the year is added at the end ("3 – 9 Mar 2025"), or to both ends across New Year ("29 Dec 2025 – 4 Jan 2026").
 */
export function weekRange(weekStart: string, thisYear: number = new Date().getFullYear()): string {
  const a = parseYmd(weekStart)
  const b = parseYmd(addDaysYmd(weekStart, 6))
  const ya = a.getFullYear()
  const yb = b.getFullYear()
  const end = `${b.getDate()} ${MON[b.getMonth()]}${ya === thisYear && yb === thisYear ? '' : ` ${yb}`}`
  const start = a.getMonth() === b.getMonth() ? `${a.getDate()}` : `${a.getDate()} ${MON[a.getMonth()]}${ya === yb ? '' : ` ${ya}`}`
  return `${start} – ${end}`
}

/** How many of the habits were done on `day`. */
export const doneCount = (habits: readonly Habit[], day: string): number => habits.filter((h) => doneOn(h, day)).length

/** Share of all possible ticks made on the given days, 0-100. */
export function tickRate(habits: readonly Habit[], days: readonly string[]): number {
  if (!habits.length || !days.length) return 0
  let ticks = 0
  for (const d of days) ticks += doneCount(habits, d)
  return Math.round((ticks / (habits.length * days.length)) * 100)
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4

/** Calendar shade for a day: 0 = nothing done, 4 = every habit done. */
export function heatLevel(done: number, total: number): HeatLevel {
  const r = total ? done / total : 0
  return r === 0 ? 0 : r <= 0.34 ? 1 : r <= 0.67 ? 2 : r < 1 ? 3 : 4
}

/** A month laid out on a Monday-first grid: the empty cells before the 1st, then every day. */
export function monthGrid(year: number, month: number): { lead: number; days: string[] } {
  const lead = (new Date(year, month, 1, 12).getDay() + 6) % 7
  const count = new Date(year, month + 1, 0).getDate()
  return { lead, days: Array.from({ length: count }, (_, i) => ymd(new Date(year, month, i + 1, 12))) }
}

/** "1 day" / "3 days" */
export const days = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`
