/**
 * The share card's geometry and colours. Only the pure functions are tested here; the canvas
 * drawing itself is covered by the end-to-end test that opens the dialog.
 */
import { describe, expect, it } from 'vitest'
import { STATS } from '../data/stats'
import {
  axisAngle, CARD_COLORS, CARD_H, CARD_W, cardDate, columnWidth, coverRect, fitSize, gradeColors, LABEL_HALF, labelSpot, LAYOUT,
  ringPoints, rowOrigin, SAFE, spacedWidth, statColumns, WEB_FLOOR, webPoints, webShare,
} from './card'
import type { Grade } from './scoring'

const GRADES: Grade[] = ['S', 'A', 'B', 'C', 'D']
const N = STATS.length
const { cx, cy, r } = LAYOUT.web

const dist = ([x, y]: readonly [number, number]) => Math.hypot(x - cx, y - cy)

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('axisAngle', () => {
  it('points the first axis straight up and spaces the rest evenly, clockwise', () => {
    expect(axisAngle(0, N)).toBeCloseTo(-Math.PI / 2)
    for (let i = 1; i < N; i++) expect(axisAngle(i, N) - axisAngle(i - 1, N)).toBeCloseTo((2 * Math.PI) / N)
    // a quarter of the way round is due right
    expect(Math.cos(axisAngle(1, 4))).toBeCloseTo(1)
    expect(Math.sin(axisAngle(1, 4))).toBeCloseTo(0)
  })
})

describe('webShare', () => {
  it('is the value as a share of the maximum', () => {
    expect(webShare(50)).toBe(0.5)
    expect(webShare(100)).toBe(1)
    expect(webShare(5, 10)).toBe(0.5)
  })

  it('never goes below the floor or past the outer ring', () => {
    expect(webShare(0)).toBe(WEB_FLOOR)
    expect(webShare(-20)).toBe(WEB_FLOOR)
    expect(webShare(250)).toBe(1)
    expect(webShare(0, 100, 0)).toBe(0)
  })

  it('treats a missing value as the floor', () => {
    expect(webShare(Number.NaN)).toBe(WEB_FLOOR)
    expect(webShare(50, 0)).toBe(WEB_FLOOR)
  })
})

describe('ringPoints', () => {
  it('puts every corner on the ring, starting at the top', () => {
    const ring = ringPoints(N, cx, cy, r)
    expect(ring).toHaveLength(N)
    for (const p of ring) expect(dist(p)).toBeCloseTo(r)
    expect(ring[0][0]).toBeCloseTo(cx)
    expect(ring[0][1]).toBeCloseTo(cy - r)
    // ten axes: the sixth points straight down
    expect(ring[5][0]).toBeCloseTo(cx)
    expect(ring[5][1]).toBeCloseTo(cy + r)
  })

  it('scales with the share', () => {
    for (const p of ringPoints(N, cx, cy, r, 0.4)) expect(dist(p)).toBeCloseTo(r * 0.4)
  })
})

describe('webPoints', () => {
  it('gives one corner per value, each on its own axis at the value’s share of the radius', () => {
    const values = [100, 85, 70, 55, 40, 25, 10, 0, 62, 91]
    const points = webPoints(values, cx, cy, r)
    expect(points).toHaveLength(values.length)
    points.forEach((p, i) => {
      expect(dist(p)).toBeCloseTo(r * webShare(values[i]))
      const a = axisAngle(i, values.length)
      expect(Math.atan2(p[1] - cy, p[0] - cx)).toBeCloseTo(Math.atan2(Math.sin(a), Math.cos(a)))
    })
  })

  it('matches the outer ring when every stat is maxed', () => {
    const full = webPoints(Array.from({ length: N }, () => 100), cx, cy, r)
    ringPoints(N, cx, cy, r).forEach(([x, y], i) => {
      expect(full[i][0]).toBeCloseTo(x)
      expect(full[i][1]).toBeCloseTo(y)
    })
  })

  it('keeps a stat of zero visible and clamps one past the maximum', () => {
    const [low, high] = webPoints([0, 400], cx, cy, r)
    expect(dist(low)).toBeCloseTo(r * WEB_FLOOR)
    expect(dist(high)).toBeCloseTo(r)
  })

  it('follows the centre, radius and maximum it is given', () => {
    const [top, right] = webPoints([5, 10, 5, 5], 100, 200, 50, 10)
    expect(top[0]).toBeCloseTo(100)
    expect(top[1]).toBeCloseTo(175)
    expect(right[0]).toBeCloseTo(150)
    expect(right[1]).toBeCloseTo(200)
  })
})

