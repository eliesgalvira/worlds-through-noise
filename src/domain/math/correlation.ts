/**
 * Autocorrelation of one record, built the way the figure builds it: slide
 * a copy of the record by a lag m, multiply the samples that face each
 * other, add the products, divide. Two divisors are in use:
 *   the record length N    (the "biased" estimate of the exercises),
 *   the number of pairs    (the "unbiased" one).
 * Only the first gives a spectrum that cannot go below zero.
 */
import { ar1, gaussian, makeRng } from '@/domain/math/kernel.ts'

export type LagPair = {
  /** Index of the sample of the record. */
  readonly n: number
  /** Index of the sample of the copy it faces, n − m. */
  readonly partner: number
  readonly product: number
}

/** The pairs that face each other when the copy is slid by `lag` samples. */
export function lagPairs(
  x: ReadonlyArray<number>,
  lag: number,
): Array<LagPair> {
  const pairs: Array<LagPair> = []
  for (let n = 0; n < x.length; n += 1) {
    const partner = n - lag
    const here = x[n]
    const there = x[partner]
    if (here !== undefined && there !== undefined && partner >= 0) {
      pairs.push({ n, partner, product: here * there })
    }
  }
  return pairs
}

/** The sum of the products of the pairs at one lag. */
export function lagSum(x: ReadonlyArray<number>, lag: number): number {
  return lagPairs(x, lag).reduce((total, pair) => total + pair.product, 0)
}

/** The sum divided by the record length, whatever the number of pairs. */
export function lagByLength(x: ReadonlyArray<number>, lag: number): number {
  return lagSum(x, lag) / x.length
}

/** The sum divided by the number of pairs that made it. */
export function lagByPairs(x: ReadonlyArray<number>, lag: number): number {
  const pairs = x.length - Math.abs(lag)
  return pairs > 0 ? lagSum(x, lag) / pairs : 0
}

/**
 * Σ r(m) cos(2πfm) over the lags −maxLag … maxLag of a real record: the
 * lags, read by frequency.
 */
export function lagSpectrum(
  lagValue: (lag: number) => number,
  maxLag: number,
  frequency: number,
): number {
  let total = lagValue(0)
  for (let lag = 1; lag <= maxLag; lag += 1) {
    total += 2 * lagValue(lag) * Math.cos(2 * Math.PI * frequency * lag)
  }
  return total
}

/** |Σ x(n) e^{−j2πfn}|²/N: the record itself, matched against a tone. */
export function periodogram(
  x: ReadonlyArray<number>,
  frequency: number,
): number {
  let re = 0
  let im = 0
  x.forEach((value, n) => {
    re += value * Math.cos(2 * Math.PI * frequency * n)
    im -= value * Math.sin(2 * Math.PI * frequency * n)
  })
  return (re * re + im * im) / Math.max(x.length, 1)
}

/**
 * The area under a spectrum over one period, −1/2 ≤ f < 1/2, measured on
 * `points` equally spaced frequencies. For a sum over the lags up to
 * maxLag it is exact as soon as points > 2 maxLag.
 */
export function spectrumArea(
  spectrum: (frequency: number) => number,
  points: number,
): number {
  let total = 0
  for (let index = 0; index < points; index += 1) {
    total += spectrum(-0.5 + index / points)
  }
  return total / points
}

export type SignalKind = 'tone' | 'white' | 'filtered' | 'noisy-tone'

/** The record of the exercise: eight samples of √2 cos(πn/2). */
export const EXERCISE_TONE: ReadonlyArray<number> = Array.from(
  { length: 8 },
  (_, n) => {
    // Period 4: exact values, without the rounding dust of the cosine.
    const phase = n % 4
    return phase === 0 ? Math.SQRT2 : phase === 2 ? -Math.SQRT2 : 0
  },
)

/** Pole of the filtered noise, and what the noisy tone is made of. */
export const FILTER_POLE = 0.85
export const NOISY_TONE = { period: 8, noise: 0.6 } as const

/** A longer record of one of the three signals with different memories. */
export function drawSignal(
  kind: Exclude<SignalKind, 'tone'>,
  seed: number,
  samples: number,
): Array<number> {
  const rng = makeRng(seed)
  if (kind === 'white') {
    return Array.from({ length: samples }, () => gaussian(rng))
  }
  if (kind === 'filtered') {
    return ar1(rng, samples, FILTER_POLE)
  }
  const phase = 2 * Math.PI * rng()
  return Array.from(
    { length: samples },
    (_, n) =>
      Math.SQRT2 * Math.cos((2 * Math.PI * n) / NOISY_TONE.period + phase) +
      NOISY_TONE.noise * gaussian(rng),
  )
}

/** The autocorrelation the law of each signal gives at one lag. */
export function lawLag(kind: SignalKind, lag: number): number {
  const m = Math.abs(lag)
  if (kind === 'tone') {
    return Math.cos((Math.PI * m) / 2)
  }
  if (kind === 'white') {
    return m === 0 ? 1 : 0
  }
  if (kind === 'filtered') {
    return FILTER_POLE ** m
  }
  return (
    Math.cos((2 * Math.PI * m) / NOISY_TONE.period) +
    (m === 0 ? NOISY_TONE.noise ** 2 : 0)
  )
}
