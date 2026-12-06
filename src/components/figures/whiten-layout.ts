/**
 * Geometry of the whitening figure, kept apart from its drawing so its
 * promises can be tested: the plane has one scale on both axes and keeps it
 * at every share of whitening, so a squeeze is seen as a squeeze, and the
 * strip of scores is the ruler of the detector laid flat, one noise width
 * per mark.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'
import type { Noise2 } from '@/domain/math/whitening.ts'

export type Point = { readonly x: number; readonly y: number }

export type PlaneLayout = {
  readonly width: number
  readonly height: number
  /**
   * Baselines of the two rows over the plane, where no trial is drawn: the
   * names of what is drawn in the plane, then what the learner reads off it.
   */
  readonly names: number
  readonly readings: number
  /** Top of the plane itself, under those rows. */
  readonly top: number
  /** Where the origin of the plane is drawn. */
  readonly cx: number
  readonly cy: number
  /** ViewBox units per unit of the plane, the same on both axes. */
  readonly scale: number
}

export const PLANE_WIDE: PlaneLayout = {
  width: 380,
  height: 344,
  names: 15,
  readings: 31,
  top: 38,
  cx: 165,
  cy: 191,
  scale: 28,
}

export const PLANE_NARROW: PlaneLayout = {
  width: 340,
  height: 330,
  names: 14,
  readings: 31,
  top: 40,
  cx: 150,
  cy: 186,
  scale: 25,
}

/** The end of the detector the student holds is this far from the origin. */
export const DETECTOR_REACH = 4.2
/** The grip of the squeeze sits this many spreads out on the loud axis. */
export const GRIP_SPREADS = 2.6
/** Trials of each case. */
export const TRIALS_EACH = 70
/** The seed of the trials the figure opens with. */
export const TRIALS_SEED = 42

export function planePoint(layout: PlaneLayout, v: Vector2): Point {
  return {
    x: layout.cx + v[0] * layout.scale,
    y: layout.cy - v[1] * layout.scale,
  }
}

/** The vector of the plane under a point of the drawing. */
export function planeVector(layout: PlaneLayout, point: Point): Vector2 {
  return [
    (point.x - layout.cx) / layout.scale,
    (layout.cy - point.y) / layout.scale,
  ]
}

/** Where the grip of the squeeze stands at a share t of whitening. */
export function gripAt(noise: Noise2, t: number): Vector2 {
  const r = GRIP_SPREADS * noise.loud ** (1 - t)
  return [r * Math.cos(noise.angle), r * Math.sin(noise.angle)]
}

/**
 * The share of whitening that brings the grip under a vector of the plane:
 * only its part along the loud axis counts.
 */
export function shareUnder(noise: Noise2, v: Vector2): number {
  const along = v[0] * Math.cos(noise.angle) + v[1] * Math.sin(noise.angle)
  const ratio = Math.max(along, 1e-6) / GRIP_SPREADS
  return clamp(1 - Math.log(ratio) / Math.log(noise.loud), 0, 1)
}

export type ScoresLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baselines of the two rows of trials: with the pulse, and noise alone. */
  readonly rowPulse: number
  readonly rowNoise: number
  /** The axis with its numbers, under the rows. */
  readonly axis: number
  /** Baseline of the measure of the gap. */
  readonly measure: number
  /** Radius of a trial, and the rise from one trial to the next of a stack. */
  readonly dot: number
  readonly pitch: number
}

/** The scores drawn, in widths of the noise pile. */
export const SCORE_RANGE = { min: -3.5, max: 6.5 } as const
/** Trials whose scores fall in the same quarter of a width share a stack. */
export const SCORE_BIN = 0.25
/** A stack holds this many trials before it would reach the row above. */
export const STACK_MAX = 15

export const SCORES_WIDE: ScoresLayout = {
  width: 300,
  height: 344,
  left: 14,
  right: 286,
  rowPulse: 138,
  rowNoise: 242,
  axis: 250,
  measure: 298,
  dot: 2.3,
  pitch: 5.4,
}

export const SCORES_NARROW: ScoresLayout = {
  width: 340,
  height: 318,
  left: 14,
  right: 326,
  rowPulse: 126,
  rowNoise: 224,
  axis: 232,
  measure: 278,
  dot: 2.3,
  pitch: 5.2,
}

export function scoreX(layout: ScoresLayout, score: number): number {
  return (
    layout.left +
    ((score - SCORE_RANGE.min) / (SCORE_RANGE.max - SCORE_RANGE.min)) *
      (layout.right - layout.left)
  )
}

export type Stacks = {
  /** Each trial drawn: the centre of its stack and its place in it, from 0. */
  readonly placed: ReadonlyArray<{
    readonly at: number
    readonly level: number
  }>
  /** Trials left out: off the axis, or above a full stack. */
  readonly offAxis: number
  readonly overflow: number
  /** Trials in the fullest stack. */
  readonly tallest: number
}

/** Trials stacked by score: each takes the next free place of its stack. */
export function stackTrials(scores: ReadonlyArray<number>): Stacks {
  const counts = new Map<number, number>()
  const placed: Array<{ at: number; level: number }> = []
  let offAxis = 0
  let overflow = 0
  let tallest = 0
  for (const score of scores) {
    if (score < SCORE_RANGE.min || score > SCORE_RANGE.max) {
      offAxis += 1
      continue
    }
    const index = Math.round(score / SCORE_BIN)
    const level = counts.get(index) ?? 0
    counts.set(index, level + 1)
    tallest = Math.max(tallest, level + 1)
    if (level >= STACK_MAX) {
      overflow += 1
      continue
    }
    placed.push({ at: index * SCORE_BIN, level })
  }
  return { placed, offAxis, overflow, tallest }
}

/**
 * Height of the law over a row, on the scale of the stacks: where the law
 * expects k trials in a stack, the curve stands k places high.
 */
export function lawHeight(
  layout: ScoresLayout,
  trials: number,
  density: number,
): number {
  return density * trials * SCORE_BIN * layout.pitch
}
