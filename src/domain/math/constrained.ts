/**
 * A quadratic form f(h) = hᵀMh on the unit circle, for a symmetric 2×2
 * matrix M. Walking the circle, h = (cos θ, sin θ), the form rises and falls
 * twice per turn. Where a step along the circle changes nothing, the slope
 * ∇f = 2Mh has no part along the circle, so it is parallel to ∇g = 2h, the
 * slope of the constraint g(h) = hᵀh − 1.
 */
import { dot, matVec2 } from '@/domain/math/linear-algebra.ts'
import type { Matrix2, Vector2 } from '@/domain/math/linear-algebra.ts'

export function unitVector(angle: number): Vector2 {
  return [Math.cos(angle), Math.sin(angle)]
}

/** hᵀMh for any vector h. */
export function formValue(matrix: Matrix2, h: Vector2): number {
  return dot(h, matVec2(matrix, h))
}

/** The form at the point of the unit circle in direction θ. */
export function formOnCircle(matrix: Matrix2, angle: number): number {
  return formValue(matrix, unitVector(angle))
}

/**
 * What one step along the circle gains: d/dθ of the form, 2 tᵀMh with t the
 * unit tangent (−sin θ, cos θ). Zero exactly where Mh is parallel to h.
 */
export function gainAlongCircle(matrix: Matrix2, angle: number): number {
  const tangent: Vector2 = [-Math.sin(angle), Math.cos(angle)]
  return 2 * dot(tangent, matVec2(matrix, unitVector(angle)))
}

/**
 * The covariance of noise that is loud along one direction and quiet across
 * it: standard deviations `loud` and `quiet` on axes turned by `angle`.
 */
export function tiltedCovariance(
  angle: number,
  loud: number,
  quiet: number,
): Matrix2 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const a = loud * loud
  const b = quiet * quiet
  return [
    [a * c * c + b * s * s, (a - b) * c * s],
    [(a - b) * c * s, a * s * s + b * c * c],
  ]
}

/** Correlation matrix of two neighbouring samples of a stationary process. */
export function neighbourCorrelation(power: number, lagOne: number): Matrix2 {
  return [
    [power, lagOne],
    [lagOne, power],
  ]
}
