/**
 * Geometry of the two-piles figure, kept apart from its drawing so its
 * promises can be tested: one ferritin scale for the piles, the cutoff and
 * the patients, and one height scale for every number of days, so a pile
 * that narrows also grows and its area stays what it was.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import { clearStretches } from '@/components/figures/label-layout.ts'
import type { Box, LabelMetrics } from '@/components/figures/label-layout.ts'
import { normalPdf } from '@/domain/math/distributions.ts'
import { SCREEN } from '@/domain/math/screening.ts'

export type PilesLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /**
   * Baseline of the names of the two sides of the cutoff, the first of the
   * rows over the piles. Under it come the row of the two shares and the row
   * a side name drops to when it has no room on its own side.
   */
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
  height: 352,
  left: 14,
  right: 546,
  sides: 16,
  top: 76,
  axis: 246,
  rowTogether: 294,
  rowAnemic: 286,
  rowHealthy: 304,
  counts: 338,
  countsSecond: null,
  mark: 4.6,
}

export const PILES_NARROW: PilesLayout = {
  width: 340,
  height: 382,
  left: 10,
  right: 330,
  sides: 15,
  top: 90,
  axis: 262,
  rowTogether: 314,
  rowAnemic: 306,
  rowHealthy: 324,
  counts: 352,
  countsSecond: 370,
  mark: 4.2,
}

/** The most viewBox units one CSS pixel spans where the wide layout is drawn. */
export const WIDE_UNIT = 1.05

/**
 * Baselines of the rows over the piles, which no curve reaches: the names
 * of the two sides, the two shares under them, and the row a side name
 * drops to close to an end of the axis.
 */
export function headRows(
  layout: PilesLayout,
  text: LabelMetrics,
): { readonly names: readonly [number, number]; readonly shares: number } {
  return {
    names: [layout.sides, layout.sides + 2.3 * text.height],
    shares: layout.sides + 1.15 * text.height,
  }
}

/**
 * Baseline of the names of the two piles: over their tops, and never
 * higher than the first line under the rows over the piles.
 */
export function pileNameY(
  layout: PilesLayout,
  peak: number,
  unit: number,
  text: LabelMetrics,
): number {
  return Math.max(
    peak - 7 * unit,
    headRows(layout, text).names[1] + 1.25 * text.height,
  )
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

/**
 * What the strip of patients says before the comparison sorts them: how
 * many they are and what each of their readings is, in the first wording
 * that ends inside the plot.
 */
export function patientsNote(
  layout: PilesLayout,
  patients: number,
  days: number,
  text: LabelMetrics,
): string {
  const count = `${String(patients)} patients`
  const wordings =
    days === 1
      ? [`${count}, one reading each`]
      : [
          `${count}, each the average of ${String(days)} days`,
          `${count}, average of ${String(days)} days`,
        ]
  return (
    wordings.find(
      (wording) =>
        layout.left + wording.length * text.charWidth <= layout.width - 2,
    ) ??
    wordings.at(-1) ??
    count
  )
}

/** Up-and-down offset of a patient in a shared row, in steps. */
export function rowOffset(index: number): number {
  return (index % 3) - 1
}

/**
 * The stretches of the line of the cutoff at `x`, from under the names of
 * its two sides down to the axis. It leaves out every name it would cross,
 * the name of a pile or a share held over it near an end of the axis, so it
 * strikes none of them out, and it runs whole wherever it meets none.
 */
export function cutoffStretches(
  layout: PilesLayout,
  x: number,
  names: ReadonlyArray<Box>,
  unit: number,
): Array<readonly [number, number]> {
  return clearStretches(
    layout.sides + 6,
    layout.axis,
    names
      .filter((box) => x >= box.left - 3 * unit && x <= box.right + 3 * unit)
      .map((box): readonly [number, number] => [
        box.top - unit,
        box.bottom + unit,
      ]),
  )
}
