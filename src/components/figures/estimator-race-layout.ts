/**
 * Geometry of the variance figure, kept apart from its drawing so its
 * promises can be tested. In the first plot one reading scale serves the
 * rows of distances, the centre the learner moves and the abscissa of the
 * strip under them, so the sum is drawn exactly under the centre it belongs
 * to. In the second, one estimate scale and one count scale serve every
 * divisor, and the two bands of the error strip add up to its curve.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

/** Readings shown on the axis, and where the centre may stand. */
export const READING_RANGE = { min: 2.8, max: 6.4 } as const
export const CENTRE_RANGE = { min: 3.1, max: 6 } as const
export const CENTRE_STEP = 0.01
/** The strip shows sums up to this. A larger one is off the strip. */
export const SUM_MAX = 16

export type DistancesLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the true level, above the rows. */
  readonly names: number
  /** Baseline of the name of the centre, on a row of its own under it. */
  readonly centreName: number
  /** Top of the first row, and the height each row takes. */
  readonly rowsTop: number
  readonly pitch: number
  /** The reading axis, where the handle of the centre rests. */
  readonly axis: number
  /**
   * The strip. Its first row, from `stripTop` to `sumTop`, is kept for the
   * name of the sum of the centre, and the scale of the sums runs under it.
   */
  readonly stripTop: number
  readonly sumTop: number
  readonly stripBottom: number
}

export const DISTANCES_WIDE: DistancesLayout = {
  width: 640,
  height: 378,
  left: 40,
  right: 626,
  names: 16,
  centreName: 32,
  rowsTop: 44,
  pitch: 18,
  axis: 160,
  stripTop: 218,
  sumTop: 234,
  stripBottom: 348,
}

export const DISTANCES_NARROW: DistancesLayout = {
  width: 340,
  height: 418,
  left: 28,
  right: 334,
  names: 15,
  centreName: 35,
  rowsTop: 48,
  pitch: 17,
  axis: 158,
  stripTop: 224,
  sumTop: 244,
  stripBottom: 388,
}

export function readingX(layout: DistancesLayout, value: number): number {
  return (
    layout.left +
    ((value - READING_RANGE.min) / (READING_RANGE.max - READING_RANGE.min)) *
      (layout.right - layout.left)
  )
}

/** The centre under a point of the plot, on its grid and within its range. */
export function centreAt(layout: DistancesLayout, x: number): number {
  const value =
    READING_RANGE.min +
    ((x - layout.left) / (layout.right - layout.left)) *
      (READING_RANGE.max - READING_RANGE.min)
  return clamp(
    Math.round(value / CENTRE_STEP) * CENTRE_STEP,
    CENTRE_RANGE.min,
    CENTRE_RANGE.max,
  )
}

/** The middle of row n of the distances. */
export function rowY(layout: DistancesLayout, row: number): number {
  return layout.rowsTop + layout.pitch * (row + 0.5)
}

/** Height of a sum on the strip. A sum beyond its scale is held at the top. */
export function sumY(layout: DistancesLayout, sum: number): number {
  return (
    layout.stripBottom -
    (clamp(sum, 0, SUM_MAX) / SUM_MAX) * (layout.stripBottom - layout.sumTop)
  )
}

/**
 * Baseline of the name of the sum, on the row the strip keeps over its
 * scale. No sum is drawn that high, so the curve never runs through it.
 */
export function sumNameRow(layout: DistancesLayout, unit: number): number {
  return layout.stripTop + 11 * unit
}

/**
 * Baseline of a name that stands under a mark of the curve, on the side
 * where the curve climbs away from it.
 */
export function underCurve(markY: number, unit: number): number {
  return markY + 16 * unit
}

/** The estimates shown, and the tallest bar the pile region holds. */
export const ESTIMATE_MAX = 3.5
export const PILE_BINS = 70
export const COUNT_MAX = 180
/** The divisors the learner may try around N, and the error axis. */
export const DIVISOR_SPAN = { below: 2, above: 4 } as const
export const DIVISOR_STEP = 0.1
export const ERROR_MAX = 0.75

export type EstimatesLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the true variance, at the head of its line. */
  readonly truthName: number
  /**
   * The rows of the two brackets over the piles, each named beside it. One
   * pile alone takes the lower row.
   */
  readonly bracketA: number
  readonly bracketB: number
  /** Top of the tallest bar, and the estimate axis the piles stand on. */
  readonly pileTop: number
  readonly base: number
  /** Rows of the two dot strips of the step that repeats the experiment. */
  readonly dotsA: number
  readonly dotsB: number
  /** Baseline of the title of the error strip, of its two names, and the strip. */
  readonly errorTitle: number
  readonly errorNames: readonly [number, number]
  readonly errorTop: number
  readonly errorBottom: number
}

export const ESTIMATES_WIDE: EstimatesLayout = {
  width: 640,
  height: 426,
  left: 40,
  right: 626,
  truthName: 13,
  bracketA: 28,
  bracketB: 46,
  pileTop: 58,
  base: 184,
  dotsA: 102,
  dotsB: 148,
  errorTitle: 240,
  errorNames: [258, 274],
  errorTop: 286,
  errorBottom: 386,
}

export const ESTIMATES_NARROW: EstimatesLayout = {
  width: 340,
  height: 484,
  left: 38,
  right: 334,
  truthName: 14,
  bracketA: 32,
  bracketB: 54,
  pileTop: 66,
  base: 202,
  dotsA: 112,
  dotsB: 162,
  errorTitle: 264,
  errorNames: [284, 302],
  errorTop: 314,
  errorBottom: 434,
}

export function estimateX(layout: EstimatesLayout, value: number): number {
  return (
    layout.left +
    (clamp(value, 0, ESTIMATE_MAX) / ESTIMATE_MAX) *
      (layout.right - layout.left)
  )
}

/** Height of a bar that counts `count` experiments, clipped at the top. */
export function barHeight(layout: EstimatesLayout, count: number): number {
  return (
    (clamp(count, 0, COUNT_MAX) / COUNT_MAX) * (layout.base - layout.pileTop)
  )
}

/** The divisors at the two ends of the error strip for N readings. */
export function divisorRange(count: number): {
  readonly min: number
  readonly max: number
} {
  return {
    min: Math.max(1, count - DIVISOR_SPAN.below),
    max: count + DIVISOR_SPAN.above,
  }
}

export function divisorX(
  layout: EstimatesLayout,
  count: number,
  divisor: number,
): number {
  const { min, max } = divisorRange(count)
  return (
    layout.left + ((divisor - min) / (max - min)) * (layout.right - layout.left)
  )
}

/** The divisor under a point of the plot, on its grid and within its range. */
export function divisorAt(
  layout: EstimatesLayout,
  count: number,
  x: number,
): number {
  const { min, max } = divisorRange(count)
  const value =
    min + ((x - layout.left) / (layout.right - layout.left)) * (max - min)
  return clamp(Math.round(value / DIVISOR_STEP) * DIVISOR_STEP, min, max)
}

/** Height of an error on the strip. One beyond the strip is held at its top. */
export function errorY(layout: EstimatesLayout, error: number): number {
  return (
    layout.errorBottom -
    (clamp(error, 0, ERROR_MAX) / ERROR_MAX) *
      (layout.errorBottom - layout.errorTop)
  )
}
