import { describe, expect, it } from 'vitest'
import { LOCK_AFTER_HIDDEN_MS, shouldLock } from './useAutoLock'

describe('locking after time in the background', () => {
  it('locks after 30 seconds by either clock', () => {
    expect(shouldLock(29_000, 29_000)).toBe(false)
    expect(shouldLock(LOCK_AFTER_HIDDEN_MS, 0)).toBe(true)
    expect(shouldLock(5_000, 31_000)).toBe(true)
  })

  it('locks when the wall clock went backwards, however little time passed', () => {
    expect(shouldLock(-1, 2_000)).toBe(true)
    expect(shouldLock(-3_600_000, 600_000)).toBe(true)
  })
})
