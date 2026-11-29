import { beforeEach, describe, expect, it } from 'vitest'
import { getState, resetForTests } from '../../../lib/store'
import type { Quest, StatRun } from '../../../lib/types'
import {
  addCount, chainInfo, checkIn, cycleComplete, cycleDay, cycleResult, dayMarks, dismissRetake, endQuest, finishCycle, retakeDue,
  startTraining, trainedStats, weekProgress, weeksOnTarget, weekStartOf, weekTotal,
} from './training'

/** A quest started on 2026-11-01 with the given days (of November) checked in. */
const quest = (doneDays: number[], extra: Partial<Quest> = {}): Quest => ({
  id: 'q', stat: 'dis', title: 'Test quest', custom: false, kind: 'daily', unit: '', weeklyTarget: 0,
  log: Object.fromEntries(doneDays.map((d) => [`2026-11-${String(d).padStart(2, '0')}`, 1])),
  startedAt: '2026-11-01', runId: null, active: true, endedAt: null, createdAt: 0, ...extra,
})
const day = (d: number) => `2026-11-${String(d).padStart(2, '0')}`

describe('the chain rule', () => {
  it('a brand new quest is "new" with no chain', () => {
    expect(chainInfo(quest([]), day(1))).toEqual({ chain: 0, best: 0, status: 'new', doneDays: 0 })
  })

  it('counts consecutive check-ins', () => {
    expect(chainInfo(quest([1, 2, 3]), day(3))).toMatchObject({ chain: 3, best: 3, status: 'alive' })
  })

  it('today still open does not count as a miss', () => {
    expect(chainInfo(quest([1, 2, 3]), day(4))).toMatchObject({ chain: 3, status: 'alive' })
  })

  it('one missed day is forgiven: the chain carries on', () => {
    // done 1,2 / missed 3 / done 4,5
    expect(chainInfo(quest([1, 2, 4, 5]), day(5))).toMatchObject({ chain: 4, best: 4, status: 'alive', doneDays: 4 })
  })

  it('several single misses are all forgiven as long as no two are in a row', () => {
    // X . X . X . X
    expect(chainInfo(quest([1, 3, 5, 7]), day(7))).toMatchObject({ chain: 4, status: 'alive' })
  })

  it('yesterday missed and today open is "at risk"', () => {
    expect(chainInfo(quest([1, 2, 3]), day(5))).toMatchObject({ chain: 3, status: 'at-risk' })
  })

  it('checking in today rescues an at-risk chain', () => {
    expect(chainInfo(quest([1, 2, 3, 5]), day(5))).toMatchObject({ chain: 4, status: 'alive' })
  })

  it('two missed days in a row break the chain', () => {
    // done 1,2,3 / missed 4,5 / today is the 6th and open
    expect(chainInfo(quest([1, 2, 3]), day(6))).toMatchObject({ chain: 0, best: 3, status: 'broken' })
  })

  it('a check-in after a break starts a new chain at 1 and keeps the best', () => {
    expect(chainInfo(quest([1, 2, 3, 6]), day(6))).toMatchObject({ chain: 1, best: 3, status: 'alive' })
    expect(chainInfo(quest([1, 2, 3, 6, 7]), day(7))).toMatchObject({ chain: 2, best: 3 })
  })

  it('never checking in: at risk after one missed day, broken after two', () => {
    expect(chainInfo(quest([]), day(2))).toMatchObject({ chain: 0, status: 'at-risk' })
    expect(chainInfo(quest([]), day(3))).toMatchObject({ chain: 0, status: 'broken' })
  })

  it('days before the quest started never count as misses', () => {
    const q = quest([10], { startedAt: day(10) })
    expect(chainInfo(q, day(10))).toMatchObject({ chain: 1, status: 'alive' })
  })

  it('an ended quest is judged up to its end day', () => {
    const q = quest([1, 2, 3], { active: false, endedAt: day(3) })
    expect(chainInfo(q, day(20))).toMatchObject({ chain: 3, best: 3, status: 'alive' })
  })

  it('count quests: any amount logged counts as the day done', () => {
    const q = quest([], { kind: 'count', weeklyTarget: 3, log: { [day(1)]: 2, [day(2)]: 0, [day(3)]: 1 } })
    expect(chainInfo(q, day(3))).toMatchObject({ chain: 2, doneDays: 2, status: 'alive' })
  })
})

