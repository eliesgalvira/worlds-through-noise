import { describe, expect, it } from 'vitest'
import {
  BOWL_VIEW,
  FILTER_RANGE,
  PLANE,
  PLANE_BOTTOM,
  PLANE_KEYS,
  PLANE_RIGHT,
  SIDE_FLAT,
  SIDE_WIDE,
  TAP_RANGE,
  legNameFits,
  planePoint,
  planeTaps,
  printedSplit,
  sideView,
} from '@/components/figures/error-bowl-layout.ts'
import type { SideLayout } from '@/components/figures/error-bowl-layout.ts'
import {
  labelMetrics,
  rowBand,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import {
  errorTriangle,
  identificationProblem,
  solveWiener,
  wienerMse,
} from '@/domain/math/wiener.ts'

/** The figure's own scenario: a colored probe, no input noise. */
const problem = identificationProblem({
  system: [0.8, -0.5],
  signalPower: 1,
  signalCorrelation: 0.5,
  inputNoisePower: 0,
  outputNoisePower: 0.25,
})
const solution = solveWiener(problem)

const FILTERS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0.275, -0.05],
  [0.6, -0.3],
  [0.8, -0.5],
  [-0.3, 0.4],
]

describe('the filter plane', () => {
  it('uses one scale on both taps', () => {
    const origin = planePoint({ h0: 0, h1: 0 })
    const right = planePoint({ h0: 0.5, h1: 0 })
    const up = planePoint({ h0: 0, h1: 0.5 })
    expect(right.x - origin.x).toBeCloseTo(origin.y - up.y, 12)
    expect(right.y).toBe(origin.y)
    expect(up.x).toBe(origin.x)
  })

  it('spans exactly its window', () => {
    expect(planePoint({ h0: TAP_RANGE.h0[0], h1: TAP_RANGE.h1[0] })).toEqual({
      x: PLANE.left,
      y: PLANE_BOTTOM,
    })
    const corner = planePoint({ h0: TAP_RANGE.h0[1], h1: TAP_RANGE.h1[1] })
    expect(corner.x).toBeCloseTo(PLANE_RIGHT, 12)
    expect(corner.y).toBeCloseTo(PLANE.top, 12)
  })

  it('reads back the filter under a point, and holds it in its reach', () => {
    for (const [h0, h1] of FILTERS) {
      const taps = planeTaps(planePoint({ h0, h1 }))
      expect(taps.h0).toBeCloseTo(h0, 12)
      expect(taps.h1).toBeCloseTo(h1, 12)
    }
    expect(planeTaps({ x: -500, y: 5000 })).toEqual({
      h0: FILTER_RANGE.h0[0],
      h1: FILTER_RANGE.h1[0],
    })
  })

  it('keeps the mark of a filter off the numbers of both axes', () => {
    // The mark is 6.5 px in radius with a rim, and a plot 360 units wide is
    // drawn no smaller than 254 px: about 10 units at the most.
    const mark = (6.5 + 0.75) * (360 / 254)
    const corner = planePoint({
      h0: FILTER_RANGE.h0[0],
      h1: FILTER_RANGE.h1[0],
    })
    expect(corner.x - mark).toBeGreaterThanOrEqual(PLANE.left)
    expect(corner.y + mark).toBeLessThanOrEqual(PLANE_BOTTOM)
  })

  it('keeps the silent filter and the true system in view', () => {
    for (const [h0, h1] of [
      [0, 0],
      [0.8, -0.5],
    ] as const) {
      const point = planePoint({ h0, h1 })
      expect(point.x).toBeGreaterThan(PLANE.left + 20)
      expect(point.x).toBeLessThan(PLANE_RIGHT - 20)
      expect(point.y).toBeGreaterThan(PLANE.top + 20)
      expect(point.y).toBeLessThan(PLANE_BOTTOM - 20)
    }
  })
})

describe.each([
  ['beside the plane', SIDE_WIDE],
  ['under the plane', SIDE_FLAT],
])('the side view %s', (_name, layout) => {
  const views = FILTERS.map(([h0, h1]) => {
    const h = [h0, h1]
    return {
      h,
      view: sideView(layout, errorTriangle(problem, h, solution)),
    }
  })

  it('leaves the target and its foot where they are when h moves', () => {
    const first = views[0]?.view
    for (const { view } of views) {
      expect(view.d).toEqual(first?.d)
      expect(view.foot).toEqual(first?.foot)
      expect(view.clipped).toBe(false)
      expect(view.clippedUp).toBe(false)
    }
  })

  it('draws the three sides as square roots of the three powers', () => {
    for (const { h, view } of views) {
      const xi = wienerMse(problem, h)
      const floor = (view.foot.y - view.d.y) / layout.scale
      const excess = (view.foot.x - view.y.x) / layout.scale
      const error =
        Math.hypot(view.d.x - view.y.x, view.d.y - view.y.y) / layout.scale
      expect(floor ** 2).toBeCloseTo(solution.xiMin, 12)
      expect(excess ** 2).toBeCloseTo(xi - solution.xiMin, 12)
      // One scale for all three: Pythagoras holds on the drawing itself.
      expect(error ** 2).toBeCloseTo(xi, 12)
    }
  })

  it('stands the error upright at the bottom, with the floor as its length', () => {
    const view = sideView(layout, errorTriangle(problem, solution.h, solution))
    expect(view.y.x).toBeCloseTo(view.foot.x, 6)
    expect((view.foot.y - view.d.y) / layout.scale).toBeCloseTo(0.5, 12)
  })

  it('keeps every mark of the scenario inside the panel', () => {
    for (const { view } of views) {
      expect(view.y.x).toBeGreaterThanOrEqual(layout.leftX)
      expect(view.d.y).toBeGreaterThanOrEqual(layout.topY)
      expect(view.foot.x).toBeLessThan(layout.width)
      expect(layout.rows.caption).toBeLessThan(layout.height)
    }
  })

  it('says so when a side does not fit, instead of rescaling', () => {
    const room = (layout.footX - layout.leftX) / layout.scale
    const headroom = (layout.planeY - layout.topY) / layout.scale
    const far = sideView(layout, {
      inPlane: room + 1,
      orthogonal: 0.5,
      error: Math.hypot(room + 1, 0.5),
    })
    expect(far.clipped).toBe(true)
    expect(far.y.x).toBe(layout.leftX)
    expect(far.d.y).toBe(layout.planeY - 0.5 * layout.scale)
    const high = sideView(layout, {
      inPlane: 0.2,
      orthogonal: headroom + 1,
      error: Math.hypot(0.2, headroom + 1),
    })
    expect(high.clippedUp).toBe(true)
    expect(high.d.y).toBe(layout.topY)
  })
})

