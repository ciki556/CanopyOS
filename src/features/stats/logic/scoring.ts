/**
 * Stat Check scoring. Ported one-to-one from the original Stat Check artifact; the golden tests in
 * scoring.test.ts compare every function here against outputs recorded from the original code.
 *
 * All functions are pure. They default to the app's data files but accept other data, which is how
 * the tests pin them to the original question bank.
 */
import type { PartialStatValues, StatKey, StatValues } from '../../../lib/types'
import { MONEY_PATHS, type PathDef } from '../data/paths'
import { QUESTION_BANK, type QuestionDef } from '../data/questions'
import { STATS, type StatDef } from '../data/stats'

/** Points for a self-report answer, by the option's position (weakest to strongest). */
export const SCALE = [10, 40, 70, 100] as const

/** Points for a logic puzzle: right or wrong. */
const PUZZLE_RIGHT = 100
const PUZZLE_WRONG = 10

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D'

export interface Question extends QuestionDef {
  stat: StatKey
}

/**
 * The order questions are asked in: the first question of every stat, then the second of every stat,
 * and so on, so the stat web fills in evenly. Logic's extra puzzles come last.
 */
export function buildQuestions(bank: Record<StatKey, readonly QuestionDef[]> = QUESTION_BANK, stats: readonly StatDef[] = STATS): Question[] {
  const groups = stats.map((s) => (bank[s.key] ?? []).map((q) => ({ ...q, stat: s.key })))
  const out: Question[] = []
  for (let round = 0; ; round++) {
    let any = false
    for (const g of groups) {
      if (g[round]) {
        out.push(g[round])
        any = true
      }
    }
    if (!any) break
  }
  return out
}

export const QUESTIONS: readonly Question[] = buildQuestions()

export const isPuzzle = (q: QuestionDef): boolean => q.correct !== undefined

/** Points (10-100) for choosing `option` (0-3, in the question's original order). */
export const scoreAnswer = (q: QuestionDef, option: number): number =>
  q.correct !== undefined ? (option === q.correct ? PUZZLE_RIGHT : PUZZLE_WRONG) : SCALE[option]

const answered = (a: number | null | undefined): a is number => a != null && a >= 0

/**
 * Each stat is the rounded average of its answered questions, or null while none are answered.
 * `answers[i]` belongs to `questions[i]`; null, undefined and -1 all mean "not answered yet".
 */
export function statValues(
  answers: readonly (number | null | undefined)[],
  questions: readonly Question[] = QUESTIONS,
  stats: readonly StatDef[] = STATS,
): PartialStatValues {
  const out = {} as PartialStatValues
  for (const s of stats) {
    const points: number[] = []
    questions.forEach((q, i) => {
      const a = answers[i]
      if (q.stat === s.key && answered(a)) points.push(scoreAnswer(q, a))
    })
    out[s.key] = points.length ? Math.round(points.reduce((x, y) => x + y, 0) / points.length) : null
  }
  return out
}

export const grade = (value: number): Grade => (value >= 85 ? 'S' : value >= 70 ? 'A' : value >= 50 ? 'B' : value >= 30 ? 'C' : 'D')

/** Stats from strongest to weakest. Ties keep the standard stat order. */
export function ranked(values: Partial<Record<StatKey, number | null>>, stats: readonly StatDef[] = STATS): StatDef[] {
  return [...stats].sort((a, b) => (values[b.key] ?? 0) - (values[a.key] ?? 0))
}

/** Level: the rounded average of all stats (unscored stats count as 0). */
export function level(values: Partial<Record<StatKey, number | null>>, stats: readonly StatDef[] = STATS): number {
  return Math.round(stats.reduce((sum, s) => sum + (values[s.key] ?? 0), 0) / stats.length)
}

/** Class: the class names of the two strongest stats, e.g. "Builder / Strategist". */
export function className(values: Partial<Record<StatKey, number | null>>, stats: readonly StatDef[] = STATS): string {
  const r = ranked(values, stats)
  return `${r[0].className} / ${r[1].className}`
}

/** The three weakest stats, weakest first. These are the ones to train. */
export function weakest(values: Partial<Record<StatKey, number | null>>, stats: readonly StatDef[] = STATS): StatDef[] {
  return ranked(values, stats).slice(-3).reverse()
}

/** How well the stats match what a money path demands, 0-100. */
export function pathFit(path: PathDef, values: Partial<Record<StatKey, number | null>>): number {
  let total = 0
  let weight = 0
  for (const [key, w] of Object.entries(path.weights) as [StatKey, number][]) {
    total += w * (values[key] ?? 0)
    weight += w * 100
  }
  return Math.round((total / weight) * 100)
}

export interface PathMatch {
  path: PathDef
  fit: number
  /** the stat holding this path back: the lowest of the stats it depends on most (weight 2 or more) */
  blocker: StatKey
}

/** The best-fitting money paths, best first. */
export function topPaths(values: StatValues, count = 4, paths: readonly PathDef[] = MONEY_PATHS): PathMatch[] {
  return paths
    .map((path) => ({
      path,
      fit: pathFit(path, values),
      blocker: (Object.keys(path.weights) as StatKey[]).filter((k) => (path.weights[k] ?? 0) >= 2).sort((a, b) => values[a] - values[b])[0],
    }))
    .sort((a, b) => b.fit - a.fit)
    .slice(0, count)
}

/** The plain-text summary behind "Copy my stats". */
export function summaryText(values: StatValues, stats: readonly StatDef[] = STATS, paths: readonly PathDef[] = MONEY_PATHS): string {
  const top = paths
    .map((p) => ({ name: p.name, fit: pathFit(p, values) }))
    .sort((a, b) => b.fit - a.fit)
    .slice(0, 3)
    .map((p) => `${p.name} ${p.fit}%`)
    .join(', ')
  return (
    `Stat Check — Lv. ${level(values, stats)} ${className(values, stats)}\n` +
    stats.map((s) => `${s.name}: ${values[s.key]} (${grade(values[s.key])})`).join('\n') +
    `\nTop paths: ${top}`
  )
}
