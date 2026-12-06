import { describe, expect, it } from 'vitest'
import {
  formOnCircle,
  formValue,
  gainAlongCircle,
  neighbourCorrelation,
  tiltedCovariance,
  unitVector,
} from '@/domain/math/constrained.ts'
import { eigSym2 } from '@/domain/math/kernel.ts'
import { inverse2x2 } from '@/domain/math/linear-algebra.ts'
import type { Matrix2 } from '@/domain/math/linear-algebra.ts'

const R = neighbourCorrelation(1.34, 0.755)
const C = tiltedCovariance((20 * Math.PI) / 180, 1.3, 0.5)
const deg = (value: number) => (value * Math.PI) / 180

describe('a quadratic form without a constraint', () => {
  it('grows as the square of the length in every direction', () => {
    for (const angle of [0, 0.4, 1.3, 2.9]) {
      const [x, y] = unitVector(angle)
      const one = formValue(R, [x, y])
      expect(formValue(R, [2 * x, 2 * y])).toBeCloseTo(4 * one, 12)
      expect(formValue(R, [0.5 * x, 0.5 * y])).toBeCloseTo(one / 4, 12)
    }
  })
})

describe('gainAlongCircle', () => {
  it('is the slope of the form as the direction turns', () => {
    const step = 1e-6
    for (const matrix of [R, C, inverse2x2(C)]) {
      for (const angle of [0.1, 0.9, 1.7, 2.6, 4.4]) {
        const slope =
          (formOnCircle(matrix, angle + step) -
            formOnCircle(matrix, angle - step)) /
          (2 * step)
        expect(gainAlongCircle(matrix, angle)).toBeCloseTo(slope, 6)
      }
    }
  })

  it('vanishes on both eigenvectors, the top and the bottom of the walk', () => {
    for (const matrix of [R, C]) {
      const eig = eigSym2(matrix[0][0], matrix[0][1], matrix[1][1])
      const top = Math.atan2(eig.u1[1], eig.u1[0])
      const bottom = Math.atan2(eig.u2[1], eig.u2[0])
      expect(gainAlongCircle(matrix, top)).toBeCloseTo(0, 12)
      expect(gainAlongCircle(matrix, bottom)).toBeCloseTo(0, 12)
      expect(formOnCircle(matrix, top)).toBeCloseTo(eig.lambda1, 12)
      expect(formOnCircle(matrix, bottom)).toBeCloseTo(eig.lambda2, 12)
      // The two directions are a right angle apart.
      expect(Math.abs(Math.cos(top - bottom))).toBeLessThan(1e-12)
    }
  })

  it('does not vanish anywhere else', () => {
    for (let d = 0; d < 180; d += 5) {
      if (d !== 45 && d !== 135) {
        expect(Math.abs(gainAlongCircle(R, deg(d)))).toBeGreaterThan(0.1)
      }
    }
  })

  it('is zero in every direction for a round form', () => {
    const round: Matrix2 = [
      [0.7, 0],
      [0, 0.7],
    ]
    for (let d = 0; d < 360; d += 17) {
      expect(gainAlongCircle(round, deg(d))).toBeCloseTo(0, 12)
      expect(formOnCircle(round, deg(d))).toBeCloseTo(0.7, 12)
    }
  })
})

describe('the two matrices of the figure', () => {
  it('puts the axes of neighbouring samples at 45° whatever the process', () => {
    for (const [power, lagOne] of [
      [1.34, 0.755],
      [2, -0.4],
      [0.6, 0.1],
    ] as const) {
      const eig = eigSym2(power, lagOne, power)
      expect(Math.abs(eig.u1[0])).toBeCloseTo(Math.SQRT1_2, 12)
      expect(Math.abs(eig.u1[1])).toBeCloseTo(Math.SQRT1_2, 12)
    }
  })

  it('tilts the axes of a covariance to the angle asked for', () => {
    const eig = eigSym2(C[0][0], C[0][1], C[1][1])
    expect(eig.lambda1).toBeCloseTo(1.69, 12)
    expect(eig.lambda2).toBeCloseTo(0.25, 12)
    expect(Math.atan2(eig.u1[1], eig.u1[0])).toBeCloseTo(deg(20), 9)
  })

  it('trades the loud axis for the quiet one when the matrix is inverted', () => {
    const inverse = inverse2x2(C)
    const loud = deg(20)
    const quiet = deg(110)
    expect(formOnCircle(C, loud)).toBeGreaterThan(formOnCircle(C, quiet))
    expect(formOnCircle(inverse, quiet)).toBeGreaterThan(
      formOnCircle(inverse, loud),
    )
    // The best distance is 1/λ_min of the noise.
    expect(formOnCircle(inverse, quiet)).toBeCloseTo(1 / 0.25, 9)
    expect(gainAlongCircle(inverse, quiet)).toBeCloseTo(0, 9)
  })
})
