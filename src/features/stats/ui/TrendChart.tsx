/**
 * A small line chart of one value across runs, on a fixed 0..max scale.
 *
 * It is drawn at the real pixel width of its container (measured, then kept up to date), so the line
 * stays 2px and the text stays the same size whether the chart fills a panel or a small-multiple cell.
 * Hovering, tapping or focusing the chart (then the arrow keys) reads out one run at a time.
 * The scale maths lives in logic/trend.ts.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { dateLabel, dotsFit, gridLines, linePath, nearestIndex, place, plotBox, type Insets, type TrendPoint } from '../logic/trend'

export interface TrendChartProps {
  /** oldest first */
  points: readonly TrendPoint[]
  /** the top of the vertical scale; the bottom is always 0 */
  max?: number
  /** what the line shows, e.g. "Level"; read out with the summary */
  label?: string
  /** small-multiple size: grid, line and dots only. The scale numbers, dates and end label are left to whatever sits around it. */
  compact?: boolean
  /** drawing height in px */
  height?: number
}

const DOT_R = 4
/** a dot plus its 2px ring: the least room two neighbouring dots need */
const DOT_SPAN = (DOT_R + 2) * 2
/** used until the container has been measured */
const FALLBACK_WIDTH = 320

/** room for the scale numbers (left), the end label (right) and the dates (bottom) */
const FULL: Insets = { top: 12, right: 42, bottom: 28, left: 34 }
/** just enough to keep the dots inside the drawing */
const COMPACT: Insets = { top: 7, right: 7, bottom: 7, left: 7 }

interface Active {
  /** index of the point being read out */
  i: number
  /** true when it was reached with the keyboard, so it is also announced */
  spoken: boolean
}

function summary(label: string, points: readonly TrendPoint[]): string {
  const first = points[0]
  const last = points[points.length - 1]
  if (!first) return `${label}: no runs yet.`
  if (points.length === 1) return `${label}: ${first.value} on ${dateLabel(first.date)}. One run so far.`
  return (
    `${label} across ${points.length} runs: ${first.value} on ${dateLabel(first.date)}, ${last.value} on ${dateLabel(last.date)}.` +
    (points.length > 2 ? ' Left and right arrow keys read each run.' : '')
  )
}

export function TrendChart({ points, max = 100, label = 'Value', compact = false, height = compact ? 64 : 190 }: TrendChartProps) {
  const wrap = useRef<HTMLDivElement>(null)
  /** names the soft fill under the line (one per chart on the page) */
  const fillId = `trend-fill-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const [measured, setMeasured] = useState(0)
  const [active, setActive] = useState<Active | null>(null)
  const open = active != null

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const measure = () => setMeasured(Math.round(el.clientWidth))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // A tap leaves the readout open (there is no "pointer left" on a touch screen); the next tap elsewhere closes it.
  useEffect(() => {
    if (!open) return
    const away = (e: globalThis.PointerEvent) => {
      if (e.target instanceof Node && !wrap.current?.contains(e.target)) setActive(null)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  const width = measured || FALLBACK_WIDTH
  const box = plotBox(width, height, compact ? COMPACT : FULL)
  const placed = place(points, box, max)
  const count = placed.length
  const first = placed[0]
  const last = placed[count - 1]
  const on = active ? placed[active.i] : undefined
  const everyDot = dotsFit(placed, DOT_SPAN)
  const grid = gridLines(box, max)
  const path = linePath(placed)
  // The line closed down to the bottom of the plot: a soft accent area under it.
  const baseline = box.top + box.height
  const area = path && first && last ? `${path} L${last.x.toFixed(1)},${baseline.toFixed(1)} L${first.x.toFixed(1)},${baseline.toFixed(1)} Z` : ''
  // Grid lines reach a dot's width past the first and last point so the end dots do not hang off them.
  const gridFrom = compact ? 0 : box.left - (DOT_R + 2)
  const gridTo = compact ? width : box.left + box.width + DOT_R + 2

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (!r.width) return
    const i = nearestIndex(placed, ((e.clientX - r.left) / r.width) * width)
    if (i >= 0) setActive({ i, spoken: false })
  }

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!count) return
    const from = on && active ? active.i : count - 1
    let to: number
    if (e.key === 'ArrowLeft') to = on ? from - 1 : from
    else if (e.key === 'ArrowRight') to = on ? from + 1 : from
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = count - 1
    else {
      if (e.key === 'Escape') setActive(null)
      return
    }
    e.preventDefault()
    setActive({ i: Math.min(count - 1, Math.max(0, to)), spoken: true })
  }

  // Keep the readout inside the chart: it hangs to the right of early points and to the left of late ones.
  const side = on ? (on.x < width / 3 ? ' start' : on.x > (width * 2) / 3 ? ' end' : '') : ''

  return (
    <div className={'trend' + (compact ? ' compact' : '')} ref={wrap}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        role="img"
        aria-label={summary(label, points)}
        tabIndex={0}
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') setActive(null)
        }}
        onFocus={() => setActive((a) => a ?? (count ? { i: count - 1, spoken: false } : null))}
        onBlur={() => setActive(null)}
        onKeyDown={onKeyDown}
      >
        {/* Colours come from the stylesheet (history.css), so the tokens apply. */}
        <defs>
          <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
            <stop className="trend-fill-top" offset="0" />
            <stop className="trend-fill-bottom" offset="1" />
          </linearGradient>
        </defs>
        {grid.map((g) => (
          <line key={g.value} className="trend-grid" x1={gridFrom} x2={gridTo} y1={g.y} y2={g.y} />
        ))}
        {area ? <path className="trend-area" d={area} fill={`url(#${fillId})`} /> : null}
        {compact
          ? null
          : grid.map((g) => (
              <text key={g.value} className="trend-tick" x={box.left - 12} y={g.y} dy="0.35em" textAnchor="end">
                {g.value}
              </text>
            ))}
        {on ? <line className="trend-cross" x1={on.x} x2={on.x} y1={box.top} y2={box.top + box.height} /> : null}
        {path ? <path className="trend-line" d={path} /> : null}
        {placed.map((p, i) =>
          everyDot || i === count - 1 || p === on ? (
            <circle key={i} className="trend-dot" cx={p.x} cy={p.y} r={p === on ? DOT_R + 1 : DOT_R} />
          ) : null,
        )}
        {!compact && last ? (
          <text className="trend-end" x={last.x + DOT_R + 8} y={last.y} dy="0.35em">
            {last.value}
          </text>
        ) : null}
        {!compact && first && count > 1 && box.width >= 180 ? (
          <text className="trend-date" x={gridFrom} y={height - 8}>
            {dateLabel(first.date)}
          </text>
        ) : null}
        {!compact && last ? (
          <text className="trend-date" x={count > 1 ? gridTo : last.x} y={height - 8} textAnchor={count > 1 ? 'end' : 'middle'}>
            {dateLabel(last.date)}
          </text>
        ) : null}
      </svg>
      {on ? (
        <div className={'trend-tip' + side} style={{ left: on.x, top: on.y }} aria-hidden="true">
          <b>{on.value}</b>
          <span>{dateLabel(on.date)}</span>
        </div>
      ) : null}
      <span className="trend-sr" aria-live="polite">
        {on && active?.spoken ? `${dateLabel(on.date)}: ${on.value}` : ''}
      </span>
    </div>
  )
}
