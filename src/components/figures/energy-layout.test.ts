import { describe, expect, it } from 'vitest'
import {
  ALPHA_RANGE,
  CURVE_NARROW,
  CURVE_WIDE,
  DENSITY_FULL,
  ROWS_NARROW,
  ROWS_WIDE,
  RUNGS,
  SAMPLES_RANGE,
  WIDTHS_RANGE,
  densityRise,
  gapNameY,
  nearestRung,
  probabilityY,
  samplesAt,
  samplesX,
  widthsAt,
  widthsX,
} from '@/components/figures/energy-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  descent,
} from '@/components/figures/label-layout.ts'
import { normalPdf } from '@/domain/math/distributions.ts'
import {
  EXACT_SAMPLES_MAX,
  averagePowerDensity,
  energyThreshold,
} from '@/domain/math/energy.ts'
import { qInv } from '@/domain/math/kernel.ts'

/** The energy statistic in noise widths: (y/N − 1)·√(N/2). */
const standardized = (samples: number, snr: number, z: number) => {
  const step = Math.sqrt(2 / samples)
  return step * averagePowerDensity(samples, snr, 1 + z * step)
}

describe.each([
  ['wide', ROWS_WIDE],
  ['narrow', ROWS_NARROW],
])('the %s rows of piles', (_name, layout) => {
  it('reads a statistic back from a point', () => {
    for (const z of [-2, 0, 1.28, 7.5]) {
      expect(widthsAt(layout, widthsX(layout, z))).toBeCloseTo(z, 12)
    }
    expect(widthsX(layout, WIDTHS_RANGE.min)).toBe(layout.left)
    expect(widthsX(layout, WIDTHS_RANGE.max)).toBe(layout.right)
  })

  it('draws both detectors on one height scale', () => {
    const bell = normalPdf(0, 0, 1)
    expect(densityRise(layout, bell)).toBeCloseTo(bell * layout.rise, 12)
    expect(densityRise(layout, 2 * bell)).toBeCloseTo(
      2 * densityRise(layout, bell),
      12,
    )
  })

  it('holds the tallest pile, two samples squared and added, without clipping', () => {
    // An exponential that starts one noise width below its mean, at height 1.
    expect(standardized(2, 0, -0.999)).toBeGreaterThan(0.99)
    expect(standardized(2, 0, -0.999)).toBeLessThanOrEqual(DENSITY_FULL)
    for (const samples of [3, 4, 8, 32, 128, EXACT_SAMPLES_MAX]) {
      for (let z = -3; z <= 6; z += 0.05) {
        expect(standardized(samples, 0, z)).toBeLessThan(DENSITY_FULL)
      }
    }
  })

  it('leaves each row its room', () => {
    const tall = DENSITY_FULL * layout.rise
    expect(layout.energyAxis - tall).toBeGreaterThanOrEqual(46)
    const bell = normalPdf(0, 0, 1) * layout.rise
    expect(layout.receiverAxis - bell).toBeGreaterThan(
      layout.receiverTitle + 20,
    )
    expect(layout.receiverTitle).toBeGreaterThan(layout.energyAxis + 50)
    expect(layout.receiverAxis).toBeLessThanOrEqual(layout.height - 50)
  })

  it('keeps the threshold of every budget and record on the axis', () => {
    for (const alpha of [ALPHA_RANGE.min, 0.1, ALPHA_RANGE.max]) {
      for (const samples of [2, 3, 16, EXACT_SAMPLES_MAX]) {
        const z = (energyThreshold(samples, alpha) - 1) * Math.sqrt(samples / 2)
        expect(z).toBeGreaterThan(WIDTHS_RANGE.min)
        expect(z).toBeLessThan(WIDTHS_RANGE.max - 3)
      }
      expect(qInv(alpha)).toBeGreaterThan(WIDTHS_RANGE.min)
    }
  })
})

