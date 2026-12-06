import { describe, expect, it } from 'vitest'
import {
  BINS,
  BIN_WIDTH,
  COMPLEX_NARROW,
  COMPLEX_WIDE,
  DENSITY_TOP,
  POINT_REACH,
  REACH,
  TURN_NARROW,
  TURN_WIDE,
  angleAt,
  clampPoint,
  planeNumber,
  planePoint,
  planeScale,
  realHistogram,
  stripTitleY,
  stripY,
  turnAxisTitleY,
  turnDegrees,
  turnX,
  turnY,
} from '@/components/figures/complex-plane-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  descent,
} from '@/components/figures/label-layout.ts'
import { turn } from '@/domain/math/complex-cloud.ts'

describe.each([
  ['wide', COMPLEX_WIDE],
  ['narrow', COMPLEX_NARROW],
])('the %s complex plane', (_name, layout) => {
  it('keeps the drawn length of a number through any turn', () => {
    const origin = planePoint(layout, { re: 0, im: 0 })
    const z = { re: 1.4, im: -0.6 }
    const drawn = (w: typeof z) => {
      const p = planePoint(layout, w)
      return Math.hypot(p.x - origin.x, p.y - origin.y)
    }
    for (const phi of [0.3, 1.2, Math.PI / 2, 2.8, 5]) {
      expect(drawn(turn(z, phi))).toBeCloseTo(drawn(z), 9)
    }
    expect(drawn({ re: 1, im: 0 })).toBeCloseTo(planeScale(layout), 9)
    expect(drawn({ re: 0, im: 1 })).toBeCloseTo(planeScale(layout), 9)
  })

  it('reads a number and an angle back from a point', () => {
    const z = { re: -0.8, im: 1.9 }
    const back = planeNumber(layout, planePoint(layout, z))
    expect(back.re).toBeCloseTo(z.re, 12)
    expect(back.im).toBeCloseTo(z.im, 12)
    expect(angleAt(layout, planePoint(layout, { re: 0, im: 2 }))).toBe(90)
    expect(angleAt(layout, planePoint(layout, { re: 1, im: -1 }))).toBe(315)
  })

  it('puts the histogram strip under the plane, inside the plot', () => {
    expect(layout.stripTop).toBeGreaterThan(layout.top + layout.size)
    expect(layout.stripBottom).toBeLessThan(layout.height - 14)
    expect(layout.left + layout.size).toBeLessThanOrEqual(layout.width - 2)
    // A bin edge of the strip and the same real part in the plane share x.
    for (let bin = 0; bin <= BINS; bin += 1) {
      const re = -REACH + bin * BIN_WIDTH
      expect(planePoint(layout, { re, im: 1.7 }).x).toBeCloseTo(
        planePoint(layout, { re, im: 0 }).x,
        12,
      )
    }
  })

  it('cuts densities taller than the strip at its top', () => {
    expect(stripY(layout, 0)).toBe(layout.stripBottom)
    expect(stripY(layout, DENSITY_TOP)).toBe(layout.stripTop)
    expect(stripY(layout, 5)).toBe(layout.stripTop)
  })
})

describe('the histogram of the real part', () => {
  it('is a density: its bars times the bin width add up to the share shown', () => {
    const draws = [-2.5, -1, -0.1, 0, 0.1, 0.7, 2.4].map((re) => ({
      re,
      im: 0.3,
    }))
    const total = realHistogram(draws).reduce(
      (sum, density) => sum + density * BIN_WIDTH,
      0,
    )
    expect(total).toBeCloseTo(1, 12)
  })

  it('piles every draw of a degenerate cloud into one bar', () => {
    const draws = Array.from({ length: 260 }, () => ({ re: 0, im: 1 }))
    const bars = realHistogram(draws)
    expect(bars.filter((density) => density > 0)).toHaveLength(1)
    expect(Math.max(...bars)).toBeCloseTo(1 / BIN_WIDTH, 12)
    expect(Math.max(...bars)).toBeGreaterThan(DENSITY_TOP)
  })

  it('leaves out the draws beyond the plane', () => {
    expect(
      realHistogram([{ re: 9, im: 0 }]).every((density) => density === 0),
    ).toBe(true)
  })
})

describe('a point of the last step', () => {
  it('stays within reach and keeps its direction', () => {
    const far = clampPoint({ re: 6, im: 8 })
    expect(Math.hypot(far.re, far.im)).toBeCloseTo(POINT_REACH, 12)
    expect(far.im / far.re).toBeCloseTo(8 / 6, 12)
    expect(clampPoint({ re: 1, im: 1 })).toEqual({ re: 1, im: 1 })
    expect(POINT_REACH).toBeLessThan(REACH)
  })
})

describe.each([
  ['wide', TURN_WIDE],
  ['narrow', TURN_NARROW],
])('the %s panel against the angle', (_name, layout) => {
  it('spans one full turn', () => {
    expect(turnX(layout, 0)).toBe(layout.left)
    expect(turnX(layout, 360)).toBe(layout.right)
    for (const degrees of [0, 45, 90, 271, 360]) {
      expect(turnDegrees(layout, turnX(layout, degrees))).toBe(degrees)
    }
    expect(turnDegrees(layout, 9999)).toBe(360)
  })

  it('draws heights on one scale between its two ends', () => {
    expect(turnY(layout, 0, 0, 1)).toBe(layout.bottom)
    expect(turnY(layout, 1, 0, 1)).toBe(layout.top)
    expect(turnY(layout, 0.5, 0, 1)).toBeCloseTo(
      (layout.top + layout.bottom) / 2,
      9,
    )
    expect(turnY(layout, 0, -6, 6)).toBeCloseTo(
      (layout.top + layout.bottom) / 2,
      9,
    )
    expect(turnY(layout, 99, -6, 6)).toBe(layout.top)
  })
})

describe('the title of the axis of the turn', () => {
  it.each([
    ['wide', TURN_WIDE, 1.06],
    ['narrow', TURN_NARROW, LARGEST_UNIT],
  ] as const)('stays inside the %s panel', (_name, layout, unit) => {
    expect(
      turnAxisTitleY(layout, unit) + descent(10, unit),
    ).toBeLessThanOrEqual(layout.height - 1)
  })
})

describe.each([
  ['narrow', COMPLEX_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', COMPLEX_NARROW, 1.06],
] as const)(
  'the title of the strip under the %s plane',
  (_name, layout, unit) => {
    it('stands on a line of its own, under the lowest draw the plane shows', () => {
      expect(stripTitleY(layout) - ascent(10, unit)).toBeGreaterThanOrEqual(
        layout.top + layout.size + unit,
      )
    })

    it('stands over the strip it names', () => {
      expect(stripTitleY(layout)).toBeLessThan(layout.stripTop)
      expect(layout.stripBottom - layout.stripTop).toBeGreaterThanOrEqual(48)
    })
  },
)
