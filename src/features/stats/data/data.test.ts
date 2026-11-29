/** Sanity checks on the editable data files. They catch typos when you change questions, paths or quests. */
import { describe, expect, it } from 'vitest'
import { QUESTIONS } from '../logic/scoring'
import { MONEY_PATHS } from './paths'
import { QUESTION_BANK } from './questions'
import { QUESTS } from './quests'
import { STAT_KEYS, STATS } from './stats'

describe('Stat Check data', () => {
  it('has unique stat keys, each with a name, short label and class', () => {
    expect(new Set(STAT_KEYS).size).toBe(STATS.length)
    for (const s of STATS) expect([s.name, s.short, s.className].every((x) => x.trim().length > 0)).toBe(true)
  })

  it('gives every stat at least one question with four options', () => {
    for (const key of STAT_KEYS) {
      const qs = QUESTION_BANK[key]
      expect(qs.length, `questions for ${key}`).toBeGreaterThan(0)
      for (const q of qs) {
        expect(q.options).toHaveLength(4)
        if (q.correct !== undefined) expect(q.correct >= 0 && q.correct <= 3, `correct index of "${q.text}"`).toBe(true)
      }
    }
    expect(QUESTIONS.length).toBe(STAT_KEYS.reduce((n, k) => n + QUESTION_BANK[k].length, 0))
  })

  it('only uses known stats and positive weights in money paths', () => {
    for (const p of MONEY_PATHS) {
      const entries = Object.entries(p.weights)
      expect(entries.length, `weights of ${p.name}`).toBeGreaterThan(0)
      for (const [k, w] of entries) {
        expect(STAT_KEYS, `${p.name} uses unknown stat ${k}`).toContain(k)
        expect(w).toBeGreaterThan(0)
      }
      expect(entries.some(([, w]) => (w ?? 0) >= 2), `${p.name} needs a weight of 2 or more to name a blocker`).toBe(true)
    }
  })

  it('has at least one quest per stat, and count quests name a unit and weekly target', () => {
    for (const key of STAT_KEYS) {
      expect(QUESTS[key].length, `quests for ${key}`).toBeGreaterThan(0)
      for (const q of QUESTS[key]) {
        if (q.kind === 'count') {
          expect(q.unit?.trim().length, `unit of "${q.text}"`).toBeGreaterThan(0)
          expect(q.weeklyTarget, `weekly target of "${q.text}"`).toBeGreaterThan(0)
        }
      }
    }
  })
})
