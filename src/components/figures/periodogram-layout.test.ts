import { describe, expect, it } from 'vitest'
import {
  CHAIN_NARROW,
  CHAIN_REACH,
  CHAIN_WIDE,
  HEIGHT_MAX,
  SWEEP_NARROW,
  SWEEP_WIDE,
  chainPoint,
  frequencyAt,
  frequencyX,
  heightY,
  stripRow,
} from '@/components/figures/periodogram-layout.ts'
import { BAND, TONE, chain, recordOf } from '@/domain/math/tone-search.ts'

const SWEEPS = [
  ['wide', SWEEP_WIDE],
  ['narrow', SWEEP_NARROW],
] as const
const CHAINS = [
  ['wide', CHAIN_WIDE],
  ['narrow', CHAIN_NARROW],
] as const

describe.each(SWEEPS)('the %s sweep of candidates', (_name, layout) => {
  it('spans the band from end to end', () => {
    expect(frequencyX(layout, BAND.from)).toBe(layout.left)
    expect(frequencyX(layout, BAND.to)).toBeCloseTo(layout.right, 12)
  })

  it('reads back the candidate under a point, and holds it in the band', () => {
    for (const frequency of [0, 0.021, TONE.frequency, 0.333, 0.5]) {
      expect(frequencyAt(layout, frequencyX(layout, frequency))).toBeCloseTo(
        frequency,
        9,
      )
    }
    expect(frequencyAt(layout, -200)).toBe(BAND.from)
    expect(frequencyAt(layout, 2000)).toBe(BAND.to)
  })

  it('draws a squared length on a scale that no setting changes', () => {
    expect(heightY(layout, 0)).toBe(layout.axis)
    expect(heightY(layout, HEIGHT_MAX)).toBe(layout.top)
    expect(heightY(layout, 3 * HEIGHT_MAX)).toBe(layout.top)
    // The chain of a clean tone, all lined up, has length 1.
    expect(heightY(layout, 1)).toBeGreaterThan(layout.top)
    expect(layout.axis - heightY(layout, 0.5)).toBeCloseTo(
      (layout.axis - heightY(layout, 1)) / 2,
      12,
    )
  })

  it('keeps the strip of estimates under the axis and inside the plot', () => {
    expect(layout.strip).toBeGreaterThan(layout.axis)
    expect(layout.strip).toBeLessThan(layout.height)
    expect(layout.shortHeight).toBeGreaterThan(layout.axis)
    expect(layout.shortHeight).toBeLessThan(layout.height)
  })
})

describe.each(CHAINS)('the %s plane of the chain', (_name, layout) => {
  it('has one length per unit of amplitude in both directions', () => {
    const origin = chainPoint(layout, { re: 0, im: 0 })
    const right = chainPoint(layout, { re: 1, im: 0 })
    const up = chainPoint(layout, { re: 0, im: 1 })
    expect(origin).toEqual({ x: layout.cx, y: layout.cy })
    expect(right.x - origin.x).toBeCloseTo(origin.y - up.y, 12)
    expect(right.y).toBe(origin.y)
    expect(up.x).toBe(origin.x)
  })

  it('reaches its nearest edge at the amplitude it promises', () => {
    const edge = chainPoint(layout, { re: CHAIN_REACH, im: 0 })
    expect(edge.x - layout.cx).toBeCloseTo(layout.radius, 12)
    expect(layout.cx + layout.radius).toBeLessThanOrEqual(layout.width)
    expect(layout.cx - layout.radius).toBeGreaterThanOrEqual(0)
    expect(layout.cy - layout.radius).toBeGreaterThan(layout.names)
    expect(layout.cy + layout.radius).toBeLessThan(layout.foot)
  })

  it('holds the whole chain of the clear record at its tone', () => {
    // Sixteen samples at the frequency of the tone: the straightest chain.
    const links = chain(recordOf(13, 16, 0.5), TONE.frequency)
    for (const link of links) {
      const point = chainPoint(layout, link)
      expect(Math.hypot(point.x - layout.cx, point.y - layout.cy)).toBeLessThan(
        layout.radius,
      )
    }
  })
})

describe('the rows of a strip of estimates', () => {
  it('spread them over five rows around its centre line', () => {
    const rows = Array.from({ length: 15 }, (_, index) => stripRow(index))
    expect(new Set(rows)).toEqual(new Set([-2, -1, 0, 1, 2]))
  })
})
