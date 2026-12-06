/**
 * Geometry of the budget figure, kept apart from its drawing so its
 * promises can be tested: the two piles share one axis in units of the
 * noise spread and one height scale, and the ROC plane is a square whose
 * two sides both run from 0 to 1.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

export type PilesLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Top of an unweighted pile, and the axis the piles stand on. */
  readonly top: number
  readonly axis: number
  /**
   * Baselines of the three rows of measures under the axis: the separation
   * of the piles, then the two distances it splits into at the threshold.
   */
  readonly rowOne: number
  readonly rowTwo: number
  readonly rowThree: number
}

/** The axis of the statistic, in units of the noise spread. */
export const STATISTIC_RANGE = { min: -3.4, max: 7.6 } as const
/** A false-alarm budget between half a point and one half. */
export const BUDGET_RANGE = { min: 0.005, max: 0.5 } as const
/** Samples per decision: each brings one unit of energy-to-noise ratio. */
export const SAMPLES_MAX = 16
/** Height of an unweighted unit Gaussian at its peak. */
export const PEAK = 1 / Math.sqrt(2 * Math.PI)

export const BUDGET_PILES_WIDE: PilesLayout = {
  width: 360,
  height: 344,
  left: 10,
  right: 350,
  top: 62,
  axis: 224,
  rowOne: 268,
  rowTwo: 298,
  rowThree: 328,
}

export const BUDGET_PILES_NARROW: PilesLayout = {
  width: 340,
  height: 332,
  left: 8,
  right: 332,
  top: 62,
  axis: 212,
  rowOne: 256,
  rowTwo: 286,
  rowThree: 316,
}

export function statisticX(layout: PilesLayout, value: number): number {
  return (
    layout.left +
    ((value - STATISTIC_RANGE.min) /
      (STATISTIC_RANGE.max - STATISTIC_RANGE.min)) *
      (layout.right - layout.left)
  )
}

export function statisticAt(layout: PilesLayout, x: number): number {
  return (
    STATISTIC_RANGE.min +
    ((x - layout.left) / (layout.right - layout.left)) *
      (STATISTIC_RANGE.max - STATISTIC_RANGE.min)
  )
}

/** Height of a density on the one scale both piles share. */
export function densityY(layout: PilesLayout, density: number): number {
  return layout.axis - clamp(density / PEAK, 0, 1) * (layout.axis - layout.top)
}

export type RocLayout = {
  readonly width: number
  readonly height: number
  /** The square from (0, 0) to (1, 1). */
  readonly left: number
  readonly bottom: number
  readonly size: number
}

export const ROC_WIDE: RocLayout = {
  width: 320,
  height: 344,
  left: 44,
  bottom: 302,
  size: 262,
}

export const ROC_NARROW: RocLayout = {
  width: 340,
  height: 330,
  left: 46,
  bottom: 288,
  size: 262,
}

export function rocX(layout: RocLayout, pfa: number): number {
  return layout.left + clamp(pfa, 0, 1) * layout.size
}

export function rocY(layout: RocLayout, pd: number): number {
  return layout.bottom - clamp(pd, 0, 1) * layout.size
}

/** The false-alarm probability under a point of the ROC plane. */
export function rocBudget(layout: RocLayout, x: number): number {
  return clamp(
    (x - layout.left) / layout.size,
    BUDGET_RANGE.min,
    BUDGET_RANGE.max,
  )
}
