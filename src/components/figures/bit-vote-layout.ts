/**
 * Geometry of the vote figure, kept apart from its drawing so its promises
 * can be tested: every bar stands on one fixed scale, a bar too tall for it
 * is cut off and says so, and the risk of a cut is drawn under the place
 * where the cut stands.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

export type VoteLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the names of the two sides of the cut. */
  readonly sides: number
  /** Top of a full bar and the line the bars stand on. */
  readonly top: number
  readonly base: number
  /** Width of one bar. The two of a count stand side by side. */
  readonly bar: number
  /** Baseline of the numbers of copies. */
  readonly counts: number
  /** The strip of risks: top of a full bar, its line, and its numbers. */
  readonly riskTop: number
  readonly riskBase: number
  readonly riskNumbers: number
}

/** Copies of the bit, so counts run from 0 to 5 and cuts from 0 to 6. */
export const COPIES = 5
/** The weight a bar of full height stands for. */
export const WEIGHT_FULL = 0.45
/** The risk a bar of the strip stands for at full height. */
export const RISK_FULL = 0.3

export const VOTE_WIDE: VoteLayout = {
  width: 560,
  height: 392,
  left: 30,
  right: 530,
  sides: 16,
  top: 46,
  base: 226,
  bar: 22,
  counts: 244,
  riskTop: 296,
  riskBase: 356,
  riskNumbers: 374,
}

export const VOTE_NARROW: VoteLayout = {
  width: 340,
  height: 400,
  left: 20,
  right: 320,
  sides: 16,
  top: 46,
  base: 226,
  bar: 15,
  counts: 244,
  riskTop: 304,
  riskBase: 364,
  riskNumbers: 382,
}

/** Room one count takes along the axis. */
export function slotWidth(layout: VoteLayout): number {
  return (layout.right - layout.left) / (COPIES + 1)
}

/** Centre of the two bars of a count. */
export function countX(layout: VoteLayout, count: number): number {
  return layout.left + (count + 0.5) * slotWidth(layout)
}

/**
 * Where a cut stands: between the counts read as 0 and those read as 1. A
 * cut of 0 is at the left end, where every count reads 1.
 */
export function cutX(layout: VoteLayout, cut: number): number {
  return layout.left + cut * slotWidth(layout)
}

/** The cut nearest to a point of the axis. */
export function cutAt(layout: VoteLayout, x: number): number {
  return clamp(Math.round((x - layout.left) / slotWidth(layout)), 0, COPIES + 1)
}

export type Rise = {
  /** How far the bar rises, in viewBox units. */
  readonly height: number
  /** The value is larger than the frame holds, so the bar is cut off. */
  readonly cutOff: boolean
}

/** Height of a weight on the fixed scale of the bars. */
export function weightRise(layout: VoteLayout, weight: number): Rise {
  const full = layout.base - layout.top
  return {
    height: (clamp(weight, 0, WEIGHT_FULL) / WEIGHT_FULL) * full,
    cutOff: weight > WEIGHT_FULL,
  }
}

/** Height of a risk on the fixed scale of the strip. */
export function riskRise(layout: VoteLayout, risk: number): Rise {
  const full = layout.riskBase - layout.riskTop
  return {
    height: (clamp(risk, 0, RISK_FULL) / RISK_FULL) * full,
    cutOff: risk > RISK_FULL,
  }
}
