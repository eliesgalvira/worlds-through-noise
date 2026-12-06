/**
 * Geometry of the descent figure, kept apart from its drawing so its
 * promises can be tested: the bowl is drawn in a square window with one
 * length per unit of coefficient in both directions, so its axes are at
 * right angles on screen as they are in the algebra, and the arrow of a hop
 * ends exactly where the next point of the path begins.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'

/** Half the side of the window around the bottom, in coefficient units. */
export const REACH = 1.25
export const START_STEP = 0.05
/** Hops the figure can take, and decades of error the side panel shows. */
export const HOPS_MAX = 30
export const LOG_RANGE = { min: -4, max: 1 } as const

export type BowlLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

export const BOWL_WIDE: BowlLayout = {
  width: 350,
  height: 350,
  left: 40,
  right: 344,
  top: 6,
  bottom: 310,
}

export const BOWL_NARROW: BowlLayout = {
  width: 340,
  height: 336,
  left: 40,
  right: 334,
  top: 6,
  bottom: 300,
}

/** viewBox units per unit of coefficient: the same along both axes. */
export function bowlScale(layout: BowlLayout): number {
  return (layout.right - layout.left) / (2 * REACH)
}

/** A filter (h₀, h₁) in the window centred on `centre`. */
export function bowlPoint(
  layout: BowlLayout,
  centre: Vector2,
  h: Vector2,
): { readonly x: number; readonly y: number } {
  const scale = bowlScale(layout)
  return {
    x: layout.left + (h[0] - (centre[0] - REACH)) * scale,
    y: layout.bottom - (h[1] - (centre[1] - REACH)) * scale,
  }
}

/** The filter under a point of the plot, on its grid and inside the window. */
export function filterAt(
  layout: BowlLayout,
  centre: Vector2,
  x: number,
  y: number,
): Vector2 {
  const scale = bowlScale(layout)
  const snap = (value: number, middle: number) =>
    clamp(
      Math.round(value / START_STEP) * START_STEP,
      middle - REACH + START_STEP,
      middle + REACH - START_STEP,
    )
  return [
    snap(centre[0] - REACH + (x - layout.left) / scale, centre[0]),
    snap(centre[1] - REACH + (layout.bottom - y) / scale, centre[1]),
  ]
}

/** Whether a filter lies inside the window. */
export function inWindow(centre: Vector2, h: Vector2): boolean {
  return (
    Math.abs(h[0] - centre[0]) <= REACH && Math.abs(h[1] - centre[1]) <= REACH
  )
}

export type SideLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the panel. */
  readonly names: number
  readonly top: number
  readonly bottom: number
}

export const SIDE_WIDE: SideLayout = {
  width: 350,
  height: 350,
  left: 46,
  right: 340,
  names: 16,
  top: 32,
  bottom: 310,
}

export const SIDE_NARROW: SideLayout = {
  width: 340,
  height: 256,
  left: 54,
  right: 332,
  names: 15,
  top: 32,
  bottom: 216,
}

export function hopX(layout: SideLayout, hop: number): number {
  return layout.left + (hop / HOPS_MAX) * (layout.right - layout.left)
}

/**
 * Height of an error on the logarithmic scale of the side panel. One
 * outside its decades is held at the edge it passes.
 */
export function logY(layout: SideLayout, error: number): number {
  const decade = Math.log10(Math.max(error, 10 ** (LOG_RANGE.min - 1)))
  return (
    layout.bottom -
    ((clamp(decade, LOG_RANGE.min, LOG_RANGE.max) - LOG_RANGE.min) /
      (LOG_RANGE.max - LOG_RANGE.min)) *
      (layout.bottom - layout.top)
  )
}
