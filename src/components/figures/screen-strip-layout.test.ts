import { describe, expect, it } from 'vitest'
import {
  STRIP_NARROW,
  STRIP_RANGE,
  STRIP_WIDE,
  bestStretches,
  gapOf,
  mistakeStairs,
  stripCutoff,
  stripX,
} from '@/components/figures/screen-strip-layout.ts'
import {
  countMistakes,
  cutoffStops,
  homeReadings,
} from '@/domain/math/screening.ts'

const readings = homeReadings()
const values = readings.map((reading) => reading.value)
const stops = cutoffStops(values, 6)

describe.each([
  ['wide', STRIP_WIDE],
  ['narrow', STRIP_NARROW],
])('the %s strip', (_name, layout) => {
  it('keeps every reading inside its axis, on one scale', () => {
    for (const value of values) {
      expect(stripX(layout, value)).toBeGreaterThan(layout.left)
      expect(stripX(layout, value)).toBeLessThan(layout.right)
    }
    const perUnit =
      (layout.right - layout.left) / (STRIP_RANGE.max - STRIP_RANGE.min)
    expect(stripX(layout, 51) - stripX(layout, 50)).toBeCloseTo(perUnit, 9)
    expect(stripX(layout, 70) - stripX(layout, 60)).toBeCloseTo(10 * perUnit, 9)
  })

  it('gives back the cutoff under a point, on half units', () => {
    const low = stops[0] ?? 0
    const high = stops.at(-1) ?? 0
    expect(stripCutoff(layout, stripX(layout, 49.5), low, high)).toBe(49.5)
    expect(stripCutoff(layout, stripX(layout, 50.2), low, high)).toBe(50.5)
    // A reading is a whole number: the cutoff never lands on one.
    for (const value of values) {
      const cutoff = stripCutoff(layout, stripX(layout, value), low, high)
      expect(cutoff % 1).toBe(0.5)
    }
  })

  it('stops the cutoff at the two ends', () => {
    const low = stops[0] ?? 0
    const high = stops.at(-1) ?? 0
    expect(stripCutoff(layout, -500, low, high)).toBe(low)
    expect(stripCutoff(layout, 5000, low, high)).toBe(high)
  })

  it('leaves room for the staircase under the axis', () => {
    expect(layout.heightCompared).toBeGreaterThan(layout.height)
    const top = layout.stairBase - 6 * layout.stairStep
    expect(top).toBeGreaterThan(layout.axis + 30)
    expect(layout.stairBase).toBeLessThan(layout.heightCompared)
  })
})

describe('the gap a cutoff stands in', () => {
  it('counts the readings below it', () => {
    expect(gapOf(values, 20)).toBe(0)
    expect(gapOf(values, 49.5)).toBe(6)
    expect(gapOf(values, 90)).toBe(12)
  })

  it('is the index of its stop', () => {
    stops.forEach((stop, index) => {
      expect(gapOf(values, stop)).toBe(index)
    })
  })
})

describe('the staircase of mistakes', () => {
  const stairs = mistakeStairs(readings, stops)

  it('covers the axis from end to end without a hole', () => {
    expect(stairs[0]?.from).toBe(STRIP_RANGE.min)
    expect(stairs.at(-1)?.to).toBe(STRIP_RANGE.max)
    for (let index = 1; index < stairs.length; index += 1) {
      expect(stairs[index]?.from).toBe(stairs[index - 1]?.to)
    }
  })

  it('counts what a cutoff anywhere on a step would count', () => {
    for (const stair of stairs) {
      for (const cutoff of [stair.from + 0.25, stair.to - 0.25]) {
        const counts = countMistakes(readings, cutoff)
        expect(counts.alarms + counts.misses).toBe(stair.mistakes)
      }
    }
  })

  it('never touches zero, and is lowest on two stretches around 45', () => {
    const { fewest, stretches } = bestStretches(stairs)
    expect(fewest).toBe(3)
    // Between 45 and 46 a fourth mistake appears: the healthy patient at 45.
    expect(stretches).toEqual([
      { from: 43, to: 45 },
      { from: 46, to: 48 },
    ])
    expect(Math.min(...stairs.map((stair) => stair.mistakes))).toBeGreaterThan(
      0,
    )
  })

  it('joins steps of the same height that touch', () => {
    expect(
      bestStretches([
        { from: 0, to: 2, mistakes: 1 },
        { from: 2, to: 5, mistakes: 1 },
        { from: 5, to: 6, mistakes: 4 },
      ]).stretches,
    ).toEqual([{ from: 0, to: 5 }])
  })
})
