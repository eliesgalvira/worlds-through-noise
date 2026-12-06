import { describe, expect, it } from 'vitest'
import type {
  AdaptiveAlgorithm,
  DescentConfig,
} from '@/domain/math/adaptive.ts'
import {
  DIVERGENCE_LIMIT,
  ar1Correlation,
  ar1EigenvalueSpread,
  blockMeans,
  lmsMisadjustment,
  operationsPerSample,
  powerToDb,
  runAdaptiveFilter,
  steepestDescent,
  symmetricEigenvalues,
} from '@/domain/math/adaptive.ts'
import { ar1, gaussian, makeRng } from '@/domain/math/kernel.ts'

const average = (values: ReadonlyArray<number>) =>
  values.reduce((a, b) => a + b, 0) / values.length

const last = <T>(values: ReadonlyArray<T>): T => {
  const value = values[values.length - 1]
  if (value === undefined) {
    throw new Error('empty array')
  }
  return value
}

describe('symmetricEigenvalues', () => {
  it('solves the 2×2 Toeplitz matrix by hand: r0 ± r1', () => {
    const [big, small] = symmetricEigenvalues([
      [3.675, 3.15],
      [3.15, 3.675],
    ])
    expect(big).toBeCloseTo(6.825, 10)
    expect(small).toBeCloseTo(0.525, 10)
  })

  it('keeps trace and determinant of the AR(1) correlation matrix', () => {
    const a = 0.9
    const eigenvalues = symmetricEigenvalues(ar1Correlation(a, 4))
    expect(eigenvalues.reduce((x, y) => x + y, 0)).toBeCloseTo(4, 10)
    // det of the Q×Q matrix a^|i−j| is (1 − a²)^(Q−1).
    expect(eigenvalues.reduce((x, y) => x * y, 1)).toBeCloseTo(
      (1 - a * a) ** 3,
      10,
    )
  })

  it('gives spread 1 for white input and (1+a)/(1−a) for two taps', () => {
    expect(ar1EigenvalueSpread(0, 4)).toBeCloseTo(1, 10)
    expect(ar1EigenvalueSpread(0.8, 2)).toBeCloseTo(1.8 / 0.2, 8)
  })
})

describe('steepestDescent', () => {
  /** Slides, Example 3: narrowband prediction with spread 13. */
  const bowl: DescentConfig = {
    r0: 3.675,
    r1: 3.15,
    alpha: 0,
    hOpt: [0.75, 0.125],
    mu: 0.1,
    start: [0, 0],
    steps: 400,
  }

  it('reproduces the bounds printed in the slides', () => {
    const run = steepestDescent(bowl)
    expect(run.lambdaMax).toBeCloseTo(6.825, 10)
    expect(run.spread).toBeCloseTo(13, 8)
    expect(run.muMax).toBeCloseTo(0.293, 3)
    // Their μ_opt, 0.2731, carries the rounding of an estimated λ_min.
    expect(Math.abs(run.muOpt - 0.2731)).toBeLessThan(0.002)
    // r_xd = [r(1), r(2)]: its first entry is the r(1) of R_x itself.
    expect(3.675 * 0.75 + 3.15 * 0.125).toBeCloseTo(3.15, 10)
  })

  it('converges just below 2/λ_max and diverges just above it', () => {
    const limit = 2 / 6.825
    const below = steepestDescent({ ...bowl, mu: 0.99 * limit })
    const above = steepestDescent({ ...bowl, mu: 1.01 * limit })
    expect(below.converges).toBe(true)
    expect(last(below.excess)).toBeLessThan(1e-3)
    expect(above.converges).toBe(false)
    expect(last(above.excess)).toBeGreaterThan(10 * (above.excess[0] ?? 0))
    // The slides' own pair: 0.25 converges and 0.2934 does not.
    expect(steepestDescent({ ...bowl, mu: 0.25 }).converges).toBe(true)
    expect(steepestDescent({ ...bowl, mu: 0.2934 }).converges).toBe(false)
  })

  it('contracts each mode by its own factor: z_{k,i} = (1 − μλ_i)^k z_{0,i}', () => {
    const run = steepestDescent({ ...bowl, alpha: 0.4, steps: 12 })
    const z0 = run.modes[0] ?? [0, 0]
    run.modes.forEach((z, k) => {
      expect(z[0]).toBeCloseTo(run.factors[0] ** k * z0[0], 10)
      expect(z[1]).toBeCloseTo(run.factors[1] ** k * z0[1], 10)
    })
    expect(run.factors[0]).toBeCloseTo(1 - 0.1 * (6.825 + 0.4), 10)
  })

  it('equalizes both modes at μ_opt', () => {
    const { muOpt } = steepestDescent(bowl)
    const { factors, spread } = steepestDescent({ ...bowl, mu: muOpt })
    expect(factors[0]).toBeCloseTo(-factors[1], 10)
    expect(factors[1]).toBeCloseTo((spread - 1) / (spread + 1), 10)
  })

  it('with α descends to h_r and pays Σ α²λ_i/(λ_i+α)² c̃_i² for it', () => {
    const alpha = 0.6
    const run = steepestDescent({ ...bowl, alpha, steps: 600 })
    expect(last(run.trajectory)[0]).toBeCloseTo(run.hReg[0], 8)
    expect(last(run.trajectory)[1]).toBeCloseTo(run.hReg[1], 8)
    // (R + αI) h_r = R h_opt.
    expect((3.675 + alpha) * run.hReg[0] + 3.15 * run.hReg[1]).toBeCloseTo(
      3.675 * 0.75 + 3.15 * 0.125,
      10,
    )
    const cSteep = (0.75 + 0.125) / Math.SQRT2
    const cShallow = (0.75 - 0.125) / Math.SQRT2
    const tax = (lambda: number, c: number) =>
      ((alpha ** 2 * lambda) / (lambda + alpha) ** 2) * c * c
    expect(run.excessAtHReg).toBeCloseTo(
      tax(6.825, cSteep) + tax(0.525, cShallow),
      10,
    )
    expect(last(run.excess)).toBeCloseTo(run.excessAtHReg, 8)
    expect(run.spread).toBeCloseTo((6.825 + alpha) / (0.525 + alpha), 10)
    expect(run.muMax).toBeCloseTo(2 / (6.825 + alpha), 10)
  })

  it('stops a divergent run while every coordinate is still finite', () => {
    const run = steepestDescent({ ...bowl, mu: 5, steps: 500 })
    expect(run.trajectory.length).toBeLessThan(500)
    expect(run.trajectory.flat().every(Number.isFinite)).toBe(true)
  })
})

