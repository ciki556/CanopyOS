import { describe, expect, it } from 'vitest'
import { change, dotsFit, gridLines, linePath, nearestIndex, place, plotBox, signed, xFor, yFor } from './trend'

const box = plotBox(320, 190, { top: 10, right: 20, bottom: 30, left: 40 })

describe('plot box', () => {
  it('takes the insets off the drawing and never goes negative', () => {
    expect(box).toEqual({ left: 40, top: 10, width: 260, height: 150 })
    expect(plotBox(20, 10, { top: 10, right: 20, bottom: 30, left: 40 })).toMatchObject({ width: 0, height: 0 })
  })
})

describe('vertical scale', () => {
  it('puts 0 on the bottom edge and max on the top edge', () => {
    expect(yFor(0, 100, box)).toBe(160)
    expect(yFor(100, 100, box)).toBe(10)
    expect(yFor(50, 100, box)).toBe(85)
  })

  it('holds values outside the scale at the edges', () => {
    expect(yFor(-20, 100, box)).toBe(160)
    expect(yFor(140, 100, box)).toBe(10)
    expect(yFor(Number.NaN, 100, box)).toBe(160)
    expect(yFor(50, 0, box)).toBe(160)
  })

  it('draws grid lines at 0, half and max', () => {
    expect(gridLines(box, 100)).toEqual([
      { value: 0, y: 160 },
      { value: 50, y: 85 },
      { value: 100, y: 10 },
    ])
  })
})

describe('horizontal scale', () => {
  it('spreads points from the left edge to the right edge', () => {
    expect(xFor(0, 3, box)).toBe(40)
    expect(xFor(1, 3, box)).toBe(170)
    expect(xFor(2, 3, box)).toBe(300)
  })

  it('centres a single point', () => {
    expect(xFor(0, 1, box)).toBe(170)
  })
})

describe('placing points', () => {
  const points = [
    { date: 1, value: 20 },
    { date: 2, value: 60 },
    { date: 3, value: 100 },
  ]

  it('keeps the order and adds x and y', () => {
    expect(place(points, box)).toEqual([
      { date: 1, value: 20, x: 40, y: 130 },
      { date: 2, value: 60, x: 170, y: 70 },
      { date: 3, value: 100, x: 300, y: 10 },
    ])
  })

  it('draws a line only with two or more points', () => {
    expect(linePath(place(points.slice(0, 1), box))).toBe('')
    expect(linePath(place(points, box))).toBe('M40,130 L170,70 L300,10')
  })

  it('finds the point nearest to a position', () => {
    const placed = place(points, box)
    expect(nearestIndex(placed, 0)).toBe(0)
    expect(nearestIndex(placed, 180)).toBe(1)
    expect(nearestIndex(placed, 999)).toBe(2)
    expect(nearestIndex(placed, 105)).toBe(0) // exactly between the first two: the earlier one
    expect(nearestIndex([], 50)).toBe(-1)
  })

  it('knows whether a dot fits on every point', () => {
    const placed = place(points, box)
    expect(dotsFit(placed, 12)).toBe(true)
    expect(dotsFit(placed, 500)).toBe(false)
    expect(dotsFit(placed.slice(0, 1), 500)).toBe(true)
  })
})

describe('change labels', () => {
  it('is the last value minus the first, or null with a single run', () => {
    expect(change([{ date: 1, value: 40 }])).toBeNull()
    expect(change([{ date: 1, value: 40 }, { date: 2, value: 10 }, { date: 3, value: 52 }])).toBe(12)
    expect(change([])).toBeNull()
  })

  it('spells out the sign', () => {
    expect(signed(12)).toBe('+12')
    expect(signed(-3)).toBe('−3')
    expect(signed(0)).toBe('0')
  })
})
