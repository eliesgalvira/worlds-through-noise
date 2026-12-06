/**
 * Geometry of the complex-plane figure, kept apart from its drawing so its
 * promises can be tested: one scale on the real and the imaginary axis, so
 * that turning a draw keeps its length, and a histogram of the real part
 * that sits straight under the plane, on the same horizontal scale.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import type { Complex } from '@/domain/math/complex-cloud.ts'

export type Point = { readonly x: number; readonly y: number }

export type ComplexLayout = {
  readonly width: number
  /** Height with the histogram strip, and with the plane alone. */
  readonly height: number
  readonly heightPlane: number
  readonly left: number
  readonly top: number
  /** Side of the square plane. */
  readonly size: number
  /** The histogram strip under the plane. */
  readonly stripTop: number
  readonly stripBottom: number
}

/** The plane shows ±REACH on both parts. */
export const REACH = 2.6
/** Radius of the ring the rotation handle rides on. */
export const HANDLE_RADIUS = 2.25
/**
 * In the last step the point stays this close to the origin, so that the
 * arrows of its slope, which grow with the distance, stay inside the plane.
 */
export const POINT_REACH = 1.5

export const COMPLEX_WIDE: ComplexLayout = {
  width: 340,
  height: 416,
  heightPlane: 354,
  left: 34,
  top: 20,
  size: 296,
  stripTop: 328,
  stripBottom: 388,
}

export const COMPLEX_NARROW: ComplexLayout = {
  width: 340,
  height: 400,
  heightPlane: 350,
  left: 34,
  top: 20,
  size: 284,
  stripTop: 322,
  stripBottom: 372,
}

/**
 * Baseline of the title of the strip, between the plane and the strip. The
 * draws reach the lower side of the plane, so on a small plot the title
 * needs a whole line under it.
 */
export function stripTitleY(layout: ComplexLayout): number {
  return layout.stripTop - 3
}

export function planeScale(layout: ComplexLayout): number {
  return layout.size / (2 * REACH)
}

export function planePoint(layout: ComplexLayout, z: Complex): Point {
  const scale = planeScale(layout)
  return {
    x: layout.left + layout.size / 2 + z.re * scale,
    y: layout.top + layout.size / 2 - z.im * scale,
  }
}

export function planeNumber(layout: ComplexLayout, point: Point): Complex {
  const scale = planeScale(layout)
  return {
    re: (point.x - layout.left - layout.size / 2) / scale,
    im: (layout.top + layout.size / 2 - point.y) / scale,
  }
}

/** A point kept within POINT_REACH of the origin. */
export function clampPoint(z: Complex): Complex {
  const length = Math.hypot(z.re, z.im)
  if (length <= POINT_REACH) {
    return z
  }
  return {
    re: (z.re / length) * POINT_REACH,
    im: (z.im / length) * POINT_REACH,
  }
}

/** The angle, in whole degrees from 0 to 359, a point of the plane sits at. */
export function angleAt(layout: ComplexLayout, point: Point): number {
  const z = planeNumber(layout, point)
  const degrees = Math.round((Math.atan2(z.im, z.re) * 180) / Math.PI)
  return ((degrees % 360) + 360) % 360
}

/** Histogram of the real part: bins of equal width across the plane. */
export const BINS = 26
export const BIN_WIDTH = (2 * REACH) / BINS
/** Density at the top of the strip. Taller bars are cut there. */
export const DENSITY_TOP = 1.25

export function realHistogram(draws: ReadonlyArray<Complex>): Array<number> {
  const counts = Array.from({ length: BINS }, () => 0)
  for (const z of draws) {
    const bin = clamp(Math.floor((z.re + REACH) / BIN_WIDTH), 0, BINS - 1)
    if (Math.abs(z.re) <= REACH) {
      counts[bin] = (counts[bin] ?? 0) + 1
    }
  }
  return counts.map((count) => count / (Math.max(draws.length, 1) * BIN_WIDTH))
}

/** Height of a density in the strip, cut at its top. */
export function stripY(layout: ComplexLayout, density: number): number {
  const share = clamp(density / DENSITY_TOP, 0, 1)
  return layout.stripBottom - share * (layout.stripBottom - layout.stripTop)
}

/** The panel of a quantity against an angle from 0 to 360 degrees. */
export type TurnLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

export const TURN_WIDE: TurnLayout = {
  width: 330,
  height: 416,
  left: 40,
  right: 312,
  top: 40,
  bottom: 366,
}

export const TURN_NARROW: TurnLayout = {
  width: 340,
  height: 240,
  left: 36,
  right: 320,
  top: 34,
  bottom: 192,
}

/** Baseline of the title of the horizontal axis, under its numbers. */
export function turnAxisTitleY(layout: TurnLayout, unit: number): number {
  return layout.bottom + 14 + 21 * unit
}

export function turnX(layout: TurnLayout, degrees: number): number {
  return (
    layout.left + (clamp(degrees, 0, 360) / 360) * (layout.right - layout.left)
  )
}

/** The whole degree under a point of the panel. */
export function turnDegrees(layout: TurnLayout, x: number): number {
  return clamp(
    Math.round(((x - layout.left) / (layout.right - layout.left)) * 360),
    0,
    360,
  )
}

/** Height of a value on an axis from `low` to `high`, clamped to it. */
export function turnY(
  layout: TurnLayout,
  value: number,
  low: number,
  high: number,
): number {
  const share = (clamp(value, low, high) - low) / (high - low)
  return layout.bottom - share * (layout.bottom - layout.top)
}
