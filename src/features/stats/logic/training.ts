/**
 * Training mode: quests for the weak stats, their chains, counters and the 30-day cycle.
 *
 * THE CHAIN RULE: missing one day is fine; missing two days in a row breaks the chain.
 *   - A chain is the number of days checked in since the last break.
 *   - A single missed day between check-ins is "forgiven": the chain carries on (the miss adds nothing).
 *   - Two missed days in a row break it; the next check-in starts a new chain at 1.
 *   - Today only counts as missed once it is over. With yesterday missed and today still open the
 *     chain is "at risk": check in today or it breaks.
 */
import { addDaysYmd, daysBetween, startOfWeek, today, parseYmd, ymd } from '../../../lib/dates'
import { add, getState, patch, remove, setDoc, DOC_DEFAULTS } from '../../../lib/store'
import type { ID, Quest, QuestKind, StatKey, StatRun, TrainingDoc } from '../../../lib/types'

export const CYCLE_DAYS = 30

/* ---------- chains ---------- */

/** A day counts when it was checked in (daily quests) or anything was logged (count quests). */
export const questDone = (q: Quest, day: string): boolean => (q.log?.[day] ?? 0) > 0

export type ChainStatus = 'new' | 'alive' | 'at-risk' | 'broken'

export interface ChainInfo {
  /** days checked in since the last break */
  chain: number
  /** the longest chain so far */
  best: number
  status: ChainStatus
  /** total days checked in */
  doneDays: number
}

/** The last day that is part of the quest's record: today while it runs, its end day once ended. */
const lastDayOf = (q: Quest, todayStr: string): string => (!q.active && q.endedAt && q.endedAt < todayStr ? q.endedAt : todayStr)

/**
 * The first day of the quest's record. Normally its start day; if the device's date is now earlier than
 * that (a time-zone change or a corrected clock), today, so a check-in made now still counts.
 */
const firstDayOf = (q: Quest, todayStr: string): string => (q.startedAt > todayStr ? todayStr : q.startedAt)

/** Every day from `start` to `end`, oldest first. Empty when `end` is before the start. */
function daysFrom(start: string, end: string): string[] {
  const n = daysBetween(start, end)
  return n < 0 ? [] : Array.from({ length: n + 1 }, (_, i) => addDaysYmd(start, i))
}

export function chainInfo(q: Quest, todayStr: string = today()): ChainInfo {
  const end = lastDayOf(q, todayStr)
  const running = end === todayStr && q.active
  let chain = 0
  let best = 0
  let missRun = 0
  let doneDays = 0
  for (const day of daysFrom(firstDayOf(q, todayStr), end)) {
    if (questDone(q, day)) {
      doneDays++
      chain++
      missRun = 0
    } else if (running && day === todayStr) {
      // today is still open: not a miss yet
    } else {
      missRun++
      if (missRun >= 2) chain = 0
    }
    best = Math.max(best, chain)
  }
  const status: ChainStatus = doneDays === 0 && missRun < 2 ? (missRun === 1 ? 'at-risk' : 'new') : missRun >= 2 ? 'broken' : missRun === 1 ? 'at-risk' : 'alive'
  return { chain, best, status, doneDays }
}

export type DayMark =
  | 'done' // checked in: an X on the chain
  | 'skip' // a single missed day, forgiven
  | 'break' // part of two or more missed days in a row: the chain broke here
  | 'open' // today, not checked in yet
  | 'future'
  | 'before' // before the quest started (or after it ended)

export interface DayCell {
  day: string
  mark: DayMark
  /** what was logged that day (1 for a daily check-in, the amount for count quests) */
  amount: number
}

/** One cell per day from `from` to `to` (inclusive), for drawing the chain calendar. */
export function dayMarks(q: Quest, from: string, to: string, todayStr: string = today()): DayCell[] {
  const end = lastDayOf(q, todayStr)
  const running = end === todayStr && q.active
  // Length of the run of missed days each missed day belongs to.
  const runLength = new Map<string, number>()
  let run: string[] = []
  const flush = () => {
    for (const d of run) runLength.set(d, run.length)
    run = []
  }
  const start = firstDayOf(q, todayStr)
  for (const day of daysFrom(start, end)) {
    if (questDone(q, day) || (running && day === todayStr)) flush()
    else run.push(day)
  }
  flush()

  const out: DayCell[] = []
  for (let day = from; day <= to; day = addDaysYmd(day, 1)) {
    const amount = q.log?.[day] ?? 0
    let mark: DayMark
    if (day > todayStr) mark = 'future'
    else if (day < start || day > end) mark = 'before'
    else if (amount > 0) mark = 'done'
    else if (running && day === todayStr) mark = 'open'
    else mark = (runLength.get(day) ?? 1) >= 2 ? 'break' : 'skip'
    out.push({ day, mark, amount })
  }
  return out
}

/* ---------- counters ---------- */

/** Monday ("YYYY-MM-DD") of the week containing `day`. */
export const weekStartOf = (day: string): string => ymd(startOfWeek(parseYmd(day)))

/** Total logged in the Monday-to-Sunday week that starts on `weekStart`. */
export function weekTotal(q: Quest, weekStart: string): number {
  let n = 0
  for (let i = 0; i < 7; i++) n += q.log?.[addDaysYmd(weekStart, i)] ?? 0
  return n
}

export interface WeekProgress {
  total: number
  target: number
  /** 0-100, capped */
  pct: number
  hit: boolean
}

