/**
 * Geometry of the terrain figure, kept apart from its drawing so its
 * promises can be tested: the plane of filters has one scale on both axes,
 * the unit circle is a circle, and the two gradient arrows are drawn at one
 * common scale, so the ratio of their lengths is the ratio of the gradients.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'

export type Point = { readonly x: number; readonly y: number }

export type TerrainLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  /**
   * Baseline of the row over the plane, where no ring runs: the names of
   * what a comparison draws, each in the colour of its mark.
   */
  readonly keys: number
  readonly top: number
  /** Side of the square window, in viewBox units. */
  readonly size: number
  /**
   * Baseline of the numbers of the horizontal axis, under the window. The
   * longest filter, pointing straight down, puts its mark across the lower
   * side, and on a small plot the mark reaches further than on a large one.
   */
  readonly numbers: number
}

export const TERRAIN_WIDE: TerrainLayout = {
  width: 360,
  height: 378,
  left: 44,
  keys: 15,
  top: 42,
  size: 292,
  numbers: 14,
}

export const TERRAIN_NARROW: TerrainLayout = {
  width: 340,
  height: 363,
  left: 36,
  keys: 14,
  top: 41,
  size: 278,
  numbers: 20,
}

/** Radius of the mark of the filter, in pixels of the screen. */
export const VECTOR_RADIUS = 6.5
/** Width of the rim around it, in viewBox units. */
export const VECTOR_RIM = 1.5

/** Baseline of the title of the horizontal axis, under its numbers. */
export function terrainAxisTitleY(layout: TerrainLayout, unit: number): number {
  return layout.top + layout.size + layout.numbers + 1 + 13 * unit
}

/** The window shows ±REACH on both weights. */
export const REACH = 1.9
/** A free filter is kept this long at most, inside the window. */
export const LENGTH_MAX = 1.85

export function terrainScale(layout: TerrainLayout): number {
  return layout.size / (2 * REACH)
}

export function terrainPoint(layout: TerrainLayout, v: Vector2): Point {
  const scale = terrainScale(layout)
  return {
    x: layout.left + layout.size / 2 + v[0] * scale,
    y: layout.top + layout.size / 2 - v[1] * scale,
  }
}

/** The filter under a point of the window. */
export function terrainVector(layout: TerrainLayout, point: Point): Vector2 {
  const scale = terrainScale(layout)
  return [
    (point.x - layout.left - layout.size / 2) / scale,
    (layout.top + layout.size / 2 - point.y) / scale,
  ]
}

/** A free filter, shortened to the longest the figure allows. */
export function clampLength(v: Vector2): Vector2 {
  const length = Math.hypot(v[0], v[1])
  if (length <= LENGTH_MAX) {
    return v
  }
  return [(v[0] / length) * LENGTH_MAX, (v[1] / length) * LENGTH_MAX]
}

/** Direction of a vector in whole degrees, folded into [0, 360). */
export function directionDegrees(v: Vector2): number {
  const degrees = Math.round((Math.atan2(v[1], v[0]) * 180) / Math.PI)
  return ((degrees % 360) + 360) % 360
}

export function unitAt(degrees: number): Vector2 {
  const angle = (degrees * Math.PI) / 180
  return [Math.cos(angle), Math.sin(angle)]
}

/**
 * The share of their true length the two gradient arrows are drawn at, the
 * same for both: the largest that keeps the longer one, 2λ_max long and
 * starting on the unit circle, inside the window.
 */
export function gradientScale(largestEigenvalue: number): number {
  const room = REACH - 1 - 0.06
  return clamp(room / (2 * Math.max(largestEigenvalue, 1e-9)), 0.02, 0.2)
}

/** The curve panel beside the plane, or under it on a small plot. */
export type CurveLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

export const CURVE_WIDE: CurveLayout = {
  width: 330,
  height: 378,
  left: 40,
  right: 310,
  top: 34,
  bottom: 330,
}

export const CURVE_NARROW: CurveLayout = {
  width: 340,
  height: 228,
  left: 36,
  right: 318,
  top: 28,
  bottom: 180,
}

/** Baseline of the title of the horizontal axis of the curve panel. */
export function curveAxisTitleY(layout: CurveLayout, unit: number): number {
  return layout.bottom + 14 + 21 * unit
}

/** Where a value falls on an axis that runs from 0 to `full`. */
export function curveX(
  layout: CurveLayout,
  value: number,
  full: number,
): number {
  return layout.left + clamp(value / full, 0, 1) * (layout.right - layout.left)
}

export function curveY(
  layout: CurveLayout,
  value: number,
  full: number,
): number {
  return (
    layout.bottom - clamp(value / full, 0, 1) * (layout.bottom - layout.top)
  )
}
