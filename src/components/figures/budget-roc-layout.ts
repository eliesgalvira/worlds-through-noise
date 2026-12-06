/**
 * Geometry of the budget figure, kept apart from its drawing so its
 * promises can be tested: the two piles share one axis in units of the
 * noise spread and one height scale, and the ROC plane is a square whose
 * two sides both run from 0 to 1. Nothing is named inside that square: the
 * point, its two lines and what a comparison draws can stand anywhere in
 * it, so their names are read on a row over it.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import {
  rowWithNote,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { RowName } from '@/components/figures/label-layout.ts'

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
  /**
   * Baselines of the two rows over the square, where nothing is drawn: what
   * the learner reads off the plane beside what a comparison draws in it,
   * then the name of the upright axis.
   */
  readonly names: number
  readonly title: number
  /**
   * How far left of the upright axis its numbers end. With the smallest
   * budget the point stands almost on that axis, at whatever height the
   * samples put it.
   */
  readonly numbers: number
}

export const ROC_WIDE: RocLayout = {
  width: 320,
  height: 344,
  left: 44,
  bottom: 302,
  size: 262,
  names: 13,
  title: 27,
  numbers: 7,
}

export const ROC_NARROW: RocLayout = {
  width: 340,
  height: 330,
  left: 56,
  bottom: 288,
  size: 240,
  names: 15.5,
  title: 33.5,
  numbers: 9,
}

/** Radius of the point the learner moves, in pixels of the screen. */
export const POINT_RADIUS = 6
/** Width of the rim around it, in viewBox units. */
export const POINT_RIM = 1.5
/** Font of the two rows over the square, in pixels of the screen. */
export const ROC_ROW_PX = 10

/**
 * The row over the square: what the learner reads off the plane from its
 * left end, and the name of what a comparison draws ending at its right
 * end. Each comes in the wordings given, longest first, and the row takes
 * the first pair that fits side by side.
 */
export function rocNames(
  layout: RocLayout,
  unit: number,
  reading: ReadonlyArray<string>,
  compared: ReadonlyArray<string>,
): { readonly reading: RowName | null; readonly compared: RowName | null } {
  const text = widestLabelMetrics(ROC_ROW_PX, unit)
  const row = rowWithNote(
    reading.map((wording) => [wording]),
    compared,
    4,
    layout.width - 4,
    layout.names,
    2 * text.charWidth,
    text,
  )
  return { reading: row.names[0] ?? null, compared: row.note }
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
