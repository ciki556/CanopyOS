/**
 * Scale maths for the history line charts (ui/TrendChart.tsx). Pure functions: points and a box in,
 * pixel positions out, so the drawing code holds no arithmetic and all of this can be unit-tested.
 *
 * Vertical: a fixed 0..max scale, so every chart on the screen can be compared with every other.
 * Horizontal: runs are spaced evenly, in order, rather than by date. Two runs taken on the same day
 * would otherwise sit on top of each other, and one long gap would squeeze the rest into a corner.
 * The dates are in the tooltips and in the Runs table.
 */

export interface TrendPoint {
  /** when the value was recorded (ms since epoch) */
  date: number
  value: number
}

/** The plot area inside a drawing, in px. Values 0..max run from its bottom edge to its top edge. */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Space kept free around the plot area for dots, numbers and dates, in px. */
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

export interface PlacedPoint extends TrendPoint {
  x: number
  y: number
}

/** The plot area left inside a `width` x `height` drawing once the insets are taken off (never negative). */
export function plotBox(width: number, height: number, inset: Insets): Box {
  return {
    left: inset.left,
    top: inset.top,
    width: Math.max(0, width - inset.left - inset.right),
    height: Math.max(0, height - inset.top - inset.bottom),
  }
}

/** Where `value` sits vertically: 0 on the bottom edge, `max` on the top edge. Anything outside 0..max is held at the edge. */
export function yFor(value: number, max: number, box: Box): number {
  const share = max > 0 && Number.isFinite(value) ? Math.min(1, Math.max(0, value / max)) : 0
  return box.top + box.height * (1 - share)
}

/** Where point `index` of `count` sits horizontally: the first on the left edge, the last on the right, a lone point in the middle. */
export function xFor(index: number, count: number, box: Box): number {
  if (count <= 1) return box.left + box.width / 2
  return box.left + (box.width * index) / (count - 1)
}

/** Every point with its position in the box. The order of `points` is kept (pass them oldest first). */
export function place(points: readonly TrendPoint[], box: Box, max = 100): PlacedPoint[] {
  return points.map((p, i) => ({ ...p, x: xFor(i, points.length, box), y: yFor(p.value, max, box) }))
}

const n1 = (n: number): string => String(Math.round(n * 10) / 10)

/** The SVG path through the points, or '' with fewer than two: a single run is a dot, not a line. */
export function linePath(placed: readonly { x: number; y: number }[]): string {
  if (placed.length < 2) return ''
  return placed.map((p, i) => `${i ? 'L' : 'M'}${n1(p.x)},${n1(p.y)}`).join(' ')
}

/** The three grid lines of the fixed scale: 0, half and max, bottom to top. */
export function gridLines(box: Box, max = 100): { value: number; y: number }[] {
  return [0, max / 2, max].map((value) => ({ value, y: yFor(value, max, box) }))
}

/** Index of the point nearest to `x` (the earlier one on a tie), or -1 when there are no points. */
export function nearestIndex(placed: readonly { x: number }[], x: number): number {
  let best = -1
  let gap = Infinity
  placed.forEach((p, i) => {
    const d = Math.abs(p.x - x)
    if (d < gap) {
      gap = d
      best = i
    }
  })
  return best
}

/** True when neighbouring points are at least `minGap` px apart, so a dot can be drawn on each without them touching. */
export function dotsFit(placed: readonly { x: number }[], minGap: number): boolean {
  return placed.length < 2 || placed[1].x - placed[0].x >= minGap
}

/** The change from the first value to the last, or null with fewer than two points (nothing to compare yet). */
export function change(points: readonly TrendPoint[]): number | null {
  return points.length < 2 ? null : points[points.length - 1].value - points[0].value
}

/* ---------- labels ---------- */

/** A change with its sign spelled out: "+12", "−3" (a real minus sign) or "0". */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0'
}

/** A run's date as shown in the history, e.g. "Nov 29, 2026" (in the reader's own locale). */
export function dateLabel(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
