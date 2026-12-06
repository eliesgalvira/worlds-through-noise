/**
 * Geometry of the figure of the three adaptive algorithms, kept apart from
 * its drawing so its promises can be tested. The plane of the two taps has
 * one length per unit of coefficient in both directions, so the hop of an
 * update is drawn at right angles to the line it heads for, as it is in the
 * algebra. The curves of the later steps share one scale in decibels, and
 * the band over them draws a weight of 1 at its full height.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import type { Pair } from '@/domain/math/adaptive-race.ts'

/** Error powers at the bottom and at the top of the curves, in decibels. */
export const DB_RANGE = { min: -26, max: 12 } as const
/** Grid on which the filter of the first step is placed. */
export const FILTER_STEP = 0.05
/** Shares of the way to the line that the ruler of a hop marks. */
export const RULER_SHARES = [0.5, 1, 1.5, 2] as const

export type RaceLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the plot. */
  readonly names: number
  /** The band over the curves, for what RLS still weighs. */
  readonly bandTop: number
  readonly bandBottom: number
  /** The curves: `DB_RANGE.max` at the top and `DB_RANGE.min` at the bottom. */
  readonly top: number
  readonly bottom: number
  /** The plane of the taps: its top edge, and the taps at three of its edges. */
  readonly planeTop: number
  readonly plane: {
    readonly xMin: number
    readonly xMax: number
    readonly yMax: number
  }
}

export const RACE_WIDE: RaceLayout = {
  width: 640,
  height: 384,
  left: 40,
  right: 632,
  names: 16,
  bandTop: 26,
  bandBottom: 62,
  top: 76,
  bottom: 350,
  planeTop: 24,
  plane: { xMin: -1.4, xMax: 1.8, yMax: 0.3 },
}

export const RACE_NARROW: RaceLayout = {
  width: 340,
  height: 336,
  left: 40,
  right: 332,
  names: 15,
  bandTop: 24,
  bandBottom: 56,
  top: 70,
  bottom: 300,
  planeTop: 24,
  plane: { xMin: -0.5, xMax: 1.4, yMax: 0.3 },
}

/** viewBox units per unit of coefficient: the same along both axes. */
export function planeScale(layout: RaceLayout): number {
  return (layout.right - layout.left) / (layout.plane.xMax - layout.plane.xMin)
}

/** The tap h₁ at the bottom edge of the plane, which the scale decides. */
export function planeFloor(layout: RaceLayout): number {
  return (
    layout.plane.yMax - (layout.bottom - layout.planeTop) / planeScale(layout)
  )
}

/** A filter (h₀, h₁) in the plane. */
export function planePoint(
  layout: RaceLayout,
  h: Pair,
): { readonly x: number; readonly y: number } {
  const scale = planeScale(layout)
  return {
    x: layout.left + (h[0] - layout.plane.xMin) * scale,
    y: layout.planeTop + (layout.plane.yMax - h[1]) * scale,
  }
}

/** Whether a filter lies inside the plane as drawn. */
export function inPlane(layout: RaceLayout, h: Pair): boolean {
  return (
    h[0] >= layout.plane.xMin &&
    h[0] <= layout.plane.xMax &&
    h[1] <= layout.plane.yMax &&
    h[1] >= planeFloor(layout)
  )
}

/** A filter held on its grid and a step inside every edge of the plane. */
export function heldInPlane(layout: RaceLayout, h: Pair): Pair {
  const snap = (value: number, low: number, high: number) => {
    const first = Math.ceil((low + FILTER_STEP / 2) / FILTER_STEP)
    const last = Math.floor((high - FILTER_STEP / 2) / FILTER_STEP)
    return clamp(Math.round(value / FILTER_STEP), first, last) * FILTER_STEP
  }
  return [
    snap(h[0], layout.plane.xMin, layout.plane.xMax),
    snap(h[1], planeFloor(layout), layout.plane.yMax),
  ]
}

/** The filter under a point of the plot, on its grid and inside the plane. */
export function filterAt(layout: RaceLayout, x: number, y: number): Pair {
  const scale = planeScale(layout)
  return heldInPlane(layout, [
    layout.plane.xMin + (x - layout.left) / scale,
    layout.plane.yMax - (y - layout.planeTop) / scale,
  ])
}

/**
 * The last point of the way from `from`, inside the plane, to `to` that
 * is still inside it: `to` itself when it is.
 */
export function lastInPlane(layout: RaceLayout, from: Pair, to: Pair): Pair {
  let share = 1
  const limit = (start: number, end: number, low: number, high: number) => {
    if (end > high) {
      share = Math.min(share, (high - start) / (end - start))
    }
    if (end < low) {
      share = Math.min(share, (low - start) / (end - start))
    }
  }
  limit(from[0], to[0], layout.plane.xMin, layout.plane.xMax)
  limit(from[1], to[1], planeFloor(layout), layout.plane.yMax)
  return [
    from[0] + share * (to[0] - from[0]),
    from[1] + share * (to[1] - from[1]),
  ]
}

/** x of sample n of a run of `steps` samples. */
export function sampleX(layout: RaceLayout, n: number, steps: number): number {
  return layout.left + (n / steps) * (layout.right - layout.left)
}

/** Height of a power in decibels. One outside the range is held at its edge. */
export function dbY(layout: RaceLayout, db: number): number {
  return (
    layout.bottom -
    ((clamp(db, DB_RANGE.min, DB_RANGE.max) - DB_RANGE.min) /
      (DB_RANGE.max - DB_RANGE.min)) *
      (layout.bottom - layout.top)
  )
}

/** Height of a weight between 0 and 1 in the band over the curves. */
export function weightY(layout: RaceLayout, weight: number): number {
  return (
    layout.bandBottom -
    clamp(weight, 0, 1) * (layout.bandBottom - layout.bandTop)
  )
}
