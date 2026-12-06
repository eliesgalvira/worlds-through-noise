/**
 * Finding the frequency of a complex tone in complex white noise,
 *   x(n) = A e^{j(2πf₀n + φ)} + w(n),  n = 0 … N − 1,
 * by maximum likelihood. For a candidate f every sample is turned back by
 * its own phase 2πfn and the turned samples are added:
 *   X(f)/N = (1/N) Σ x(n) e^{−j2πfn}.
 * At the tone's frequency the terms line up and the sum is the amplitude.
 * The estimate is the candidate with the longest sum, the peak of
 * |X(f)|²/N.
 */
import {
  complexPeriodogramAt,
  complexToneInNoise,
  makeRng,
} from '@/domain/math/kernel.ts'
import type { ComplexSignal } from '@/domain/math/kernel.ts'

export type Complex = { readonly re: number; readonly im: number }

/** The tone every record holds. Its frequency is what the search is for. */
export const TONE = { frequency: 0.21, amplitude: 1, phase: 1.1 }

/** The candidates the search looks at, in cycles per sample. */
export const BAND = { from: 0, to: 0.5 }

/**
 * One record of `count` samples with noise of standard deviation `sigma`.
 * A seed fixes the noise draws, sample after sample, so a shorter record is
 * the beginning of a longer one and more noise is the same noise, louder.
 */
export function recordOf(
  seed: number,
  count: number,
  sigma: number,
): ComplexSignal {
  return complexToneInNoise(
    makeRng(seed),
    count,
    TONE.amplitude,
    TONE.frequency,
    sigma,
    TONE.phase,
  )
}

/**
 * The running sum of the turned-back samples, each divided by N: N + 1
 * points from the origin, laid head to tail. The last one is X(f)/N.
 */
export function chain(
  signal: ComplexSignal,
  frequency: number,
): Array<Complex> {
  const count = signal.re.length
  const points: Array<Complex> = [{ re: 0, im: 0 }]
  let re = 0
  let im = 0
  for (let n = 0; n < count; n += 1) {
    const angle = 2 * Math.PI * frequency * n
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const xr = signal.re[n] ?? 0
    const xi = signal.im[n] ?? 0
    // (xr + j xi)(c − j s) / N
    re += (xr * c + xi * s) / count
    im += (xi * c - xr * s) / count
    points.push({ re, im })
  }
  return points
}

/** |X(f)|/N: the length of the chain from its start to its end. */
export function chainLength(signal: ComplexSignal, frequency: number): number {
  const points = chain(signal, frequency)
  const end = points[points.length - 1] ?? { re: 0, im: 0 }
  return Math.hypot(end.re, end.im)
}

/** The match |X(f)|²/N the search maximizes: N times the squared length. */
export function match(signal: ComplexSignal, frequency: number): number {
  return complexPeriodogramAt(signal, frequency)
}

const GOLDEN = (Math.sqrt(5) - 1) / 2

/**
 * The candidate with the highest match in the band: a grid of eight points
 * per 1/N finds the highest lobe, and a golden-section search inside it
 * finds its top.
 */
export function mlFrequency(signal: ComplexSignal): {
  readonly frequency: number
  readonly height: number
} {
  const count = signal.re.length
  const cells = Math.max(16, Math.ceil((BAND.to - BAND.from) * 8 * count))
  const step = (BAND.to - BAND.from) / cells
  let best = BAND.from
  let top = -1
  for (let i = 0; i <= cells; i += 1) {
    const f = BAND.from + i * step
    const value = match(signal, f)
    if (value > top) {
      top = value
      best = f
    }
  }
  let lo = Math.max(BAND.from, best - step)
  let hi = Math.min(BAND.to, best + step)
  for (let pass = 0; pass < 44; pass += 1) {
    const a = hi - GOLDEN * (hi - lo)
    const b = lo + GOLDEN * (hi - lo)
    if (match(signal, a) > match(signal, b)) {
      hi = b
    } else {
      lo = a
    }
  }
  const frequency = (lo + hi) / 2
  return { frequency, height: match(signal, frequency) }
}

/**
 * The Cramér–Rao bound on the frequency of a complex tone whose amplitude
 * and phase are unknown too, as a standard deviation:
 * σ² = 6 / (4π² SNR N (N² − 1)), with SNR = |A|²/σ_w².
 */
export function frequencyBoundStd(count: number, sigma: number): number {
  const snr = (TONE.amplitude * TONE.amplitude) / (sigma * sigma)
  return Math.sqrt(
    6 / (4 * Math.PI * Math.PI * snr * count * (count * count - 1)),
  )
}

/** The estimate of every one of `runs` records drawn at these settings. */
export function repeatedEstimates(
  seed: number,
  runs: number,
  count: number,
  sigma: number,
): Array<number> {
  return Array.from(
    { length: runs },
    (_, run) => mlFrequency(recordOf(seed + run, count, sigma)).frequency,
  )
}

export type SearchSummary = {
  /** Root mean square error of all the estimates. */
  readonly rmse: number
  /** Estimates further than 1/N from the tone: a peak that is not its lobe. */
  readonly falsePeaks: number
  /** Root mean square error of the others, or NaN when there are none. */
  readonly rmseNear: number
}

/** How a list of estimates did against the true frequency. */
export function summarize(
  estimates: ReadonlyArray<number>,
  count: number,
): SearchSummary {
  const errors = estimates.map((f) => f - TONE.frequency)
  const near = errors.filter((error) => Math.abs(error) <= 1 / count)
  const rms = (values: ReadonlyArray<number>) =>
    values.length === 0
      ? Number.NaN
      : Math.sqrt(
          values.reduce((total, value) => total + value * value, 0) /
            values.length,
        )
  return {
    rmse: rms(errors),
    falsePeaks: errors.length - near.length,
    rmseNear: rms(near),
  }
}
