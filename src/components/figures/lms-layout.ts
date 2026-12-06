/**
 * Geometry of the LMS figure, kept apart from its drawing so its promises
 * can be tested: one gain scale for the parabola, the ball and the places
 * the kicks would send it, and the same gain scale, turned upright, for the
 * walk beside it, so a gain drawn on the bottom of the parabola is drawn on
 * the line of the best gain in the walk.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import {
  descent,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'

/** Gains shown, and where the ball may be held. */
export const GAIN_RANGE = { min: -0.3, max: 2.3 } as const
export const HELD_RANGE = { min: 0, max: 2 } as const
export const HELD_STEP = 0.01
/** Error powers at the bottom and at the top of the parabola panel. */
export const POWER_RANGE = { min: 0.6, max: 2.8 } as const
/** Samples of the record that the first step lays out one by one. */
export const KICKS_SHOWN = 60

export type ParabolaLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the panel. */
  readonly names: number
  readonly top: number
  /** The gain axis, where the error power is `POWER_RANGE.min`. */
  readonly axis: number
  /** Centre line of the strip of kicks under the axis. */
  readonly kicks: number
}

export const PARABOLA_WIDE: ParabolaLayout = {
  width: 300,
  height: 340,
  left: 34,
  right: 292,
  names: 16,
  top: 30,
  axis: 226,
  kicks: 288,
}

export const PARABOLA_NARROW: ParabolaLayout = {
  width: 340,
  height: 316,
  left: 34,
  right: 332,
  names: 15,
  top: 28,
  axis: 184,
  kicks: 258,
}

export function gainX(layout: ParabolaLayout, gain: number): number {
  return (
    layout.left +
    ((clamp(gain, GAIN_RANGE.min, GAIN_RANGE.max) - GAIN_RANGE.min) /
      (GAIN_RANGE.max - GAIN_RANGE.min)) *
      (layout.right - layout.left)
  )
}

/** The gain under a point of the plot, on its grid and where it may be held. */
export function gainAt(layout: ParabolaLayout, x: number): number {
  const value =
    GAIN_RANGE.min +
    ((x - layout.left) / (layout.right - layout.left)) *
      (GAIN_RANGE.max - GAIN_RANGE.min)
  return clamp(
    Math.round(value / HELD_STEP) * HELD_STEP,
    HELD_RANGE.min,
    HELD_RANGE.max,
  )
}

/** Height of an error power. One outside the panel is held at its edge. */
export function powerY(layout: ParabolaLayout, power: number): number {
  return (
    layout.axis -
    ((clamp(power, POWER_RANGE.min, POWER_RANGE.max) - POWER_RANGE.min) /
      (POWER_RANGE.max - POWER_RANGE.min)) *
      (layout.axis - layout.top)
  )
}

/** Height of a value between `low` and `high` over the same panel. */
export function spanY(
  layout: ParabolaLayout,
  value: number,
  low: number,
  high: number,
): number {
  return (
    layout.axis -
    ((clamp(value, low, high) - low) / (high - low)) *
      (layout.axis - layout.top)
  )
}

/** Up-and-down offset of a kick in its strip, in steps: six rows. */
export function kickRow(index: number): number {
  return (index % 6) - 2.5
}

export type WalkLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the panel. */
  readonly names: number
  /**
   * Baseline of what a comparison says about the walk, on a row of its own
   * over the plot: a wide step fills the whole plot with its trace.
   */
  readonly notes: number
  readonly top: number
  readonly bottom: number
}

export const WALK_WIDE: WalkLayout = {
  width: 400,
  height: 356,
  left: 36,
  right: 392,
  names: 16,
  notes: 32,
  top: 46,
  bottom: 312,
}

export const WALK_NARROW: WalkLayout = {
  width: 340,
  height: 286,
  left: 34,
  right: 332,
  names: 15,
  notes: 34,
  top: 48,
  bottom: 242,
}

/** x of sample n of a run of `count` samples. */
export function sampleX(layout: WalkLayout, n: number, count: number): number {
  return layout.left + (n / count) * (layout.right - layout.left)
}

/** Height of a gain in the walk: the gain scale of the parabola, upright. */
export function walkY(layout: WalkLayout, gain: number): number {
  return (
    layout.bottom -
    ((clamp(gain, GAIN_RANGE.min, GAIN_RANGE.max) - GAIN_RANGE.min) /
      (GAIN_RANGE.max - GAIN_RANGE.min)) *
      (layout.bottom - layout.top)
  )
}

