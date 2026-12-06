import { describe, expect, it } from 'vitest'
import {
  CENTRE_RANGE,
  COUNT_MAX,
  DISTANCES_NARROW,
  DISTANCES_WIDE,
  ERROR_MAX,
  ESTIMATES_NARROW,
  ESTIMATES_WIDE,
  ESTIMATE_MAX,
  READING_RANGE,
  SUM_MAX,
  barHeight,
  centreAt,
  divisorAt,
  divisorRange,
  divisorX,
  errorY,
  estimateX,
  readingX,
  rowY,
  sumNameRow,
  sumY,
  underCurve,
} from '@/components/figures/estimator-race-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  descent,
} from '@/components/figures/label-layout.ts'

const DISTANCES = [
  ['wide', DISTANCES_WIDE, 1.06],
  ['narrow', DISTANCES_NARROW, LARGEST_UNIT],
] as const
const ESTIMATES = [
  ['wide', ESTIMATES_WIDE, 1.06],
  ['narrow', ESTIMATES_NARROW, LARGEST_UNIT],
] as const

describe.each(DISTANCES)('the %s plot of distances', (_name, layout, unit) => {
  it('spans its axis with one reading scale', () => {
    expect(readingX(layout, READING_RANGE.min)).toBe(layout.left)
    expect(readingX(layout, READING_RANGE.max)).toBeCloseTo(layout.right, 12)
    const step = readingX(layout, 4) - readingX(layout, 3)
    expect(readingX(layout, 5) - readingX(layout, 4)).toBeCloseTo(step, 12)
  })

  it('reads back the centre under a point, and holds it in its range', () => {
    for (const centre of [3.1, 4.54, 5, 5.5, 6]) {
      expect(centreAt(layout, readingX(layout, centre))).toBeCloseTo(centre, 9)
    }
    expect(centreAt(layout, -400)).toBe(CENTRE_RANGE.min)
    expect(centreAt(layout, 4000)).toBe(CENTRE_RANGE.max)
  })

  it('gives each of six readings a row of its own, over the axis', () => {
    for (let row = 1; row < 6; row += 1) {
      expect(rowY(layout, row) - rowY(layout, row - 1)).toBe(layout.pitch)
    }
    expect(rowY(layout, 0)).toBeGreaterThan(layout.rowsTop)
    expect(rowY(layout, 5) + layout.pitch / 2).toBeLessThanOrEqual(layout.axis)
  })

  it('draws a sum on the strip, and holds a larger one at its top', () => {
    expect(sumY(layout, 0)).toBe(layout.stripBottom)
    expect(sumY(layout, SUM_MAX)).toBe(layout.sumTop)
    expect(sumY(layout, 3 * SUM_MAX)).toBe(layout.sumTop)
    expect(sumY(layout, SUM_MAX / 2)).toBeCloseTo(
      (layout.sumTop + layout.stripBottom) / 2,
      12,
    )
  })

  it('keeps the first row of the strip for the name of the sum', () => {
    // No sum is drawn over sumTop, so neither the curve nor the line of
    // the true level can run through the name, wherever the centre stands.
    const row = sumNameRow(layout, unit)
    expect(row - ascent(11, unit)).toBeGreaterThanOrEqual(layout.stripTop)
    expect(row + descent(11, unit)).toBeLessThanOrEqual(layout.sumTop)
  })

  it('stands a name under a mark of the curve, over the floor of the strip', () => {
    // The least sum of the six readings is 3.04, and at the true level 4.29.
    for (const sum of [3.04, 4.29, 8]) {
      const mark = sumY(layout, sum)
      const baseline = underCurve(mark, unit)
      // Clear of the largest dot that rides the curve, the one of the centre.
      expect(baseline - ascent(11, unit)).toBeGreaterThan(mark + 4.4 * unit)
      expect(baseline + descent(11, unit)).toBeLessThanOrEqual(
        layout.stripBottom,
      )
    }
  })

  it('names the true level and the centre on two rows that do not meet', () => {
    // The two names stand side by side only when the centre is far from
    // the true level, so each has a row.
    expect(layout.names + descent(11, unit)).toBeLessThanOrEqual(
      layout.centreName - ascent(11, unit),
    )
    expect(layout.names - ascent(11, unit)).toBeGreaterThanOrEqual(0)
    expect(layout.centreName + descent(11, unit)).toBeLessThan(
      rowY(layout, 0) - 4 * unit,
    )
  })
})

describe.each(ESTIMATES)('the %s plot of estimates', (_name, layout, unit) => {
  it('stacks the true variance and the two brackets over the piles', () => {
    // Each bracket is named beside it, four units under its row. The names
    // take a line each, and the last one ends over the tallest bar.
    const nameA = layout.bracketA + 4 * unit
    const nameB = layout.bracketB + 4 * unit
    expect(layout.truthName - ascent(10, unit)).toBeGreaterThanOrEqual(0)
    expect(layout.truthName + descent(10, unit)).toBeLessThanOrEqual(
      nameA - ascent(11, unit),
    )
    expect(nameA + descent(11, unit)).toBeLessThanOrEqual(
      nameB - ascent(11, unit),
    )
    expect(nameB + descent(11, unit)).toBeLessThanOrEqual(layout.pileTop)
  })

  it('keeps one estimate scale and one count scale for every divisor', () => {
    expect(estimateX(layout, 0)).toBe(layout.left)
    expect(estimateX(layout, ESTIMATE_MAX)).toBeCloseTo(layout.right, 12)
    expect(estimateX(layout, 2 * ESTIMATE_MAX)).toBeCloseTo(layout.right, 12)
    expect(barHeight(layout, COUNT_MAX)).toBe(layout.base - layout.pileTop)
    expect(barHeight(layout, 3 * COUNT_MAX)).toBe(layout.base - layout.pileTop)
    expect(barHeight(layout, COUNT_MAX / 4)).toBeCloseTo(
      (layout.base - layout.pileTop) / 4,
      12,
    )
  })

  it('offers the divisors around N, and reads one back from the plot', () => {
    expect(divisorRange(6)).toEqual({ min: 4, max: 10 })
    expect(divisorRange(2).min).toBe(1)
    expect(divisorX(layout, 6, 4)).toBe(layout.left)
    expect(divisorX(layout, 6, 10)).toBeCloseTo(layout.right, 12)
    for (const divisor of [4, 5, 6, 6.9, 7, 10]) {
      expect(divisorAt(layout, 6, divisorX(layout, 6, divisor))).toBeCloseTo(
        divisor,
        9,
      )
    }
    expect(divisorAt(layout, 6, -100)).toBe(4)
    expect(divisorAt(layout, 6, 9000)).toBe(10)
  })

  it('stacks the two bands of the error to the height of their sum', () => {
    const rise = (error: number) => layout.errorBottom - errorY(layout, error)
    for (const [bias, variance] of [
      [0, 0.194],
      [0.0625, 0.3],
      [0.25, 0.1],
    ] as const) {
      expect(rise(bias) + rise(variance)).toBeCloseTo(rise(bias + variance), 12)
    }
    expect(errorY(layout, ERROR_MAX)).toBe(layout.errorTop)
    expect(errorY(layout, 2 * ERROR_MAX)).toBe(layout.errorTop)
  })
})
