/**
 * Geometry of the posterior figure, kept apart from its drawing so its
 * promises can be tested: one axis of candidate values for the three
 * curves, the report the learner moves and the strip under them, so the
 * price of a report is drawn exactly under the report it belongs to.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

export type Axis = { readonly min: number; readonly max: number }

export type PosteriorLayout = {
  readonly width: number
  /** Height with the strip of prices under the curves, and without it. */
  readonly height: number
  readonly shortHeight: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the curves, above them. */
  readonly names: number
  /** Baseline of the name of what the learner moves, on a row under it. */
  readonly moved: number
  readonly top: number
  readonly axis: number
  /** Baseline of the names of the marks under the axis. */
  readonly marks: number
  /** Baseline of the name of the strip, and the strip. */
  readonly stripName: number
  readonly stripTop: number
  readonly stripBottom: number
}

export const POSTERIOR_WIDE: PosteriorLayout = {
  width: 640,
  height: 406,
  shortHeight: 292,
  left: 44,
  right: 626,
  names: 16,
  moved: 31,
  top: 48,
  axis: 210,
  marks: 266,
  stripName: 290,
  stripTop: 302,
  stripBottom: 376,
}

export const POSTERIOR_NARROW: PosteriorLayout = {
  width: 340,
  height: 460,
  shortHeight: 310,
  left: 40,
  right: 334,
  names: 15,
  moved: 34,
  top: 52,
  axis: 224,
  marks: 290,
  stripName: 320,
  stripTop: 334,
  stripBottom: 428,
}

export function valueX(
  layout: PosteriorLayout,
  axis: Axis,
  value: number,
): number {
  return (
    layout.left +
    ((value - axis.min) / (axis.max - axis.min)) * (layout.right - layout.left)
  )
}

/** The value under a point of the plot, on a grid and within a range. */
export function valueAt(
  layout: PosteriorLayout,
  axis: Axis,
  x: number,
  step: number,
  range: Axis,
): number {
  const value =
    axis.min +
    ((x - layout.left) / (layout.right - layout.left)) * (axis.max - axis.min)
  return clamp(Math.round(value / step) * step, range.min, range.max)
}

/** Height of a density. One above `full` is held at the top of the plot. */
export function densityY(
  layout: PosteriorLayout,
  density: number,
  full: number,
): number {
  return (
    layout.axis - (clamp(density, 0, full) / full) * (layout.axis - layout.top)
  )
}

/** Height of a price on the strip. One above `full` is held at its top. */
export function stripY(
  layout: PosteriorLayout,
  price: number,
  full: number,
): number {
  return (
    layout.stripBottom -
    (clamp(price, 0, full) / full) * (layout.stripBottom - layout.stripTop)
  )
}
