import { describe, expect, it } from 'vitest'
import {
  CURVE_NARROW,
  CURVE_WIDE,
  LENGTH_MAX,
  REACH,
  TERRAIN_NARROW,
  TERRAIN_WIDE,
  clampLength,
  curveAxisTitleY,
  curveX,
  curveY,
  directionDegrees,
  gradientScale,
  terrainAxisTitleY,
  terrainPoint,
  terrainScale,
  terrainVector,
  unitAt,
} from '@/components/figures/power-terrain-layout.ts'
import { LARGEST_UNIT, descent } from '@/components/figures/label-layout.ts'

describe.each([
  ['wide', TERRAIN_WIDE],
  ['narrow', TERRAIN_NARROW],
])('the %s plane of filters', (_name, layout) => {
  it('uses one scale on both weights, so the unit circle is a circle', () => {
    const origin = terrainPoint(layout, [0, 0])
    const scale = terrainScale(layout)
    for (let degrees = 0; degrees < 360; degrees += 30) {
      const p = terrainPoint(layout, unitAt(degrees))
      expect(Math.hypot(p.x - origin.x, p.y - origin.y)).toBeCloseTo(scale, 9)
    }
  })

  it('puts the origin in the middle of a window that fits the plot', () => {
    const origin = terrainPoint(layout, [0, 0])
    expect(origin.x).toBe(layout.left + layout.size / 2)
    expect(origin.y).toBe(layout.top + layout.size / 2)
    expect(layout.left + layout.size).toBeLessThanOrEqual(layout.width - 2)
    expect(layout.top + layout.size).toBeLessThanOrEqual(layout.height - 30)
  })

  it('reads a filter back from its point', () => {
    for (const v of [
      [0.3, -1.2],
      [-1.5, 0.4],
      [0, 0],
    ] as const) {
      const back = terrainVector(layout, terrainPoint(layout, v))
      expect(back[0]).toBeCloseTo(v[0], 12)
      expect(back[1]).toBeCloseTo(v[1], 12)
    }
  })
})

describe('a free filter', () => {
  it('keeps its direction when it is shortened to the limit', () => {
    const long = clampLength([3, 4])
    expect(Math.hypot(long[0], long[1])).toBeCloseTo(LENGTH_MAX, 12)
    expect(long[1] / long[0]).toBeCloseTo(4 / 3, 12)
    expect(clampLength([0.5, -0.5])).toEqual([0.5, -0.5])
    expect(LENGTH_MAX).toBeLessThan(REACH)
  })
})

describe('directions', () => {
  it('fold into whole degrees from 0 to 359', () => {
    expect(directionDegrees([1, 0])).toBe(0)
    expect(directionDegrees([0, 1])).toBe(90)
    expect(directionDegrees([0, -1])).toBe(270)
    expect(directionDegrees(unitAt(-45))).toBe(315)
  })
})

describe('the common scale of the two gradient arrows', () => {
  it('keeps the longer arrow inside the window', () => {
    for (const largest of [0.4, 1, 2.1, 2.63, 4, 16]) {
      const scale = gradientScale(largest)
      // From the unit circle outward: 1 + scale · 2λ_max.
      expect(1 + scale * 2 * largest).toBeLessThan(REACH)
    }
  })

  it('never draws the arrow of the circle too short to see', () => {
    // 2|h| = 2 at this scale, in units of h.
    expect(gradientScale(4) * 2).toBeGreaterThan(0.18)
    expect(gradientScale(0.1)).toBeLessThanOrEqual(0.2)
  })
})

describe.each([
  ['wide', CURVE_WIDE],
  ['narrow', CURVE_NARROW],
])('the %s curve panel', (_name, layout) => {
  it('runs each axis from zero to its full value and stops there', () => {
    expect(curveX(layout, 0, 180)).toBe(layout.left)
    expect(curveX(layout, 180, 180)).toBe(layout.right)
    expect(curveX(layout, 500, 180)).toBe(layout.right)
    expect(curveY(layout, 0, 2)).toBe(layout.bottom)
    expect(curveY(layout, 2, 2)).toBe(layout.top)
    expect(curveY(layout, 9, 2)).toBe(layout.top)
    expect(curveY(layout, 1, 2)).toBeCloseTo(
      (layout.top + layout.bottom) / 2,
      9,
    )
  })
})

describe('the titles of the axes', () => {
  // A wide layout is never drawn under one pixel per unit by much. A
  // compact one is, on a small phone.
  it.each([
    ['wide', TERRAIN_WIDE, 1.06],
    ['narrow', TERRAIN_NARROW, LARGEST_UNIT],
  ] as const)('stay inside the %s plane', (_name, layout, unit) => {
    expect(
      terrainAxisTitleY(layout, unit) + descent(10, unit),
    ).toBeLessThanOrEqual(layout.height - 1)
  })

  it.each([
    ['wide', CURVE_WIDE, 1.06],
    ['narrow', CURVE_NARROW, LARGEST_UNIT],
  ] as const)('stay inside the %s curve panel', (_name, layout, unit) => {
    expect(
      curveAxisTitleY(layout, unit) + descent(10, unit),
    ).toBeLessThanOrEqual(layout.height - 1)
  })
})
