import type { ColorName, Goal } from '../../lib/types'

/** The four quarters of a year, in order. */
export const QUARTERS: readonly Goal['q'][] = [1, 2, 3, 4]

/** The colour of each quarter's left bar, Q1 first (winter blue, spring green, summer amber, autumn clay). */
export const QUARTER_COLORS: readonly ColorName[] = ['sky', 'moss', 'amber', 'clay']
