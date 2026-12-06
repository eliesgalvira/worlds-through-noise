/**
 * Detecting a signal by its power alone. The N samples are real, independent,
 * zero-mean Gaussians of variance σ² without the signal and σ²(1 + SNR) with
 * it, so the energy y = Σ x²(n) is a scaled chi-squared with N degrees of
 * freedom. Against it stands a receiver that knows the waveform and matches
 * it: its statistic is Gaussian, with deflection √(N·SNR).
 *
 * The chi-squared tail is used up to EXACT_SAMPLES_MAX samples, where it is
 * checked against its closed form. Beyond that the Gaussian approximation
 * stands in, and the figure says so.
 */
import {
  chi2Pdf,
  chi2Tail,
  chi2TailInv,
  qFunc,
  qInv,
} from '@/domain/math/kernel.ts'

export const EXACT_SAMPLES_MAX = 512

/** Threshold on the average power y/N, in units of σ², that spends α. */
export function energyThreshold(samples: number, alpha: number): number {
  return chi2TailInv(alpha, samples) / samples
}

/**
 * Pr{y/N above the threshold}: the false alarms with snr = 0, the
 * detections with the signal's snr.
 */
export function energyTail(
  samples: number,
  snr: number,
  threshold: number,
): number {
  return chi2Tail((samples * threshold) / (1 + snr), samples)
}

/** Detection probability of the energy detector at a false-alarm budget α. */
export function energyDetection(
  samples: number,
  snr: number,
  alpha: number,
): number {
  return energyTail(samples, snr, energyThreshold(samples, alpha))
}

/**
 * The same probability with both piles replaced by Gaussians of the same
 * mean and variance: y/N is about N(σᵢ², 2σᵢ⁴/N). With SNR ≪ 1 it becomes
 * Q(Q⁻¹(α) − √(N/2)·SNR).
 */
export function energyDetectionGaussian(
  samples: number,
  snr: number,
  alpha: number,
): number {
  return qFunc((qInv(alpha) - Math.sqrt(samples / 2) * snr) / (1 + snr))
}

/** A receiver that knows the waveform: Q(Q⁻¹(α) − √(N·SNR)). */
export function waveformDetection(
  samples: number,
  snr: number,
  alpha: number,
): number {
  return qFunc(qInv(alpha) - Math.sqrt(samples * snr))
}

/** Density of the average power y/N at p, in units of σ². */
export function averagePowerDensity(
  samples: number,
  snr: number,
  p: number,
): number {
  return (samples * chi2Pdf((samples * p) / (1 + snr), samples)) / (1 + snr)
}

/** How far apart the two piles of each detector stand, in noise widths. */
export function energyDeflection(samples: number, snr: number): number {
  return Math.sqrt(samples / 2) * snr
}

export function waveformDeflection(samples: number, snr: number): number {
  return Math.sqrt(samples * snr)
}

/**
 * The power on a path that lowers it as the record grows:
 * SNR(N) = SNR₀ (N/N₀)^(−exponent).
 */
export function snrOnPath(
  samples: number,
  start: { readonly samples: number; readonly snr: number },
  exponent: number,
): number {
  return start.snr * (samples / start.samples) ** -exponent
}
