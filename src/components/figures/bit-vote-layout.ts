/**
 * Geometry of the vote figure, kept apart from its drawing so its promises
 * can be tested: every bar stands on one fixed scale, a bar too tall for it
 * is cut off and says so, the risk of a cut is drawn under the place where
 * the cut stands, and the two sets of bars are named on a row no bar and no
 * cut reaches.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import { cells, widestLabelMetrics } from '@/components/figures/label-layout.ts'
import type { RowName } from '@/components/figures/label-layout.ts'

export type VoteLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the names of the two sides of the cut. */
  readonly sides: number
  /** Baseline of the names of the two sets of bars, on the row under it. */
  readonly names: number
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
  names: 32,
  top: 54,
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
  names: 36,
  top: 62,
  base: 226,
  bar: 15,
  counts: 244,
  riskTop: 304,
  riskBase: 364,
  riskNumbers: 382,
}

/** Font of the names over the bars, in pixels of the screen. */
export const VOTE_NAME_PX = 11
/** The frame of the bars and of the two cuts starts this far over a full bar. */
export const FRAME_RISE = 10

/** The names of the two sets of bars: in full, and in fewer words. */
export const BAR_NAMES: ReadonlyArray<readonly [string, string]> = [
  ['a 0 was stored', 'a 1 was stored'],
  ['stored 0', 'stored 1'],
]

/**
 * The names of the two sets of bars on their row: the one of the zeros from
 * its left end, the one of the ones ending at its right end, both in the
 * first wording that leaves a gap between them.
 */
export function barNames(
  layout: VoteLayout,
  unit: number,
): { readonly zero: RowName; readonly one: RowName } {
  const text = widestLabelMetrics(VOTE_NAME_PX, unit)
  const from = layout.left - 10
  const to = layout.right + 10
  const fits = ([zero, one]: readonly [string, string]) =>
    (cells(zero) + cells(one) + 2) * text.charWidth <= to - from
  const [zero, one] = BAR_NAMES.find(fits) ?? BAR_NAMES.at(-1) ?? ['', '']
  return {
    zero: { text: zero, spot: { x: from, y: layout.names, anchor: 'start' } },
    one: { text: one, spot: { x: to, y: layout.names, anchor: 'end' } },
  }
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