describe('labelSpot', () => {
  const spots = STATS.map((_, i) => labelSpot(i, N, cx, cy, r))

  it('places every label outside the outer ring', () => {
    for (const s of spots) expect(Math.hypot(s.x - cx, s.y - cy)).toBeGreaterThan(r + 20)
  })

  it('aligns labels away from the web: left of it reads right-aligned, right of it left-aligned', () => {
    expect(spots[0].align).toBe('center')
    expect(spots[5].align).toBe('center')
    for (const i of [1, 2, 3, 4]) expect(spots[i].align).toBe('left')
    for (const i of [6, 7, 8, 9]) expect(spots[i].align).toBe('right')
    for (const s of spots) {
      if (s.align === 'left') expect(s.x).toBeGreaterThan(cx)
      if (s.align === 'right') expect(s.x).toBeLessThan(cx)
    }
  })

  it('mirrors left and right', () => {
    for (let i = 1; i < N / 2; i++) {
      expect(spots[N - i].x - cx).toBeCloseTo(cx - spots[i].x)
      expect(spots[N - i].y).toBeCloseTo(spots[i].y)
    }
  })

  it('keeps two-line labels on the same side from running into each other', () => {
    for (const align of ['left', 'right'] as const) {
      const ys = spots.filter((s) => s.align === align).map((s) => s.y).sort((a, b) => a - b)
      expect(ys).toHaveLength(4)
      for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(LABEL_HALF * 2)
    }
  })

  it('leaves room beside the top and bottom labels, which are centred on the web', () => {
    // their neighbours start at least 100px to either side, more than half the widest centred label
    for (const [centred, neighbours] of [[0, [1, 9]], [5, [4, 6]]] as const) {
      for (const i of neighbours) expect(Math.abs(spots[i].x - spots[centred].x)).toBeGreaterThan(100)
    }
  })
})

