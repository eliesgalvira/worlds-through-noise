import { describe, expect, it } from 'vitest'
import {
  KURTOSIS,
  TRUE_MEAN,
  TRUE_VARIANCE,
  bestDivisorMeasured,
  bestDivisorTheory,
  centreGap,
  centredSums,
  divisorMeasured,
  divisorTheory,
  drawExperiments,
  pileCounts,
  readingOf,
  readingsOf,
  sumOfSquares,
} from '@/domain/math/divisor.ts'
import type { NoiseLaw } from '@/domain/math/divisor.ts'
import { sampleMean } from '@/domain/math/estimation.ts'

const LAWS: ReadonlyArray<NoiseLaw> = ['gaussian', 'uniform']
const experiments = drawExperiments(7, 2000, 10)
const first = experiments[0] ?? []

describe('the sum of squared distances', () => {
  const readings = readingsOf(first, 6, 'gaussian')
  const mean = sampleMean(readings)

  it('is smallest at the sample mean, not at the true mean', () => {
    const atMean = sumOfSquares(readings, mean)
    for (const shift of [-1, -0.2, -0.01, 0.01, 0.2, 1]) {
      expect(sumOfSquares(readings, mean + shift)).toBeGreaterThan(atMean)
    }
    expect(sumOfSquares(readings, TRUE_MEAN)).toBeGreaterThan(atMean)
  })

  it('exceeds its least value by N times the squared shift of the centre', () => {
    for (const centre of [2, 4.3, TRUE_MEAN, 6.8]) {
      expect(sumOfSquares(readings, centre)).toBeCloseTo(
        sumOfSquares(readings, mean) + readings.length * (centre - mean) ** 2,
        10,
      )
    }
    expect(centreGap(readings, TRUE_MEAN)).toBeCloseTo(
      sumOfSquares(readings, TRUE_MEAN) - sumOfSquares(readings, mean),
      10,
    )
  })

  it('does it on two readings by hand: 1 and 3 around a true mean of 1', () => {
    expect(sumOfSquares([1, 3], 2)).toBe(2)
    expect(sumOfSquares([1, 3], 1)).toBe(4)
    expect(centreGap([1, 3], 1)).toBe(2)
  })
})

describe('the two laws of the noise', () => {
  it('turn the same draw into readings in the same order', () => {
    const draws = [0.05, 0.3, 0.5, 0.8, 0.99]
    for (const law of LAWS) {
      const readings = draws.map((draw) => readingOf(draw, law))
      expect([...readings].sort((a, b) => a - b)).toEqual(readings)
      expect(readingOf(0.5, law)).toBeCloseTo(TRUE_MEAN, 9)
    }
  })

  it.each(LAWS)(
    'give %s readings the stated mean, variance and kurtosis',
    (law) => {
      const all = experiments.flatMap((draws) => readingsOf(draws, 10, law))
      const mean = sampleMean(all)
      const moment = (power: number) =>
        sampleMean(all.map((x) => (x - TRUE_MEAN) ** power))
      expect(mean).toBeCloseTo(TRUE_MEAN, 1)
      expect(moment(2)).toBeCloseTo(TRUE_VARIANCE, 1)
      expect(moment(4) / moment(2) ** 2).toBeCloseTo(KURTOSIS[law], 0)
    },
  )

  it('keeps uniform readings inside ±√3 standard deviations', () => {
    for (const draws of experiments.slice(0, 200)) {
      for (const x of readingsOf(draws, 10, 'uniform')) {
        expect(Math.abs(x - TRUE_MEAN)).toBeLessThanOrEqual(Math.sqrt(3))
      }
    }
  })
})

