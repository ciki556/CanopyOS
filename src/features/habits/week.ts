/** Pure date and count helpers behind the weekly grid and the month calendar. */
import { addDaysYmd, WD, ymd } from '../../lib/dates'
import { doneOn } from '../../lib/selectors'
import type { Habit } from '../../lib/types'

/** The seven days (Monday to Sunday) of the week that starts on `weekStart`. */
export const weekDays = (weekStart: string): string[] => WD.map((_, i) => addDaysYmd(weekStart, i))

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