describe('gradeColors', () => {
  it('has a readable chip for every grade', () => {
    for (const g of GRADES) {
      const { bg, fg } = gradeColors(g)
      expect(bg).toMatch(/^#[0-9a-f]{6}$/)
      expect(fg).toMatch(/^#[0-9a-f]{6}$/)
      expect(contrast(bg, fg)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('makes S and A stand out in green and keeps B, C and D grey', () => {
    const green = (hex: string) => {
      const [red, g, blue] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
      return g - Math.max(red, blue)
    }
    expect(gradeColors('S').bg).toBe(CARD_COLORS.moss)
    expect(green(gradeColors('S').bg)).toBeGreaterThan(30)
    expect(green(gradeColors('A').bg)).toBeGreaterThan(20)
    for (const g of ['B', 'C', 'D'] as const) expect(green(gradeColors(g).bg)).toBeLessThan(10)
  })

  it('gives every grade its own chip', () => {
    expect(new Set(GRADES.map((g) => gradeColors(g).bg)).size).toBe(GRADES.length)
  })
})

describe('statColumns', () => {
  it('splits the ten stats five and five, reading down each column', () => {
    const [left, right] = statColumns(STATS)
    expect(left.map((s) => s.key)).toEqual(['cre', 'com', 'cha', 'log', 'tec'])
    expect(right.map((s) => s.key)).toEqual(['vis', 'dis', 'lrn', 'grt', 'biz'])
  })

  it('puts the odd one out in the first column', () => {
    expect(statColumns([1, 2, 3])).toEqual([[1, 2], [3]])
    expect(statColumns([])).toEqual([[], []])
  })
})

describe('coverRect', () => {
  it('crops a taller picture to the box’s shape without stretching it', () => {
    const src = coverRect(720, 420, CARD_W, LAYOUT.stripH)
    expect(src.sw / src.sh).toBeCloseTo(CARD_W / LAYOUT.stripH)
    expect(src.sw).toBeCloseTo(720)
    expect(src.sx).toBeCloseTo(0)
    expect(src.sy).toBeCloseTo((420 - src.sh) / 2)
  })

  it('crops a wider picture at the sides', () => {
    const src = coverRect(1000, 100, 200, 100)
    expect(src).toEqual({ sx: 400, sy: 0, sw: 200, sh: 100 })
  })

  it('stays inside the picture whatever the focus', () => {
    for (const focus of [0, 0.42, 1]) {
      const src = coverRect(720, 420, CARD_W, LAYOUT.stripH, focus)
      expect(src.sx).toBeGreaterThanOrEqual(0)
      expect(src.sy).toBeGreaterThanOrEqual(0)
      expect(src.sx + src.sw).toBeLessThanOrEqual(720 + 1e-9)
      expect(src.sy + src.sh).toBeLessThanOrEqual(420 + 1e-9)
    }
    expect(coverRect(720, 420, CARD_W, LAYOUT.stripH, 0).sy).toBe(0)
  })
})

describe('fitSize', () => {
  it('leaves text that fits alone', () => {
    expect(fitSize(300, 44, 952)).toBe(44)
    expect(fitSize(952, 44, 952)).toBe(44)
    expect(fitSize(0, 44, 952)).toBe(44)
  })

  it('shrinks text that is too wide, in proportion', () => {
    expect(fitSize(1904, 44, 952)).toBe(22)
    const size = fitSize(1000, 160, 952)
    expect(size).toBeLessThan(160)
    expect((1000 * size) / 160).toBeLessThanOrEqual(952)
  })
})

describe('spacedWidth', () => {
  it('adds the spacing between glyphs, not after the last one', () => {
    expect(spacedWidth([10, 10, 10], 4)).toBe(38)
    expect(spacedWidth([10], 4)).toBe(10)
    expect(spacedWidth([], 4)).toBe(0)
  })
})

describe('cardDate', () => {
  it('writes the day with its year', () => {
    expect(cardDate(new Date(2026, 10, 29, 12).getTime())).toBe('Nov 29, 2026')
    expect(cardDate(new Date(2027, 0, 3, 9).getTime())).toBe('Jan 3, 2027')
  })
})

describe('card layout', () => {
  const rows = Math.ceil(N / 2)
  const rowsBottom = LAYOUT.rowsTop + rows * LAYOUT.rowH
  const spots = STATS.map((_, i) => labelSpot(i, N, cx, cy, r))

  it('is a 4:5 portrait card', () => {
    expect([CARD_W, CARD_H]).toEqual([1080, 1350])
  })

  it('keeps the web and its labels inside the safe margins', () => {
    for (const s of spots) {
      expect(s.x).toBeGreaterThanOrEqual(SAFE)
      expect(s.x).toBeLessThanOrEqual(CARD_W - SAFE)
      // the widest label ("Discipline") needs about 130px to grow into
      if (s.align === 'left') expect(CARD_W - SAFE - s.x).toBeGreaterThan(160)
      if (s.align === 'right') expect(s.x - SAFE).toBeGreaterThan(160)
    }
  })

  it('stacks the blocks top to bottom without overlap', () => {
    const labelTop = Math.min(...spots.map((s) => s.y)) - LABEL_HALF
    const labelBottom = Math.max(...spots.map((s) => s.y)) + LABEL_HALF
    expect(LAYOUT.markTop).toBeGreaterThanOrEqual(SAFE)
    // "Lv. N" starts below the mark (capitals are about 0.72 of the font size tall)
    expect(LAYOUT.levelBase - LAYOUT.levelSize * 0.72).toBeGreaterThan(LAYOUT.markTop + LAYOUT.markSize)
    expect(LAYOUT.classBase - LAYOUT.classSize).toBeGreaterThanOrEqual(LAYOUT.levelBase)
    expect(labelTop).toBeGreaterThan(LAYOUT.classBase + 24)
    expect(LAYOUT.legendMid - 14).toBeGreaterThanOrEqual(labelBottom)
    expect(LAYOUT.rowsTop).toBeGreaterThan(LAYOUT.legendMid + 14)
    expect(LAYOUT.footMid - 16).toBeGreaterThan(rowsBottom)
    expect(LAYOUT.footMid + 16).toBeLessThanOrEqual(CARD_H - SAFE)
  })

  it('lays the stat rows out as two equal columns between the margins', () => {
    const w = columnWidth()
    expect(w * 2 + LAYOUT.colGap).toBe(CARD_W - 2 * SAFE)
    expect(rowOrigin(0, 0)).toEqual([SAFE, LAYOUT.rowsTop])
    expect(rowOrigin(1, 0)[0] + w).toBe(CARD_W - SAFE)
    expect(rowOrigin(1, rows - 1)).toEqual([SAFE + w + LAYOUT.colGap, rowsBottom - LAYOUT.rowH])
  })

  it('uses the app’s colours', () => {
    expect(CARD_COLORS.ground).toBe('#171917')
    expect(CARD_COLORS.moss).toBe('#8dbb6f')
    expect(CARD_COLORS.amber).toBe('#d8a747')
  })
})
