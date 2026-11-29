import { today } from '../../lib/dates'
import { getState, setDoc } from '../../lib/store'
import type { AreaKey } from '../../lib/types'

/** Saves one area's wheel-of-life score. Rewrites the whole doc, which also drops the "example data" mark. */
export function setScore(area: AreaKey, value: number): void {
  setDoc('wheel', { scores: { ...getState().wheel.scores, [area]: value }, updated: today() })
}
