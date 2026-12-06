/**
 * The log-likelihood of a level θ read N times in Gaussian noise,
 *   x_n = θ₀ + w_n,  w_n ~ N(0, σ₀²),
 * as a hill over the candidates θ. The hill is drawn by a model that
 * assumes a noise σ, which need not be the σ₀ that generated the readings:
 *   ln f(x; θ) − ln f(x; x̄) = −N (θ − x̄)² / (2σ²).
 * Its curvature N/σ² is the Fisher information, and the bound on the spread
 * of an unbiased estimate is σ/√N, the half width of the hill half a unit
 * below its peak.
 */
import { sampleMean } from '@/domain/math/estimation.ts'
import { gaussianVector, makeRng } from '@/domain/math/kernel.ts'

/** The level behind every reading. */
export const TRUE_LEVEL = 1

/**
 * Unit Gaussian draws, one row per experiment. A noise σ₀ scales them into
 * readings, so changing σ₀ stretches the same experiment and changing the
 * assumed σ leaves the readings untouched.
 */
export function drawUnitExperiments(
  seed: number,
  runs: number,
  readings: number,
): ReadonlyArray<ReadonlyArray<number>> {
  const rng = makeRng(seed)
  return Array.from({ length: runs }, () => gaussianVector(rng, readings))
}

/** The first `count` readings of one experiment, generated with noise σ₀. */
export function readingsFrom(
  unit: ReadonlyArray<number>,
  count: number,
  generatingSigma: number,
): Array<number> {
  return unit.slice(0, count).map((g) => TRUE_LEVEL + generatingSigma * g)
}

/** How far the hill has dropped from its peak at a candidate, in nats. */
export function hillDrop(
  readings: ReadonlyArray<number>,
  candidate: number,
  assumedSigma: number,
): number {
  const peak = sampleMean(readings)
  return (
    (readings.length * (candidate - peak) ** 2) /
    (2 * assumedSigma * assumedSigma)
  )
}

/**
 * The drop one reading adds: (x_n − θ)²/(2σ²) less its share of the drop at
 * the peak. The N shares add up to `hillDrop`.
 */
export function readingDrop(
  reading: number,
  peak: number,
  candidate: number,
  assumedSigma: number,
): number {
  return (
    ((reading - candidate) ** 2 - (reading - peak) ** 2) /
    (2 * assumedSigma * assumedSigma)
  )
}

/** The slope of the hill at a candidate: the score, (N/σ²)(x̄ − θ). */
export function score(
  readings: ReadonlyArray<number>,
  candidate: number,
  assumedSigma: number,
): number {
  return (
    (readings.length * (sampleMean(readings) - candidate)) /
    (assumedSigma * assumedSigma)
  )
}

/** Fisher information N/σ²: minus the slope of the score. */
export function information(count: number, assumedSigma: number): number {
  return count / (assumedSigma * assumedSigma)
}

/**
 * σ/√N: the Cramér–Rao bound as a standard deviation, and the half width of
 * the hill where it has dropped half a unit.
 */
export function boundStd(count: number, assumedSigma: number): number {
  return assumedSigma / Math.sqrt(count)
}

/** Where each repeated experiment puts its peak: its own sample mean. */
export function repeatedPeaks(
  experiments: ReadonlyArray<ReadonlyArray<number>>,
  count: number,
  generatingSigma: number,
): Array<number> {
  return experiments.map((unit) =>
    sampleMean(readingsFrom(unit, count, generatingSigma)),
  )
}

/** Spread of the peaks around the true level, as a root mean square. */
export function peakSpread(peaks: ReadonlyArray<number>): number {
  return Math.sqrt(
    peaks.reduce((total, peak) => total + (peak - TRUE_LEVEL) ** 2, 0) /
      peaks.length,
  )
}
