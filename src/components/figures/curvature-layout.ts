/**
 * Geometry of the log-likelihood figure, kept apart from its drawing so its
 * promises can be tested: one scale of candidates for the hill, the
 * readings, the slope strip and the peaks of the repeated experiments, and
 * one scale of drop for every hill, so a hill that looks flatter is flatter.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

/** Candidates shown on the axis, and where the learner's one may stand. */
export const LEVEL_RANGE = { min: -1.5, max: 3.5 } as const
export const CANDIDATE_RANGE = { min: -1.3, max: 3.3 } as const
export const CANDIDATE_STEP = 0.02
/** The hill is drawn down to this drop. Below it, it leaves the plot. */
export const DROP_MAX = 6
/** The slope that fills half the height of the slope strip. */
export const SLOPE_MAX = 20

export type HillLayout = {
  readonly width: number
  /** Height with the strip under the readings, and without it. */
  readonly height: number
  readonly shortHeight: number
  readonly left: number
  readonly right: number
  /** Baseline of the names above the hill. */
  readonly names: number
  /**
   * Baseline of the drop at the candidate, on a row of its own between the
   * names and the hill, where no curve runs.
   */
  readonly moved: number
  /** Where the hill peaks, and the axis, where it has dropped `DROP_MAX`. */
  readonly top: number
  readonly axis: number
  /** The row of readings under the axis. */
  readonly readings: number
  /** Centre line and half height of the strip under the readings. */
  readonly strip: number
  readonly stripHalf: number
}

export const HILL_WIDE: HillLayout = {
  width: 640,
  height: 392,
  shortHeight: 294,
  left: 44,
  right: 626,
  names: 16,
  moved: 32,
  top: 48,
  axis: 218,
  readings: 270,
  strip: 336,
  stripHalf: 26,
}

export const HILL_NARROW: HillLayout = {
  width: 340,
  height: 444,
  shortHeight: 330,
  left: 34,
  right: 334,
  names: 15,
  moved: 36,
  top: 56,
  axis: 240,
  readings: 304,
  strip: 380,
  stripHalf: 28,
}

export function levelX(layout: HillLayout, level: number): number {
  return (
    layout.left +
    ((level - LEVEL_RANGE.min) / (LEVEL_RANGE.max - LEVEL_RANGE.min)) *
      (layout.right - layout.left)
  )
}

/** The candidate under a point of the plot, on its grid and within range. */
export function candidateAt(layout: HillLayout, x: number): number {
  const value =
    LEVEL_RANGE.min +
    ((x - layout.left) / (layout.right - layout.left)) *
      (LEVEL_RANGE.max - LEVEL_RANGE.min)
  return clamp(
    Math.round(value / CANDIDATE_STEP) * CANDIDATE_STEP,
    CANDIDATE_RANGE.min,
    CANDIDATE_RANGE.max,
  )
}

/** Height of a drop below the peak. A larger drop is held at the axis. */
export function dropY(layout: HillLayout, drop: number): number {
  return (
    layout.top +
    (clamp(drop, 0, DROP_MAX) / DROP_MAX) * (layout.axis - layout.top)
  )
}

/** Height of a slope on its strip, positive upward, clipped at the strip. */
export function slopeY(layout: HillLayout, slope: number): number {
  return (
    layout.strip -
    (clamp(slope, -SLOPE_MAX, SLOPE_MAX) / SLOPE_MAX) * layout.stripHalf
  )
}

/** Up-and-down offset of a peak in its strip, in steps: five rows. */
export function stripRow(index: number): number {
  return (index % 5) - 2
}