/** Reach of the rows of signals and of the row of their products. */
export const SIGNAL_FULL = 3.5
export const PRODUCT_FULL = 4

/**
 * Row `row` of `rows` equal rows of the panel: the baseline of its name,
 * its centre line and half its height. `nameRoom` is kept for the name.
 */
export function signalRow(
  layout: WalkLayout,
  row: number,
  rows: number,
  nameRoom: number,
): { readonly name: number; readonly centre: number; readonly half: number } {
  const height = (layout.bottom - layout.top) / rows
  const rowTop = layout.top + row * height
  const half = (height - nameRoom - 4) / 2
  return {
    name: rowTop + 0.8 * nameRoom,
    centre: rowTop + nameRoom + half,
    half,
  }
}

/**
 * The step sizes of the slider: about evenly spaced on a logarithmic scale,
 * each a number a hand would write. The two a prediction asks about are
 * among them, and so are the steps on either side of 2/3.
 */
export const STEP_SIZES: ReadonlyArray<number> = [
  0.005, 0.006, 0.008, 0.01, 0.012, 0.015, 0.02, 0.025, 0.03, 0.04, 0.05, 0.06,
  0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.65, 0.7, 0.8, 1,
]

/** The largest distance from the best gain the last step can draw. */
export const MISS_MAX = 0.6

/** The axis of the panel of distances: lower than the gain axis it replaces. */
export function missBase(layout: ParabolaLayout): number {
  return layout.kicks + 12
}

/** x of a step size, on a logarithmic scale that holds every one of them. */
export function stepX(layout: ParabolaLayout, mu: number): number {
  const first = STEP_SIZES[0] ?? 1
  const last = STEP_SIZES[STEP_SIZES.length - 1] ?? 1
  const share =
    Math.log(clamp(mu, first, last) / first) / Math.log(last / first)
  return layout.left + 10 + share * (layout.right - layout.left - 20)
}

/** Height of a distance. One beyond `MISS_MAX` is held at the top edge. */
export function missY(layout: ParabolaLayout, miss: number): number {
  const base = missBase(layout)
  return base - (clamp(miss, 0, MISS_MAX) / MISS_MAX) * (base - layout.top)
}

/**
 * The stretch of the panel that lies inside the parabola at a height of the
 * plot, or null at a height under its bottom.
 */
export function bowlInterior(
  layout: ParabolaLayout,
  y: number,
): { readonly left: number; readonly right: number } | null {
  const power =
    POWER_RANGE.min +
    ((layout.axis - y) / (layout.axis - layout.top)) *
      (POWER_RANGE.max - POWER_RANGE.min)
  if (power <= 1) {
    return null
  }
  const reach = Math.sqrt(power - 1)
  return { left: gainX(layout, 1 - reach), right: gainX(layout, 1 + reach) }
}

/** The lowest height at which the inside of the parabola is `width` wide. */
export function bowlHeightFor(layout: ParabolaLayout, width: number): number {
  const reach =
    ((width / 2) * (GAIN_RANGE.max - GAIN_RANGE.min)) /
    (layout.right - layout.left)
  return powerY(layout, 1 + reach * reach)
}

/**
 * The name of the chord that marks the mean error power of a walk, and the
 * baseline it stands on: over the chord, inside the curve, or under it when
 * the chord is too close to the top of the plot to leave room. It is said
 * in the first of the wordings given that fits inside the curve at that
 * height, so the curve never runs through its ends.
 */
export function chordName(
  layout: ParabolaLayout,
  unit: number,
  chordY: number,
  ballY: number,
  wordings: ReadonlyArray<string>,
): { readonly text: string; readonly y: number } {
  const text = widestLabelMetrics(10, unit)
  const placed = wordings.map((wording) => {
    const width = wording.length * text.charWidth
    const over = Math.min(
      bowlHeightFor(layout, width + 16) - 0.2 * text.height,
      chordY - 6 * unit,
      ballY - 10 * unit - 0.2 * text.height,
    )
    const y = over >= layout.top + 12 * unit ? over : chordY + 15 * unit
    // The curve is narrowest at the foot of the name.
    const inside = bowlInterior(layout, y + descent(10, unit))
    const room = inside === null ? 0 : inside.right - inside.left
    return { text: wording, y, fits: room >= width + 8 * unit }
  })
  const chosen = placed.find((entry) => entry.fits) ?? placed.at(-1)
  return { text: chosen?.text ?? '', y: chosen?.y ?? chordY }
}
