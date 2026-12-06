/**
 * Geometry of the echo canceller figure, kept apart from its drawing so its
 * promises can be tested. The microphone and what is sent are drawn on one
 * amplitude scale, so what is sent looks as much smaller as it is. The
 * instant the learner chooses is one sample, and the close-up, the taps, the
 * room and the echo removed are all read at that sample.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

/** Amplitude at the edge of the microphone row. */
export const CALL_FULL = 4
/** The largest amplitude the row of what is sent can hold, on that scale. */
export const SENT_FULL = 2.2
/** Decibels of echo removed at the bottom and at the top of its strip. */
export const ERLE_RANGE = { min: 0, max: 30 } as const
/** The instant moves in steps of this many samples. */
export const INSTANT_STEP = 5
/** Samples shown on each side of the instant in the close-up. */
export const CLOSE_REACH = 40
/** Value of a tap at the edge of the panel of taps. */
export const TAP_FULL = 1.1

export type CallLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the microphone row, its centre and half height. */
  readonly names: number
  readonly mic: number
  readonly micHalf: number
  /** Baseline of the name of the row of what is sent, and its centre. */
  readonly sentName: number
  readonly sent: number
  /** The time axis, where the handle of the instant sits. */
  readonly axis: number
  /** The strip of the echo removed, under the axis. */
  readonly erleName: number
  readonly erleTop: number
  readonly erleBottom: number
}

export const CALL_WIDE: CallLayout = {
  width: 400,
  height: 340,
  left: 36,
  right: 392,
  names: 16,
  mic: 58,
  micHalf: 34,
  sentName: 112,
  sent: 136,
  axis: 162,
  erleName: 216,
  erleTop: 226,
  erleBottom: 320,
}

export const CALL_NARROW: CallLayout = {
  width: 340,
  height: 318,
  left: 34,
  right: 332,
  names: 15,
  mic: 52,
  micHalf: 28,
  sentName: 98,
  sent: 120,
  axis: 142,
  erleName: 208,
  erleTop: 218,
  erleBottom: 302,
}

/** x of sample n of a call of `steps` samples. */
export function callX(layout: CallLayout, n: number, steps: number): number {
  return layout.left + (n / (steps - 1)) * (layout.right - layout.left)
}

/** The instant under a point of the plot: a sample of the call, on its grid. */
export function instantAt(
  layout: CallLayout,
  x: number,
  steps: number,
): number {
  const n = ((x - layout.left) / (layout.right - layout.left)) * (steps - 1)
  return heldInstant(n, steps)
}

/** An instant held on its grid and inside the call. */
export function heldInstant(n: number, steps: number): number {
  const last = Math.floor((steps - 1) / INSTANT_STEP) * INSTANT_STEP
  return clamp(Math.round(n / INSTANT_STEP) * INSTANT_STEP, 0, last)
}

/** viewBox units per unit of amplitude, the same in both rows of the call. */
export function callScale(layout: CallLayout): number {
  return layout.micHalf / CALL_FULL
}

export function micY(layout: CallLayout, value: number): number {
  return layout.mic - clamp(value, -CALL_FULL, CALL_FULL) * callScale(layout)
}

export function sentY(layout: CallLayout, value: number): number {
  return layout.sent - clamp(value, -SENT_FULL, SENT_FULL) * callScale(layout)
}

/** Height of an amount of echo removed. One outside the strip is held at its edge. */
export function erleY(layout: CallLayout, db: number): number {
  return (
    layout.erleBottom -
    ((clamp(db, ERLE_RANGE.min, ERLE_RANGE.max) - ERLE_RANGE.min) /
      (ERLE_RANGE.max - ERLE_RANGE.min)) *
      (layout.erleBottom - layout.erleTop)
  )
}

export type NowLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baselines of the two names of the close-up, its centre and half height. */
  readonly names: number
  readonly second: number
  readonly close: number
  readonly closeHalf: number
  /** Baselines of the two names of the taps, and the panel of their bars. */
  readonly tapsName: number
  readonly tapsSecond: number
  readonly tapsTop: number
  readonly tapsBottom: number
}

export const NOW_WIDE: NowLayout = {
  width: 300,
  height: 340,
  left: 30,
  right: 292,
  names: 16,
  second: 30,
  close: 84,
  closeHalf: 42,
  tapsName: 152,
  tapsSecond: 166,
  tapsTop: 178,
  tapsBottom: 292,
}

export const NOW_NARROW: NowLayout = {
  width: 340,
  height: 312,
  left: 30,
  right: 332,
  names: 15,
  second: 33,
  close: 78,
  closeHalf: 36,
  tapsName: 138,
  tapsSecond: 156,
  tapsTop: 166,
  tapsBottom: 266,
}

/** x of the sample `offset` samples after the instant, in the close-up. */
export function closeX(layout: NowLayout, offset: number): number {
  return (
    layout.left +
    ((offset + CLOSE_REACH) / (2 * CLOSE_REACH)) * (layout.right - layout.left)
  )
}

/** Height of a value in the close-up, whose edge is at `full`. */
export function closeY(layout: NowLayout, value: number, full: number): number {
  return layout.close - (clamp(value, -full, full) / full) * layout.closeHalf
}

/** Centre of the slot of tap k, of `taps` equal slots. */
export function tapX(layout: NowLayout, k: number, taps: number): number {
  return layout.left + ((k + 0.5) / taps) * (layout.right - layout.left)
}

/** Width of one slot of the panel of taps. */
export function tapSlot(layout: NowLayout, taps: number): number {
  return (layout.right - layout.left) / taps
}

/** Height of the value of a tap: zero halfway up the panel. */
export function tapY(layout: NowLayout, value: number): number {
  const middle = (layout.tapsTop + layout.tapsBottom) / 2
  return (
    middle -
    (clamp(value, -TAP_FULL, TAP_FULL) / TAP_FULL) *
      ((layout.tapsBottom - layout.tapsTop) / 2)
  )
}
