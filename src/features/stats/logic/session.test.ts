import { beforeEach, describe, expect, it } from 'vitest'
import { getState, resetForTests, setDoc } from '../../../lib/store'
import { QUESTIONS, statValues } from './scoring'
import {
  answerQuestion, answeredCount, deleteRun, discardQuiz, goBack, inProgress, latestRun, optionOrder, previousRun, runsByDate, shuffledOrder, startQuiz,
} from './session'

const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

beforeEach(() => resetForTests())

describe('shuffledOrder', () => {
  it('is always a permutation of the four options', () => {
    const rnd = seeded(7)
    for (let i = 0; i < 200; i++) expect([...shuffledOrder(rnd)].sort().join('')).toBe('0123')
  })
})

describe('taking the test', () => {
  it('starts with every question unanswered and a shuffled order per question', () => {
    startQuiz(seeded(1))
    const q = getState().statQuiz
    expect(q.active).toBe(true)
    expect(q.index).toBe(0)
    expect(q.answers).toEqual(QUESTIONS.map(() => -1))
    expect(q.order).toHaveLength(QUESTIONS.length)
    expect(optionOrder(q, 0).slice().sort()).toEqual([0, 1, 2, 3])
    expect(inProgress(q)).toBe(false)
  })

  it('saves each answer, can go back, and keeps the earlier answer selected', () => {
    startQuiz(seeded(2))
    expect(answerQuestion(2)).toBeNull()
    expect(answerQuestion(1)).toBeNull()
    let q = getState().statQuiz
    expect(q.index).toBe(2)
    expect(q.answers.slice(0, 3)).toEqual([2, 1, -1])
    expect(answeredCount(q)).toBe(2)
    expect(inProgress(q)).toBe(true)
    goBack()
    q = getState().statQuiz
    expect(q.index).toBe(1)
    expect(q.answers[1]).toBe(1)
    answerQuestion(3)
    expect(getState().statQuiz.answers[1]).toBe(3)
  })

  it('ignores invalid options and answers when no test is running', () => {
    expect(answerQuestion(1)).toBeNull()
    startQuiz(seeded(3))
    expect(answerQuestion(4)).toBeNull()
    expect(answerQuestion(-1)).toBeNull()
    expect(getState().statQuiz.index).toBe(0)
  })

  it('finishing saves a run with the scored values and clears the test', () => {
    startQuiz(seeded(4))
    const picks = QUESTIONS.map((_, i) => i % 4)
    let id: string | null = null
    for (const p of picks) id = answerQuestion(p)
    expect(id).toBeTruthy()
    const s = getState()
    expect(s.statQuiz.active).toBe(false)
    expect(s.statRuns).toHaveLength(1)
    expect(s.statRuns[0].id).toBe(id)
    expect(s.statRuns[0].answers).toEqual(picks)
    expect(s.statRuns[0].values).toEqual(statValues(picks))
  })

  it('discarding clears progress', () => {
    startQuiz(seeded(5))
    answerQuestion(0)
    discardQuiz()
    expect(getState().statQuiz.active).toBe(false)
    expect(inProgress()).toBe(false)
  })

  it('a saved test from an older question bank cannot be continued', () => {
    startQuiz(seeded(6))
    answerQuestion(0)
    const q = getState().statQuiz
    expect(inProgress({ ...q, order: q.order.slice(1) })).toBe(false)
  })

  it('falls back to the natural option order when a saved order is damaged', () => {
    startQuiz(seeded(8))
    const q = getState().statQuiz
    expect(optionOrder({ ...q, order: ['0012'] }, 0)).toEqual([0, 1, 2, 3])
    expect(optionOrder({ ...q, order: [] }, 0)).toEqual([0, 1, 2, 3])
  })
})

describe('saved runs', () => {
  const values = statValues(QUESTIONS.map(() => 1)) as never
  const runs = [
    { id: 'b', date: 200, values, answers: [] },
    { id: 'a', date: 100, values, answers: [] },
    { id: 'c', date: 300, values, answers: [] },
  ]
  it('orders runs oldest first and finds the latest and previous ones', () => {
    expect(runsByDate(runs).map((r) => r.id)).toEqual(['a', 'b', 'c'])
    expect(latestRun(runs)?.id).toBe('c')
    expect(previousRun(runs, runs[0])?.id).toBe('a')
    expect(previousRun(runs, runs[1])).toBeNull()
    expect(latestRun([])).toBeNull()
  })
})

describe('deleting a run', () => {
  it('removes it and, if a training cycle started from it, clears that link', () => {
    const values = statValues(QUESTIONS.map(() => 2)) as never
    resetForTests({ statRuns: [{ id: 'a', date: 1, values, answers: [] }, { id: 'b', date: 2, values, answers: [] }] })
    setDoc('training', { cycleStart: '2026-11-01', baselineRunId: 'a', retakeDismissed: null })
    deleteRun('b')
    expect(getState().training.baselineRunId).toBe('a')
    deleteRun('a')
    expect(getState().statRuns).toEqual([])
    expect(getState().training).toEqual({ cycleStart: '2026-11-01', baselineRunId: null, retakeDismissed: null })
  })
})
