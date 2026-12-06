import { describe, expect, it } from 'vitest'
import {
  CIRCULAR,
  PURELY_REAL,
  cost,
  covarianceAfterTurn,
  drawOf,
  measuredRealPower,
  modulus,
  pseudoVarianceOf,
  realPartPower,
  slopeAlong,
  slopesAt,
  stepQuotient,
  turn,
} from '@/domain/math/complex-cloud.ts'
import type { CloudShape } from '@/domain/math/complex-cloud.ts'
import { gaussianVector, makeRng } from '@/domain/math/kernel.ts'

const QUARTER = Math.PI / 2
const angles = [0, 0.3, 0.9, QUARTER, 2.2, 3.7, 5.1]

function draws(shape: CloudShape, phi: number, count: number) {
  const raw = gaussianVector(makeRng(4), 2 * count)
  return Array.from({ length: count }, (_, i) =>
    turn(drawOf(shape, [raw[2 * i] ?? 0, raw[2 * i + 1] ?? 0]), phi),
  )
}

describe('turning a cloud', () => {
  it('keeps the length of every draw', () => {
    const z = { re: 0.7, im: -1.2 }
    for (const phi of angles) {
      expect(modulus(turn(z, phi))).toBeCloseTo(modulus(z), 12)
    }
  })

  it('keeps the total power of the cloud', () => {
    const shape = { balance: 0.8, rho: 0.4 }
    for (const phi of angles) {
      const { a, d } = covarianceAfterTurn(shape, phi)
      expect(a + d).toBeCloseTo(1, 12)
    }
  })
})

describe('a purely real variable, the degenerate cloud', () => {
  it('lies on the real axis', () => {
    for (const z of draws(PURELY_REAL, 0, 50)) {
      expect(Math.abs(z.im)).toBe(0)
    }
  })

  it('gives its real part all the power, then none after a quarter turn', () => {
    expect(realPartPower(PURELY_REAL, 0)).toBe(1)
    expect(realPartPower(PURELY_REAL, QUARTER)).toBeCloseTo(0, 12)
    // In between, the shadow of a segment: cos²φ.
    for (const phi of angles) {
      expect(realPartPower(PURELY_REAL, phi)).toBeCloseTo(
        Math.cos(phi) ** 2,
        12,
      )
    }
  })

  it('puts every draw at exactly zero after the quarter turn', () => {
    for (const z of draws(PURELY_REAL, QUARTER, 50)) {
      expect(Math.abs(z.re)).toBeLessThan(1e-12)
    }
    expect(measuredRealPower(draws(PURELY_REAL, QUARTER, 50))).toBeLessThan(
      1e-24,
    )
  })

  it('never produces a number that is not finite', () => {
    for (const shape of [
      PURELY_REAL,
      { balance: 0, rho: 0 },
      { balance: 0.5, rho: 1 },
      { balance: 0.5, rho: -1 },
    ]) {
      for (const phi of angles) {
        const { a, b, d } = covarianceAfterTurn(shape, phi)
        expect(Number.isFinite(a + b + d)).toBe(true)
        expect(realPartPower(shape, phi)).toBeGreaterThanOrEqual(0)
      }
    }
  })
})

describe('a circular variable', () => {
  it('has no pseudo-variance and keeps half the power at every angle', () => {
    expect(modulus(pseudoVarianceOf(CIRCULAR))).toBe(0)
    for (const phi of angles) {
      expect(realPartPower(CIRCULAR, phi)).toBeCloseTo(0.5, 12)
      expect(covarianceAfterTurn(CIRCULAR, phi).b).toBeCloseTo(0, 12)
    }
  })

  it('measures about half the power on a finite sample, never exactly', () => {
    const measured = angles.map((phi) =>
      measuredRealPower(draws(CIRCULAR, phi, 260)),
    )
    for (const value of measured) {
      expect(value).toBeGreaterThan(0.38)
      expect(value).toBeLessThan(0.62)
    }
    expect(new Set(measured.map((v) => v.toFixed(6))).size).toBeGreaterThan(1)
  })
})

