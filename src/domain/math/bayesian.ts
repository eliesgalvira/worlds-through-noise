import { gammaPdf } from '@/domain/math/distributions.ts'
import { qFunc, qInv } from '@/domain/math/kernel.ts'
import { mse } from '@/domain/math/estimation.ts'
import { dot, matVec2 } from '@/domain/math/linear-algebra.ts'
import type { Matrix2, Vector2 } from '@/domain/math/linear-algebra.ts'

/**
 * Exact formulas behind the figures of E5 (posterior, MAP, MMSE), E1 (variance
 * estimators), P3 (Lagrange tangency), P4 (circularity) and D2 (error
 * probability with unknown priors).
 */

/** Composite Simpson rule with `intervals` subintervals (made even). */
export function integrate(
  f: (x: number) => number,
  from: number,
  to: number,
  intervals = 4000,
): number {
  const n = intervals + (intervals % 2)
  const step = (to - from) / n
  let total = f(from) + f(to)
  for (let i = 1; i < n; i += 1) {
    total += (i % 2 === 1 ? 4 : 2) * f(from + i * step)
  }
  return (total * step) / 3
}

/** The three point estimates of one posterior, and its spread. */
export type PosteriorSummary = {
  readonly ml: number
  /** Mode of the posterior. */
  readonly map: number
  /** Mean of the posterior. */
  readonly mmse: number
  /** Posterior variance: the expected squared error of the MMSE estimate. */
  readonly variance: number
}

/**
 * E{(θ − guess)² | x}: what answering `guess` costs on average once x is
 * known. The posterior mean is the guess that makes the second term vanish.
 */
export function posteriorSquaredError(
  { mmse, variance }: PosteriorSummary,
  guess: number,
): number {
  return mse(guess - mmse, variance)
}

/** ln Γ(shape), read off the gamma density: f(1; shape, 1) = e⁻¹/Γ(shape). */
function logGamma(shape: number): number {
  return -1 - Math.log(gammaPdf(1, shape, 1))
}

/** Beta(a, b) density on [0, 1], for shapes of at least 1. */
export function betaPdf(theta: number, a: number, b: number): number {
  if (a < 1 || b < 1) {
    return Number.NaN
  }
  if (theta < 0 || theta > 1) {
    return 0
  }
  const logNormalizer = logGamma(a + b) - logGamma(a) - logGamma(b)
  return Math.exp(logNormalizer) * theta ** (a - 1) * (1 - theta) ** (b - 1)
}

/** Peak of a Beta density. The flat Beta(1, 1) has none. */
export function betaMode(a: number, b: number): number {
  if (a <= 1 && b <= 1) {
    return Number.NaN
  }
  if (a <= 1) {
    return 0
  }
  if (b <= 1) {
    return 1
  }
  return (a - 1) / (a + b - 2)
}

export type BernoulliModel = {
  /** Number of independent 0/1 observations. */
  readonly trials: number
  /** How many of them were 1. */
  readonly ones: number
  /** Shapes of the Beta prior. */
  readonly alpha: number
  readonly beta: number
}

/** The Beta prior times the likelihood θᵏ(1−θ)ᴺ⁻ᵏ is Beta(α + k, β + N − k). */
export function bernoulliPosterior({
  trials,
  ones,
  alpha,
  beta,
}: BernoulliModel): PosteriorSummary & {
  readonly a: number
  readonly b: number
} {
  const a = alpha + ones
  const b = beta + trials - ones
  return {
    a,
    b,
    ml: ones / trials,
    map: betaMode(a, b),
    mmse: a / (a + b),
    variance: (a * b) / ((a + b) ** 2 * (a + b + 1)),
  }
}

/**
 * Posterior of a level known to lie in [low, high] (uniform prior) given the
 * mean of some Gaussian measurements, `sd` being the spread of that mean: the
 * likelihood cut at the walls and rescaled. Moments by numerical integration,
 * with the exponent shifted by its maximum so that a mean far outside the
 * walls does not underflow.
 */
export function boundedLevelPosterior({
  measured,
  sd,
  low,
  high,
}: {
  readonly measured: number
  readonly sd: number
  readonly low: number
  readonly high: number
}): PosteriorSummary & { readonly density: (theta: number) => number } {
  const map = Math.min(Math.max(measured, low), high)
  const shape = (theta: number) =>
    Math.exp(((map - measured) ** 2 - (theta - measured) ** 2) / (2 * sd * sd))
  const mass = integrate(shape, low, high)
  const mmse = integrate((t) => t * shape(t), low, high) / mass
  return {
    ml: measured,
    map,
    mmse,
    variance: integrate((t) => (t - mmse) ** 2 * shape(t), low, high) / mass,
    density: (theta) => (theta < low || theta > high ? 0 : shape(theta) / mass),
  }
}