export function weekProgress(q: Quest, day: string = today()): WeekProgress {
  const total = weekTotal(q, weekStartOf(day))
  const target = Math.max(1, q.weeklyTarget || 1)
  return { total, target, pct: Math.min(100, Math.round((total / target) * 100)), hit: total >= target }
}

/** Consecutive weeks on target, counting back from this week (if already hit) or from last week. */
export function weeksOnTarget(q: Quest, todayStr: string = today()): number {
  const target = Math.max(1, q.weeklyTarget || 1)
  const firstWeek = weekStartOf(q.startedAt)
  let week = weekStartOf(todayStr)
  if (weekTotal(q, week) < target) week = addDaysYmd(week, -7)
  let n = 0
  while (week >= firstWeek && weekTotal(q, week) >= target) {
    n++
    week = addDaysYmd(week, -7)
  }
  return n
}

/* ---------- the 30-day cycle ---------- */

/** Which day of the cycle today is (1 on the first day), or null when no cycle is running. */
export function cycleDay(training: TrainingDoc, todayStr: string = today()): number | null {
  return training.cycleStart ? daysBetween(training.cycleStart, todayStr) + 1 : null
}

/** True once 30 days have passed since the cycle started. */
export function cycleComplete(training: TrainingDoc, todayStr: string = today()): boolean {
  return !!training.cycleStart && daysBetween(training.cycleStart, todayStr) >= CYCLE_DAYS
}

/** True when the "time to retake" prompt should show (cycle complete and not dismissed today). */
export function retakeDue(training: TrainingDoc, todayStr: string = today()): boolean {
  return cycleComplete(training, todayStr) && training.retakeDismissed !== todayStr
}

export interface CycleResult {
  before: StatRun
  after: StatRun
}

/**
 * The before/after pair for the current cycle: the run it started from and the newest run taken once
 * the 30 days were up. A retake earlier in the cycle does not count, so it neither ends the comparison
 * early nor silences the retake prompt. Null until such a run exists.
 */
export function cycleResult(training: TrainingDoc, runs: readonly StatRun[]): CycleResult | null {
  if (!training.cycleStart) return null
  const before = runs.find((r) => r.id === training.baselineRunId)
  if (!before) return null
  const doneDay = addDaysYmd(training.cycleStart, CYCLE_DAYS)
  const later = runs.filter((r) => r.date > before.date && ymd(new Date(r.date)) >= doneDay).sort((a, b) => b.date - a.date)[0]
  return later ? { before, after: later } : null
}

/**
 * The stats that were actually trained in the cycle that `after` closes: quests started during the
 * cycle and before that run, with at least one check-in by then.
 */
export function trainedStats(quests: readonly Quest[], training: TrainingDoc, after: StatRun): StatKey[] {
  const start = training.cycleStart
  if (!start) return []
  const afterDay = ymd(new Date(after.date))
  const counted = quests.filter(
    (q) => q.startedAt >= start && q.startedAt < afterDay && Object.entries(q.log ?? {}).some(([day, n]) => n > 0 && day <= afterDay),
  )
  return [...new Set(counted.map((q) => q.stat))]
}

/* ---------- actions ---------- */

export interface QuestChoice {
  stat: StatKey
  title: string
  custom: boolean
  kind: QuestKind
  unit: string
  weeklyTarget: number
}

export const activeQuests = (quests: readonly Quest[]): Quest[] =>
  quests.filter((q) => q.active).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))

/**
 * Adds the chosen quests. When no quest was running (first time, or after every quest was ended), a
 * fresh 30-day cycle starts from `run`; otherwise the quests join the cycle already under way.
 */
export function startTraining(choices: readonly QuestChoice[], run: StatRun | null, todayStr: string = today()): ID[] {
  const hadActive = getState().quests.some((q) => q.active)
  const ids = choices.map((c, i) =>
    add('quests', {
      stat: c.stat,
      title: c.title.trim(),
      custom: c.custom,
      kind: c.kind,
      unit: c.kind === 'count' ? c.unit.trim() : '',
      weeklyTarget: c.kind === 'count' ? Math.max(1, Math.round(c.weeklyTarget) || 1) : 0,
      log: {},
      startedAt: todayStr,
      runId: run?.id ?? null,
      active: true,
      endedAt: null,
      createdAt: Date.now() + i,
    }),
  )
  const training = getState().training
  if (!training.cycleStart || !hadActive) setDoc('training', { cycleStart: todayStr, baselineRunId: run?.id ?? null, retakeDismissed: null })
  return ids
}

/** Ticks or unticks a daily quest for a day. */
export function checkIn(q: Quest, day: string, done: boolean): void {
  patch('quests', q.id, { log: { [day]: done ? 1 : 0 } })
}

/** Adds to (or with a negative `delta`, takes from) a count quest's amount for a day; never below zero. */
export function addCount(q: Quest, day: string, delta: number): void {
  const next = Math.max(0, (q.log?.[day] ?? 0) + delta)
  patch('quests', q.id, { log: { [day]: next } })
}

/** Stops a quest but keeps its record. */
export function endQuest(q: Quest, todayStr: string = today()): void {
  patch('quests', q.id, { active: false, endedAt: todayStr })
}

export const deleteQuest = (id: ID): void => remove('quests', id)

/** Hides the retake prompt until tomorrow. */
export function dismissRetake(todayStr: string = today()): void {
  setDoc('training', { ...getState().training, retakeDismissed: todayStr })
}

/** Ends every running quest and clears the cycle, ready to pick quests from a new result. */
export function finishCycle(todayStr: string = today()): void {
  for (const q of getState().quests) if (q.active) endQuest(q, todayStr)
  setDoc('training', { ...DOC_DEFAULTS.training })
}
