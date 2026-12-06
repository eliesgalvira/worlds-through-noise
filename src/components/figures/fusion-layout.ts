/**
 * Geometry of the sensor figure, kept apart from its drawing so its
 * promises can be tested: one humidity scale for readings, estimate, prior
 * and repetitions, and one length per unit of pull for every arrow, so the
 * arrows add up, tip to tail, to the arrow of the net pull.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

export const HUMIDITY_RANGE = { min: 30, max: 70 } as const
/** Where the learner's estimate may stand. */
export const ESTIMATE_RANGE = { min: 40, max: 66 } as const
export const ESTIMATE_STEP = 0.1
/** Units of humidity an arrow covers per unit of pull. */
export const PULL_SCALE = 5

export type FusionLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the estimate, above everything. */
  readonly names: number
  /** One row per sensor, then the row of the prior. */
  readonly rows: readonly [number, number, number]
  readonly priorRow: number
  /** The row of the net pull. */
  readonly net: number
  readonly axis: number
  /** The three strips of the step that repeats the measurement. */
  readonly strips: readonly [number, number, number]
}

export const FUSION_WIDE: FusionLayout = {
  width: 640,
  height: 336,
  left: 30,
  right: 626,
  names: 16,
  rows: [62, 108, 154],
  priorRow: 200,
  net: 242,
  axis: 272,
  strips: [84, 152, 220],
}

export const FUSION_NARROW: FusionLayout = {
  width: 340,
  height: 384,
  left: 14,
  right: 334,
  names: 15,
  rows: [64, 116, 168],
  priorRow: 220,
  net: 270,
  axis: 304,
  strips: [94, 170, 246],
}

export function humidityX(layout: FusionLayout, value: number): number {
  return (
    layout.left +
    ((value - HUMIDITY_RANGE.min) / (HUMIDITY_RANGE.max - HUMIDITY_RANGE.min)) *
      (layout.right - layout.left)
  )
}

/** The estimate under a point of the plot, on its grid and within range. */
export function estimateAt(layout: FusionLayout, x: number): number {
  const value =
    HUMIDITY_RANGE.min +
    ((x - layout.left) / (layout.right - layout.left)) *
      (HUMIDITY_RANGE.max - HUMIDITY_RANGE.min)
  return clamp(
    Math.round(value / ESTIMATE_STEP) * ESTIMATE_STEP,
    ESTIMATE_RANGE.min,
    ESTIMATE_RANGE.max,
  )
}

export type PullArrow = {
  /** Where the arrow ends, in viewBox units. */
  readonly tip: number
  /** Whether it was cut at the edge of the plot. */
  readonly cut: boolean
}

/**
 * The arrow of a pull, from the estimate: its length is the pull times
 * `PULL_SCALE` on the humidity scale, cut at the edge of the plot when it
 * would leave it.
 */
export function pullArrow(
  layout: FusionLayout,
  estimate: number,
  pull: number,
): PullArrow {
  const end = estimate + pull * PULL_SCALE
  const held = clamp(end, HUMIDITY_RANGE.min, HUMIDITY_RANGE.max)
  return { tip: humidityX(layout, held), cut: held !== end }
}

/** Up-and-down offset of a repetition in its strip, in steps: seven rows. */
export function stripRow(index: number): number {
  return (index % 7) - 3
}
