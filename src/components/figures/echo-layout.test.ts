import { describe, expect, it } from 'vitest'
import {
  CALL_FULL,
  CALL_NARROW,
  CALL_WIDE,
  CLOSE_REACH,
  ERLE_RANGE,
  INSTANT_STEP,
  NOW_NARROW,
  NOW_WIDE,
  SENT_FULL,
  TAP_FULL,
  callScale,
  callX,
  closeX,
  closeY,
  erleY,
  heldInstant,
  instantAt,
  micY,
  sentY,
  tapSlot,
  tapX,
  tapY,
} from '@/components/figures/echo-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  descent,
} from '@/components/figures/label-layout.ts'

const STEPS = 2400
const CALLS = [
  ['wide', CALL_WIDE, 1.06],
  ['narrow', CALL_NARROW, LARGEST_UNIT],
] as const
const NOWS = [
  ['wide', NOW_WIDE, 1.06],
  ['narrow', NOW_NARROW, LARGEST_UNIT],
] as const

describe.each(CALLS)('the %s plot of the call', (_name, layout, unit) => {
  it('spreads the call from its first sample to its last', () => {
    expect(callX(layout, 0, STEPS)).toBe(layout.left)
    expect(callX(layout, STEPS - 1, STEPS)).toBeCloseTo(layout.right, 12)
  })

  it('reads an instant from the plot: one sample, on its grid, in the call', () => {
    for (const instant of [0, 5, 1000, 1200, 1230, 2395]) {
      expect(instantAt(layout, callX(layout, instant, STEPS), STEPS)).toBe(
        instant,
      )
    }
    expect(instantAt(layout, -900, STEPS)).toBe(0)
    expect(instantAt(layout, 9000, STEPS)).toBe(2395)
    expect(heldInstant(1203, STEPS) % INSTANT_STEP).toBe(0)
    expect(heldInstant(STEPS, STEPS)).toBeLessThan(STEPS)
  })

  it('draws the microphone and what is sent on one amplitude scale', () => {
    // What is sent looks as much smaller than the microphone as it is.
    for (const value of [-2, -0.3, 0.17, 1.5]) {
      expect(micY(layout, value) - layout.mic).toBeCloseTo(
        sentY(layout, value) - layout.sent,
        12,
      )
    }
    expect(layout.mic - micY(layout, CALL_FULL)).toBe(layout.micHalf)
    expect(micY(layout, 3 * CALL_FULL)).toBe(layout.mic - layout.micHalf)
    expect(sentY(layout, 3 * SENT_FULL)).toBeCloseTo(
      layout.sent - SENT_FULL * callScale(layout),
      12,
    )
  })

  it('keeps the name of each row clear of the signal above and below it', () => {
    const sentTop = layout.sent - SENT_FULL * callScale(layout)
    expect(layout.names + descent(10, unit)).toBeLessThanOrEqual(
      layout.mic - layout.micHalf,
    )
    expect(layout.mic + layout.micHalf).toBeLessThanOrEqual(
      layout.sentName - ascent(10, unit),
    )
    expect(layout.sentName + descent(10, unit)).toBeLessThanOrEqual(sentTop)
    expect(layout.sent + SENT_FULL * callScale(layout)).toBeLessThanOrEqual(
      layout.axis,
    )
  })

  it('leaves the name of the instant a line between the axis and the strip', () => {
    // Under the numbers of the axis, over the name of the strip.
    const instantName = layout.axis + 12 + 24 * unit
    expect(instantName + descent(10, unit)).toBeLessThanOrEqual(
      layout.erleName - ascent(10, unit),
    )
    expect(layout.erleName + descent(10, unit)).toBeLessThanOrEqual(
      layout.erleTop,
    )
    expect(layout.erleBottom).toBeLessThan(layout.height)
  })

  it('draws the echo removed to scale, and holds what is beyond', () => {
    expect(erleY(layout, ERLE_RANGE.min)).toBe(layout.erleBottom)
    expect(erleY(layout, ERLE_RANGE.max)).toBe(layout.erleTop)
    expect(erleY(layout, 15)).toBeCloseTo(
      (layout.erleTop + layout.erleBottom) / 2,
      12,
    )
    expect(erleY(layout, -3)).toBe(layout.erleBottom)
    expect(erleY(layout, 80)).toBe(layout.erleTop)
  })
})

describe.each(NOWS)('the %s plot of one instant', (_name, layout, unit) => {
  it('puts the instant in the middle of its close-up', () => {
    expect(closeX(layout, 0)).toBeCloseTo((layout.left + layout.right) / 2, 12)
    expect(closeX(layout, -CLOSE_REACH)).toBe(layout.left)
    expect(closeX(layout, CLOSE_REACH)).toBeCloseTo(layout.right, 12)
  })

  it('clips the close-up at the amplitude it names', () => {
    expect(closeY(layout, 0, 1.2)).toBe(layout.close)
    expect(closeY(layout, 1.2, 1.2)).toBe(layout.close - layout.closeHalf)
    expect(closeY(layout, -5, 1.2)).toBe(layout.close + layout.closeHalf)
    expect(layout.close - closeY(layout, 0.6, 2.4)).toBeCloseTo(
      layout.closeHalf / 4,
      12,
    )
  })

  it('gives each tap a slot, in the order of its delay', () => {
    const slot = tapSlot(layout, 6)
    for (let k = 0; k < 6; k += 1) {
      expect(tapX(layout, k, 6)).toBeCloseTo(layout.left + slot * (k + 0.5), 12)
    }
    expect(tapX(layout, 5, 6) + slot / 2).toBeCloseTo(layout.right, 12)
  })

  it('draws taps and room on one scale, zero halfway up', () => {
    expect(tapY(layout, 0)).toBe((layout.tapsTop + layout.tapsBottom) / 2)
    expect(tapY(layout, TAP_FULL)).toBeCloseTo(layout.tapsTop, 12)
    expect(tapY(layout, -TAP_FULL)).toBeCloseTo(layout.tapsBottom, 12)
    expect(tapY(layout, 0) - tapY(layout, 0.9)).toBeCloseTo(
      tapY(layout, -0.9) - tapY(layout, 0),
      12,
    )
    expect(tapY(layout, 4)).toBeCloseTo(layout.tapsTop, 12)
  })

  it('stacks its names over what they name', () => {
    expect(layout.names + descent(10, unit)).toBeLessThanOrEqual(
      layout.second - ascent(10, unit),
    )
    expect(layout.second + descent(10, unit)).toBeLessThanOrEqual(
      layout.close - layout.closeHalf,
    )
    expect(layout.close + layout.closeHalf).toBeLessThanOrEqual(
      layout.tapsName - ascent(10, unit),
    )
    expect(layout.tapsName + descent(10, unit)).toBeLessThanOrEqual(
      layout.tapsSecond - ascent(10, unit),
    )
    expect(layout.tapsSecond + descent(10, unit)).toBeLessThanOrEqual(
      layout.tapsTop,
    )
    expect(layout.tapsBottom).toBeLessThan(layout.height)
  })
})