describe('chain calendar marks', () => {
  it('marks done, forgiven, broken, open, future and out-of-range days', () => {
    // start 3rd; done 3,4 / miss 5 / done 6 / miss 7,8 / done 9 / today 10 open
    const q = quest([3, 4, 6, 9], { startedAt: day(3) })
    const marks = dayMarks(q, day(1), day(12), day(10)).map((c) => c.mark)
    expect(marks).toEqual(['before', 'before', 'done', 'done', 'skip', 'done', 'break', 'break', 'done', 'open', 'future', 'future'])
  })

  it('a single miss yesterday shows as forgiven while today is open', () => {
    const marks = dayMarks(quest([1, 2]), day(1), day(4), day(4)).map((c) => c.mark)
    expect(marks).toEqual(['done', 'done', 'skip', 'open'])
  })

  it('agrees with chainInfo: a break mark exists exactly when two misses are in a row', () => {
    let seed = 99
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
    for (let t = 0; t < 300; t++) {
      const days = Array.from({ length: 20 }, (_, i) => i + 1).filter(() => rnd() < 0.6)
      const q = quest(days)
      const cells = dayMarks(q, day(1), day(21), day(21))
      const closed = cells.slice(0, 20)
      for (let i = 0; i < closed.length; i++) {
        const missed = closed[i].mark === 'skip' || closed[i].mark === 'break'
        if (!missed) continue
        const neighbourMissed = (j: number) => j >= 0 && j < closed.length && closed[j].mark !== 'done'
        expect(closed[i].mark).toBe(neighbourMissed(i - 1) || neighbourMissed(i + 1) ? 'break' : 'skip')
      }
      // chain = done days since the last break mark
      const lastBreak = closed.map((c) => c.mark).lastIndexOf('break')
      const expected = closed.slice(lastBreak + 1).filter((c) => c.mark === 'done').length
      expect(chainInfo(q, day(21)).chain).toBe(expected)
    }
  })
})

describe('counters', () => {
  const q = quest([], { kind: 'count', unit: 'pitches sent', weeklyTarget: 5, startedAt: day(2), log: { [day(2)]: 2, [day(4)]: 3, [day(9)]: 1, [day(16)]: 5 } })

  it('weeks start on Monday', () => {
    expect(weekStartOf(day(8))).toBe(day(2)) // Sunday 8 Nov 2026 belongs to the week of Monday 2 Nov
    expect(weekStartOf(day(9))).toBe(day(9))
  })

  it('totals a Monday-to-Sunday week and reports progress against the target', () => {
    expect(weekTotal(q, day(2))).toBe(5)
    expect(weekProgress(q, day(8))).toEqual({ total: 5, target: 5, pct: 100, hit: true })
    expect(weekProgress(q, day(10))).toEqual({ total: 1, target: 5, pct: 20, hit: false })
  })

  it('counts consecutive weeks on target, including this week once it is hit', () => {
    expect(weeksOnTarget(q, day(8))).toBe(1)
    expect(weeksOnTarget(q, day(12))).toBe(1) // this week not hit yet: last week still counts
    expect(weeksOnTarget(q, day(17))).toBe(1) // week of the 9th missed the target, so only this week
    expect(weeksOnTarget(q, day(24))).toBe(1) // this week empty so far: last week counts
    expect(weeksOnTarget(q, day(30))).toBe(0) // last week missed
  })
})

