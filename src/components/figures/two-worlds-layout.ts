/**
 * Geometry of the two-piles figure, kept apart from its drawing so its
 * promises can be tested: one ferritin scale for the piles, the cutoff and
 * the patients, and one height scale for every number of days, so a pile
 * that narrows also grows and its area stays what it was.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import { normalPdf } from '@/domain/math/distributions.ts'
import { SCREEN } from '@/domain/math/screening.ts'

export type PilesLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the names of the two sides of the cutoff. */
  readonly sides: number
  /** Top of the tallest pile, and the axis the piles stand on. */
  readonly top: number
  readonly axis: number
  /** The strip of patients: one row before comparing, two after. */
  readonly rowTogether: number
  readonly rowAnemic: number
  readonly rowHealthy: number
  /**
   * Baseline of the line that counts the patients, and of a second line
   * when the two counts do not fit side by side.
   */
  readonly counts: number
  readonly countsSecond: number | null
  /** Half the width of a patient mark. */
  readonly mark: number
}

/** Ferritin values at the two ends of the axis. */
export const PILES_RANGE = { min: 14, max: 86 } as const
/** The cutoff can stand anywhere between these two. */
export const CUTOFF_RANGE = { min: 22, max: 78 } as const
/** The most days a decision may average. */
export const DAYS_MAX = 9

export const PILES_WIDE: PilesLayout = {
  width: 560,
  height: 332,
  left: 14,
  right: 546,
  sides: 16,
  top: 56,
  axis: 226,
  rowTogether: 274,
  rowAnemic: 266,
  rowHealthy: 284,
  counts: 318,
  countsSecond: null,
  mark: 4.6,
}

export const PILES_NARROW: PilesLayout = {
  width: 340,
  height: 352,
  left: 10,
  right: 330,
  sides: 15,
  top: 60,
  axis: 232,
  rowTogether: 284,
  rowAnemic: 276,
  rowHealthy: 294,
  counts: 322,
  countsSecond: 340,
  mark: 4.2,
}

export function pilesX(layout: PilesLayout, value: number): number {
  return (
    layout.left +
    ((value - PILES_RANGE.min) / (PILES_RANGE.max - PILES_RANGE.min)) *
      (layout.right - layout.left)
  )
}

/** The cutoff under a point of the plot, on half units and within its range. */
export function pilesCutoff(layout: PilesLayout, x: number): number {
  const value =
    PILES_RANGE.min +
    ((x - layout.left) / (layout.right - layout.left)) *
      (PILES_RANGE.max - PILES_RANGE.min)
  return clamp(Math.round(value * 2) / 2, CUTOFF_RANGE.min, CUTOFF_RANGE.max)
}

/** Density at the top of the frame: the peak of the narrowest pile. */
export const DENSITY_FULL = normalPdf(0, 0, SCREEN.sigma / Math.sqrt(DAYS_MAX))

/** Height of a density, on the one scale every number of days shares. */
export function pilesY(layout: PilesLayout, density: number): number {
  return (
    layout.axis -
    clamp(density / DENSITY_FULL, 0, 1) * (layout.axis - layout.top)
  )
}

/** Up-and-down offset of a patient in a shared row, in steps. */
export function rowOffset(index: number): number {
  return (index % 3) - 1
}
