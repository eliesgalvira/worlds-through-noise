import { describe, expect, it } from 'vitest'
import {
  BOWL_NARROW,
  BOWL_WIDE,
  HOPS_MAX,
  LOG_RANGE,
  REACH,
  SIDE_NARROW,
  SIDE_WIDE,
  START_STEP,
  bowlPoint,
  bowlScale,
  filterAt,
  hopX,
  inWindow,
  logY,
} from '@/components/figures/descent-layout.ts'
import { steepestDescent } from '@/domain/math/adaptive.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'

const BOTTOM: Vector2 = [0.75, 0.125]
const BOWLS = [
  ['wide', BOWL_WIDE],
  ['narrow', BOWL_NARROW],
] as const
const SIDES = [
  ['wide', SIDE_WIDE],
  ['narrow', SIDE_NARROW],
] as const

describe.each(BOWLS)('the %s view of the bowl', (_name, layout) => {
  it('is a square window with one length per unit on both taps', () => {
    expect(layout.right - layout.left).toBe(layout.bottom - layout.top)
    const centre = bowlPoint(layout, BOTTOM, BOTTOM)
    const right = bowlPoint(layout, BOTTOM, [BOTTOM[0] + 0.5, BOTTOM[1]])
    const up = bowlPoint(layout, BOTTOM, [BOTTOM[0], BOTTOM[1] + 0.5])
    expect(right.x - centre.x).toBeCloseTo(centre.y - up.y, 12)
    expect(right.x - centre.x).toBeCloseTo(0.5 * bowlScale(layout), 12)
    expect(centre.x).toBeCloseTo((layout.left + layout.right) / 2, 12)
    expect(centre.y).toBeCloseTo((layout.top + layout.bottom) / 2, 12)
  })

  it('draws the axes of the bowl at right angles, as they are', () => {
    const run = steepestDescent({
      r0: 3.675,
      r1: 3.15,
      alpha: 0,
      hOpt: BOTTOM,
      mu: 0.1,
      start: [0, 0],
      steps: 2,
    })
    const [steep, shallow] = run.axes
    const centre = bowlPoint(layout, BOTTOM, BOTTOM)
    const a = bowlPoint(layout, BOTTOM, [
      BOTTOM[0] + steep[0],
      BOTTOM[1] + steep[1],
    ])
    const b = bowlPoint(layout, BOTTOM, [
      BOTTOM[0] + shallow[0],
      BOTTOM[1] + shallow[1],
    ])
    const dot =
      (a.x - centre.x) * (b.x - centre.x) + (a.y - centre.y) * (b.y - centre.y)
    expect(dot).toBeCloseTo(0, 9)
  })

  it('ends the arrow of a hop exactly where the next point begins', () => {
    const run = steepestDescent({
      r0: 3.675,
      r1: 3.15,
      alpha: 0,
      hOpt: BOTTOM,
      mu: 0.1,
      start: [BOTTOM[0] - 1.1, BOTTOM[1] + 0.525],
      steps: 6,
    })
    for (let hop = 1; hop < run.trajectory.length; hop += 1) {
      const from = run.trajectory[hop - 1] ?? BOTTOM
      const to = run.trajectory[hop] ?? BOTTOM
      const tip = bowlPoint(layout, BOTTOM, to)
      const tail = bowlPoint(layout, BOTTOM, from)
      expect(tip.x - tail.x).toBeCloseTo(
        (to[0] - from[0]) * bowlScale(layout),
        9,
      )
      expect(tail.y - tip.y).toBeCloseTo(
        (to[1] - from[1]) * bowlScale(layout),
        9,
      )
    }
  })

  it('reads back a start from the plot, on its grid and inside the window', () => {
    for (const start of [
      [-0.35, 0.65],
      [0.75, 0.1],
      [1.5, -0.9],
    ] as const) {
      const point = bowlPoint(layout, BOTTOM, [start[0], start[1]])
      const read = filterAt(layout, BOTTOM, point.x, point.y)
      expect(read[0]).toBeCloseTo(start[0], 9)
      expect(read[1]).toBeCloseTo(start[1], 9)
    }
    const held = filterAt(layout, BOTTOM, -4000, 9000)
    expect(held[0]).toBeCloseTo(BOTTOM[0] - REACH + START_STEP, 9)
    expect(held[1]).toBeCloseTo(BOTTOM[1] - REACH + START_STEP, 9)
    expect(inWindow(BOTTOM, held)).toBe(true)
    expect(inWindow(BOTTOM, [BOTTOM[0] + REACH + 0.1, BOTTOM[1]])).toBe(false)
  })
})

describe.each(SIDES)('the %s panel of the error', (_name, layout) => {
  it('gives each hop the same width', () => {
    expect(hopX(layout, 0)).toBe(layout.left)
    expect(hopX(layout, HOPS_MAX)).toBeCloseTo(layout.right, 12)
    expect(hopX(layout, 11) - hopX(layout, 10)).toBeCloseTo(
      (layout.right - layout.left) / HOPS_MAX,
      12,
    )
  })

  it('gives each decade the same height, so a geometric fall is a line', () => {
    const decade = logY(layout, 0.1) - logY(layout, 1)
    expect(decade).toBeGreaterThan(0)
    expect(logY(layout, 0.01) - logY(layout, 0.1)).toBeCloseTo(decade, 9)
    expect(logY(layout, 0.001) - logY(layout, 0.01)).toBeCloseTo(decade, 9)
    expect(logY(layout, 10 ** LOG_RANGE.max)).toBeCloseTo(layout.top, 9)
    expect(logY(layout, 10 ** LOG_RANGE.min)).toBeCloseTo(layout.bottom, 9)
  })

  it('holds an error outside its decades at the edge it passes', () => {
    expect(logY(layout, 0)).toBe(layout.bottom)
    expect(logY(layout, 1e-9)).toBe(layout.bottom)
    expect(logY(layout, 1e6)).toBe(layout.top)
  })
})
