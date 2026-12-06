import { describe, expect, it } from 'vitest'
import { sampleMean } from '@/domain/math/estimation.ts'
import {
  TRUE_HUMIDITY,
  balance,
  balanceVariance,
  dataShare,
  drawRepetitions,
  fusionTrial,
  measuredVariance,
  plainVariance,
  priorPull,
  pulls,
  readingsOf,
} from '@/domain/math/fusion.ts'

const SIGMAS = [2, 3.5, 5]
const READINGS = [44, 53, 58]
const sum = (values: ReadonlyArray<number>) =>
  values.reduce((total, value) => total + value, 0)

describe('the balance of the pulls', () => {
  it('lies where the signed pulls cancel, and only there', () => {
    const at = balance(READINGS, SIGMAS)
    expect(at).toBeCloseTo(47.48, 2)
    expect(sum(pulls(READINGS, SIGMAS, at))).toBeCloseTo(0, 12)
    expect(sum(pulls(READINGS, SIGMAS, at + 0.5))).toBeLessThan(0)
    expect(sum(pulls(READINGS, SIGMAS, at - 0.5))).toBeGreaterThan(0)
  })

  it('pulls by −1.50, +0.245 and +0.32 from an estimate of 50', () => {
    const at50 = pulls(READINGS, SIGMAS, 50)
    expect(at50[0]).toBeCloseTo(-1.5, 12)
    expect(at50[1]).toBeCloseTo(3 / 12.25, 12)
    expect(at50[2]).toBeCloseTo(0.32, 12)
  })

  it('is the plain average when every sensor is as good', () => {
    expect(balance(READINGS, [3, 3, 3])).toBeCloseTo(sampleMean(READINGS), 12)
    expect(balanceVariance([3, 3, 3])).toBeCloseTo(plainVariance([3, 3, 3]), 12)
  })

  it('sits midway between two equal sensors, and four times nearer the one twice as sharp', () => {
    expect(balance([40, 60], [2, 2])).toBeCloseTo(50, 12)
    // Stiffness 1/σ²: the sharp sensor pulls four times as hard.
    expect(balance([40, 60], [2, 4])).toBeCloseTo(44, 12)
  })
})

describe('the variance of each estimate', () => {
  it('never grows when a sensor is added, however bad it is', () => {
    const without = balanceVariance([3.5, 5])
    for (const first of [0.8, 2, 12, 100]) {
      expect(balanceVariance([first, 3.5, 5])).toBeLessThan(without)
    }
  })

  it('reads 7.78 with a broken first sensor against 8.22 without it', () => {
    expect(balanceVariance([12, 3.5, 5])).toBeCloseTo(7.78, 2)
    expect(balanceVariance([3.5, 5])).toBeCloseTo(8.22, 2)
    // The plain average of the same three pays for the broken one in full.
    expect(plainVariance([12, 3.5, 5])).toBeCloseTo((144 + 12.25 + 25) / 9, 12)
  })

  it('is never above the plain average of the same sensors', () => {
    for (const first of [0.8, 2, 3.5, 6, 12]) {
      const sigmas = [first, 3.5, 5]
      expect(balanceVariance(sigmas)).toBeLessThanOrEqual(
        plainVariance(sigmas) + 1e-12,
      )
    }
  })
})

describe('a prior as one more pull', () => {
  const prior = { mean: 46, sigma: 4 }

  it('moves the balance to the share-weighted mix of data and prior', () => {
    const data = balance(READINGS, SIGMAS)
    const share = dataShare(SIGMAS, prior)
    const withPrior = balance(READINGS, SIGMAS, prior)
    expect(withPrior).toBeCloseTo(share * data + (1 - share) * prior.mean, 12)
    expect(
      sum(pulls(READINGS, SIGMAS, withPrior)) + priorPull(prior, withPrior),
    ).toBeCloseTo(0, 12)
  })

  it('fades as it widens and takes over as it narrows', () => {
    const data = balance(READINGS, SIGMAS)
    expect(balance(READINGS, SIGMAS, { mean: 46, sigma: 1e4 })).toBeCloseTo(
      data,
      4,
    )
    expect(balance(READINGS, SIGMAS, { mean: 46, sigma: 1e-3 })).toBeCloseTo(
      46,
      4,
    )
    expect(dataShare(SIGMAS, { mean: 46, sigma: 1e4 })).toBeCloseTo(1, 6)
  })

  it('always lowers the variance of the result', () => {
    expect(balanceVariance(SIGMAS, prior)).toBeLessThan(balanceVariance(SIGMAS))
  })
})

describe('repeating the measurement', () => {
  const repetitions = drawRepetitions(17, 2000, 3)

  it.each([[[2, 3.5, 5]], [[6, 3.5, 5]], [[12, 3.5, 5]]])(
    'measures the three variances of sensors %j',
    (sigmas) => {
      const trial = fusionTrial(repetitions, sigmas)
      const near = (measured: number, law: number) => {
        expect(measured / law).toBeGreaterThan(0.9)
        expect(measured / law).toBeLessThan(1.1)
      }
      near(measuredVariance(trial.plain), plainVariance(sigmas))
      near(measuredVariance(trial.weighted), balanceVariance(sigmas))
      near(
        measuredVariance(trial.withoutFirst),
        balanceVariance(sigmas.slice(1)),
      )
    },
  )

  it('keeps the weighted estimate ahead of the one without sensor 1, measured', () => {
    for (const first of [2, 6, 12]) {
      const trial = fusionTrial(repetitions, [first, 3.5, 5])
      expect(measuredVariance(trial.weighted)).toBeLessThan(
        measuredVariance(trial.withoutFirst),
      )
      expect(measuredVariance(trial.weighted)).toBeLessThan(
        measuredVariance(trial.plain),
      )
    }
  })

  it('stretches one sensor without touching the others', () => {
    const unit = repetitions[0] ?? []
    const before = readingsOf(unit, [2, 3.5, 5])
    const after = readingsOf(unit, [12, 3.5, 5])
    expect(after.slice(1)).toEqual(before.slice(1))
    expect((after[0] ?? 0) - TRUE_HUMIDITY).toBeCloseTo(
      6 * ((before[0] ?? 0) - TRUE_HUMIDITY),
      10,
    )
  })
})
