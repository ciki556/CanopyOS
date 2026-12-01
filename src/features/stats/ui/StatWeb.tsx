import { Radar } from '../../../components/Radar'
import type { StatKey } from '../../../lib/types'
import { STATS } from '../data/stats'

const AXES = STATS.map((s) => ({ key: s.key, label: s.short }))

/** The ten-axis stat web. Unscored stats show "?"; `marked` stats (the ones to train) get amber dots. */
export function StatWeb({ values, marked }: { values: Partial<Record<StatKey, number | null>>; marked?: readonly StatKey[] }) {
  // An SVG attribute cannot read a CSS variable: #799f56 is the value of --accent-600 (src/styles/base.css).
  return <Radar axes={AXES} values={values} max={100} title="Stat web" placeholder="?" color="#799f56" marked={marked} floor={0.04} />
}
