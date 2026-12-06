/**
 * Two observations per trial, x = (x₀, x₁), with Gaussian noise that is loud
 * along one direction and quiet across it, and a pulse that shifts the mean
 * by Δ when it is present. A linear detector scores a trial with y = hᵀx.
 *
 * Whitening is the change of coordinates x̃ = C^(−t/2) x: at t = 1 the noise
 * is round. A detector is carried into the new coordinates by the opposite
 * power, h̃ = C^(t/2) h, because then h̃ᵀx̃ = hᵀx: every trial keeps its
 * score, so whitening alone changes nothing a detector can do.
 */
import { gaussian, makeRng } from '@/domain/math/kernel.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'

export type Noise2 = {
  /** Direction of the loud axis, in radians. */
  readonly angle: number
  /** Standard deviation along the loud axis and across it. */
  readonly loud: number
  readonly quiet: number
}

/** C^p v: each principal component of v times its variance to the power p. */
export function covariancePower(noise: Noise2, v: Vector2, p: number): Vector2 {
  const c = Math.cos(noise.angle)
  const s = Math.sin(noise.angle)
  const along = (v[0] * c + v[1] * s) * noise.loud ** (2 * p)
  const across = (-v[0] * s + v[1] * c) * noise.quiet ** (2 * p)
  return [along * c - across * s, along * s + across * c]
}

/** A point of the plane in coordinates whitened by a share t. */
export function whiten(noise: Noise2, x: Vector2, t: number): Vector2 {
  return covariancePower(noise, x, -t / 2)
}

/** The same detector, written in those coordinates. Not normalized. */
export function carry(noise: Noise2, h: Vector2, t: number): Vector2 {
  return covariancePower(noise, h, t / 2)
}

/** A direction of the whitened view, taken back to the original space. */
export function carryBack(
  noise: Noise2,
  direction: Vector2,
  t: number,
): Vector2 {
  return covariancePower(noise, direction, -t / 2)
}

const dot2 = (a: Vector2, b: Vector2) => a[0] * b[0] + a[1] * b[1]

/** Variance of the score hᵀx under the noise alone: hᵀCh. */
export function scoreVariance(noise: Noise2, h: Vector2): number {
  return dot2(h, covariancePower(noise, h, 1))
}

/**
 * Separation of the two piles of scores, the squared gap between their
 * means in units of their variance: (hᵀΔ)² / hᵀCh.
 */
export function separation(noise: Noise2, shift: Vector2, h: Vector2): number {
  return dot2(h, shift) ** 2 / Math.max(scoreVariance(noise, h), 1e-12)
}

/**
 * The separation of a direction of the whitened view, computed there: the
 * shift and the noise are the whitened ones.
 */
export function separationInView(
  noise: Noise2,
  shift: Vector2,
  direction: Vector2,
  t: number,
): number {
  const mean = dot2(direction, whiten(noise, shift, t))
  const variance = dot2(direction, covariancePower(noise, direction, 1 - t))
  return (mean * mean) / Math.max(variance, 1e-12)
}

/** The best any direction can do: Δᵀ C⁻¹ Δ, the squared Mahalanobis length. */
export function bestSeparation(noise: Noise2, shift: Vector2): number {
  return dot2(shift, covariancePower(noise, shift, -1))
}

/** The direction that reaches it: C⁻¹ Δ. */
export function bestDetector(noise: Noise2, shift: Vector2): Vector2 {
  return covariancePower(noise, shift, -1)
}

export function normalized(v: Vector2): Vector2 {
  const length = Math.hypot(v[0], v[1])
  return length < 1e-12 ? [1, 0] : [v[0] / length, v[1] / length]
}

/** Angle of a direction in degrees, folded into [0, 180). */
export function directionDegrees(v: Vector2): number {
  const degrees = (Math.atan2(v[1], v[0]) * 180) / Math.PI
  return ((degrees % 180) + 180) % 180
}

/**
 * Half the shadow the noise casts on a direction of the view whitened by a
 * share t: the spread of the noise along it. At t = 1 it is 1 everywhere.
 */
export function noiseWidth(
  noise: Noise2,
  direction: Vector2,
  t: number,
): number {
  const u = normalized(direction)
  return Math.sqrt(dot2(u, covariancePower(noise, u, 1 - t)))
}

/** The gap between the two piles of scores, in widths of the noise pile. */
export function gap(noise: Noise2, shift: Vector2, h: Vector2): number {
  return Math.sqrt(separation(noise, shift, h))
}

/**
 * The score of a trial in widths of the noise pile, counted toward the side
 * of the pulse: hᵀx / √(hᵀCh), with the sign that puts the pulse above 0.
 */
export function scoreInWidths(
  noise: Noise2,
  shift: Vector2,
  h: Vector2,
  x: Vector2,
): number {
  const side = dot2(h, shift) < 0 ? -1 : 1
  return (
    (side * dot2(h, x)) / Math.sqrt(Math.max(scoreVariance(noise, h), 1e-12))
  )
}

export type Trials = {
  /** Trials with the noise alone, and trials with the pulse added. */
  readonly alone: ReadonlyArray<Vector2>
  readonly pulse: ReadonlyArray<Vector2>
}

/** `each` trials of each case in the original plane, the same for a seed. */
export function drawTrials(
  seed: number,
  each: number,
  noise: Noise2,
  shift: Vector2,
): Trials {
  const rng = makeRng(seed)
  const c = Math.cos(noise.angle)
  const s = Math.sin(noise.angle)
  const one = (): Vector2 => {
    const along = noise.loud * gaussian(rng)
    const across = noise.quiet * gaussian(rng)
    return [along * c - across * s, along * s + across * c]
  }
  const alone = Array.from({ length: each }, one)
  const pulse = Array.from({ length: each }, (): Vector2 => {
    const n = one()
    return [n[0] + shift[0], n[1] + shift[1]]
  })
  return { alone, pulse }
}

/**
 * The gap two sets of scores show: the distance between their means, in
 * units of the spread they share.
 */
export function measuredGap(
  alone: ReadonlyArray<number>,
  pulse: ReadonlyArray<number>,
): number {
  const mean = (values: ReadonlyArray<number>) =>
    values.reduce((total, value) => total + value, 0) /
    Math.max(values.length, 1)
  const scatter = (values: ReadonlyArray<number>, centre: number) =>
    values.reduce((total, value) => total + (value - centre) ** 2, 0)
  const m0 = mean(alone)
  const m1 = mean(pulse)
  const pooled =
    (scatter(alone, m0) + scatter(pulse, m1)) /
    Math.max(alone.length + pulse.length - 2, 1)
  return Math.abs(m1 - m0) / Math.sqrt(Math.max(pooled, 1e-12))
}

/**
 * The figure's own case: noise loud along 30° and quiet across it, and a
 * pulse halfway between the two axes.
 */
export const COLORED_NOISE: Noise2 = {
  angle: Math.PI / 6,
  loud: 2.1,
  quiet: 0.65,
}
const PULSE_ANGLE = (75 * Math.PI) / 180
export const PULSE_SHIFT: Vector2 = [
  2.6 * Math.cos(PULSE_ANGLE),
  2.6 * Math.sin(PULSE_ANGLE),
]
