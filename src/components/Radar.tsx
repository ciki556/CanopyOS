/** A radar ("spider web") chart. Used for the wheel of life (8 axes, 1-10) and Stat Check (10 axes, 0-100). */

export interface RadarAxis {
  key: string
  label: string
}

interface Props {
  axes: readonly RadarAxis[]
  /** value per axis key; missing or null means "not scored yet" */
  values: Partial<Record<string, number | null>>
  /** the value at the outer ring */
  max: number
  /** read by screen readers, e.g. "Wheel of life" */
  title: string
  /** shown instead of a number for unscored axes */
  placeholder?: string
  /** CSS colour of the shape; defaults to the scheme's accent */
  color?: string
  /** axis keys to mark with the amber accent (e.g. the stats to train) */
  marked?: readonly string[]
  /** smallest radius, as a share of max, drawn for a scored axis so tiny values stay visible */
  floor?: number
}

const W = 340
const H = 280
const CX = W / 2
const CY = H / 2
const R = 88

export function Radar({ axes, values, max, title, placeholder = '–', color = 'var(--accent)', marked = [], floor = 0 }: Props) {
  const n = axes.length
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n
  const point = (i: number, share: number): [number, number] => [CX + R * share * Math.cos(angle(i)), CY + R * share * Math.sin(angle(i))]
  const ring = (share: number) => axes.map((_, i) => point(i, share).map((x) => x.toFixed(1)).join(',')).join(' ')
  const scored = (key: string): number | null => {
    const v = values[key]
    return typeof v === 'number' ? v : null
  }
  const share = (key: string) => {
    const v = scored(key)
    return v == null ? 0 : Math.max(floor, Math.min(1, v / max))
  }
  const has = axes.some((a) => scored(a.key) != null)
  const summary = axes.map((a) => `${a.label} ${scored(a.key) ?? 'not scored'}`).join(', ')
  return (
    <svg className="radar" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${summary}`}>
      {[0.2, 0.4, 0.6, 0.8, 1].map((s) => (
        <polygon key={s} points={ring(s)} fill="none" style={{ stroke: s === 1 ? 'var(--radar-rim, var(--rim-2))' : 'var(--radar-grid, var(--divider))' }} strokeWidth={1} />
      ))}
      {axes.map((a, i) => {
        const [x, y] = point(i, 1)
        return <line key={a.key} x1={CX} y1={CY} x2={x} y2={y} style={{ stroke: 'var(--radar-grid, var(--divider))' }} strokeWidth={1} />
      })}
      {has ? (
        <polygon
          points={axes.map((a, i) => point(i, share(a.key)).map((x) => x.toFixed(1)).join(',')).join(' ')}
          style={{ fill: color, stroke: color, fillOpacity: 'var(--radar-fill)' }}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      ) : null}
      {axes.map((a, i) => {
        const v = scored(a.key)
        if (v == null) return null
        const [x, y] = point(i, share(a.key))
        return (
          <circle key={a.key} cx={x} cy={y} r={4} style={{ fill: marked.includes(a.key) ? 'var(--radar-mark, var(--c-amber))' : color, stroke: 'var(--radar-dot-ring, var(--bg))' }} strokeWidth={2}>
            <title>{`${a.label}: ${v} of ${max}`}</title>
          </circle>
        )
      })}
      {axes.map((a, i) => {
        const [x, y] = point(i, 1.17)
        const cos = Math.cos(angle(i))
        const sin = Math.sin(angle(i))
        const anchor = cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle'
        const dy = sin < -0.9 ? -8 : sin > 0.9 ? 6 : 0
        return (
          <text key={a.key} x={x} y={y + dy} textAnchor={anchor}>
            {a.label}
            <tspan className="v" x={x} dy={13}>
              {scored(a.key) ?? placeholder}
            </tspan>
          </text>
        )
      })}
    </svg>
  )
}