describe('a cloud that is not circular', () => {
  it('breaks the symmetry with correlation alone', () => {
    const tilted = { balance: 0.5, rho: 0.6 }
    expect(modulus(pseudoVarianceOf(tilted))).toBeCloseTo(0.6, 12)
    const powers = angles.map((phi) => realPartPower(tilted, phi))
    expect(Math.max(...powers) - Math.min(...powers)).toBeGreaterThan(0.3)
  })

  it('follows ½σ² + ½Re{e^{j2φ}E{z²}}, twice per turn', () => {
    const shape = { balance: 0.8, rho: 0.4 }
    const p = pseudoVarianceOf(shape)
    for (const phi of angles) {
      const swing = p.re * Math.cos(2 * phi) - p.im * Math.sin(2 * phi)
      expect(realPartPower(shape, phi)).toBeCloseTo(0.5 + 0.5 * swing, 12)
      expect(realPartPower(shape, phi + Math.PI)).toBeCloseTo(
        realPartPower(shape, phi),
        12,
      )
    }
  })

  it('matches what a large sample measures', () => {
    const shape = { balance: 0.8, rho: 0.4 }
    for (const phi of [0, 0.7, 2]) {
      expect(measuredRealPower(draws(shape, phi, 20000))).toBeCloseTo(
        realPartPower(shape, phi),
        1,
      )
    }
  })
})

describe('the slope of a real cost over the complex plane', () => {
  const c = { re: 0.4, im: -0.3 }
  const z = { re: 1.3, im: 0.5 }
  const STEP = 0.05

  it('measures the exact slope with one small step each way', () => {
    // For a quadratic cost the two-sided difference has no error left.
    for (const theta of angles) {
      const exact =
        2 * ((z.re - c.re) * Math.cos(theta) + (z.im - c.im) * Math.sin(theta))
      expect(slopeAlong(c, z, theta, STEP)).toBeCloseTo(exact, 10)
    }
  })

  it('gives a different ratio Δf/Δz for a real and for an imaginary step', () => {
    const real = stepQuotient(c, z, 0, STEP)
    const imaginary = stepQuotient(c, z, QUARTER, STEP)
    expect(real.re).toBeCloseTo(1.8, 10)
    expect(real.im).toBeCloseTo(0, 10)
    expect(imaginary.re).toBeCloseTo(0, 10)
    expect(imaginary.im).toBeCloseTo(-1.6, 10)
  })

  it('packs the two real slopes into ∂f/∂z* = z − c', () => {
    const slopes = slopesAt(c, z, STEP)
    expect(slopes.du).toBeCloseTo(1.8, 10)
    expect(slopes.dv).toBeCloseTo(1.6, 10)
    expect(slopes.conjugate.re).toBeCloseTo(z.re - c.re, 10)
    expect(slopes.conjugate.im).toBeCloseTo(z.im - c.im, 10)
    // ∂f/∂z is its conjugate, as for every real cost.
    expect(slopes.direct.re).toBeCloseTo(slopes.conjugate.re, 12)
    expect(slopes.direct.im).toBeCloseTo(-slopes.conjugate.im, 12)
  })

  it('writes every ratio as ∂f/∂z + ∂f/∂z* e^{−j2θ}', () => {
    const { direct, conjugate } = slopesAt(c, z, STEP)
    for (const theta of angles) {
      const q = stepQuotient(c, z, theta, STEP)
      const cos = Math.cos(2 * theta)
      const sin = Math.sin(2 * theta)
      expect(q.re).toBeCloseTo(
        direct.re + conjugate.re * cos + conjugate.im * sin,
        10,
      )
      expect(q.im).toBeCloseTo(
        direct.im + conjugate.im * cos - conjugate.re * sin,
        10,
      )
    }
  })

  it('points uphill, with half the steepest slope as its length', () => {
    const { conjugate } = slopesAt(c, z, STEP)
    const uphill = Math.atan2(conjugate.im, conjugate.re)
    const steepest = slopeAlong(c, z, uphill, STEP)
    expect(steepest).toBeCloseTo(2 * modulus(conjugate), 10)
    for (const theta of angles) {
      expect(slopeAlong(c, z, theta, STEP)).toBeLessThanOrEqual(
        steepest + 1e-10,
      )
    }
    // Along the level circle the cost does not change.
    expect(slopeAlong(c, z, uphill + QUARTER, STEP)).toBeCloseTo(0, 10)
  })

  it('vanishes at the minimum and nowhere else', () => {
    expect(modulus(slopesAt(c, c, STEP).conjugate)).toBeCloseTo(0, 12)
    expect(cost(c, c)).toBe(0)
    expect(
      modulus(slopesAt(c, { re: 0.5, im: -0.3 }, STEP).conjugate),
    ).toBeGreaterThan(0.05)
  })
})
