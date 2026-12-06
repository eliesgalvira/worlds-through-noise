/**
 * Several sensors of unequal quality read the same level θ,
 *   x_i = θ + w_i,  w_i ~ N(0, σ_i²), independent.
 * Each reading pulls an estimate toward itself with stiffness 1/σ_i². The
 * pulls cancel at the weighted average, which is the maximum-likelihood
 * estimate, and a Gaussian prior N(μ, σ_θ²) is one more pull from μ.
 */
import { sampleMean } from '@/domain/math/estimation.ts'
import { gaussianVector, makeRng } from '@/domain/math/kernel.ts'

/** The humidity every sensor measures in the repeated experiment. */
export const TRUE_HUMIDITY = 50

export type Prior = { readonly mean: number; readonly sigma: number }

/** Stiffness of a pull: one over the variance. */
export function stiffness(sigma: number): number {
  return 1 / (sigma * sigma)
}

/** The signed pull of each reading on an estimate: (x_i − θ̂)/σ_i². */
export function pulls(
  readings: ReadonlyArray<number>,
  sigmas: ReadonlyArray<number>,
  estimate: number,
): Array<number> {
  return readings.map(
    (reading, i) => (reading - estimate) * stiffness(sigmas[i] ?? 1),
  )
}

/** The pull of a prior on an estimate: (μ − θ̂)/σ_θ². */
export function priorPull(prior: Prior, estimate: number): number {
  return (prior.mean - estimate) * stiffness(prior.sigma)
}

/** The estimate where the pulls cancel, with or without a prior. */
export function balance(
  readings: ReadonlyArray<number>,
  sigmas: ReadonlyArray<number>,
  prior?: Prior,
): number {
  let weighted = prior === undefined ? 0 : prior.mean * stiffness(prior.sigma)
  let total = prior === undefined ? 0 : stiffness(prior.sigma)
  readings.forEach((reading, i) => {
    const weight = stiffness(sigmas[i] ?? 1)
    weighted += reading * weight
    total += weight
  })
  return weighted / total
}

/** Variance of the plain average of independent readings: Σσ_i²/n². */
export function plainVariance(sigmas: ReadonlyArray<number>): number {
  return (
    sigmas.reduce((total, sigma) => total + sigma * sigma, 0) /
    sigmas.length ** 2
  )
}

/**
 * Variance of the weighted average, 1/Σ(1/σ_i²). With a prior it is the
 * posterior variance, 1/(Σ(1/σ_i²) + 1/σ_θ²).
 */
export function balanceVariance(
  sigmas: ReadonlyArray<number>,
  prior?: Prior,
): number {
  return (
    1 /
    sigmas.reduce(
      (total, sigma) => total + stiffness(sigma),
      prior === undefined ? 0 : stiffness(prior.sigma),
    )
  )
}

/** The share of the total stiffness the readings hold against the prior. */
export function dataShare(sigmas: ReadonlyArray<number>, prior: Prior): number {
  const data = sigmas.reduce((total, sigma) => total + stiffness(sigma), 0)
  return data / (data + stiffness(prior.sigma))
}

/**
 * Unit Gaussian draws, one row per repetition and one column per sensor.
 * A sensor's noise scales its column, so making a sensor worse stretches
 * the same repetitions.
 */
export function drawRepetitions(
  seed: number,
  runs: number,
  sensors: number,
): ReadonlyArray<ReadonlyArray<number>> {
  const rng = makeRng(seed)
  return Array.from({ length: runs }, () => gaussianVector(rng, sensors))
}

/** What the sensors read in one repetition. */
export function readingsOf(
  unit: ReadonlyArray<number>,
  sigmas: ReadonlyArray<number>,
): Array<number> {
  return sigmas.map((sigma, i) => TRUE_HUMIDITY + sigma * (unit[i] ?? 0))
}

/** Mean squared distance of a list of estimates to the true humidity. */
export function measuredVariance(estimates: ReadonlyArray<number>): number {
  return (
    estimates.reduce(
      (total, value) => total + (value - TRUE_HUMIDITY) ** 2,
      0,
    ) / estimates.length
  )
}

export type FusionTrial = {
  /** The plain average of every sensor. */
  readonly plain: Array<number>
  /** The weighted average of every sensor. */
  readonly weighted: Array<number>
  /** The weighted average without the first sensor. */
  readonly withoutFirst: Array<number>
}

/** The three estimates in every repetition, on the same readings. */
export function fusionTrial(
  repetitions: ReadonlyArray<ReadonlyArray<number>>,
  sigmas: ReadonlyArray<number>,
): FusionTrial {
  const rest = sigmas.slice(1)
  const plain: Array<number> = []
  const weighted: Array<number> = []
  const withoutFirst: Array<number> = []
  for (const unit of repetitions) {
    const readings = readingsOf(unit, sigmas)
    plain.push(sampleMean(readings))
    weighted.push(balance(readings, sigmas))
    withoutFirst.push(balance(readings.slice(1), rest))
  }
  return { plain, weighted, withoutFirst }
}
