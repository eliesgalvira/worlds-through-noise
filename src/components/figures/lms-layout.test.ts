import { describe, expect, it } from 'vitest'
import {
  LARGEST_UNIT,
  ascent,
  descent,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import {
  GAIN_RANGE,
  HELD_RANGE,
  KICKS_SHOWN,
  MISS_MAX,
  PARABOLA_NARROW,
  PARABOLA_WIDE,
  POWER_RANGE,
  SIGNAL_FULL,
  STEP_SIZES,
  WALK_NARROW,
  WALK_WIDE,
  bowlHeightFor,
  bowlInterior,
  chordName,
  gainAt,
  gainX,
  kickRow,
  missBase,
  missY,
  powerY,
  sampleX,
  signalRow,
  stepX,
  walkY,
} from '@/components/figures/lms-layout.ts'
import {
  SPREAD_LIMIT,
  WALK_RUNS,
  WALK_SEED,
  WALK_STEPS,
  drawWalkRecord,
  drawWalkRecords,
  ensembleOf,
  errorPower,
  outputAt,
} from '@/domain/math/lms-walk.ts'

const PARABOLAS = [
  ['wide', PARABOLA_WIDE, 1.06],
  ['narrow', PARABOLA_NARROW, LARGEST_UNIT],
] as const
const WALKS = [
  ['wide', WALK_WIDE, 1.06],
  ['narrow', WALK_NARROW, LARGEST_UNIT],
] as const

describe.each(PARABOLAS)('the %s panel of the parabola', (_name, layout) => {
  it('spans its axis with one gain scale, and reads a gain back', () => {
    expect(gainX(layout, GAIN_RANGE.min)).toBe(layout.left)
    expect(gainX(layout, GAIN_RANGE.max)).toBeCloseTo(layout.right, 12)
    for (const gain of [0, 0.37, 1, 1.5, 2]) {
      expect(gainAt(layout, gainX(layout, gain))).toBeCloseTo(gain, 9)
    }
    expect(gainAt(layout, -300)).toBe(HELD_RANGE.min)
    expect(gainAt(layout, 3000)).toBe(HELD_RANGE.max)
  })

  it('holds the whole curve, with its floor above the gain axis', () => {
    for (const gain of [GAIN_RANGE.min, 0, 1, 2, GAIN_RANGE.max]) {
      const power = errorPower(gain, 1)
      expect(power).toBeLessThanOrEqual(POWER_RANGE.max)
      expect(powerY(layout, power)).toBeGreaterThanOrEqual(layout.top)
    }
    expect(powerY(layout, 1)).toBeLessThan(layout.axis)
    expect(powerY(layout, POWER_RANGE.min)).toBe(layout.axis)
    expect(powerY(layout, 40)).toBe(layout.top)
  })

  it('draws a chord of the curve as wide as the spread it stands for', () => {
    // At the height of an error power 1 + s², the curve is 2s wide.
    for (const spread of [0.0588, 0.25, 0.8]) {
      const inside = bowlInterior(layout, powerY(layout, 1 + spread))
      expect(inside).not.toBeNull()
      expect(inside?.left ?? 0).toBeCloseTo(
        gainX(layout, 1 - Math.sqrt(spread)),
        9,
      )
      expect(inside?.right ?? 0).toBeCloseTo(
        gainX(layout, 1 + Math.sqrt(spread)),
        9,
      )
    }
    expect(bowlInterior(layout, powerY(layout, 1) + 1)).toBeNull()
  })

  it('finds the lowest height at which a name fits inside the curve', () => {
    for (const width of [60, 110, 180]) {
      const inside = bowlInterior(layout, bowlHeightFor(layout, width))
      expect((inside?.right ?? 0) - (inside?.left ?? 0)).toBeCloseTo(width, 6)
    }
    // A wider name needs more height.
    expect(bowlHeightFor(layout, 180)).toBeLessThan(bowlHeightFor(layout, 60))
  })

  it('lays the kicks of the samples in six rows under the axis', () => {
    const rows = Array.from({ length: KICKS_SHOWN }, (_, n) => kickRow(n))
    expect(new Set(rows).size).toBe(6)
    expect(rows.reduce((total, row) => total + row, 0)).toBe(0)
    expect(layout.kicks).toBeGreaterThan(layout.axis)
    expect(layout.kicks).toBeLessThan(layout.height)
  })

  it('holds every step size of the slider on its logarithmic axis', () => {
    let before = layout.left
    for (const size of STEP_SIZES) {
      const x = stepX(layout, size)
      expect(x).toBeGreaterThan(before)
      expect(x).toBeLessThan(layout.right)
      before = x
    }
    // A decade is as wide wherever it starts.
    expect(stepX(layout, 0.1) - stepX(layout, 0.01)).toBeCloseTo(
      stepX(layout, 1) - stepX(layout, 0.1),
      9,
    )
  })

  it('draws a distance to scale, and holds a larger one at the top', () => {
    const base = missBase(layout)
    expect(missY(layout, 0)).toBe(base)
    expect(missY(layout, MISS_MAX)).toBe(layout.top)
    expect(missY(layout, 30)).toBe(layout.top)
    expect(base - missY(layout, 0.2)).toBeCloseTo((base - layout.top) / 3, 9)
    expect(base).toBeLessThan(layout.height)
  })
})

describe.each(WALKS)('the %s panel of the walk', (_name, layout, unit) => {
  it('turns the gain scale of the parabola upright', () => {
    expect(walkY(layout, GAIN_RANGE.min)).toBe(layout.bottom)
    expect(walkY(layout, GAIN_RANGE.max)).toBeCloseTo(layout.top, 12)
    // The bottom of the parabola stands halfway up, as it stands halfway
    // across the other panel.
    expect(walkY(layout, 1)).toBeCloseTo((layout.top + layout.bottom) / 2, 9)
    expect(walkY(layout, 9)).toBeCloseTo(layout.top, 12)
    expect(walkY(layout, -9)).toBe(layout.bottom)
  })

  it('spreads a run from one edge to the other', () => {
    expect(sampleX(layout, 0, 3000)).toBe(layout.left)
    expect(sampleX(layout, 3000, 3000)).toBeCloseTo(layout.right, 12)
  })

  it('gives each signal a row with room for its name', () => {
    const room = 14 * unit
    const rows = [0, 1, 2].map((row) => signalRow(layout, row, 3, room))
    for (const [index, row] of rows.entries()) {
      expect(row.half).toBeGreaterThan(12)
      // The name sits over its row and under the one before it.
      expect(row.name).toBeLessThan(row.centre - row.half)
      expect(row.name - ascent(10, unit)).toBeGreaterThanOrEqual(
        index === 0 ? layout.top - 1 : (rows[index - 1]?.centre ?? 0),
      )
    }
    expect((rows[2]?.centre ?? 0) + (rows[2]?.half ?? 0)).toBeLessThanOrEqual(
      layout.bottom,
    )
  })
})

describe('the step sizes of the slider', () => {
  it('grow from one end to the other', () => {
    for (let index = 1; index < STEP_SIZES.length; index += 1) {
      expect(STEP_SIZES[index] ?? 0).toBeGreaterThan(STEP_SIZES[index - 1] ?? 0)
    }
  })

  it('hold the two a prediction asks about, and both sides of the limit', () => {
    expect(STEP_SIZES).toContain(0.05)
    expect(STEP_SIZES).toContain(0.025)
    expect(STEP_SIZES.some((size) => size < SPREAD_LIMIT && size > 0.6)).toBe(
      true,
    )
    expect(STEP_SIZES.some((size) => size > SPREAD_LIMIT && size < 0.75)).toBe(
      true,
    )
  })
})

describe('the samples the first step draws', () => {
  it('stay inside their rows wherever the ball is held', () => {
    const record = drawWalkRecord(WALK_SEED, WALK_STEPS)
    for (let n = 0; n < KICKS_SHOWN; n += 1) {
      expect(Math.abs(record.hammer[n] ?? 0)).toBeLessThan(SIGNAL_FULL)
      for (const gain of [HELD_RANGE.min, 0.5, 1, 1.5, HELD_RANGE.max]) {
        expect(Math.abs(outputAt(record, 'still', n, gain))).toBeLessThan(
          SIGNAL_FULL,
        )
      }
    }
  })
})

describe.each([
  ['wide', PARABOLA_WIDE, 1.07],
  ['narrow', PARABOLA_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', PARABOLA_NARROW, 1.06],
] as const)(
  'the name of the mean error power in the %s panel',
  (_name, layout, unit) => {
    const text = widestLabelMetrics(10, unit)
    const records = drawWalkRecords(WALK_SEED, WALK_RUNS, WALK_STEPS)
    /** The walk of every step size, as the figure measures and names it. */
    const walks = STEP_SIZES.map((mu) => {
      const ensemble = ensembleOf(records, 'still', mu, 0)
      const power = 1 + ensemble.spread
      const off = power > POWER_RANGE.max ? ', off the plot' : ''
      const value = power.toFixed(3)
      return {
        mu,
        off: off !== '',
        chordY: powerY(layout, power),
        ballY: powerY(layout, errorPower(ensemble.first.gains.at(-1) ?? 0, 1)),
        wordings: [
          `mean error power ${value}${off}`,
          `mean power ${value}${off}`,
          `mean ${value}${off}`,
          `${value}${off}`,
        ],
      }
    })

    it('stands inside the curve at every step size, clear of both sides', () => {
      for (const one of walks) {
        const name = chordName(
          layout,
          unit,
          one.chordY,
          one.ballY,
          one.wordings,
        )
        expect(one.wordings).toContain(name.text)
        const width = name.text.length * text.charWidth
        const inside = bowlInterior(layout, name.y + descent(10, unit))
        expect(inside).not.toBeNull()
        expect(
          (inside?.right ?? 0) - (inside?.left ?? 0),
        ).toBeGreaterThanOrEqual(width + 8 * unit)
        // Centred on the bottom of the curve, it stays inside the plot.
        expect(gainX(layout, 1) - width / 2).toBeGreaterThanOrEqual(2)
        expect(gainX(layout, 1) + width / 2).toBeLessThanOrEqual(
          layout.width - 2,
        )
        expect(name.y - ascent(10, unit)).toBeGreaterThanOrEqual(1)
      }
    })

    it('says of every step too wide for the plot that its power is off it', () => {
      const wide = walks.filter((one) => one.off)
      expect(wide.length).toBeGreaterThan(2)
      for (const one of wide) {
        expect(
          chordName(layout, unit, one.chordY, one.ballY, one.wordings).text,
        ).toMatch(/, off the plot$/)
      }
    })
  },
)

describe('the name of the mean error power, by size', () => {
  const records = drawWalkRecords(WALK_SEED, WALK_RUNS, WALK_STEPS)
  const named = (layout: typeof PARABOLA_NARROW, unit: number, mu: number) => {
    const ensemble = ensembleOf(records, 'still', mu, 0)
    const value = (1 + ensemble.spread).toFixed(3)
    return chordName(
      layout,
      unit,
      powerY(layout, 1 + ensemble.spread),
      powerY(layout, errorPower(ensemble.first.gains.at(-1) ?? 0, 1)),
      [
        `mean error power ${value}, off the plot`,
        `mean power ${value}, off the plot`,
        `mean ${value}, off the plot`,
        `${value}, off the plot`,
      ],
    ).text
  }

  it('is said in full wherever the curve is wide enough', () => {
    expect(named(PARABOLA_WIDE, 0.83, 1)).toMatch(/^mean error power /)
    expect(named(PARABOLA_NARROW, 1.06, 1)).toMatch(/^mean error power /)
  })

  it('takes fewer words on a phone 320 px wide, and fewer for a longer number', () => {
    expect(named(PARABOLA_NARROW, LARGEST_UNIT, 0.8)).toMatch(/^mean power /)
    expect(named(PARABOLA_NARROW, LARGEST_UNIT, 1)).toMatch(/^mean \d/)
  })
})
