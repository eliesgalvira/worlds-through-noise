/**
 * A threshold test on one statistic of unit variance: N(0, 1) when there is
 * only noise, N(d, 1) when the signal is present, and "signal" is declared
 * above the threshold. The separation d is √ENR, and ENR = N A²/σ² grows in
 * proportion to the number of samples.
 */
import { normalPdf } from '@/domain/math/distributions.ts'
import { qFunc, qInv } from '@/domain/math/kernel.ts'

export type OperatingPoint = {
  /** False alarms spent: the area of the noise pile above the threshold. */
  readonly pfa: number
  /** Detections caught: the area of the signal pile above the threshold. */
  readonly pd: number
}

export function operatingPoint(
  threshold: number,
  separation: number,
): OperatingPoint {
  return { pfa: qFunc(threshold), pd: qFunc(threshold - separation) }
}

/** The threshold that spends exactly a budget α of false alarms. */
export function thresholdForBudget(alpha: number): number {
  return qInv(alpha)
}

/** Separation √ENR of `samples` samples worth `perSample` of ENR each. */
export function separationOf(samples: number, perSample: number): number {
  return Math.sqrt(samples * perSample)
}

/**
 * The slope of the ROC at a threshold: how many detections one more false
 * alarm buys. It is the likelihood ratio at the threshold, f₁(γ)/f₀(γ).
 */
export function rocSlope(threshold: number, separation: number): number {
  return normalPdf(threshold, separation, 1) / normalPdf(threshold, 0, 1)
}

export type WeightedErrors = {
  /** (1 − p) P_FA: false alarms, as often as there is no signal. */
  readonly falseAlarms: number
  /** p (1 − P_D): misses, as often as there is a signal. */
  readonly misses: number
  readonly total: number
}

/** The error probability of a threshold when the signal has prior p. */
export function weightedErrors(
  threshold: number,
  separation: number,
  prior: number,
): WeightedErrors {
  const { pfa, pd } = operatingPoint(threshold, separation)
  const falseAlarms = (1 - prior) * pfa
  const misses = prior * (1 - pd)
  return { falseAlarms, misses, total: falseAlarms + misses }
}

/**
 * The threshold of least error probability: where the two weighted piles
 * cross, which is where the ROC has slope (1 − p)/p.
 */
export function leastErrorThreshold(separation: number, prior: number): number {
  return separation / 2 + Math.log((1 - prior) / prior) / separation
}
