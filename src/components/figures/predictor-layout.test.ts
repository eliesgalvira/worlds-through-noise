import { describe, expect, it } from 'vitest'
import {
  AMPLITUDE_MAX,
  NOTCH_RANGE,
  PLANE_NARROW,
  PLANE_WIDE,
  SHOWN,
  TIME_NARROW,
  TIME_WIDE,
  amplitudeY,
  lowerX,
  notchAt,
  planePoint,
  powerY,
  sampleX,
} from '@/components/figures/predictor-layout.ts'
import { LARGEST_UNIT, ascent } from '@/components/figures/label-layout.ts'

const TIMES = [
  ['wide', TIME_WIDE, 1.06],
  ['narrow', TIME_NARROW, LARGEST_UNIT],
] as const
const PLANES = [
  ['wide', PLANE_WIDE],
  ['narrow', PLANE_NARROW],
] as const

describe.each(TIMES)('the %s plot of the record', (_name, layout, unit) => {
  it('names the error between the two rows, over the edge of its own', () => {
    // An error held at the edge of its row reaches rowError - half. Its
    // name stands over that edge and under the edge of the signal row.
    const baseline = layout.rowError - layout.half - 3 * unit
    expect(baseline).toBeLessThan(layout.rowError - layout.half)
    expect(baseline - ascent(10, unit)).toBeGreaterThanOrEqual(
      layout.rowSignal + layout.half,
    )
  })

  it('spreads the samples shown from one edge to the other', () => {
    expect(sampleX(layout, 0)).toBe(layout.left)
    expect(sampleX(layout, SHOWN - 1)).toBeCloseTo(layout.right, 12)
  })

  it('draws signal and error on one amplitude scale', () => {
    // An error drawn flat is an error that vanished: both rows share a scale.
    for (const value of [-3, -0.4, 0, 1.2, 4]) {
      expect(
        amplitudeY(layout, layout.rowSignal, value) - layout.rowSignal,
      ).toBeCloseTo(
        amplitudeY(layout, layout.rowError, value) - layout.rowError,
        9,
      )
    }
    expect(amplitudeY(layout, layout.rowError, 0)).toBe(layout.rowError)
    expect(amplitudeY(layout, layout.rowSignal, AMPLITUDE_MAX)).toBe(
      layout.rowSignal - layout.half,
    )
    expect(amplitudeY(layout, layout.rowSignal, 9 * AMPLITUDE_MAX)).toBe(
      layout.rowSignal - layout.half,
    )
  })

  it('keeps the two rows and the lower region apart', () => {
    expect(layout.rowSignal + layout.half).toBeLessThan(
      layout.rowError - layout.half,
    )
    expect(layout.rowError + layout.half).toBeLessThan(layout.lowerName)
    expect(layout.lowerTop).toBeGreaterThan(layout.lowerName)
    expect(layout.lowerBottom).toBeLessThan(layout.height)
  })

  it('draws a power in the lower region and holds a larger one at its top', () => {
    expect(powerY(layout, 0, 12)).toBe(layout.lowerBottom)
    expect(powerY(layout, 12, 12)).toBe(layout.lowerTop)
    expect(powerY(layout, 50, 12)).toBe(layout.lowerTop)
    expect(lowerX(layout, 0, 0, 0.5)).toBe(layout.left)
    expect(lowerX(layout, 0.5, 0, 0.5)).toBeCloseTo(layout.right, 12)
  })
})

describe.each(PLANES)('the %s z plane', (_name, layout) => {
  it('draws the unit circle as a circle', () => {
    const origin = planePoint(layout, { re: 0, im: 0 })
    expect(origin).toEqual({ x: layout.cx, y: layout.cy })
    for (const frequency of [0, 0.12, 0.25, 0.31, 0.5]) {
      const angle = 2 * Math.PI * frequency
      const point = planePoint(layout, {
        re: Math.cos(angle),
        im: Math.sin(angle),
      })
      expect(Math.hypot(point.x - layout.cx, point.y - layout.cy)).toBeCloseTo(
        layout.radius,
        9,
      )
    }
  })

  it('holds the circle between its two captions', () => {
    expect(layout.cy - layout.radius).toBeGreaterThan(layout.names)
    expect(layout.cy + layout.radius).toBeLessThan(layout.foot)
    expect(layout.cx - layout.radius).toBeGreaterThan(0)
    expect(layout.cx + layout.radius).toBeLessThan(layout.width)
  })

  it('reads the frequency of a zero from where it is dragged to', () => {
    for (const frequency of [0.02, 0.12, 0.25, 0.31, 0.48]) {
      const angle = 2 * Math.PI * frequency
      const on = planePoint(layout, {
        re: Math.cos(angle),
        im: Math.sin(angle),
      })
      expect(notchAt(layout, on.x, on.y)).toBeCloseTo(frequency, 9)
      // Its mirror image under the real axis is the other zero of the pair.
      expect(notchAt(layout, on.x, 2 * layout.cy - on.y)).toBeCloseTo(
        frequency,
        9,
      )
    }
    const far = planePoint(layout, { re: 3, im: 0 })
    expect(notchAt(layout, far.x, far.y)).toBe(NOTCH_RANGE.min)
    const back = planePoint(layout, { re: -3, im: 0 })
    expect(notchAt(layout, back.x, back.y)).toBe(NOTCH_RANGE.max)
  })
})
