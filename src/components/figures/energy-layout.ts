/**
 * Geometry of the energy figure, kept apart from its drawing so its promises
 * can be tested: both detectors are drawn on one axis of noise widths and
 * one height scale, so their piles can be compared, and the record length
 * runs on one logarithmic axis from 2 samples to a million. Nothing is named
 * inside the plot of the record lengths: its curves, its points and the
 * rule of the record can stand anywhere in it, so their names and readings
 * are on two rows over it.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import {
  cells,
  rowOfNames,
  rowWithNote,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { RowName } from '@/components/figures/label-layout.ts'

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

/** Font of the name of a detector, over its row, in pixels of the screen. */
export const ROW_TITLE_PX = 11

/**
 * The name of a detector over its row. Past the last exact record the piles
 * of the energy detector are drawn with their Gaussian approximation, and
 * the name says so in the first wording that ends inside the plot.
 */
export function rowTitle(
  layout: RowsLayout,
  unit: number,
  name: string,
  approximate: boolean,
): string {
  const text = widestLabelMetrics(ROW_TITLE_PX, unit)
  const wordings = approximate
    ? [
        `${name}, Gaussian approximation`,
        `${name}, approximation`,
        `${name}, approx.`,
      ]
    : [name]
  return (
    wordings.find(
      (wording) =>
        layout.left + cells(wording) * text.charWidth <= layout.width - 2,
    ) ??
    wordings.at(-1) ??
    name
  )
}

/**
 * Where the name of a gap is centred, under its bar: on the middle of the
 * bar, and held inside the plot when the name is longer than the bar.
 */
export function gapNameX(
  layout: RowsLayout,
  unit: number,
  middle: number,
  name: string,
): number {
  const half = ((cells(name) + 1) * widestLabelMetrics(10, unit).charWidth) / 2
  return clamp(middle, 2 + half, Math.max(2 + half, layout.width - 2 - half))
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
  /**
   * Baselines of the two rows over the plot, where nothing is drawn: the
   * name of the upright axis with the name of the floor, then the two
   * points of the record and the curves through them.
   */
  readonly title: number
  readonly names: number
  /**
   * How far left of the upright axis its numbers end. The point of the
   * shortest record stands on that axis, at whatever height it catches.
   */
  readonly numbers: number
}

export const CURVE_WIDE: CurveLayout = {
  width: 300,
  height: 344,
  left: 38,
  right: 288,
  top: 40,
  bottom: 298,
  title: 13,
  names: 27,
  numbers: 9,
}

export const CURVE_NARROW: CurveLayout = {
  width: 340,
  height: 300,
  left: 38,
  right: 328,
  top: 49,
  bottom: 252,
  title: 15.5,
  names: 33.5,
  numbers: 11,
}

/**
 * Baseline of the numbers of the record lengths, under their axis. A
 * detector that tells nothing puts its point just over that axis, so they
 * go lower than under an axis no handle reaches.
 */
export function recordNumbersY(layout: CurveLayout, unit: number): number {
  return layout.bottom + 12 + 9 * unit
}

/** Baseline of the name of that axis, a line under its numbers. */
export function recordAxisTitleY(layout: CurveLayout, unit: number): number {
  return layout.bottom + 14 + 21 * unit
}

/** Radius of the point the learner moves, in pixels of the screen. */
export const RECORD_RADIUS = 6.5
/** Width of the rim around it, in viewBox units. */
export const RECORD_RIM = 1.5
/** Font of the two rows over the plot, in pixels of the screen. */
export const CURVE_ROW_PX = 10

/** What the upright axis measures, and the same in fewer words. */
export const SHARE_AXIS: ReadonlyArray<string> = [
  '↑ share of signals caught',
  '↑ share caught',
]

/**
 * The first row over the plot: the name of the upright axis from its left
 * end, in the first wording that leaves room, and the name of the floor
 * ending at its right end. The dashed line of the floor crosses the whole
 * plot, where the curves and the points can reach every place beside it,
 * so it is named here in its own colour.
 */
export function curveTitleRow(
  layout: CurveLayout,
  unit: number,
  floor: string,
): { readonly axis: RowName | null; readonly floor: RowName | null } {
  const text = widestLabelMetrics(CURVE_ROW_PX, unit)
  const row = rowWithNote(
    SHARE_AXIS.map((wording) => [wording]),
    [floor],
    4,
    layout.width - 4,
    layout.title,
    2 * text.charWidth,
    text,
  )
  return { axis: row.names[0] ?? null, floor: row.note }
}

/**
 * The second row: the points of the record and the curves, each name in
 * the colour of its mark, in the first of the wordings given that fits.
 * Every wording says the same names in the same order.
 */
export function curveNamesRow(
  layout: CurveLayout,
  unit: number,
  wordings: ReadonlyArray<ReadonlyArray<string>>,
): Array<RowName> {
  const text = widestLabelMetrics(CURVE_ROW_PX, unit)
  return rowOfNames(
    wordings,
    4,
    layout.width - 4,
    layout.names,
    2 * text.charWidth,
    text,
  )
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
