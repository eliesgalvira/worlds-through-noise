import { describe, expect, it } from 'vitest'
import {
  bernoulliPosterior,
  betaPdf,
  boundedLevelPosterior,
  posteriorSquaredError,
} from '@/domain/math/bayesian.ts'
import { normalCdf, normalPdf } from '@/domain/math/distributions.ts'
import {
  bestHit,
  cumulativeOf,
  hitProbability,
} from '@/domain/math/posterior.ts'

const UNIT = { min: 0, max: 1 }

describe('cumulativeOf', () => {
  it('runs from 0 to 1 over the support and is flat outside it', () => {
    const cumulative = cumulativeOf((t) => betaPdf(t, 6, 3), UNIT)
    expect(cumulative(-0.2)).toBe(0)
    expect(cumulative(0)).toBe(0)
    expect(cumulative(1)).toBe(1)
    expect(cumulative(1.4)).toBe(1)
    expect(cumulative(0.3)).toBeLessThan(cumulative(0.6))
  })

  it('matches the Beta(1, 2) law written by hand: 2θ − θ²', () => {
    const cumulative = cumulativeOf((t) => betaPdf(t, 1, 2), UNIT)
    for (const theta of [0.1, 0.37, 0.5, 0.9]) {
      expect(cumulative(theta)).toBeCloseTo(2 * theta - theta ** 2, 5)
    }
  })

  it('matches the Gaussian law on a wide support', () => {
    const cumulative = cumulativeOf((t) => normalPdf(t, 2, 1), {
      min: -6,
      max: 10,
    })
    for (const theta of [0.5, 2, 3.3]) {
      expect(cumulative(theta)).toBeCloseTo(normalCdf(theta, 2, 1), 4)
    }
  })
})

describe('the report that pays the squared error', () => {
  const posterior = bernoulliPosterior({
    trials: 6,
    ones: 5,
    alpha: 1,
    beta: 2,
  })

  it('is cheapest at the mean, where it costs the posterior variance', () => {
    expect(posteriorSquaredError(posterior, posterior.mmse)).toBeCloseTo(
      posterior.variance,
      12,
    )
    for (const shift of [-0.2, -0.01, 0.01, 0.2]) {
      expect(
        posteriorSquaredError(posterior, posterior.mmse + shift),
      ).toBeGreaterThan(posterior.variance)
    }
  })

  it('charges the peak the squared gap between peak and mean', () => {
    // Beta(6, 3): peak 5/7, mean 2/3.
    expect(posterior.map).toBeCloseTo(5 / 7, 12)
    expect(posterior.mmse).toBeCloseTo(2 / 3, 12)
    expect(
      posteriorSquaredError(posterior, posterior.map) - posterior.variance,
    ).toBeCloseTo((5 / 7 - 2 / 3) ** 2, 12)
  })
})

describe('the report that must be a hit', () => {
  const posterior = bernoulliPosterior({
    trials: 6,
    ones: 5,
    alpha: 1,
    beta: 2,
  })
  const cumulative = cumulativeOf(
    (t) => betaPdf(t, posterior.a, posterior.b),
    UNIT,
  )

  it('is a hit with probability near 2ε times the density, for a small window', () => {
    const halfWidth = 0.01
    for (const guess of [0.4, 0.6, posterior.map]) {
      expect(hitProbability(cumulative, guess, halfWidth)).toBeCloseTo(
        2 * halfWidth * betaPdf(guess, posterior.a, posterior.b),
        3,
      )
    }
  })

  it('is best at the peak as the window shrinks', () => {
    for (const halfWidth of [0.05, 0.02, 0.01]) {
      const best = bestHit(cumulative, UNIT, halfWidth)
      expect(Math.abs(best.guess - posterior.map)).toBeLessThan(
        halfWidth * 0.6 + 0.003,
      )
      expect(best.probability).toBeGreaterThanOrEqual(
        hitProbability(cumulative, posterior.mmse, halfWidth),
      )
    }
  })

  it('beats the mean with the peak for every narrow window', () => {
    for (const halfWidth of [0.01, 0.03, 0.06]) {
      expect(
        hitProbability(cumulative, posterior.map, halfWidth),
      ).toBeGreaterThan(hitProbability(cumulative, posterior.mmse, halfWidth))
    }
  })

  it('never exceeds 1, and reaches it when the window covers the support', () => {
    expect(hitProbability(cumulative, 0.5, 0.6)).toBeCloseTo(1, 12)
    expect(bestHit(cumulative, UNIT, 0.6).probability).toBeCloseTo(1, 12)
  })

  it('agrees with the mean when the posterior is symmetric', () => {
    const symmetric = bernoulliPosterior({
      trials: 6,
      ones: 5,
      alpha: 2,
      beta: 6,
    })
    const law = cumulativeOf((t) => betaPdf(t, symmetric.a, symmetric.b), UNIT)
    expect(symmetric.map).toBeCloseTo(symmetric.mmse, 12)
    expect(bestHit(law, UNIT, 0.05).guess).toBeCloseTo(0.5, 3)
  })
})

describe('a posterior against a wall', () => {
  const wall = boundedLevelPosterior({ measured: 6, sd: 1, low: 0, high: 5 })
  const support = { min: 0, max: 5 }
  const cumulative = cumulativeOf(wall.density, support)

  it('has its peak on the wall and its mean inside', () => {
    expect(wall.map).toBe(5)
    expect(wall.mmse).toBeLessThan(5)
    expect(wall.mmse).toBeGreaterThan(4)
    expect(wall.ml).toBe(6)
  })

  it('gives the best hit against the wall: the window cannot pass it', () => {
    const halfWidth = 0.2
    const best = bestHit(cumulative, support, halfWidth)
    expect(best.guess).toBeGreaterThanOrEqual(5 - halfWidth - 0.01)
    expect(best.probability).toBeCloseTo(
      cumulative(5) - cumulative(5 - 2 * halfWidth),
      3,
    )
  })
})
