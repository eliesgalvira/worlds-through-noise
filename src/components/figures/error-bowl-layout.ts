/**
 * Geometry of the error-bowl figure, kept apart from its drawing so the
 * promises it makes can be tested: one scale on both taps of the filter
 * plane, and a side view whose three sides are the square roots of the
 * three powers, with the target and its foot fixed while the filter moves.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import { textBox } from '@/components/figures/label-layout.ts'
import type { LabelMetrics } from '@/components/figures/label-layout.ts'
import type { ErrorTriangle } from '@/domain/math/wiener.ts'

export type Point = { readonly x: number; readonly y: number }
export type Taps = { readonly h0: number; readonly h1: number }

/** The filter plane: a square window with the same scale on both taps. */
export const BOWL_VIEW = { width: 360, height: 382 } as const
/**
 * Baseline of the row over the plane, where no ring runs: the names of the
 * marks that the rings of a comparison leave no clear place beside.
 */
export const PLANE_KEYS = 15
export const PLANE = {
  left: 44,
  top: 46,
  size: 292,
  /** The window shows ±`half` around this filter, on both taps. */
  center: { h0: 0.4, h1: -0.25 },
  half: 1,
} as const

export const PLANE_RIGHT = PLANE.left + PLANE.size
export const PLANE_BOTTOM = PLANE.top + PLANE.size
/** viewBox units per unit of filter coefficient, on both axes. */
export const PLANE_SCALE = PLANE.size / (2 * PLANE.half)

export const TAP_RANGE = {
  h0: [PLANE.center.h0 - PLANE.half, PLANE.center.h0 + PLANE.half],
  h1: [PLANE.center.h1 - PLANE.half, PLANE.center.h1 + PLANE.half],
} as const

/**
 * How far from the centre of the window a filter may be put, on each tap:
 * a little short of its edge, so the mark of a filter held against an edge
 * covers none of the numbers of the axis there.
 */
export const FILTER_REACH = PLANE.half - 0.075

export const FILTER_RANGE = {
  h0: [PLANE.center.h0 - FILTER_REACH, PLANE.center.h0 + FILTER_REACH],
  h1: [PLANE.center.h1 - FILTER_REACH, PLANE.center.h1 + FILTER_REACH],
} as const

export function clampTaps(taps: Taps): Taps {
  return {
    h0: clamp(taps.h0, FILTER_RANGE.h0[0], FILTER_RANGE.h0[1]),
    h1: clamp(taps.h1, FILTER_RANGE.h1[0], FILTER_RANGE.h1[1]),
  }
}

/** Where a filter sits in the plane. */
export function planePoint(taps: Taps): Point {
  return {
    x: PLANE.left + (taps.h0 - TAP_RANGE.h0[0]) * PLANE_SCALE,
    y: PLANE_BOTTOM - (taps.h1 - TAP_RANGE.h1[0]) * PLANE_SCALE,
  }
}

/** The filter under a point of the plane, kept inside its reach. */
export function planeTaps(point: Point): Taps {
  return clampTaps({
    h0: TAP_RANGE.h0[0] + (point.x - PLANE.left) / PLANE_SCALE,
    h1: TAP_RANGE.h1[0] + (PLANE_BOTTOM - point.y) / PLANE_SCALE,
  })
}

/**
 * The side view: the plane of the inputs seen edge-on, along the line where
 * it meets the plane through the target, the output and the best output.
 */
export type SideLayout = {
  readonly width: number
  readonly height: number
  /** The plane of the inputs, seen as a line. */
  readonly planeY: number
  /** Where the foot of the target stands on that line. */
  readonly footX: number
  /** The output cannot be drawn left of this, nor the target above `topY`. */
  readonly leftX: number
  readonly topY: number
  /** viewBox units per unit of RMS amplitude, for all three sides. */
  readonly scale: number
  /** The power bar: the squares of the three sides. */
  readonly bar: {
    readonly x: number
    readonly y: number
    readonly height: number
    /** viewBox units per unit of power. */
    readonly perPower: number
    /** Power at which the bar reaches its full length. */
    readonly full: number
  }
  /** Text baselines. */
  readonly rows: {
    readonly title: number
    readonly split: number
    readonly tick: number
    readonly leg: number
    readonly points: number
    readonly caption: number
  }
}

