/**
 * Geometry of the predictor figure, kept apart from its drawing so its
 * promises can be tested. The z plane has one length per unit in both
 * directions, so a zero drawn on the circle is a zero of modulus one, and
 * the two rows of signal share one amplitude scale, so an error drawn flat
 * is an error that vanished.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

/** Samples of the record that the two rows show. */
export const SHOWN = 80
/** Amplitude at the edge of a row. A larger sample is held there. */
export const AMPLITUDE_MAX = 4.5
/** The zeros of the first step may stand between these frequencies. */
export const NOTCH_RANGE = { min: 0.01, max: 0.49 } as const
export const NOTCH_STEP = 0.002

export type TimeLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Centre lines of the signal row and of the error row, and their half height. */
  readonly rowSignal: number
  readonly rowError: number
  readonly half: number
  /** Baseline of the name of the lower region, and the region itself. */
  readonly lowerName: number
  readonly lowerTop: number
  readonly lowerBottom: number
}

export const TIME_WIDE: TimeLayout = {
  width: 400,
  height: 340,
  left: 34,
  right: 392,
  rowSignal: 58,
  rowError: 134,
  half: 30,
  lowerName: 194,
  lowerTop: 206,
  lowerBottom: 298,
}

export const TIME_NARROW: TimeLayout = {
  width: 340,
  height: 322,
  left: 32,
  right: 334,
  rowSignal: 54,
  rowError: 124,
  half: 26,
  lowerName: 180,
  lowerTop: 192,
  lowerBottom: 280,
}

export function sampleX(layout: TimeLayout, n: number): number {
  return layout.left + (n / (SHOWN - 1)) * (layout.right - layout.left)
}

/** Height of a sample in a row centred on `row`. */
export function amplitudeY(
  layout: TimeLayout,
  row: number,
  value: number,
): number {
  return (
    row -
    (clamp(value, -AMPLITUDE_MAX, AMPLITUDE_MAX) / AMPLITUDE_MAX) * layout.half
  )
}

/** Height of a power in the lower region. One above `full` is held at its top. */
export function powerY(
  layout: TimeLayout,
  power: number,
  full: number,
): number {
  return (
    layout.lowerBottom -
    (clamp(power, 0, full) / full) * (layout.lowerBottom - layout.lowerTop)
  )
}

/** Where a value between `min` and `max` falls across the lower region. */
export function lowerX(
  layout: TimeLayout,
  value: number,
  min: number,
  max: number,
): number {
  return (
    layout.left + ((value - min) / (max - min)) * (layout.right - layout.left)
  )
}

export type PlaneLayout = {
  readonly width: number
  readonly height: number
  /** The origin of the z plane and the radius of its unit circle. */
  readonly cx: number
  readonly cy: number
  readonly radius: number
  /** Baselines of the caption on top and of the one at the bottom. */
  readonly names: number
  readonly foot: number
}

export const PLANE_WIDE: PlaneLayout = {
  width: 300,
  height: 340,
  cx: 150,
  cy: 174,
  radius: 104,
  names: 16,
  foot: 330,
}

export const PLANE_NARROW: PlaneLayout = {
  width: 340,
  height: 300,
  cx: 170,
  cy: 154,
  radius: 100,
  names: 15,
  foot: 290,
}

/** A point of the z plane: the same scale in both directions. */
export function planePoint(
  layout: PlaneLayout,
  z: { readonly re: number; readonly im: number },
): { readonly x: number; readonly y: number } {
  return {
    x: layout.cx + z.re * layout.radius,
    y: layout.cy - z.im * layout.radius,
  }
}

/**
 * The frequency of the point of the upper half circle nearest to a point of
 * the plot, on its grid and within its range.
 */
export function notchAt(layout: PlaneLayout, x: number, y: number): number {
  const angle = Math.atan2(Math.abs(layout.cy - y), x - layout.cx)
  return clamp(
    Math.round(angle / (2 * Math.PI) / NOTCH_STEP) * NOTCH_STEP,
    NOTCH_RANGE.min,
    NOTCH_RANGE.max,
  )
}