describe('the 30-day cycle', () => {
  const t = { cycleStart: day(1), baselineRunId: 'r1', retakeDismissed: null }
  const run = (id: string, date: number) => ({ id, date, values: {} as StatRun['values'], answers: [] })

  it('numbers the days from 1 and completes after 30 days', () => {
    expect(cycleDay(t, day(1))).toBe(1)
    expect(cycleDay(t, day(30))).toBe(30)
    expect(cycleComplete(t, day(30))).toBe(false)
    expect(cycleComplete(t, '2026-12-01')).toBe(true)
    expect(cycleDay({ ...t, cycleStart: null }, day(5))).toBeNull()
  })

  it('prompts for a retake once complete, unless dismissed today', () => {
    expect(retakeDue(t, '2026-12-01')).toBe(true)
    expect(retakeDue({ ...t, retakeDismissed: '2026-12-01' }, '2026-12-01')).toBe(false)
    expect(retakeDue({ ...t, retakeDismissed: '2026-12-01' }, '2026-12-02')).toBe(true)
  })

  it('pairs the baseline run with the newest run taken once the 30 days are up', () => {
    const at = (d: string) => new Date(`${d}T12:00:00`).getTime()
    const base = run('r1', at('2026-11-01'))
    expect(cycleResult(t, [base])).toBeNull()
    // a retake on day 10 is too early to close the cycle
    expect(cycleResult(t, [base, run('early', at('2026-11-10'))])).toBeNull()
    expect(cycleResult(t, [base, run('day30', at('2026-11-30'))])).toBeNull()
    const res = cycleResult(t, [base, run('early', at('2026-11-10')), run('r2', at('2026-12-01')), run('r3', at('2026-12-05'))])
    expect(res?.before.id).toBe('r1')
    expect(res?.after.id).toBe('r3')
    // runs older than the baseline never count
    expect(cycleResult(t, [run('r0', at('2026-10-01')), base])).toBeNull()
    expect(cycleResult({ ...t, baselineRunId: 'missing' }, [base, run('r2', at('2026-12-01'))])).toBeNull()
    expect(cycleResult({ ...t, cycleStart: null }, [base, run('r2', at('2026-12-01'))])).toBeNull()
  })

  it('counts a stat as trained only if its quest ran during the cycle, before the retake, with a check-in', () => {
    const after = run('r2', new Date('2026-12-01T12:00:00').getTime())
    const q = (stat: Quest['stat'], startedAt: string, log: Record<string, number>): Quest => quest([], { stat, startedAt, log })
    const quests = [
      q('dis', day(1), { [day(2)]: 1 }), // trained
      q('cha', day(5), { [day(6)]: 3 }), // trained (a counter)
      q('grt', day(3), {}), // never checked in
      q('biz', '2026-12-01', { '2026-12-01': 1 }), // started on the day of the retake
      q('tec', '2026-10-20', { '2026-10-21': 1 }), // from before this cycle
      q('lrn', day(4), { '2026-12-03': 1 }), // only checked in after the retake
    ]
    expect(trainedStats(quests, t, after).sort()).toEqual(['cha', 'dis'])
    expect(trainedStats(quests, { ...t, cycleStart: null }, after)).toEqual([])
  })

  it('treats a start day in the future as starting today', () => {
    const q = quest([], { startedAt: day(10), log: { [day(8)]: 1 } })
    expect(chainInfo(q, day(8))).toMatchObject({ chain: 1, status: 'alive', doneDays: 1 })
    expect(dayMarks(q, day(7), day(9), day(8)).map((c) => c.mark)).toEqual(['before', 'done', 'future'])
  })
})

describe('actions', () => {
  beforeEach(() => resetForTests())
  const choice = { stat: 'dis' as const, title: '  Plan tomorrow  ', custom: false, kind: 'daily' as const, unit: 'ignored', weeklyTarget: 9 }

  it('starting training adds quests and starts a cycle once', () => {
    const r = { id: 'r1', date: 1, values: {} as StatRun['values'], answers: [] }
    startTraining([choice, { ...choice, stat: 'cha', kind: 'count', unit: ' pitches sent ', weeklyTarget: 4.4 }], r, day(1))
    const s = getState()
    expect(s.quests.map((q) => [q.title, q.kind, q.unit, q.weeklyTarget, q.startedAt, q.active])).toEqual([
      ['Plan tomorrow', 'daily', '', 0, day(1), true],
      ['Plan tomorrow', 'count', 'pitches sent', 4, day(1), true],
    ])
    expect(s.training).toEqual({ cycleStart: day(1), baselineRunId: 'r1', retakeDismissed: null })
    startTraining([choice], null, day(9))
    expect(getState().training.cycleStart).toBe(day(1))
  })

  it('picking quests after every quest was ended starts a fresh cycle', () => {
    const r1 = { id: 'r1', date: 1, values: {} as StatRun['values'], answers: [] }
    const r2 = { id: 'r2', date: 2, values: {} as StatRun['values'], answers: [] }
    startTraining([choice], r1, day(1))
    endQuest(getState().quests[0], day(5))
    startTraining([choice], r2, day(20))
    expect(getState().training).toEqual({ cycleStart: day(20), baselineRunId: 'r2', retakeDismissed: null })
  })

  it('checks in, counts, ends and finishes the cycle', () => {
    startTraining([choice, { ...choice, kind: 'count', unit: 'reps', weeklyTarget: 3 }], null, day(1))
    let [a, b] = getState().quests
    checkIn(a, day(1), true)
    addCount(b, day(1), 2)
    ;[a, b] = getState().quests
    addCount(b, day(1), -5)
    expect(getState().quests[0].log[day(1)]).toBe(1)
    expect(getState().quests[1].log[day(1)]).toBe(0)
    checkIn(getState().quests[0], day(1), false)
    expect(getState().quests[0].log[day(1)]).toBe(0)
    endQuest(getState().quests[0], day(3))
    expect(getState().quests[0]).toMatchObject({ active: false, endedAt: day(3) })
    dismissRetake(day(31))
    expect(getState().training.retakeDismissed).toBe(day(31))
    finishCycle(day(31))
    expect(getState().quests.every((q) => !q.active)).toBe(true)
    expect(getState().training).toEqual({ cycleStart: null, baselineRunId: null, retakeDismissed: null })
  })
})
