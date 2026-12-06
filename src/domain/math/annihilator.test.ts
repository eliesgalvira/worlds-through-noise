import { describe, expect, it } from 'vitest'
import {
  annihilator,
  filterError,
  filterZeros,
  leastNormErrorFilter,
  lineGaps,
  measuredErrorPower,
  spectralLines,
  toneFactor,
  tonePredictor,
} from '@/domain/math/annihilator.ts'
import { gaussianVector, makeRng } from '@/domain/math/kernel.ts'
import {
  linearPredictor,
  realTones,
  tonesInNoiseAutocorrelation,
} from '@/domain/math/wiener.ts'

/** The tones of the figure. */
const FREQUENCIES = [0.12, 0.31]
const PHASES = [0.7, 2.1]
const tonesOf = (count: number) =>
  FREQUENCIES.slice(0, count).map((frequency) => ({ frequency, power: 1 }))
const recordOf = (count: number) => realTones(tonesOf(count), PHASES, 400)

describe('the factor of one real tone', () => {
  it('removes the tone whatever its amplitude and phase', () => {
    const factor = toneFactor(0.12)
    for (const [amplitude, phase] of [
      [1, 0],
      [3.7, 1.2],
      [0.2, -2.9],
    ] as const) {
      const tone = Array.from(
        { length: 80 },
        (_, n) => amplitude * Math.cos(2 * Math.PI * 0.12 * n + phase),
      )
      expect(measuredErrorPower(factor, tone)).toBeLessThan(1e-24)
    }
  })

  it('is the two-tap predictor h = [2cos 2πf₀, −1]', () => {
    const predictor = tonePredictor(tonesOf(1), 0, 2)
    expect(predictor.taps[0]).toBeCloseTo(2 * Math.cos(2 * Math.PI * 0.12), 12)
    expect(predictor.taps[1]).toBeCloseTo(-1, 12)
    expect(predictor.errorPower).toBe(0)
  })

  it('leaves another frequency standing', () => {
    const other = Array.from({ length: 80 }, (_, n) =>
      Math.cos(2 * Math.PI * 0.2 * n),
    )
    expect(measuredErrorPower(toneFactor(0.12), other)).toBeGreaterThan(0.1)
  })
})

describe('predicting without noise', () => {
  it.each([1, 2])(
    'never fails, and removes %i tone(s) exactly from 2 taps per tone on',
    (count) => {
      const record = recordOf(count)
      for (let taps = 1; taps <= 10; taps += 1) {
        const predictor = tonePredictor(tonesOf(count), 0, taps)
        expect(predictor.taps).toHaveLength(taps)
        const measured = measuredErrorPower(predictor.errorFilter, record)
        if (taps >= 2 * count) {
          expect(measured).toBeLessThan(1e-20)
          expect(predictor.errorPower).toBe(0)
        } else {
          expect(measured).toBeGreaterThan(0.1)
          // The promise of the design is the power measured on the record.
          expect(measured / predictor.errorPower).toBeGreaterThan(0.9)
          expect(measured / predictor.errorPower).toBeLessThan(1.1)
        }
      }
    },
  )

  it('puts a zero on every spectral line once there are enough taps', () => {
    for (const count of [1, 2]) {
      const frequencies = FREQUENCIES.slice(0, count)
      for (let taps = 1; taps <= 10; taps += 1) {
        const zeros = filterZeros(
          tonePredictor(tonesOf(count), 0, taps).errorFilter,
        )
        expect(zeros).toHaveLength(taps)
        const worst = Math.max(...lineGaps(frequencies, zeros))
        if (taps >= 2 * count) {
          expect(worst).toBeLessThan(1e-7)
        } else {
          expect(worst).toBeGreaterThan(0.2)
        }
      }
    }
  })

  it('keeps the spare zeros strictly inside the unit circle', () => {
    const zeros = filterZeros(tonePredictor(tonesOf(1), 0, 5).errorFilter)
    const sizes = zeros.map((zero) => Math.hypot(zero.re, zero.im))
    expect(sizes.filter((size) => Math.abs(size - 1) < 1e-7)).toHaveLength(2)
    expect(sizes.filter((size) => size < 0.99)).toHaveLength(3)
  })

  it('is where the Wiener predictor goes as the noise vanishes', () => {
    for (const count of [1, 2]) {
      for (const taps of [2 * count, 2 * count + 1, 2 * count + 3]) {
        const exact = tonePredictor(tonesOf(count), 0, taps).taps
        const nearly = linearPredictor(
          tonesInNoiseAutocorrelation(tonesOf(count), 1e-7),
          taps,
        ).h
        exact.forEach((tap, k) => {
          expect(nearly[k]).toBeCloseTo(tap, 5)
        })
      }
    }
  })

  it('has the least norm among the filters that remove the tones', () => {
    const least = leastNormErrorFilter([0.12], 4) ?? []
    const norm = (filter: ReadonlyArray<number>) =>
      filter.reduce((total, value) => total + value * value, 0)
    // Any other multiple of the annihilator is longer.
    for (const extra of [
      [1, 0, 0],
      [1, 0.4, 0],
      [1, -0.9, 0.3],
    ]) {
      const base = annihilator([0.12])
      const other = Array.from({ length: 5 }, (_, n) =>
        extra.reduce((total, b, k) => total + b * (base[n - k] ?? 0), 0),
      )
      expect(measuredErrorPower(other, recordOf(1))).toBeLessThan(1e-20)
      expect(norm(other)).toBeGreaterThan(norm(least))
    }
  })

  it('says so when the taps cannot hold every factor', () => {
    expect(leastNormErrorFilter(FREQUENCIES, 3)).toBeNull()
    expect(leastNormErrorFilter(FREQUENCIES, 4)).toEqual(
      annihilator(FREQUENCIES),
    )
  })
})