/** Sum of squared distances to the sample mean. */
export function centeredSquares(samples: ReadonlyArray<number>): number {
  const mean = samples.reduce((acc, x) => acc + x, 0) / samples.length
  return samples.reduce((acc, x) => acc + (x - mean) ** 2, 0)
}

/**
 * Bias, variance and MSE of S/divisor for N Gaussian samples of variance σ²,
 * where S is the sum of squares around the sample mean: S/σ² is chi-squared
 * with N − 1 degrees of freedom, so E{S} = (N−1)σ² and Var{S} = 2(N−1)σ⁴.
 */
export function varianceEstimatorTheory(
  sampleCount: number,
  divisor: number,
  noiseVariance: number,
): { readonly bias: number; readonly variance: number; readonly mse: number } {
  const freedom = sampleCount - 1
  const bias = (freedom / divisor - 1) * noiseVariance
  const variance = (2 * freedom * noiseVariance ** 2) / divisor ** 2
  return { bias, variance, mse: mse(bias, variance) }
}

/** Second-order description of a zero-mean complex variable z = u + jv. */
export type ComplexSpread = {
  readonly varRe: number
  readonly varIm: number
  /** Correlation coefficient between real and imaginary part. */
  readonly rho: number
}

export type ComplexNumber = { readonly re: number; readonly im: number }

/** E{z²} = (σ_u² − σ_v²) + j 2ρσ_uσ_v: zero exactly when z is circular. */
export function pseudoVariance({
  varRe,
  varIm,
  rho,
}: ComplexSpread): ComplexNumber {
  return { re: varRe - varIm, im: 2 * rho * Math.sqrt(varRe * varIm) }
}

/** Spread of e^{jφ}z: E|z|² stays, and E{z²} turns by 2φ. */
export function rotateSpread(
  spread: ComplexSpread,
  phi: number,
): ComplexSpread {
  const total = spread.varRe + spread.varIm
  const { re, im } = pseudoVariance(spread)
  const turnedRe = re * Math.cos(2 * phi) - im * Math.sin(2 * phi)
  const turnedIm = re * Math.sin(2 * phi) + im * Math.cos(2 * phi)
  const varRe = (total + turnedRe) / 2
  const varIm = (total - turnedRe) / 2
  return { varRe, varIm, rho: turnedIm / (2 * Math.sqrt(varRe * varIm)) }
}

/** Sample versions of E|z|² and E{z²}. */
export function sampleSecondMoments(draws: ReadonlyArray<ComplexNumber>): {
  readonly power: number
  readonly pseudo: ComplexNumber
} {
  let power = 0
  let re = 0
  let im = 0
  for (const z of draws) {
    power += z.re * z.re + z.im * z.im
    re += z.re * z.re - z.im * z.im
    im += 2 * z.re * z.im
  }
  const n = draws.length
  return { power: power / n, pseudo: { re: re / n, im: im / n } }
}

/**
 * Lagrange condition for a quadratic form on the unit circle. ∇f ∝ Mh and
 * ∇g ∝ h are parallel exactly at the eigenvectors of M, where the Rayleigh
 * quotient γ = hᵀMh/hᵀh is the eigenvalue.
 */
export function lagrangeTangency(
  matrix: Matrix2,
  h: Vector2,
): {
  readonly gradient: Vector2
  readonly angle: number
  readonly multiplier: number
} {
  const gradient = matVec2(matrix, h)
  const cross = h[0] * gradient[1] - h[1] * gradient[0]
  return {
    gradient,
    // atan2 keeps full precision near zero, where acos would not.
    angle: Math.atan2(Math.abs(cross), dot(h, gradient)),
    multiplier: dot(h, gradient) / dot(h, h),
  }
}

/**
 * P_e = (1−p)α + p·Q(d_M − Q⁻¹(α)): a Neyman-Pearson detector with false-alarm
 * probability α and Mahalanobis distance d_M, when H1 has prior p.
 */
export function errorProbability({
  alpha,
  distance,
  priorH1,
}: {
  readonly alpha: number
  readonly distance: number
  readonly priorH1: number
}): {
  readonly falseAlarms: number
  readonly misses: number
  readonly total: number
} {
  const falseAlarms = (1 - priorH1) * alpha
  const misses = priorH1 * qFunc(distance - qInv(alpha))
  return { falseAlarms, misses, total: falseAlarms + misses }
}
