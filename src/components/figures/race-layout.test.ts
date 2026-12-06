import { describe, expect, it } from 'vitest'
import {
  DB_RANGE,
  FILTER_STEP,
  RACE_NARROW,
  RACE_WIDE,
  dbY,
  filterAt,
  heldInPlane,
  inPlane,
  lastInPlane,
  planeFloor,
  planePoint,
  planeScale,
  sampleX,
  weightY,
} from '@/components/figures/race-layout.ts'
import { LARGEST_UNIT, ascent } from '@/components/figures/label-layout.ts'
import { powerToDb } from '@/domain/math/adaptive.ts'
import {
  RACE_NOISE_POWER,
  RACE_SYSTEM,
  hopAt,
} from '@/domain/math/adaptive-race.ts'
import type { Pair } from '@/domain/math/adaptive-race.ts'

const LAYOUTS = [
  ['wide', RACE_WIDE],
  ['narrow', RACE_NARROW],
] as const
/** A sample like the one of the first step, and the output it gives. */
const SAMPLE: Pair = [-0.21, 1.05]
const DESIRED =
  RACE_SYSTEM.before[0] * SAMPLE[0] + RACE_SYSTEM.before[1] * SAMPLE[1]

describe.each(LAYOUTS)('the %s plane of the two taps', (_name, layout) => {
  it('has one length per unit of coefficient in both directions', () => {
    const origin = planePoint(layout, [0, 0])
    const right = planePoint(layout, [0.5, 0])
    const down = planePoint(layout, [0, -0.5])
    expect(right.x - origin.x).toBeCloseTo(down.y - origin.y, 12)
    expect(right.x - origin.x).toBeCloseTo(0.5 * planeScale(layout), 12)
    expect(right.y).toBe(origin.y)
    expect(down.x).toBe(origin.x)
  })

  it('spans exactly its window', () => {
    const { xMin, xMax, yMax } = layout.plane
    expect(planePoint(layout, [xMin, yMax])).toEqual({
      x: layout.left,
      y: layout.planeTop,
    })
    const corner = planePoint(layout, [xMax, planeFloor(layout)])
    expect(corner.x).toBeCloseTo(layout.right, 9)
    expect(corner.y).toBeCloseTo(layout.bottom, 9)
  })

  it('draws a hop at right angles to the line it heads for', () => {
    const hop = hopAt([0, 0], SAMPLE, DESIRED, 0.25, 0.5, 0.05)
    const from = planePoint(layout, [0, 0])
    const foot = planePoint(layout, hop.foot)
    const system = planePoint(layout, RACE_SYSTEM.before)
    // The system lies on the line, so foot to system runs along it.
    const dot =
      (foot.x - from.x) * (system.x - foot.x) +
      (foot.y - from.y) * (system.y - foot.y)
    expect(dot).toBeCloseTo(0, 6)
  })

  it('holds the opening scene: filter, line, system and twice the way', () => {
    const hop = hopAt([0, 0], SAMPLE, DESIRED, 0.25, 0.5, 0.05)
    const silent: Pair = [0, 0]
    const twice: Pair = [2 * hop.foot[0], 2 * hop.foot[1]]
    for (const point of [silent, hop.foot, twice, RACE_SYSTEM.before]) {
      expect(inPlane(layout, point)).toBe(true)
    }
  })

  it('reads back a filter from the plot, on its grid and inside the plane', () => {
    for (const filter of [
      [0, 0],
      [0.8, -0.5],
      [-0.25, -1.2],
    ] as const) {
      const point = planePoint(layout, [filter[0], filter[1]])
      const read = filterAt(layout, point.x, point.y)
      expect(read[0]).toBeCloseTo(filter[0], 9)
      expect(read[1]).toBeCloseTo(filter[1], 9)
    }
    const held = filterAt(layout, -5000, 5000)
    expect(inPlane(layout, held)).toBe(true)
    expect(held[0]).toBeGreaterThanOrEqual(layout.plane.xMin + FILTER_STEP / 2)
    expect(held[1]).toBeGreaterThanOrEqual(planeFloor(layout) + FILTER_STEP / 2)
    const other = heldInPlane(layout, [40, 40])
    expect(inPlane(layout, other)).toBe(true)
    expect(other[0]).toBeLessThanOrEqual(layout.plane.xMax - FILTER_STEP / 2)
  })

  it('cuts a hop that leaves the plane where it leaves it', () => {
    const inside: Pair = [0.2, -0.4]
    expect(lastInPlane(layout, [0, 0], inside)).toEqual(inside)
    const far: Pair = [0.6, -6]
    const last = lastInPlane(layout, [0, 0], far)
    expect(last[1]).toBeCloseTo(planeFloor(layout), 9)
    // Still on the way from the filter to where the hop would land.
    expect(last[0] / last[1]).toBeCloseTo(far[0] / far[1], 9)
    expect(inPlane(layout, [last[0], last[1] + 1e-9])).toBe(true)
  })
})

describe.each(LAYOUTS)('the %s plot of the curves', (_name, layout) => {
  it('spreads the run from one edge to the other', () => {
    expect(sampleX(layout, 0, 400)).toBe(layout.left)
    expect(sampleX(layout, 400, 400)).toBeCloseTo(layout.right, 12)
    expect(sampleX(layout, 200, 400)).toBeCloseTo(
      (layout.left + layout.right) / 2,
      12,
    )
  })

  it('keeps a band under the floor for its name, clear of the curves', () => {
    // A settled curve wanders a decibel or so around the floor. Its name
    // stands at the foot of the plot, more than two decibels under it.
    const unit = layout === RACE_NARROW ? LARGEST_UNIT : 1.06
    const floor = powerToDb(RACE_NOISE_POWER)
    expect(layout.bottom - 4 * unit - ascent(10, unit)).toBeGreaterThan(
      dbY(layout, floor - 2),
    )
  })

  it('gives every decibel the same height, and holds what is beyond', () => {
    expect(dbY(layout, DB_RANGE.min)).toBe(layout.bottom)
    expect(dbY(layout, DB_RANGE.max)).toBeCloseTo(layout.top, 12)
    expect(dbY(layout, -17) - dbY(layout, -14)).toBeCloseTo(
      dbY(layout, -20) - dbY(layout, -17),
      9,
    )
    expect(dbY(layout, 58)).toBeCloseTo(layout.top, 12)
    expect(dbY(layout, -120)).toBe(layout.bottom)
  })

  it('draws a weight of 1 at the full height of the band over the curves', () => {
    expect(weightY(layout, 1)).toBe(layout.bandTop)
    expect(weightY(layout, 0)).toBe(layout.bandBottom)
    expect(weightY(layout, 0.25)).toBeCloseTo(
      layout.bandBottom - (layout.bandBottom - layout.bandTop) / 4,
      12,
    )
    expect(weightY(layout, 7)).toBe(layout.bandTop)
    expect(layout.bandTop).toBeGreaterThan(layout.names)
    expect(layout.bandBottom).toBeLessThan(layout.top)
    expect(layout.bottom).toBeLessThan(layout.height)
  })
})
