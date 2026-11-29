/**
 * Slows down PIN guessing: the first few wrong tries are free, after that each wrong try forces a wait
 * that doubles every time (30 s, 1 min, 2 min ... up to 15 min). The count survives a reload.
 */
import { lsGet, lsSet } from '../storage/local'

export interface Attempts {
  /** wrong tries in a row */
  fails: number
  /** no new try before this time (ms since epoch) */
  until: number
}

export const TRIES_KEY = 'canopy-os:lock-tries'
/** wrong tries allowed before waits begin */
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

/** Wrong tries still free before the next one starts a wait. */
export const triesLeft = (a: Attempts): number => Math.max(0, FREE_TRIES - 1 - a.fails)

export function loadAttempts(): Attempts {
  const a = lsGet<Partial<Attempts>>(TRIES_KEY)
  const fails = typeof a?.fails === 'number' && Number.isFinite(a.fails) ? Math.max(0, Math.floor(a.fails)) : 0
  const until = typeof a?.until === 'number' && Number.isFinite(a.until) ? a.until : 0
  // A clock set far into the past must not strand the user: never wait longer than the longest delay.
  return { fails, until: Math.min(until, Date.now() + MAX_WAIT_MS) }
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
