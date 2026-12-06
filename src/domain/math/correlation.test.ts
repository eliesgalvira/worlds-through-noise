import { describe, expect, it } from 'vitest'
import {
  EXERCISE_TONE,
  drawSignal,
  lagByLength,
  lagByPairs,
  lagPairs,
  lagSpectrum,
  lagSum,
  lawLag,
  periodogram,
  spectrumArea,
} from '@/domain/math/correlation.ts'

const tone = EXERCISE_TONE
const N = tone.length

describe('pairing a record with its shifted copy', () => {
  it('pairs every sample with itself at lag 0', () => {
    expect(lagPairs(tone, 0)).toHaveLength(N)
    expect(lagSum(tone, 0)).toBeCloseTo(8, 12)
  })

  it('loses one pair per sample of shift, on either side', () => {
    for (let lag = -7; lag <= 7; lag += 1) {
      expect(lagPairs(tone, lag)).toHaveLength(N - Math.abs(lag))
    }
    expect(lagPairs(tone, 8)).toHaveLength(0)
  })

  it('pairs the same couples at a lag and at its opposite', () => {
    for (let lag = 1; lag <= 7; lag += 1) {
      expect(lagSum(tone, -lag)).toBeCloseTo(lagSum(tone, lag), 12)
    }
    // At lag 2 sample n faces sample n − 2, at lag −2 sample n + 2.
    expect(lagPairs(tone, 2)[0]).toMatchObject({ n: 2, partner: 0 })
    expect(lagPairs(tone, -2)[0]).toMatchObject({ n: 0, partner: 2 })
  })

  it('finds three products of −2 and three of 0 at lag 2 of the exercise', () => {
    const products = lagPairs(tone, 2).map((pair) => pair.product)
    expect(products.filter((p) => Math.abs(p + 2) < 1e-12)).toHaveLength(3)
    expect(products.filter((p) => Math.abs(p) < 1e-12)).toHaveLength(3)
    expect(lagSum(tone, 2)).toBeCloseTo(-6, 12)
  })
})

describe('the two divisors on the exercise tone', () => {
  it('gives −3/4 with the record length and −1 with the pairs at lag 2', () => {
    expect(lagByLength(tone, 2)).toBeCloseTo(-3 / 4, 12)
    expect(lagByPairs(tone, 2)).toBeCloseTo(-1, 12)
  })

  it('gives −1/2 at lag 2 of the first four samples', () => {
    expect(lagByLength(tone.slice(0, 4), 2)).toBeCloseTo(-1 / 2, 12)
  })

  it('recovers the memory of the tone with the pairs, at every lag', () => {
    for (let lag = -7; lag <= 7; lag += 1) {
      expect(lagByPairs(tone, lag)).toBeCloseTo(lawLag('tone', lag), 12)
    }
  })

  it('tapers that memory by the share of pairs with the record length', () => {
    for (let lag = -7; lag <= 7; lag += 1) {
      expect(lagByLength(tone, lag)).toBeCloseTo(
        ((N - Math.abs(lag)) / N) * lawLag('tone', lag),
        12,
      )
    }
    expect(lagByLength(tone, 4)).toBeCloseTo(1 / 2, 12)
  })
})

describe('the lags read by frequency', () => {
  const byLength = (f: number) =>
    lagSpectrum((lag) => lagByLength(tone, lag), N - 1, f)
  const byPairs = (f: number) =>
    lagSpectrum((lag) => lagByPairs(tone, lag), N - 1, f)
  const grid = Array.from({ length: 201 }, (_, i) => -0.5 + i / 200)

  it('equals the squared match of the record with a tone, so it is never negative', () => {
    for (const f of grid) {
      expect(byLength(f)).toBeCloseTo(periodogram(tone, f), 9)
      expect(byLength(f)).toBeGreaterThanOrEqual(-1e-12)
    }
  })

  it('peaks at one cycle every four samples', () => {
    const top = grid.reduce((best, f) =>
      byLength(f) > byLength(best) ? f : best,
    )
    expect(Math.abs(top)).toBeCloseTo(0.25, 9)
    expect(byLength(0.25)).toBeCloseTo(4, 9)
  })

  it('keeps the power as its area, by construction', () => {
    const power = lagByLength(tone, 0)
    expect(power).toBeCloseTo(1, 12)
    for (const points of [16, 64, 257]) {
      expect(spectrumArea(byLength, points)).toBeCloseTo(power, 12)
    }
  })

  it('goes below zero when each sum is divided by its own pairs', () => {
    expect(Math.min(...grid.map(byPairs))).toBeLessThan(-1)
    // Its area is still the lag-0 value: only the sign is lost.
    expect(spectrumArea(byPairs, 64)).toBeCloseTo(1, 12)
  })
})

describe('longer records of three memories', () => {
  const SAMPLES = 64

  it.each(['white', 'filtered', 'noisy-tone'] as const)(
    'gives the %s record a spectrum that is never negative and keeps its power',
    (kind) => {
      const x = drawSignal(kind, 3, SAMPLES)
      const spectrum = (f: number) =>
        lagSpectrum((lag) => lagByLength(x, lag), SAMPLES - 1, f)
      for (let i = 0; i <= 100; i += 1) {
        const f = -0.5 + i / 100
        expect(spectrum(f)).toBeGreaterThanOrEqual(-1e-9)
        expect(spectrum(f)).toBeCloseTo(periodogram(x, f), 8)
      }
      expect(spectrumArea(spectrum, 128)).toBeCloseTo(lagByLength(x, 0), 10)
    },
  )

  it('never measures a lag taller than lag 0', () => {
    for (const kind of ['white', 'filtered', 'noisy-tone'] as const) {
      const x = drawSignal(kind, 5, SAMPLES)
      for (let lag = 1; lag < 24; lag += 1) {
        expect(Math.abs(lagByLength(x, lag))).toBeLessThanOrEqual(
          lagByLength(x, 0),
        )
      }
    }
  })

  it('finds the tone in noise repeating every eight lags', () => {
    const x = drawSignal('noisy-tone', 3, SAMPLES)
    expect(lagByLength(x, 8)).toBeGreaterThan(0.5)
    expect(lagByLength(x, 4)).toBeLessThan(-0.5)
    const spectrum = (f: number) =>
      lagSpectrum((lag) => lagByLength(x, lag), SAMPLES - 1, f)
    let top = 0
    for (let i = 0; i <= 256; i += 1) {
      const f = i / 512
      if (spectrum(f) > spectrum(top)) {
        top = f
      }
    }
    expect(top).toBeCloseTo(1 / 8, 2)
  })

  it('states the law of each memory', () => {
    expect(lawLag('white', 0)).toBe(1)
    expect(lawLag('white', 3)).toBe(0)
    expect(lawLag('filtered', 2)).toBeCloseTo(0.7225, 12)
    expect(lawLag('noisy-tone', 0)).toBeCloseTo(1.36, 12)
    expect(lawLag('noisy-tone', -8)).toBeCloseTo(1, 12)
  })
})
