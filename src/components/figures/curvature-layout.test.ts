import { describe, expect, it } from 'vitest'
import {
  CANDIDATE_RANGE,
  DROP_MAX,
  HILL_NARROW,
  HILL_WIDE,
  LEVEL_RANGE,
  SLOPE_MAX,
  candidateAt,
  dropY,
  levelX,
  slopeY,
  stripRow,
} from '@/components/figures/curvature-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  descent,
} from '@/components/figures/label-layout.ts'

const LAYOUTS = [
  ['wide', HILL_WIDE, 1.06],
  ['narrow', HILL_NARROW, LARGEST_UNIT],
] as const

describe.each(LAYOUTS)('the %s plot of the hill', (_name, layout, unit) => {
  it('names the drop at the candidate on a row of its own over the hill', () => {
    // Under the names and over the top of every hill, so the name of what
    // the learner moves meets no curve and no other name.
    expect(layout.names + descent(10, unit)).toBeLessThanOrEqual(
      layout.moved - ascent(11, unit),
    )
    expect(layout.moved + descent(11, unit)).toBeLessThan(layout.top - 6)
    // The name of the width keeps under that row when it stands over an
    // end of the bar, half a unit down the hill.
    expect(dropY(layout, 0.5) - 5 * unit - ascent(11, unit)).toBeGreaterThan(
      layout.moved + descent(11, unit),
    )
  })

  it('serves hill, readings and strip with one scale of candidates', () => {
    expect(levelX(layout, LEVEL_RANGE.min)).toBe(layout.left)
    expect(levelX(layout, LEVEL_RANGE.max)).toBeCloseTo(layout.right, 12)
    const step = levelX(layout, 1) - levelX(layout, 0)
    expect(levelX(layout, 3) - levelX(layout, 2)).toBeCloseTo(step, 12)
  })

  it('reads back the candidate under a point, and holds it in its range', () => {
    for (const candidate of [-1.3, 0, 0.68, 1, 2, 3.3]) {
      expect(candidateAt(layout, levelX(layout, candidate))).toBeCloseTo(
        candidate,
        9,
      )
    }
    expect(candidateAt(layout, -500)).toBe(CANDIDATE_RANGE.min)
    expect(candidateAt(layout, 5000)).toBe(CANDIDATE_RANGE.max)
  })

  it('draws every hill on one scale of drop, so a flatter hill looks it', () => {
    expect(dropY(layout, 0)).toBe(layout.top)
    expect(dropY(layout, DROP_MAX)).toBe(layout.axis)
    // A quarter of the drop is a quarter of the way down.
    expect(dropY(layout, 4.28 / 4) - layout.top).toBeCloseTo(
      (dropY(layout, 4.28) - layout.top) / 4,
      12,
    )
    // A hill that has dropped further leaves the plot at the axis.
    expect(dropY(layout, 5 * DROP_MAX)).toBe(layout.axis)
  })

  it('draws a slope on its strip, zero in the middle, and clips it', () => {
    expect(slopeY(layout, 0)).toBe(layout.strip)
    expect(slopeY(layout, SLOPE_MAX)).toBe(layout.strip - layout.stripHalf)
    expect(slopeY(layout, -SLOPE_MAX)).toBe(layout.strip + layout.stripHalf)
    expect(slopeY(layout, 4 * SLOPE_MAX)).toBe(layout.strip - layout.stripHalf)
    expect(slopeY(layout, 5) - layout.strip).toBeCloseTo(
      layout.strip - slopeY(layout, -5),
      12,
    )
  })

  it('keeps the strip under the readings and inside the plot', () => {
    expect(layout.readings).toBeGreaterThan(layout.axis)
    expect(layout.strip - layout.stripHalf).toBeGreaterThan(layout.readings)
    expect(layout.strip + layout.stripHalf).toBeLessThan(layout.height)
    expect(layout.shortHeight).toBeGreaterThan(layout.readings)
  })
})

describe('the rows of a strip of peaks', () => {
  it('spread the peaks over five rows around its centre line', () => {
    const rows = Array.from({ length: 20 }, (_, index) => stripRow(index))
    expect(new Set(rows)).toEqual(new Set([-2, -1, 0, 1, 2]))
    expect(rows.reduce((total, row) => total + row, 0)).toBe(0)
  })
})
