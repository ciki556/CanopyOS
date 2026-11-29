import { describe, expect, it } from 'vitest'
import { afterFailure, delayFor, FREE_TRIES, NO_ATTEMPTS, triesLeft, waitLeft, waitText } from './attempts'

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
    expect(triesLeft(a)).toBe(0)
    a = afterFailure(a, 1000)
    expect(a).toEqual({ fails: 5, until: 31_000 })
    expect(waitLeft(a, 11_000)).toBe(20_000)
    expect(waitLeft(a, 40_000)).toBe(0)
  })

  it('says how many free tries are left', () => {
    expect(triesLeft({ fails: 1, until: 0 })).toBe(3)
    expect(triesLeft({ fails: 3, until: 0 })).toBe(1)
    expect(triesLeft({ fails: 9, until: 0 })).toBe(0)
  })

  it('words the wait', () => {
    expect(waitText(1)).toBe('1 second')
    expect(waitText(29_400)).toBe('30 seconds')
    expect(waitText(61_000)).toBe('2 minutes')
    expect(waitText(60_000)).toBe('1 minute')
  })
})