describe('the name of the leg in the plane', () => {
  // "√0.08": five characters of 11 px text.
  const CHARS = 5
  /** A panel drawn `px` pixels wide, its leg worth `excess` of power. */
  const fits = (layout: SideLayout, px: number, excess: number) => {
    const unit = layout.width / px
    return legNameFits(
      layout,
      Math.sqrt(excess) * layout.scale,
      CHARS,
      labelMetrics(11, unit),
      unit,
    )
  }

  it('sits between the marks when the leg is long enough', () => {
    // The silent filter of the scenario, from a desktop to the narrowest phone.
    expect(fits(SIDE_WIDE, 405, 0.49)).toBe(true)
    expect(fits(SIDE_FLAT, 324, 0.49)).toBe(true)
    expect(fits(SIDE_FLAT, 254, 0.49)).toBe(true)
  })

  it('runs under the marks on a phone, three steps down the slope', () => {
    // 0.325 = 0.25 + 0.075: a leg about as long as its name.
    expect(fits(SIDE_FLAT, 324, 0.075)).toBe(true)
    expect(fits(SIDE_FLAT, 294, 0.075)).toBe(true)
  })

  it('is left out where its row would touch the marks', () => {
    // On the narrowest screens the text is too tall for the room under the plane.
    expect(fits(SIDE_FLAT, 254, 0.075)).toBe(false)
  })

  it('is left out under a leg much shorter than itself', () => {
    expect(fits(SIDE_WIDE, 405, 0.001)).toBe(false)
    expect(fits(SIDE_FLAT, 324, 0.005)).toBe(false)
  })
})

describe('printedSplit', () => {
  it('prints numbers that add up', () => {
    for (const [total, floor] of [
      [1.4062, 0.1225],
      [0.9349, 0.6951],
      [0.74, 0.25],
      [0.25, 0.25],
    ] as const) {
      const printed = printedSplit(total, floor, 2)
      expect(Number(printed.floor) + Number(printed.excess)).toBeCloseTo(
        Number(printed.total),
        9,
      )
    }
  })

  it('keeps each printed number within one unit of the last digit', () => {
    // 1.4062 = 0.1225 + 1.2837 would print as 1.41 = 0.12 + 1.28.
    const printed = printedSplit(1.4062, 0.1225, 2)
    expect(printed).toEqual({ total: '1.41', floor: '0.12', excess: '1.29' })
    expect(Math.abs(Number(printed.excess) - 1.2837)).toBeLessThan(0.01)
  })

  it('never prints a negative excess', () => {
    expect(printedSplit(0.2499999, 0.25, 2).excess).toBe('0.00')
  })
})

describe('the row over the filter plane', () => {
  // The plane is drawn no smaller than 254 px wide, on a phone 320 px wide.
  const unit = BOWL_VIEW.width / 254
  const small = widestLabelMetrics(10, unit)

  it('stands over the title of the upright axis, which stands over the plane', () => {
    const keys = rowBand(PLANE_KEYS, small)
    const title = rowBand(PLANE.top - 9, small)
    expect(keys[0]).toBeGreaterThanOrEqual(0)
    // The name of the bottom ends in a subscript, which hangs under its line.
    expect(keys[1] + 0.25 * 10 * unit).toBeLessThanOrEqual(title[0] + 1)
    expect(title[1]).toBeLessThanOrEqual(PLANE.top)
  })

  it('holds the names of the bottom and of the true system side by side', () => {
    const cellsWide = 13 + 2 + '○ true system c'.length + 0.5
    expect(PLANE.left + cellsWide * small.charWidth).toBeLessThanOrEqual(
      BOWL_VIEW.width - 2,
    )
  })

  it('keeps the side view as tall as the plane it stands beside', () => {
    expect(SIDE_WIDE.height).toBe(BOWL_VIEW.height)
  })

  it('is drawn no smaller in a short window than on a narrow phone', () => {
    // The grid of the figure holds a plot at 17rem of height at the least.
    expect(BOWL_VIEW.height / (17 * 16)).toBeLessThanOrEqual(unit)
  })
})
