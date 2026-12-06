/**
 * Geometry of the energy figure, kept apart from its drawing so its promises
 * can be tested: both detectors are drawn on one axis of noise widths and
 * one height scale, so their piles can be compared, and the record length
 * runs on one logarithmic axis from 2 samples to a million.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

export type RowsLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** The axis the piles of each detector stand on. */
  readonly energyAxis: number
  readonly receiverAxis: number
  /** Baseline of the name of each detector. */
  readonly energyTitle: number
  readonly receiverTitle: number
  /** ViewBox units per unit of density, the same in both rows. */
  readonly rise: number
}

/** The statistic of a detector, in widths of its noise pile. */
export const WIDTHS_RANGE = { min: -3.5, max: 9.5 } as const
/** The tallest pile drawn: two samples squared and added, an exponential. */
export const DENSITY_FULL = 1.05
/** The false-alarm budget can be set between these two. */
export const ALPHA_RANGE = { min: 0.01, max: 0.5 } as const

export const ROWS_WIDE: RowsLayout = {
  width: 400,
  height: 344,
  left: 12,
  right: 388,
  energyAxis: 158,
  receiverAxis: 290,
  energyTitle: 15,
  receiverTitle: 222,
  rise: 104,
}

export const ROWS_NARROW: RowsLayout = {
  width: 340,
  height: 350,
  left: 10,
  right: 330,
  energyAxis: 158,
  receiverAxis: 295,
  energyTitle: 15,
  receiverTitle: 227,
  rise: 104,
}

/** Where the gap of a row is measured, under its axis. */
export function gapBarY(axis: number): number {
  return axis + 31
}

/** Baseline of the number of the gap, under its bar. */
export function gapNameY(axis: number, unit: number): number {
  return gapBarY(axis) + 5 + 9 * unit
}

export function widthsX(layout: RowsLayout, z: number): number {
  return (
    layout.left +
    ((z - WIDTHS_RANGE.min) / (WIDTHS_RANGE.max - WIDTHS_RANGE.min)) *
      (layout.right - layout.left)
  )
}

export function widthsAt(layout: RowsLayout, x: number): number {
  return (
    WIDTHS_RANGE.min +
    ((x - layout.left) / (layout.right - layout.left)) *
      (WIDTHS_RANGE.max - WIDTHS_RANGE.min)
  )
}

/** How far above its axis a density is drawn. */
export function densityRise(layout: RowsLayout, density: number): number {
  return clamp(density, 0, DENSITY_FULL) * layout.rise
}

export type CurveLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

export const CURVE_WIDE: CurveLayout = {
  width: 300,
  height: 344,
  left: 38,
  right: 288,
  top: 34,
  bottom: 292,
}

export const CURVE_NARROW: CurveLayout = {
  width: 340,
  height: 300,
  left: 38,
  right: 328,
  top: 32,
  bottom: 250,
}

/** The shortest and the longest record. */
export const SAMPLES_RANGE = { min: 2, max: 1_000_000 } as const

const LOG_MIN = Math.log10(SAMPLES_RANGE.min)
const LOG_MAX = Math.log10(SAMPLES_RANGE.max)

export function samplesX(layout: CurveLayout, samples: number): number {
  const share =
    (Math.log10(clamp(samples, SAMPLES_RANGE.min, SAMPLES_RANGE.max)) -
      LOG_MIN) /
    (LOG_MAX - LOG_MIN)
  return layout.left + share * (layout.right - layout.left)
}

/** The record length under a point of the axis, not yet a whole number. */
export function samplesAt(layout: CurveLayout, x: number): number {
  const share = clamp((x - layout.left) / (layout.right - layout.left), 0, 1)
  return 10 ** (LOG_MIN + share * (LOG_MAX - LOG_MIN))
}

export function probabilityY(layout: CurveLayout, p: number): number {
  return layout.bottom - clamp(p, 0, 1) * (layout.bottom - layout.top)
}

/**
 * The record lengths the figure steps through: every half power of two,
 * so four times a power of two is again one of them, and a million last.
 */
export const RUNGS: ReadonlyArray<number> = [
  ...Array.from({ length: 38 }, (_, index) =>
    Math.round(2 ** ((index + 2) / 2)),
  ),
  SAMPLES_RANGE.max,
]

/** Index of the rung nearest to a record length, on the logarithmic axis. */
export function nearestRung(samples: number): number {
  let best = 0
  let bestGap = Number.POSITIVE_INFINITY
  RUNGS.forEach((rung, index) => {
    const gap = Math.abs(Math.log(rung) - Math.log(Math.max(samples, 1)))
    if (gap < bestGap) {
      best = index
      bestGap = gap
    }
  })
  return best
}