describe('runAdaptiveFilter', () => {
  const channel = [0.6, -0.4, 0.2]
  const scene = (
    steps: number,
    noise: number,
    seed: number,
    pole = 0,
    gain = 1,
  ) => {
    const rng = makeRng(seed)
    const input = ar1(rng, steps + 2, pole).map((x) => gain * x)
    const desired = Array.from({ length: steps }, (_, n) =>
      channel.reduce(
        (acc, c, i) => acc + c * (input[n + 2 - i] ?? 0),
        noise * gaussian(rng),
      ),
    )
    return { input, desired }
  }

  it('does the first LMS, NLMS and RLS updates by hand', () => {
    // x(0) = [2, 1], d(0) = 3, h = 0, so e = 3.
    const first = (algorithm: AdaptiveAlgorithm) =>
      runAdaptiveFilter(algorithm, [1, 2], [3], 2).finalWeights
    expect(first({ kind: 'lms', mu: 0.1 })).toEqual([
      expect.closeTo(0.6, 10),
      expect.closeTo(0.3, 10),
    ])
    expect(first({ kind: 'nlms', mu: 0.5, epsilon: 1 })).toEqual([
      expect.closeTo(0.5, 10),
      expect.closeTo(0.25, 10),
    ])
    // P(0) = I/0.5: u = [4, 2], k = u/(0.9 + 10).
    expect(first({ kind: 'rls', lambda: 0.9, delta: 0.5 })).toEqual([
      expect.closeTo(12 / 10.9, 10),
      expect.closeTo(6 / 10.9, 10),
    ])
  })

  it('identifies a noiseless channel exactly with each algorithm', () => {
    const { input, desired } = scene(1500, 0, 5)
    const algorithms: ReadonlyArray<AdaptiveAlgorithm> = [
      { kind: 'lms', mu: 0.1 },
      { kind: 'nlms', mu: 0.5, epsilon: 1e-3 },
      { kind: 'rls', lambda: 0.99, delta: 0.01 },
    ]
    for (const algorithm of algorithms) {
      const { finalWeights } = runAdaptiveFilter(algorithm, input, desired, 3)
      channel.forEach((c, i) => {
        expect(finalWeights[i]).toBeCloseTo(c, 6)
      })
    }
  })

  it('RLS solves the exponentially weighted normal equations', () => {
    const lambda = 0.95
    const delta = 0.2
    const { input, desired } = scene(40, 0.3, 9)
    const { finalWeights } = runAdaptiveFilter(
      { kind: 'rls', lambda, delta },
      input,
      desired,
      3,
    )
    // R(N) = Σ λ^{N−1−n} x xᵀ + λ^N δ I and r(N) alike: R h must equal r.
    const size = desired.length
    const x = (n: number, i: number) => input[n + 2 - i] ?? 0
    for (let i = 0; i < 3; i += 1) {
      let left = lambda ** size * delta * (finalWeights[i] ?? 0)
      let right = 0
      for (let n = 0; n < size; n += 1) {
        const weight = lambda ** (size - 1 - n)
        const output = finalWeights.reduce((acc, h, j) => acc + h * x(n, j), 0)
        left += weight * x(n, i) * output
        right += weight * x(n, i) * (desired[n] ?? 0)
      }
      expect(left).toBeCloseTo(right, 8)
    }
  })

  it('NLMS ignores the input scale that makes LMS diverge', () => {
    const quiet = scene(800, 0, 4, 0.5)
    const loud = scene(800, 0, 4, 0.5, 4)
    const nlms: AdaptiveAlgorithm = { kind: 'nlms', mu: 0.8, epsilon: 0 }
    const a = runAdaptiveFilter(nlms, quiet.input, quiet.desired, 3)
    const b = runAdaptiveFilter(nlms, loud.input, loud.desired, 3)
    a.weights.forEach((h, n) => {
      h.forEach((value, i) => {
        expect(b.weights[n]?.[i]).toBeCloseTo(value, 8)
      })
    })
    const lms: AdaptiveAlgorithm = { kind: 'lms', mu: 0.1 }
    const calm = runAdaptiveFilter(lms, quiet.input, quiet.desired, 3)
    const blown = runAdaptiveFilter(lms, loud.input, loud.desired, 3)
    expect(calm.divergedAt).toBeNull()
    expect(blown.divergedAt).not.toBeNull()
  })

  it('NLMS is stable for μ̃ < 2 and not for μ̃ > 2', () => {
    const { input, desired } = scene(3000, 0.1, 8)
    const at = (mu: number) =>
      runAdaptiveFilter({ kind: 'nlms', mu, epsilon: 0 }, input, desired, 3)
    expect(at(1.9).divergedAt).toBeNull()
    expect(at(2.2).divergedAt).not.toBeNull()
  })

  it('freezes a divergent run at finite values', () => {
    const { input, desired } = scene(500, 0.1, 2)
    const run = runAdaptiveFilter({ kind: 'lms', mu: 30 }, input, desired, 3)
    expect(run.divergedAt).not.toBeNull()
    expect(run.error).toHaveLength(500)
    expect(run.weights).toHaveLength(500)
    expect(run.error.every(Number.isFinite)).toBe(true)
    expect(run.weights.flat().every(Number.isFinite)).toBe(true)
    expect(last(run.error) ** 2).toBeCloseTo(DIVERGENCE_LIMIT, 3)
  })

  it('LMS misadjustment is (μ/2) tr(R_x) for several taps', () => {
    const mu = 0.02
    const noisePower = 0.25
    const tails = Array.from({ length: 30 }, (_, r) => {
      const { input, desired } = scene(
        4000,
        Math.sqrt(noisePower),
        100 + r,
        0.5,
      )
      const { weights } = runAdaptiveFilter(
        { kind: 'lms', mu },
        input,
        desired,
        3,
      )
      // Excess MSE on the true bowl: Δhᵀ R_x Δh.
      const correlation = ar1Correlation(0.5, 3)
      return average(
        weights.slice(2000).map((h) => {
          const miss = h.map((value, i) => value - (channel[i] ?? 0))
          return miss.reduce(
            (acc, di, i) =>
              acc +
              miss.reduce(
                (row, dj, j) => row + di * dj * (correlation[i]?.[j] ?? 0),
                0,
              ),
            0,
          )
        }),
      )
    })
    const measured = average(tails) / noisePower
    expect(measured / lmsMisadjustment(mu, 3)).toBeGreaterThan(0.9)
    expect(measured / lmsMisadjustment(mu, 3)).toBeLessThan(1.15)
  })
})

describe('blockMeans', () => {
  it('averages consecutive blocks, the last one short', () => {
    expect(blockMeans([1, 3, 5, 7, 10], 2)).toEqual([2, 6, 10])
  })
})

describe('operationsPerSample', () => {
  it('counts the products of the textbook recursions', () => {
    // Two taps, as in the figure of the three algorithms.
    expect(operationsPerSample('lms', 2)).toBe(5)
    expect(operationsPerSample('nlms', 2)).toBe(8)
    expect(operationsPerSample('rls', 2)).toBe(20)
  })

  it('grows with Q for LMS and with Q² for RLS', () => {
    expect(operationsPerSample('lms', 6)).toBe(13)
    expect(operationsPerSample('nlms', 6)).toBe(20)
    expect(operationsPerSample('rls', 6)).toBe(132)
  })
})

describe('powerToDb', () => {
  it('writes a power in decibels and keeps a zero drawable', () => {
    expect(powerToDb(1)).toBeCloseTo(0, 12)
    expect(powerToDb(0.01)).toBeCloseTo(-20, 12)
    expect(powerToDb(4)).toBeCloseTo(6.0206, 4)
    expect(powerToDb(0)).toBe(-120)
  })
})