describe('predicting in noise', () => {
  const noise = gaussianVector(makeRng(4), 2400)

  it('never falls below the noise power, however many taps', () => {
    for (const noisePower of [1, 0.1, 0.01]) {
      for (let taps = 1; taps <= 10; taps += 1) {
        expect(
          tonePredictor(tonesOf(1), noisePower, taps).errorPower,
        ).toBeGreaterThan(noisePower)
      }
    }
  })

  it('keeps gaining from taps that were useless without noise', () => {
    const errors = Array.from(
      { length: 9 },
      (_, i) => tonePredictor(tonesOf(1), 0.1, i + 2).errorPower,
    )
    errors.slice(1).forEach((error, i) => {
      expect(error).toBeLessThan(errors[i] ?? 0)
    })
  })

  it('moves its zeros off the lines and inside the circle', () => {
    const zeros = filterZeros(tonePredictor(tonesOf(1), 0.1, 2).errorFilter)
    for (const zero of zeros) {
      expect(Math.hypot(zero.re, zero.im)).toBeLessThan(1)
    }
    expect(Math.min(...lineGaps([0.12], zeros))).toBeGreaterThan(0.05)
  })

  it('measures on a noisy record the error power it promises', () => {
    for (const [count, taps, noisePower] of [
      [1, 2, 0.1],
      [1, 6, 0.1],
      [2, 4, 0.01],
    ] as const) {
      const sigma = Math.sqrt(noisePower)
      const record = realTones(tonesOf(count), PHASES, 2400).map(
        (value, n) => value + sigma * (noise[n] ?? 0),
      )
      const predictor = tonePredictor(tonesOf(count), noisePower, taps)
      const measured = measuredErrorPower(predictor.errorFilter, record)
      expect(measured / predictor.errorPower).toBeGreaterThan(0.9)
      expect(measured / predictor.errorPower).toBeLessThan(1.1)
    }
  })
})

describe('filterZeros', () => {
  it('finds the roots of z² − 3z + 2 and of z² + 1', () => {
    const real = filterZeros([1, -3, 2])
      .map((zero) => zero.re)
      .sort((a, b) => a - b)
    expect(real[0]).toBeCloseTo(1, 9)
    expect(real[1]).toBeCloseTo(2, 9)
    const imaginary = filterZeros([1, 0, 1])
    for (const zero of imaginary) {
      expect(zero.re).toBeCloseTo(0, 9)
      expect(Math.abs(zero.im)).toBeCloseTo(1, 9)
    }
  })

  it('returns zeros that the filter really has', () => {
    const filter = tonePredictor(tonesOf(2), 0.05, 6).errorFilter
    for (const zero of filterZeros(filter)) {
      // Horner in z⁻¹ at the zero.
      let re = 0
      let im = 0
      const size = zero.re ** 2 + zero.im ** 2
      const inverse = { re: zero.re / size, im: -zero.im / size }
      for (let k = filter.length - 1; k >= 0; k -= 1) {
        const nextRe = re * inverse.re - im * inverse.im + (filter[k] ?? 0)
        im = re * inverse.im + im * inverse.re
        re = nextRe
      }
      expect(Math.hypot(re, im)).toBeLessThan(1e-7)
    }
  })
})

describe('spectralLines', () => {
  it('gives two conjugate points of the unit circle per tone', () => {
    const lines = spectralLines([0.25])
    expect(lines).toHaveLength(2)
    expect(lines[0]?.re).toBeCloseTo(0, 12)
    expect(lines[0]?.im).toBeCloseTo(1, 12)
    expect(lines[1]?.im).toBeCloseTo(-1, 12)
  })
})

describe('filterError', () => {
  it('waits for the filter to fill before it reports an error', () => {
    const error = filterError([1, -1], [3, 5, 4])
    expect(error).toEqual([0, 2, -1])
  })
})
