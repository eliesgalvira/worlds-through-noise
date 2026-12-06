/**
 * Estimating a variance from N readings whose mean is not known.
 *   S(c) = Σ (x_n − c)² is smallest at the sample mean x̄, and
 *   S(m) = S(x̄) + N (x̄ − m)² for the true mean m,
 * so distances to x̄ come out too short. The estimate is S(x̄)/d for a
 * divisor d, and over repeated experiments it has a centre, a spread and a
 * mean squared error that depend on d and on the law of the noise.
 */
import { normalInvCdf } from '@/domain/math/distributions.ts'
import { sampleMean } from '@/domain/math/estimation.ts'
import { makeRng } from '@/domain/math/kernel.ts'

/** The law of the noise. Both have zero mean and the same variance. */
export type NoiseLaw = 'gaussian' | 'uniform'

/** E{w⁴}/σ⁴ of each law: what the spread of a sum of squares depends on. */
export const KURTOSIS: Readonly<Record<NoiseLaw, number>> = {
  gaussian: 3,
  uniform: 9 / 5,
}

/** The level every reading measures, and the spread of one reading. */
export const TRUE_MEAN = 5
export const TRUE_VARIANCE = 1

/** Σ (x_n − c)²: the sum of squared distances from the readings to a centre. */
export function sumOfSquares(
  readings: ReadonlyArray<number>,
  centre: number,
): number {
  return readings.reduce((total, x) => total + (x - centre) ** 2, 0)
}

/**
 * What choosing the sample mean as centre hides: N (x̄ − m)², the gap between
 * the sum around the true mean and the sum around the sample mean.
 */
export function centreGap(
  readings: ReadonlyArray<number>,
  trueMean: number,
): number {
  return readings.length * (sampleMean(readings) - trueMean) ** 2
}

/**
 * Uniform draws in (0, 1), one row per experiment: the randomness behind
 * every reading. A law turns each draw into a reading, so the same draws
 * give the Gaussian readings and the uniform ones.
 */
export function drawExperiments(
  seed: number,
  runs: number,
  readings: number,
): ReadonlyArray<ReadonlyArray<number>> {
  const rng = makeRng(seed)
  return Array.from({ length: runs }, () =>
    Array.from({ length: readings }, () =>
      Math.min(Math.max(rng(), 1e-9), 1 - 1e-9),
    ),
  )
}

/** A reading: the true mean plus noise of the given law, from one draw. */
export function readingOf(draw: number, law: NoiseLaw): number {
  const sigma = Math.sqrt(TRUE_VARIANCE)
  const noise =
    law === 'gaussian' ? normalInvCdf(draw) : Math.sqrt(3) * (2 * draw - 1)
  return TRUE_MEAN + sigma * noise
}

/** The first `count` readings of one experiment. */
export function readingsOf(
  draws: ReadonlyArray<number>,
  count: number,
  law: NoiseLaw,
): Array<number> {
  return draws.slice(0, count).map((draw) => readingOf(draw, law))
}

/** S(x̄) of every experiment, each on its first `count` readings. */
export function centredSums(
  experiments: ReadonlyArray<ReadonlyArray<number>>,
  count: number,
  law: NoiseLaw,
): Array<number> {
  return experiments.map((draws) => {
    const readings = readingsOf(draws, count, law)
    return sumOfSquares(readings, sampleMean(readings))
  })
}

export type DivisorMoments = {
  /** Mean of S/d minus the true variance. */
  readonly bias: number
  /** Variance of S/d. */
  readonly variance: number
  /** Mean of (S/d − σ²)²: variance plus bias squared. */
  readonly mse: number
}

/** What the estimates S/d did over the experiments, measured. */
export function divisorMeasured(
  sums: ReadonlyArray<number>,
  divisor: number,
): DivisorMoments {
  const estimates = sums.map((sum) => sum / divisor)
  const mean = sampleMean(estimates)
  const variance =
    estimates.reduce((total, value) => total + (value - mean) ** 2, 0) /
    estimates.length
  const bias = mean - TRUE_VARIANCE
  return { bias, variance, mse: variance + bias * bias }
}

/**
 * The same three numbers from the law. For N independent readings of
 * kurtosis κ, E{S} = (N − 1)σ² and
 * Var{S} = σ⁴ (N − 1)² (κ − (N − 3)/(N − 1)) / N,
 * which is 2(N − 1)σ⁴ for Gaussian readings.
 */
export function divisorTheory(
  count: number,
  divisor: number,
  law: NoiseLaw,
): DivisorMoments {
  const freedom = count - 1
  const sumVariance =
    (TRUE_VARIANCE ** 2 *
      freedom ** 2 *
      (KURTOSIS[law] - (count - 3) / freedom)) /
    count
  const bias = (freedom / divisor - 1) * TRUE_VARIANCE
  const variance = sumVariance / divisor ** 2
  return { bias, variance, mse: variance + bias * bias }
}

/**
 * The divisor of least mean squared error. The error of S/d is
 * E{S²}/d² − 2σ²E{S}/d + σ⁴, smallest at d = E{S²}/(σ²E{S}): N + 1 for
 * Gaussian readings, N − 1/5 + 6/(5N) for uniform ones.
 */
export function bestDivisorTheory(count: number, law: NoiseLaw): number {
  const freedom = count - 1
  return freedom + (freedom * KURTOSIS[law] - (count - 3)) / count
}

/** The same divisor, from the sums the experiments gave. */
export function bestDivisorMeasured(sums: ReadonlyArray<number>): number {
  const first = sampleMean(sums)
  const second = sampleMean(sums.map((sum) => sum * sum))
  return second / (TRUE_VARIANCE * first)
}

/** How many estimates fall in each of `bins` equal cells of [0, max). */
export function pileCounts(
  estimates: ReadonlyArray<number>,
  bins: number,
  max: number,
): { readonly counts: Array<number>; readonly beyond: number } {
  const counts = Array.from({ length: bins }, () => 0)
  let beyond = 0
  for (const value of estimates) {
    const index = Math.floor((value / max) * bins)
    if (index >= 0 && index < bins) {
      counts[index] = (counts[index] ?? 0) + 1
    } else {
      beyond += 1
    }
  }
  return { counts, beyond }
}
