import { describe, expect, it } from 'vitest'
import { errorProbability } from '@/domain/math/bayesian.ts'
import {
  leastErrorThreshold,
  operatingPoint,
  rocSlope,
  separationOf,
  thresholdForBudget,
  weightedErrors,
} from '@/domain/math/roc.ts'

describe('spending a false-alarm budget', () => {
  it('lands the threshold where the noise tail equals the budget', () => {
    for (const alpha of [0.005, 0.05, 0.1, 0.3, 0.6]) {
      const threshold = thresholdForBudget(alpha)
      expect(operatingPoint(threshold, 2).pfa).toBeCloseTo(alpha, 6)
    }
    expect(thresholdForBudget(0.1)).toBeCloseTo(1.2816, 3)
  })

  it('catches more than it spends, on a curve above the diagonal', () => {
    for (const threshold of [-2, 0, 1, 2.5]) {
      const { pfa, pd } = operatingPoint(threshold, 1.5)
      expect(pd).toBeGreaterThan(pfa)
    }
  })

  it('buys fewer detections with each extra false alarm', () => {
    const slopes = [0.02, 0.1, 0.3, 0.6].map((alpha) =>
      rocSlope(thresholdForBudget(alpha), 2),
    )
    for (let index = 1; index < slopes.length; index += 1) {
      expect(slopes[index]).toBeLessThan(slopes[index - 1] ?? 0)
    }
  })

  it('has the likelihood ratio at the threshold as its slope', () => {
    const d = 2
    for (const threshold of [0.2, 1, 1.8]) {
      const step = 1e-4
      const a = operatingPoint(threshold + step, d)
      const b = operatingPoint(threshold - step, d)
      expect((b.pd - a.pd) / (b.pfa - a.pfa)).toBeCloseTo(
        rocSlope(threshold, d),
        3,
      )
      expect(rocSlope(threshold, d)).toBeCloseTo(
        Math.exp(d * threshold - (d * d) / 2),
        9,
      )
    }
  })
})

describe('doubling the samples', () => {
  it('multiplies the separation by √2 and leaves the threshold where it was', () => {
    const one = separationOf(4, 1)
    const two = separationOf(8, 1)
    expect(two / one).toBeCloseTo(Math.SQRT2, 12)
    const threshold = thresholdForBudget(0.1)
    const before = operatingPoint(threshold, one)
    const after = operatingPoint(threshold, two)
    expect(after.pfa).toBe(before.pfa)
    expect(before.pd).toBeCloseTo(0.7637, 3)
    expect(after.pd).toBeCloseTo(0.939, 3)
  })
})

describe('weighing the two mistakes by the prior', () => {
  it('adds up to the error probability of the formula sheet', () => {
    const alpha = 0.1
    const d = 2
    for (const prior of [0.1, 0.5, 0.8]) {
      const mine = weightedErrors(thresholdForBudget(alpha), d, prior)
      const theirs = errorProbability({ alpha, distance: d, priorH1: prior })
      expect(mine.total).toBeCloseTo(theirs.total, 6)
      expect(mine.falseAlarms + mine.misses).toBe(mine.total)
    }
  })

  it('lowers the error with more separation for every prior, down to (1 − p)α', () => {
    const threshold = thresholdForBudget(0.1)
    for (const prior of [0.05, 0.2, 0.5, 0.95]) {
      const totals = [1, 2, 3, 6].map(
        (d) => weightedErrors(threshold, d, prior).total,
      )
      for (let index = 1; index < totals.length; index += 1) {
        expect(totals[index]).toBeLessThan(totals[index - 1] ?? 0)
      }
      expect(weightedErrors(threshold, 12, prior).total).toBeCloseTo(
        (1 - prior) * 0.1,
        6,
      )
    }
  })

  it('changes neither the threshold nor the operating point when only the prior moves', () => {
    const threshold = thresholdForBudget(0.1)
    expect(operatingPoint(threshold, 2)).toEqual(operatingPoint(threshold, 2))
    expect(weightedErrors(threshold, 2, 0.2).total).not.toBeCloseTo(
      weightedErrors(threshold, 2, 0.6).total,
      3,
    )
  })

  it('finds the least error where the ROC has slope (1 − p)/p', () => {
    for (const prior of [0.1, 0.3, 0.5, 0.7]) {
      const d = 2
      const best = leastErrorThreshold(d, prior)
      expect(rocSlope(best, d)).toBeCloseTo((1 - prior) / prior, 9)
      const least = weightedErrors(best, d, prior).total
      for (const other of [best - 0.4, best - 0.05, best + 0.05, best + 0.4]) {
        expect(weightedErrors(other, d, prior).total).toBeGreaterThan(least)
      }
    }
    // With equal priors it is halfway between the two piles.
    expect(leastErrorThreshold(2, 0.5)).toBe(1)
  })
})
