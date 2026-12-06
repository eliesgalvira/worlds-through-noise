import { describe, expect, it } from 'vitest'
import {
  CURVE_NARROW,
  CURVE_WIDE,
  LENGTH_MAX,
  REACH,
  TERRAIN_NARROW,
  TERRAIN_WIDE,
  VECTOR_RADIUS,
  VECTOR_RIM,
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
import {
  LARGEST_UNIT,
  ascent,
  cells,
  descent,
  hits,
  rowBand,
  rowOfNames,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'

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

describe.each([
  // In a window 620 px tall the wide plane is held to 55% of its height.
  ['wide', TERRAIN_WIDE, TERRAIN_WIDE.height / (0.55 * 620)],
  ['narrow', TERRAIN_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', TERRAIN_NARROW, 1.06],
] as const)('the row over the %s plane', (_name, layout, unit) => {
  const small = widestLabelMetrics(10, unit)

  it('stands over the title of the upright axis, which stands over the plane', () => {
    const keys = rowBand(layout.keys, small)
    const title = rowBand(layout.top - 9, small)
    expect(keys[0]).toBeGreaterThanOrEqual(0)
    expect(keys[1]).toBeLessThanOrEqual(title[0])
    expect(title[1]).toBeLessThanOrEqual(layout.top)
  })

  it('holds the names of the two slopes and of the two green lines', () => {
    for (const wordings of [
      [
        ['∇f = 2Rh', '∇g = 2h', 'loudest at 135°', 'quietest at 45°'],
        ['∇f = 2Rh', '∇g = 2h', 'loudest 135°', 'quietest 45°'],
        ['∇f', '∇g', 'loudest 135°', 'quietest 45°'],
      ],
      [
        ['∇f = 2C⁻¹a', '∇g = 2a', 'quiet axis at 110°', 'loud axis at 20°'],
        ['∇f = 2C⁻¹a', '∇g = 2a', 'quiet axis 110°', 'loud axis 20°'],
        ['∇f = 2C⁻¹a', '∇g = 2a', 'quiet 110°', 'loud 20°'],
        ['∇f', '∇g', 'quiet 110°', 'loud 20°'],
      ],
    ]) {
      const row = rowOfNames(
        wordings,
        6,
        layout.width - 6,
        layout.keys,
        2 * small.charWidth,
        small,
      )
      const boxes = row.map((name) =>
        textBox(name.spot, cells(name.text), small),
      )
      expect(boxes).toHaveLength(4)
      for (const [index, box] of boxes.entries()) {
        expect(box.left).toBeGreaterThanOrEqual(6)
        expect(box.right).toBeLessThanOrEqual(layout.width - 6)
        for (const other of boxes.slice(index + 1)) {
          expect(hits(box, other)).toBe(false)
        }
      }
    }
  })
})

describe.each([
  ['narrow', TERRAIN_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', TERRAIN_NARROW, 1.06],
] as const)('the numbers under the %s plane', (_name, layout, unit) => {
  const bottom = layout.top + layout.size

  it('stand under the mark of the longest filter, pointing straight down', () => {
    const foot = terrainPoint(layout, [0, -LENGTH_MAX])
    const reach = VECTOR_RADIUS * unit + VECTOR_RIM / 2
    // The mark does cross the lower side of the window there.
    expect(foot.y + reach).toBeGreaterThan(bottom)
    expect(bottom + layout.numbers - ascent(10, unit)).toBeGreaterThanOrEqual(
      foot.y + reach,
    )
  })

  it('leave the name of the axis a line of its own under them', () => {
    expect(bottom + layout.numbers + descent(10, unit)).toBeLessThanOrEqual(
      terrainAxisTitleY(layout, unit) - ascent(10, unit),
    )
  })
})

describe('the numbers under the wide plane', () => {
  it('stand where the shared axis writes them', () => {
    expect(TERRAIN_WIDE.numbers).toBe(14)
    expect(terrainAxisTitleY(TERRAIN_WIDE, 1)).toBe(
      TERRAIN_WIDE.top + TERRAIN_WIDE.size + 28,
    )
  })
})