describe.each([
  ['wide', CURVE_WIDE],
  ['narrow', CURVE_NARROW],
])('the %s axis of record lengths', (_name, layout) => {
  it('is logarithmic: every decade is as long as the next', () => {
    const decade = samplesX(layout, 100) - samplesX(layout, 10)
    expect(samplesX(layout, 1000) - samplesX(layout, 100)).toBeCloseTo(
      decade,
      9,
    )
    expect(samplesX(layout, 1e6) - samplesX(layout, 1e5)).toBeCloseTo(decade, 9)
    expect(samplesX(layout, SAMPLES_RANGE.min)).toBe(layout.left)
    expect(samplesX(layout, SAMPLES_RANGE.max)).toBeCloseTo(layout.right, 9)
  })

  it('reads a record length back from a point and stays in range', () => {
    for (const samples of [2, 16, 512, 30000]) {
      expect(samplesAt(layout, samplesX(layout, samples))).toBeCloseTo(
        samples,
        6,
      )
    }
    expect(samplesAt(layout, -100)).toBeCloseTo(SAMPLES_RANGE.min, 9)
    expect(samplesAt(layout, 5000)).toBeCloseTo(SAMPLES_RANGE.max, 3)
  })

  it('runs probabilities from the bottom at 0 to the top at 1', () => {
    expect(probabilityY(layout, 0)).toBe(layout.bottom)
    expect(probabilityY(layout, 1)).toBe(layout.top)
    expect(probabilityY(layout, 0.5)).toBeCloseTo(
      (layout.top + layout.bottom) / 2,
      12,
    )
  })

  it('keeps two neighbouring rungs far enough apart to tell', () => {
    for (let index = 1; index < RUNGS.length; index += 1) {
      const a = RUNGS[index - 1] ?? 0
      const b = RUNGS[index] ?? 0
      expect(samplesX(layout, b) - samplesX(layout, a)).toBeGreaterThan(3)
    }
  })
})

describe('the rungs of record lengths', () => {
  it('climb from 2 samples to a million', () => {
    expect(RUNGS[0]).toBe(SAMPLES_RANGE.min)
    expect(RUNGS.at(-1)).toBe(SAMPLES_RANGE.max)
    for (let index = 1; index < RUNGS.length; index += 1) {
      expect(RUNGS[index] ?? 0).toBeGreaterThan(RUNGS[index - 1] ?? 0)
    }
  })

  it('hold every power of two, and the last record that is still exact', () => {
    for (let power = 1; power <= 19; power += 1) {
      expect(RUNGS).toContain(2 ** power)
    }
    expect(RUNGS).toContain(EXACT_SAMPLES_MAX)
  })

  it('land on a rung again when a power of two is quadrupled', () => {
    for (const samples of [2, 4, 16, 64, 512, 2048]) {
      const index = nearestRung(4 * samples)
      expect(RUNGS[index]).toBe(4 * samples)
    }
  })

  it('find the nearest rung of any record length', () => {
    expect(RUNGS[nearestRung(2)]).toBe(2)
    expect(RUNGS[nearestRung(1)]).toBe(2)
    expect(RUNGS[nearestRung(500)]).toBe(512)
    expect(RUNGS[nearestRung(5e7)]).toBe(SAMPLES_RANGE.max)
  })
})

describe('the number of each gap, under its row', () => {
  it.each([
    ['wide', ROWS_WIDE, 1.06],
    ['narrow', ROWS_NARROW, LARGEST_UNIT],
  ] as const)('touches nothing in the %s rows', (_name, layout, unit) => {
    // Clear of the name of the lower detector, and inside the plot.
    expect(gapNameY(layout.energyAxis, unit) + descent(10, unit)).toBeLessThan(
      layout.receiverTitle - ascent(11, unit),
    )
    expect(
      gapNameY(layout.receiverAxis, unit) + descent(10, unit),
    ).toBeLessThanOrEqual(layout.height - 1)
  })
})