describe('the estimates S/d over repeated experiments', () => {
  it('centre below the truth by σ²/N when dividing by N, and on it by N − 1', () => {
    for (const count of [3, 6, 10]) {
      expect(divisorTheory(count, count, 'gaussian').bias).toBeCloseTo(
        -TRUE_VARIANCE / count,
        12,
      )
      expect(divisorTheory(count, count - 1, 'gaussian').bias).toBeCloseTo(
        0,
        12,
      )
    }
  })

  it('have the Gaussian variances 2(N−1)σ⁴/N² and 2σ⁴/(N−1)', () => {
    const count = 6
    expect(divisorTheory(count, count, 'gaussian').variance).toBeCloseTo(
      (2 * (count - 1)) / count ** 2,
      12,
    )
    expect(divisorTheory(count, count - 1, 'gaussian').variance).toBeCloseTo(
      2 / (count - 1),
      12,
    )
  })

  it.each(LAWS)('measure what the %s law predicts', (law) => {
    for (const count of [3, 6, 10]) {
      const sums = centredSums(experiments, count, law)
      for (const divisor of [count - 1, count, count + 1]) {
        const measured = divisorMeasured(sums, divisor)
        const theory = divisorTheory(count, divisor, law)
        expect(measured.bias).toBeCloseTo(theory.bias, 1)
        expect(measured.variance / theory.variance).toBeGreaterThan(0.85)
        expect(measured.variance / theory.variance).toBeLessThan(1.15)
        expect(measured.mse).toBeCloseTo(
          measured.variance + measured.bias ** 2,
          12,
        )
      }
    }
  })

  it('rescale one set of sums: the same experiments under every divisor', () => {
    const sums = centredSums(experiments, 6, 'gaussian')
    const byFive = divisorMeasured(sums, 5)
    const byTen = divisorMeasured(sums, 10)
    expect(byTen.variance).toBeCloseTo(byFive.variance / 4, 12)
  })
})

describe('the divisor of least mean squared error', () => {
  it('is N + 1 for Gaussian readings and close to N for uniform ones', () => {
    for (const count of [3, 6, 10]) {
      expect(bestDivisorTheory(count, 'gaussian')).toBeCloseTo(count + 1, 12)
      expect(bestDivisorTheory(count, 'uniform')).toBeCloseTo(
        count - 1 / 5 + 6 / (5 * count),
        12,
      )
    }
    expect(bestDivisorTheory(6, 'uniform')).toBeCloseTo(6, 12)
  })

  it('beats both N − 1 and N in theory, under either law', () => {
    for (const law of LAWS) {
      for (const count of [3, 6, 10]) {
        const best = bestDivisorTheory(count, law)
        const least = divisorTheory(count, best, law).mse
        expect(least).toBeLessThanOrEqual(divisorTheory(count, count, law).mse)
        expect(least).toBeLessThan(divisorTheory(count, count - 1, law).mse)
        for (const nudge of [-0.3, 0.3]) {
          expect(divisorTheory(count, best + nudge, law).mse).toBeGreaterThan(
            least,
          )
        }
      }
    }
  })

  it('is what the experiments of the figure measure, at every N offered', () => {
    for (let count = 3; count <= 10; count += 1) {
      for (const law of LAWS) {
        const measured = bestDivisorMeasured(
          centredSums(experiments, count, law),
        )
        expect(Math.abs(measured - bestDivisorTheory(count, law))).toBeLessThan(
          0.25,
        )
      }
      // The two laws stay apart: the best divisor is a property of the pair.
      expect(
        bestDivisorMeasured(centredSums(experiments, count, 'gaussian')) -
          bestDivisorMeasured(centredSums(experiments, count, 'uniform')),
      ).toBeGreaterThan(0.5)
    }
  })

  it('minimizes the measured error exactly, on the same sums', () => {
    const sums = centredSums(experiments, 6, 'gaussian')
    const best = bestDivisorMeasured(sums)
    const least = divisorMeasured(sums, best).mse
    for (const nudge of [-0.5, -0.05, 0.05, 0.5]) {
      expect(divisorMeasured(sums, best + nudge).mse).toBeGreaterThan(least)
    }
  })
})

describe('pileCounts', () => {
  it('counts every estimate once, in its cell or beyond the axis', () => {
    const { counts, beyond } = pileCounts(
      [0, 0.49, 0.5, 1.2, 3.4, 3.5, 9],
      7,
      3.5,
    )
    expect(counts).toEqual([2, 1, 1, 0, 0, 0, 1])
    expect(beyond).toBe(2)
  })
})
