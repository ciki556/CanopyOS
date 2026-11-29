/**
 * Slows down PIN guessing. You get five tries; after the fifth wrong one in a row you have to wait
 * 30 seconds, and every further wrong try doubles the wait (1 min, 2 min ... up to 15 min).
 * The count survives a reload.
 */
import { lsGet, lsSet } from '../storage/local'

export interface Attempts {
  /** wrong tries in a row */
  fails: number
  /** no new try before this time (ms since epoch) */
  until: number
}

export const TRIES_KEY = 'canopy-os:lock-tries'
/** tries in a row before a wrong one forces a wait */
export const FREE_TRIES = 5
const FIRST_WAIT_MS = 30_000
const MAX_WAIT_MS = 15 * 60_000

export const NO_ATTEMPTS: Attempts = { fails: 0, until: 0 }

/** The wait forced after the `fails`-th wrong try in a row. */
export function delayFor(fails: number): number {
  if (fails < FREE_TRIES) return 0
  return Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** (fails - FREE_TRIES))
}

export function afterFailure(a: Attempts, now: number): Attempts {
  const fails = a.fails + 1
  return { fails, until: now + delayFor(fails) }
}

export const waitLeft = (a: Attempts, now: number): number => Math.max(0, a.until - now)

/** Tries still possible before a wrong one forces a wait. */
export const triesLeft = (a: Attempts): number => Math.max(0, FREE_TRIES - a.fails)

export function loadAttempts(now: number = Date.now()): Attempts {
  const a = lsGet<Partial<Attempts>>(TRIES_KEY)
  const fails = typeof a?.fails === 'number' && Number.isFinite(a.fails) ? Math.max(0, Math.floor(a.fails)) : 0
  const until = typeof a?.until === 'number' && Number.isFinite(a.until) ? a.until : 0
  // If the clock was ahead when the wait was set and has been corrected since, the stored end lies
  // further away than the wait itself. Count down from now instead, and remember that.
  const limit = now + delayFor(fails)
  if (until > limit) {
    const fixed = { fails, until: limit }
    saveAttempts(fixed)
    return fixed
  }
  return { fails, until }
}

export const saveAttempts = (a: Attempts): void => {
  lsSet(TRIES_KEY, a)
}

/** "30 seconds", "2 minutes" */
export function waitText(ms: number): string {
  const s = Math.ceil(ms / 1000)
  if (s < 60) return `${s} second${s === 1 ? '' : 's'}`
  const m = Math.ceil(s / 60)
  return `${m} minute${m === 1 ? '' : 's'}`
}
