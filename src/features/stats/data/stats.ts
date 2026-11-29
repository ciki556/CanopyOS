import type { StatKey } from '../../../lib/types'

/**
 * The ten stats, in the order they are shown and scored.
 * `short` is the label used on the stat web; `className` is the class a stat gives when it is one of your top two.
 */
export interface StatDef {
  key: StatKey
  name: string
  short: string
  className: string
}

export const STATS: readonly StatDef[] = [
  { key: 'cre', name: 'Creativity', short: 'Create', className: 'Idea Smith' },
  { key: 'com', name: 'Communication', short: 'Talk', className: 'Storyteller' },
  { key: 'cha', name: 'Charisma', short: 'Charm', className: 'Closer' },
  { key: 'log', name: 'Logic', short: 'Logic', className: 'Strategist' },
  { key: 'tec', name: 'Tech', short: 'Tech', className: 'Builder' },
  { key: 'vis', name: 'Visual eye', short: 'Eye', className: 'Designer' },
  { key: 'dis', name: 'Discipline', short: 'Discipline', className: 'Machine' },
  { key: 'lrn', name: 'Learning', short: 'Learn', className: 'Fast Learner' },
  { key: 'grt', name: 'Grit', short: 'Grit', className: 'Tank' },
  { key: 'biz', name: 'Business sense', short: 'Business', className: 'Merchant' },
]

export const STAT_KEYS: readonly StatKey[] = STATS.map((s) => s.key)

export const statByKey = (key: StatKey): StatDef => STATS.find((s) => s.key === key)!
