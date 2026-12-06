/**
 * Geometry of the strip of patients on the home page, kept apart from its
 * drawing so its promises can be tested: one ferritin scale for the marks,
 * the cutoff and the staircase of mistakes under them.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import { countMistakes } from '@/domain/math/screening.ts'

export type Reading = { readonly anemic: boolean; readonly value: number }

export type StripLayout = {
  readonly width: number
  /** Height before the staircase of mistakes is shown, and with it. */
  readonly height: number
  readonly heightCompared: number
  readonly left: number
  readonly right: number
  /** Baseline of the names of the two sides of the cutoff. */
  readonly sides: number
  /** Top of the cutoff line. */
  readonly top: number
  readonly rowAnemic: number
  readonly rowHealthy: number
  /**
   * Baselines of the two counts. With `beside` they sit at the two ends of
   * their rows. Otherwise each sits above its row.
   */
  readonly countAnemic: number
  readonly countHealthy: number
  readonly beside: boolean
  readonly axis: number
  /** The staircase: its zero line and the height of one mistake. */
  readonly stairBase: number
  readonly stairStep: number
  /** Half the width of a patient mark. */
  readonly mark: number
}

/** Ferritin values at the two ends of the axis. */
export const STRIP_RANGE = { min: 20, max: 85 } as const

export const STRIP_WIDE: StripLayout = {
  width: 600,
  height: 180,
  heightCompared: 244,
  left: 86,
  right: 444,
  sides: 16,
  top: 24,
  rowAnemic: 58,
  rowHealthy: 102,
  countAnemic: 62,
  countHealthy: 106,
  beside: true,
  axis: 136,
  stairBase: 226,
  stairStep: 5,
  mark: 6.5,
}

export const STRIP_NARROW: StripLayout = {
  width: 340,
  height: 208,
  heightCompared: 272,
  left: 12,
  right: 328,
  sides: 15,
  top: 23,
  rowAnemic: 66,
  rowHealthy: 122,
  countAnemic: 46,
  countHealthy: 102,
  beside: false,
  axis: 152,
  stairBase: 254,
  stairStep: 5,
  mark: 6,
}

export function stripX(layout: StripLayout, value: number): number {
  return (
    layout.left +
    ((value - STRIP_RANGE.min) / (STRIP_RANGE.max - STRIP_RANGE.min)) *
      (layout.right - layout.left)
  )
}

/**
 * The cutoff under a point of the strip. It is kept on half units, so it
 * never coincides with a whole-number reading, and between the two ends.
 */
export function stripCutoff(
  layout: StripLayout,
  x: number,
  low: number,
  high: number,
): number {
  const value =
    STRIP_RANGE.min +
    ((x - layout.left) / (layout.right - layout.left)) *
      (STRIP_RANGE.max - STRIP_RANGE.min)
  return clamp(Math.floor(value) + 0.5, low, high)
}

/** Which gap between readings a cutoff stands in: the readings below it. */
export function gapOf(values: ReadonlyArray<number>, cutoff: number): number {
  return new Set(values.filter((value) => value < cutoff)).size
}

export type Stair = {
  /** The stretch of the axis where the count holds. */
  readonly from: number
  readonly to: number
  readonly mistakes: number
}

/**
 * Mistakes of every cutoff, as a staircase over the axis: one flat step per
 * gap between neighbouring readings.
 */
export function mistakeStairs(
  readings: ReadonlyArray<Reading>,
  stops: ReadonlyArray<number>,
): Array<Stair> {
  const sorted = Array.from(new Set(readings.map((r) => r.value))).sort(
    (a, b) => a - b,
  )
  return stops.map((stop, index) => {
    const counts = countMistakes(readings, stop)
    return {
      from: index === 0 ? STRIP_RANGE.min : (sorted[index - 1] ?? stop),
      to:
        index === stops.length - 1 ? STRIP_RANGE.max : (sorted[index] ?? stop),
      mistakes: counts.alarms + counts.misses,
    }
  })
}

/** The stretches of the axis where the cutoff makes the fewest mistakes. */
export function bestStretches(stairs: ReadonlyArray<Stair>): {
  readonly fewest: number
  readonly stretches: ReadonlyArray<{
    readonly from: number
    readonly to: number
  }>
} {
  const fewest = Math.min(...stairs.map((stair) => stair.mistakes))
  const stretches: Array<{ from: number; to: number }> = []
  for (const stair of stairs) {
    if (stair.mistakes !== fewest) {
      continue
    }
    const last = stretches.at(-1)
    if (last !== undefined && last.to === stair.from) {
      last.to = stair.to
    } else {
      stretches.push({ from: stair.from, to: stair.to })
    }
  }
  return { fewest, stretches }
}
