/**
 * Golden tests: the ported scoring must give exactly what the original Stat Check artifact gave.
 *
 * `fixtures/original-data.json` is the original artifact's data and `fixtures/golden.json` holds
 * outputs recorded by running the original code on 100 answer sheets. The functions are run against
 * that frozen data, so these tests keep passing when you edit the app's own question files.
 */
import { describe, expect, it } from 'vitest'
import type { StatKey, StatValues } from '../../../lib/types'
import type { PathDef } from '../data/paths'
import type { QuestionDef } from '../data/questions'
import type { StatDef } from '../data/stats'
import golden from './fixtures/golden.json'
import original from './fixtures/original-data.json'
import {
  buildQuestions, className, grade, level, pathFit, ranked, scoreAnswer, statValues, summaryText, topPaths, weakest,
} from './scoring'

interface OriginalData {
  S: { k: StatKey; n: string; sh: string; cls: string; q: string[] }[]
  G: Record<StatKey, [string, [string, string, string, string], number?][]>
  P: { n: string; w: Partial<Record<StatKey, number>>; d: string; s: string }[]
  QQ: { s: StatKey; q: string; o: string[]; c?: number }[]
}
interface GoldenCase {
  answers: number[]
  values: Record<StatKey, number | null>
  level?: number
  levelPartial?: number
  className?: string
  grades?: Record<StatKey, string>
  ranked?: StatKey[]
  weakest?: StatKey[]
  paths?: { n: string; f: number; b: StatKey }[]
  fits?: Record<string, number>
  copyText?: string
}

const src = original as unknown as OriginalData
const stats: StatDef[] = src.S.map((s) => ({ key: s.k, name: s.n, short: s.sh, className: s.cls }))
const bank = Object.fromEntries(
  src.S.map((s) => [s.k, src.G[s.k].map(([text, options, correct]): QuestionDef => (correct === undefined ? { text, options } : { text, options, correct }))]),
) as Record<StatKey, QuestionDef[]>
const paths: PathDef[] = src.P.map((p) => ({ name: p.n, weights: p.w, description: p.d, firstStep: p.s }))
const questions = buildQuestions(bank, stats)
const cases = (golden as unknown as { cases: GoldenCase[] }).cases

describe('question order', () => {
  it('asks the same 32 questions in the same order as the original', () => {
    expect(questions.map((q) => [q.stat, q.text])).toEqual(src.QQ.map((q) => [q.s, q.q]))
    expect(questions).toHaveLength(32)
  })
})

describe('scoring', () => {
  it('scores every option of every question like the original', () => {
    const table = (golden as unknown as { scoreTable: number[][] }).scoreTable
    expect(questions.map((q) => [0, 1, 2, 3].map((o) => scoreAnswer(q, o)))).toEqual(table)
  })

  it('grades every value from 0 to 100 like the original', () => {
    const table = (golden as unknown as { gradeTable: string[] }).gradeTable
    expect(Array.from({ length: 101 }, (_, v) => grade(v))).toEqual(table)
  })

  it(`matches the original on ${cases.length} recorded answer sheets`, () => {
    for (const c of cases) {
      const values = statValues(c.answers, questions, stats)
      expect(values).toEqual(c.values)
      if (c.level === undefined) {
        expect(level(values, stats)).toBe(c.levelPartial)
        continue
      }
      const full = values as StatValues
      expect(level(full, stats)).toBe(c.level)
      expect(className(full, stats)).toBe(c.className)
      expect(Object.fromEntries(stats.map((s) => [s.key, grade(full[s.key])]))).toEqual(c.grades)
      expect(ranked(full, stats).map((s) => s.key)).toEqual(c.ranked)
      expect(weakest(full, stats).map((s) => s.key)).toEqual(c.weakest)
      expect(Object.fromEntries(paths.map((p) => [p.name, pathFit(p, full)]))).toEqual(c.fits)
      expect(topPaths(full, 4, paths).map((m) => ({ n: m.path.name, f: m.fit, b: m.blocker }))).toEqual(c.paths)
      expect(summaryText(full, stats, paths)).toBe(c.copyText)
    }
  })

  it('treats -1, null and missing answers as unanswered', () => {
    const none = statValues([], questions, stats)
    expect(Object.values(none).every((v) => v === null)).toBe(true)
    const one = statValues([3, -1, null], questions, stats)
    expect(one.cre).toBe(100)
    expect(one.com).toBeNull()
  })
})