/*
 * Text rows are spaced for the smallest width each layout is drawn at,
 * where a line of 11 px text spans the most viewBox units.
 */

/** Beside the filter plane in a wide window: as tall as the plane. */
export const SIDE_WIDE: SideLayout = {
  width: 330,
  height: 382,
  planeY: 320,
  footX: 262,
  leftX: 14,
  topY: 130,
  scale: 200,
  bar: { x: 12, y: 60, height: 12, perPower: 150, full: 2 },
  rows: { title: 32, split: 50, tick: 92, leg: 338, points: 357, caption: 375 },
}

/**
 * For a small panel: under the filter plane on a phone, flat so both fit one
 * screen, or beside it in a narrow window.
 */
export const SIDE_FLAT: SideLayout = {
  width: 340,
  height: 296,
  planeY: 232,
  footX: 282,
  leftX: 14,
  topY: 108,
  scale: 130,
  bar: { x: 12, y: 45, height: 10, perPower: 150, full: 2 },
  rows: { title: 17, split: 36, tick: 76, leg: 251, points: 271, caption: 290 },
}

/** Radius of the output mark, the larger end of the leg, in apparent pixels. */
export const END_MARK_PX = 5

/**
 * Whether the leg in the plane can carry its name under it. A name of
 * `chars` characters fits between the marks at the two ends of the leg, or
 * it runs under them once its row clears them, as long as the leg is not
 * much shorter than the name. Otherwise the name is left out: the split
 * printed over the bar still gives the number.
 */
export function legNameFits(
  layout: SideLayout,
  leg: number,
  chars: number,
  text: LabelMetrics,
  unit: number,
): boolean {
  const box = textBox(
    { x: layout.footX - leg / 2, y: layout.rows.leg, anchor: 'middle' },
    chars,
    text,
  )
  const width = box.right - box.left
  const mark = END_MARK_PX * unit
  if (leg > width + 2 * mark) {
    return true
  }
  return leg > 0.6 * width && box.top >= layout.planeY + mark
}

export type SideView = {
  /** The target d, standing over its foot. */
  readonly d: Point
  /** The best output, the foot of d on the plane of the inputs. */
  readonly foot: Point
  /** The output of the current filter, y = hᵀx. */
  readonly y: Point
  /** The output lies farther left than the panel reaches. */
  readonly clipped: boolean
  /** The target lies higher than the panel reaches. */
  readonly clippedUp: boolean
}

/**
 * Places the error triangle in the side view at one scale. The foot never
 * moves, and the target only moves when the model changes: a new filter
 * slides the output along the plane and nothing else.
 */
export function sideView(
  layout: SideLayout,
  triangle: ErrorTriangle,
): SideView {
  const reach = triangle.inPlane * layout.scale
  const room = layout.footX - layout.leftX
  const rise = triangle.orthogonal * layout.scale
  const headroom = layout.planeY - layout.topY
  return {
    foot: { x: layout.footX, y: layout.planeY },
    d: { x: layout.footX, y: layout.planeY - Math.min(rise, headroom) },
    y: { x: layout.footX - Math.min(reach, room), y: layout.planeY },
    clipped: reach > room,
    clippedUp: rise > headroom,
  }
}

/**
 * A total and its floor rounded so that the printed numbers add up: the
 * excess is what is left between the two printed values.
 */
export function printedSplit(
  total: number,
  floor: number,
  digits: number,
): { readonly total: string; readonly floor: string; readonly excess: string } {
  const scale = 10 ** digits
  const totalUnits = Math.round(total * scale)
  const floorUnits = Math.round(floor * scale)
  const print = (units: number) => (units / scale).toFixed(digits)
  return {
    total: print(totalUnits),
    floor: print(floorUnits),
    excess: print(Math.max(totalUnits - floorUnits, 0)),
  }
}
