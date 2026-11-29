import { describe, expect, it } from 'vitest'
import { afterEach, beforeEach } from 'vitest'
import { afterFailure, delayFor, FREE_TRIES, loadAttempts, NO_ATTEMPTS, saveAttempts, TRIES_KEY, triesLeft, waitLeft, waitText } from './attempts'

describe('wrong-PIN delays', () => {
  it('lets the first tries go free, then doubles the wait up to 15 minutes', () => {
    expect([1, 2, 3, 4].map(delayFor)).toEqual([0, 0, 0, 0])
    expect(delayFor(FREE_TRIES)).toBe(30_000)
    expect(delayFor(6)).toBe(60_000)
    expect(delayFor(7)).toBe(120_000)
    expect(delayFor(10)).toBe(15 * 60_000)
    expect(delayFor(40)).toBe(15 * 60_000)
  })

  it('counts failures and sets when the next try is allowed', () => {
    let a = NO_ATTEMPTS
    for (let i = 0; i < 4; i++) a = afterFailure(a, 1000)
    expect(a).toEqual({ fails: 4, until: 1000 })
    expect(waitLeft(a, 1000)).toBe(0)
    expect(triesLeft(a)).toBe(1)
    a = afterFailure(a, 1000)
    expect(a).toEqual({ fails: 5, until: 31_000 })
    expect(waitLeft(a, 11_000)).toBe(20_000)
    expect(waitLeft(a, 40_000)).toBe(0)
  })

  it('says how many tries are left before a wrong one forces a wait', () => {
    expect(triesLeft(NO_ATTEMPTS)).toBe(5)
    expect(triesLeft({ fails: 1, until: 0 })).toBe(4)
    expect(triesLeft({ fails: 4, until: 0 })).toBe(1)
    expect(triesLeft({ fails: 9, until: 0 })).toBe(0)
  })

  it('words the wait', () => {
    expect(waitText(1)).toBe('1 second')
    expect(waitText(29_400)).toBe('30 seconds')
    expect(waitText(61_000)).toBe('2 minutes')
    expect(waitText(60_000)).toBe('1 minute')
  })
})

describe('a wait that was set while the clock was ahead', () => {
  const disk = new Map<string, string>()
  beforeEach(() => {
    disk.clear()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) },
    })
  })
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'localStorage')
  })

  it('counts down from now instead of from a time days away, and remembers that', () => {
    const now = 1_000_000
    saveAttempts({ fails: 5, until: now + 3 * 864e5 })
    const a = loadAttempts(now)
    expect(a).toEqual({ fails: 5, until: now + 30_000 })
    expect(JSON.parse(disk.get(TRIES_KEY)!)).toEqual(a)
    // later reads keep the corrected end, so the wait really does run out
    expect(waitLeft(loadAttempts(now + 31_000), now + 31_000)).toBe(0)
  })

  it('leaves a normal wait alone', () => {
    saveAttempts({ fails: 6, until: 2_000_000 + 40_000 })
    expect(loadAttempts(2_000_000)).toEqual({ fails: 6, until: 2_040_000 })
  })
})
