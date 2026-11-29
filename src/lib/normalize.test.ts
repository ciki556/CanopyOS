import { describe, expect, it } from 'vitest'
import { cleanLog, normalizeDoc, normalizeRows } from './normalize'

describe('cleanLog', () => {
  it('keeps day keys with whole, non-negative amounts and drops the rest', () => {
    expect(cleanLog({ '2026-11-29': 1, '2026-11-30': 2.6, '2026-12-01': -4, nope: 1, '2026-12-02': '3', '2026-12-03': Number.NaN })).toEqual({
      '2026-11-29': 1,
      '2026-11-30': 3,
      '2026-12-01': 0,
    })
    expect(cleanLog(null)).toEqual({})
    expect(cleanLog([1, 2])).toEqual({})
  })
})

describe('normalizeRows', () => {
  it('drops things that are not rows and rows without an id, and keeps the first of duplicate ids', () => {
    const rows = normalizeRows('projects', [null, 'x', 7, { name: 'no id' }, { id: 'p1', name: 'A', color: 'sky', createdAt: 1 }, { id: 'p1', name: 'dup' }])
    expect(rows).toEqual([{ id: 'p1', name: 'A', color: 'sky', createdAt: 1 }])
    expect(normalizeRows('projects', 'not an array')).toEqual([])
  })

  it('fills missing task fields so a half-written task still renders', () => {
    expect(normalizeRows('tasks', [{ id: 't1', title: 'Ship', status: 'weird', priority: 7, due: 'tomorrow', tags: ['a', 3], blockedBy: null }])).toEqual([
      { id: 't1', title: 'Ship', projectId: null, status: 'todo', priority: null, due: null, tags: ['a'], blockedBy: [], notes: '', createdAt: 0, doneAt: null },
    ])
  })

  it('repairs quests: bad logs, missing start day, unknown kind', () => {
    const [q] = normalizeRows('quests', [{ id: 'q1', stat: 'dis', title: 'Plan', kind: 'x', log: { '2026-11-05': '2', '2026-11-03': 1, bad: 1 }, weeklyTarget: -3 }])
    expect(q).toMatchObject({ kind: 'daily', log: { '2026-11-03': 1 }, startedAt: '2026-11-03', weeklyTarget: 0, active: true, endedAt: null })
    expect(normalizeRows('quests', [{ id: 'q2', title: 'no stat' }])).toEqual([])
  })

  it('drops reminders without a valid date and runs without values', () => {
    expect(normalizeRows('events', [{ id: 'e1', title: 'x', date: 'soon' }])).toEqual([])
    expect(normalizeRows('statRuns', [{ id: 'r1', date: 5 }])).toEqual([])
    expect(normalizeRows('statRuns', [{ id: 'r2', date: 5, values: { cre: 140, com: '50' }, answers: [1, 'x'] }])).toEqual([
      { id: 'r2', date: 5, values: { cre: 100, com: 0 }, answers: [1, -1] },
    ])
  })

  it('keeps the example mark only when it is true', () => {
    expect(normalizeRows('routine', [{ id: 'r', title: 'Bed', example: true }, { id: 's', title: 'Tea', example: false }])).toEqual([
      { id: 'r', title: 'Bed', lastDone: null, createdAt: 0, example: true },
      { id: 's', title: 'Tea', lastDone: null, createdAt: 0 },
    ])
  })
})

describe('normalizeDoc', () => {
  it('returns safe defaults for missing or damaged docs', () => {
    expect(normalizeDoc('focus', null)).toEqual({ days: {} })
    expect(normalizeDoc('wheel', 'x')).toEqual({ scores: {} })
    expect(normalizeDoc('statQuiz', undefined)).toEqual({ active: false, index: 0, answers: [], order: [], startedAt: 0 })
    expect(normalizeDoc('training', { cycleStart: 'yesterday', baselineRunId: 4 })).toEqual({ cycleStart: null, baselineRunId: null, retakeDismissed: null })
  })

  it('keeps valid content', () => {
    expect(normalizeDoc('focus', { days: { '2026-11-29': { n: 2, min: 50, ex: 1 }, bad: { n: 1 } } })).toEqual({ days: { '2026-11-29': { n: 2, min: 50, ex: 1 } } })
    expect(normalizeDoc('wheel', { scores: { health: 6, mind: 14 }, updated: '2026-11-22', example: true })).toEqual({
      scores: { health: 6, mind: 10 },
      updated: '2026-11-22',
      example: true,
    })
  })
})
