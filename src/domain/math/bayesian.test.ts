import { describe, expect, it } from 'vitest'
import {
  bernoulliPosterior,
  betaMode,
  betaPdf,
  boundedLevelPosterior,
  centeredSquares,
  errorProbability,
  integrate,
  lagrangeTangency,
  posteriorSquaredError,
  pseudoVariance,
  rotateSpread,
  sampleSecondMoments,
  varianceEstimatorTheory,
} from '@/domain/math/bayesian.ts'
import {
  binomialPmf,
  linspace,
  normalPdf,
} from '@/domain/math/distributions.ts'
import { normalNormalPosterior } from '@/domain/math/estimation.ts'
import {
  eigSym2,
  gaussianVector,
  makeRng,
  qFunc,
  qInv,
} from '@/domain/math/kernel.ts'
import { inverse2x2 } from '@/domain/math/linear-algebra.ts'
import type { Matrix2, Vector2 } from '@/domain/math/linear-algebra.ts'

/** Grid point where f is largest. */
function argMax(f: (x: number) => number, from: number, to: number): number {
  const grid = linspace(from, to, 20001)
  return grid.reduce((best, x) => (f(x) > f(best) ? x : best), from)
}

describe('Beta density', () => {
  it.each([
    [1, 1],
    [1, 4],
    [2, 6],
    [2.5, 3.5],
    [26, 7],
  ])('Beta(%d, %d) has unit area and mean a/(a+b)', (a, b) => {
    const area = integrate((t) => betaPdf(t, a, b), 0, 1)
    const mean = integrate((t) => t * betaPdf(t, a, b), 0, 1)
    expect(area).toBeCloseTo(1, 6)
    expect(mean).toBeCloseTo(a / (a + b), 6)
  })

  it('matches Beta(2, 6) = 42 θ(1−θ)⁵ written by hand', () => {
    expect(betaPdf(0.3, 2, 6)).toBeCloseTo(42 * 0.3 * 0.7 ** 5, 9)
  })

  it('sends the mode to the wall when the density is monotone', () => {
    expect(betaMode(1, 4)).toBe(0)
    expect(betaMode(4, 1)).toBe(1)
    expect(betaMode(1, 1)).toBeNaN()
  })
})

describe('Bernoulli data with a Beta prior', () => {
  const cases = [
    { trials: 6, ones: 5, alpha: 1, beta: 2 },
    { trials: 6, ones: 5, alpha: 2, beta: 6 },
    { trials: 6, ones: 1, alpha: 1, beta: 4 },
    { trials: 30, ones: 12, alpha: 2, beta: 2 },
  ]

  it.each(cases)(
    'multiplying prior by likelihood gives the closed form: %o',
    (model) => {
      const { trials, ones, alpha, beta } = model
      const exact = bernoulliPosterior(model)
      const product = (t: number) =>
        binomialPmf(ones, trials, t) * betaPdf(t, alpha, beta)
      const evidence = integrate(product, 0, 1)
      const mean = integrate((t) => t * product(t), 0, 1) / evidence
      expect(mean).toBeCloseTo(exact.mmse, 6)
      expect(argMax(product, 0, 1)).toBeCloseTo(exact.map, 4)
      expect(
        integrate((t) => (t - mean) ** 2 * product(t), 0, 1) / evidence,
      ).toBeCloseTo(exact.variance, 6)
      expect(product(0.37) / evidence).toBeCloseTo(
        betaPdf(0.37, exact.a, exact.b),
        5,
      )
    },
  )

  it('reproduces the Nov 2021 midterm: prior (L+1)(1−p)^L gives MAP k/(N+L)', () => {
    const trials = 12
    for (const decay of [1, 3, 5]) {
      expect(betaPdf(0.2, 1, decay + 1)).toBeCloseTo(
        (decay + 1) * 0.8 ** decay,
        9,
      )
      for (const ones of [0, 4, 12]) {
        const { map } = bernoulliPosterior({
          trials,
          ones,
          alpha: 1,
          beta: decay + 1,
        })
        expect(map).toBeCloseTo(ones / (trials + decay), 12)
      }
    }
  })

  it('separates ML, MAP and MMSE in the default state of the figure', () => {
    const post = bernoulliPosterior({ trials: 6, ones: 5, alpha: 1, beta: 2 })
    expect(post.ml).toBeCloseTo(5 / 6, 12)
    expect(post.map).toBeCloseTo(5 / 7, 12)
    expect(post.mmse).toBeCloseTo(6 / 9, 12)
  })

  it('merges MAP and MMSE when the posterior is symmetric', () => {
    const post = bernoulliPosterior({ trials: 6, ones: 5, alpha: 2, beta: 6 })
    expect([post.a, post.b]).toEqual([7, 7])
    expect(post.map).toBeCloseTo(0.5, 12)
    expect(post.mmse).toBeCloseTo(0.5, 12)
  })

  it('has MAP equal to ML under the flat prior', () => {
    const post = bernoulliPosterior({ trials: 9, ones: 2, alpha: 1, beta: 1 })
    expect(post.map).toBeCloseTo(post.ml, 12)
  })

  it('lets the data outvote the prior as N grows', () => {
    const gap = (trials: number) => {
      const post = bernoulliPosterior({
        trials,
        ones: trials / 2,
        alpha: 2,
        beta: 6,
      })
      return Math.abs(post.map - post.ml)
    }
    expect(gap(1000)).toBeLessThan(gap(10) / 20)
  })

  it('charges MAP more expected squared error than MMSE', () => {
    const post = bernoulliPosterior({ trials: 6, ones: 5, alpha: 1, beta: 2 })
    const measured = integrate(
      (t) => (t - post.map) ** 2 * betaPdf(t, post.a, post.b),
      0,
      1,
    )
    expect(posteriorSquaredError(post, post.map)).toBeCloseTo(measured, 6)
    expect(posteriorSquaredError(post, post.map)).toBeGreaterThan(post.variance)
    expect(posteriorSquaredError(post, post.mmse)).toBe(post.variance)
  })
})

describe('bounded voltage: uniform prior on [0, V_G]', () => {
  const walls = { low: 0, high: 5 }

  it('is the Gaussian likelihood cut at the walls, with unit area', () => {
    const post = boundedLevelPosterior({ measured: 4.2, sd: 1, ...walls })
    expect(integrate(post.density, 0, 5)).toBeCloseTo(1, 9)
    expect(post.density(-0.01)).toBe(0)
    expect(post.density(5.01)).toBe(0)
    expect(post.density(3) / post.density(4)).toBeCloseTo(
      normalPdf(4.2, 3, 1) / normalPdf(4.2, 4, 1),
      9,
    )
  })

  it('matches the truncated-Gaussian mean formula', () => {
    const post = boundedLevelPosterior({ measured: 4.2, sd: 1, ...walls })
    const cut = (v: number) => normalPdf(v, 4.2, 1)
    const mass = qFunc(0 - 4.2) - qFunc(5 - 4.2)
    expect(post.mmse).toBeCloseTo(4.2 + (cut(0) - cut(5)) / mass, 5)
  })

  it.each([-2, -0.5, 5.4, 7])(
    'clamps MAP to the wall and keeps MMSE inside for a measured mean of %d',
    (measured) => {
      for (const sd of [0.25, 1, 2]) {
        const post = boundedLevelPosterior({ measured, sd, ...walls })
        expect(post.map).toBe(measured < 0 ? 0 : 5)
        expect(post.mmse).toBeGreaterThan(0)
        expect(post.mmse).toBeLessThan(5)
        expect(post.variance).toBeGreaterThan(0)
        expect(argMax(post.density, 0, 5)).toBeCloseTo(post.map, 6)
      }
    },
  )

  it('agrees with ML when the walls are far away', () => {
    const post = boundedLevelPosterior({ measured: 2.5, sd: 0.25, ...walls })
    expect(post.map).toBe(2.5)
    expect(post.mmse).toBeCloseTo(2.5, 9)
    expect(post.variance).toBeCloseTo(0.0625, 9)
  })
})

describe('Gaussian prior times Gaussian likelihood', () => {
  it('has its mode on its mean', () => {
    const closed = normalNormalPosterior({
      priorMean: 2.5,
      priorSd: 0.8,
      likelihoodMean: 4.2,
      likelihoodSd: 1,
    })
    const product = (t: number) => normalPdf(t, 2.5, 0.8) * normalPdf(4.2, t, 1)
    const evidence = integrate(product, -6, 12)
    expect(integrate((t) => t * product(t), -6, 12) / evidence).toBeCloseTo(
      closed.mean,
      9,
    )
    expect(argMax(product, 0, 6)).toBeCloseTo(closed.mean, 3)
    expect(product(3) / evidence).toBeCloseTo(
      normalPdf(3, closed.mean, closed.sd),
      9,
    )
  })
})

describe('variance estimators S/N, S/(N−1) and S/(N+1)', () => {
  it('has bias −σ²/N when dividing by N and none when dividing by N−1', () => {
    expect(varianceEstimatorTheory(6, 6, 1).bias).toBeCloseTo(-1 / 6, 12)
    expect(varianceEstimatorTheory(10, 10, 3).bias).toBeCloseTo(-0.3, 12)
    expect(varianceEstimatorTheory(6, 5, 1).bias).toBeCloseTo(0, 12)
  })

  it('has the variances 2(N−1)σ⁴/N² and 2σ⁴/(N−1)', () => {
    expect(varianceEstimatorTheory(6, 6, 2).variance).toBeCloseTo(
      (2 * 5 * 4) / 36,
      12,
    )
    expect(varianceEstimatorTheory(6, 5, 2).variance).toBeCloseTo(
      (2 * 4) / 5,
      12,
    )
  })

  it.each([3, 6, 20, 64])(
    'has its lowest MSE at the divisor N+1, with N below N−1 (N = %d)',
    (n) => {
      const mseAt = (divisor: number) =>
        varianceEstimatorTheory(n, divisor, 1).mse
      expect(mseAt(n)).toBeLessThan(mseAt(n - 1))
      expect(mseAt(n + 1)).toBeLessThan(mseAt(n))
      expect(mseAt(n + 1)).toBeLessThan(mseAt(n + 1.01))
      expect(mseAt(n + 1)).toBeLessThan(mseAt(n + 0.99))
    },
  )

  it('gets N+1 from the optimal scaling ρ = θ²/(θ² + σ²) of slide 17', () => {
    const n = 6
    const unbiased = varianceEstimatorTheory(n, n - 1, 1)
    const rho = 1 / (1 + unbiased.variance)
    expect(rho).toBeCloseTo((n - 1) / (n + 1), 12)
    expect(varianceEstimatorTheory(n, n + 1, 1).mse).toBeCloseTo(
      rho * unbiased.variance,
      12,
    )
  })

  it('is what simulated Gaussian experiments measure', () => {
    const rng = makeRng(11)
    const n = 6
    const runs = 40000
    let sum = 0
    let squares = 0
    for (let run = 0; run < runs; run += 1) {
      const s = centeredSquares(gaussianVector(rng, n))
      sum += s
      squares += s * s
    }
    const mean = sum / runs
    const variance = squares / runs - mean * mean
    const theory = varianceEstimatorTheory(n, n, 1)
    expect(mean / n - 1).toBeCloseTo(theory.bias, 2)
    expect(variance / n ** 2).toBeCloseTo(theory.variance, 1)
    expect(mean / (n - 1)).toBeCloseTo(1, 1)
  })
})

describe('complex variables and circular symmetry', () => {
  const skewed = { varRe: 0.8, varIm: 0.2, rho: 0.4 }
  const circular = { varRe: 0.5, varIm: 0.5, rho: 0 }
  const angles = linspace(0, 2 * Math.PI, 25)

  it('has zero pseudo-variance only for equal, uncorrelated halves', () => {
    const size = (s: typeof skewed) => {
      const p = pseudoVariance(s)
      return Math.hypot(p.re, p.im)
    }
    expect(size(circular)).toBe(0)
    expect(size({ ...circular, rho: 0.3 })).toBeCloseTo(0.3, 12)
    expect(size({ varRe: 0.7, varIm: 0.3, rho: 0 })).toBeCloseTo(0.4, 12)
  })

  it('keeps every circular moment under e^{jφ}: Re{z} always has σ²/2', () => {
    for (const phi of angles) {
      const turned = rotateSpread(circular, phi)
      expect(turned.varRe).toBeCloseTo(0.5, 12)
      expect(turned.varIm).toBeCloseTo(0.5, 12)
      expect(turned.rho).toBeCloseTo(0, 12)
    }
  })

  it('moves power between the parts of a non-circular z, never creates any', () => {
    const reals = angles.map((phi) => rotateSpread(skewed, phi).varRe)
    expect(Math.max(...reals) - Math.min(...reals)).toBeGreaterThan(0.5)
    for (const phi of angles) {
      const turned = rotateSpread(skewed, phi)
      expect(turned.varRe + turned.varIm).toBeCloseTo(1, 12)
      // Var(u cos φ − v sin φ), expanded by hand.
      expect(turned.varRe).toBeCloseTo(
        0.8 * Math.cos(phi) ** 2 +
          0.2 * Math.sin(phi) ** 2 -
          2 * 0.4 * Math.sqrt(0.16) * Math.sin(phi) * Math.cos(phi),
        12,
      )
      const before = pseudoVariance(skewed)
      const after = pseudoVariance(turned)
      expect(Math.hypot(after.re, after.im)).toBeCloseTo(
        Math.hypot(before.re, before.im),
        12,
      )
    }
  })

  it('agrees with the moments of rotated samples', () => {
    const rng = makeRng(3)
    const phi = 0.7
    const draws = Array.from({ length: 60000 }, () => {
      const [g = 0, w = 0] = gaussianVector(rng, 2)
      const u = Math.sqrt(0.8) * g
      const v = Math.sqrt(0.2) * (0.4 * g + Math.sqrt(1 - 0.16) * w)
      return {
        re: u * Math.cos(phi) - v * Math.sin(phi),
        im: u * Math.sin(phi) + v * Math.cos(phi),
      }
    })
    const measured = sampleSecondMoments(draws)
    const model = pseudoVariance(rotateSpread(skewed, phi))
    expect(measured.power).toBeCloseTo(1, 1)
    expect(Math.abs(measured.pseudo.re - model.re)).toBeLessThan(0.02)
    expect(Math.abs(measured.pseudo.im - model.im)).toBeLessThan(0.02)
  })

  it('confirms the a* rules: ∂/∂a* = ½(∂/∂Re + j∂/∂Im)', () => {
    // Hermitian R = [[2, 1+j], [1−j, 3]], a = [0.3−0.5j, −0.7+0.2j].
    const a = { re: [0.3, -0.7], im: [-0.5, 0.2] }
    const r = {
      re: [
        [2, 1],
        [1, 3],
      ],
      im: [
        [0, 1],
        [-1, 0],
      ],
    }
    const times = (row: number, v: typeof a) => {
      let re = 0
      let im = 0
      for (let k = 0; k < 2; k += 1) {
        const rr = r.re[row]?.[k] ?? 0
        const ri = r.im[row]?.[k] ?? 0
        re += rr * (v.re[k] ?? 0) - ri * (v.im[k] ?? 0)
        im += rr * (v.im[k] ?? 0) + ri * (v.re[k] ?? 0)
      }
      return { re, im }
    }
    const form = (v: typeof a) =>
      [0, 1].reduce((acc, k) => {
        const rv = times(k, v)
        return acc + (v.re[k] ?? 0) * rv.re + (v.im[k] ?? 0) * rv.im
      }, 0)
    const bump = (part: 're' | 'im', k: number, step: number) => ({
      ...a,
      [part]: a[part].map((x, i) => (i === k ? x + step : x)),
    })
    const step = 1e-5
    const slope = (part: 're' | 'im', k: number) =>
      (form(bump(part, k, step)) - form(bump(part, k, -step))) / (2 * step)
    for (const k of [0, 1]) {
      const expected = times(k, a)
      expect(slope('re', k) / 2).toBeCloseTo(expected.re, 6)
      expect(slope('im', k) / 2).toBeCloseTo(expected.im, 6)
    }
  })
})

describe('Lagrange tangency on the unit circle', () => {
  const c: Matrix2 = [
    [1.34, 0.755],
    [0.755, 1.34],
  ]
  const eig = eigSym2(1.34, 0.755, 1.34)
  const circle = linspace(0, 2 * Math.PI, 721).map(
    (t): Vector2 => [Math.cos(t), Math.sin(t)],
  )

  it('aligns the two gradients exactly at the eigenvectors', () => {
    const top = lagrangeTangency(c, eig.u1)
    const bottom = lagrangeTangency(c, eig.u2)
    expect(top.angle).toBeCloseTo(0, 9)
    expect(top.multiplier).toBeCloseTo(eig.lambda1, 12)
    expect(bottom.angle).toBeCloseTo(0, 9)
    expect(bottom.multiplier).toBeCloseTo(eig.lambda2, 12)
    expect(lagrangeTangency(c, [1, 0]).angle).toBeGreaterThan(0.4)
  })

  it('keeps γ between the eigenvalues all around the circle', () => {
    for (const h of circle) {
      const { multiplier } = lagrangeTangency(c, h)
      expect(multiplier).toBeLessThanOrEqual(eig.lambda1 + 1e-9)
      expect(multiplier).toBeGreaterThanOrEqual(eig.lambda2 - 1e-9)
    }
  })

  it('solves Oct 2025 Ex. 1(g–h): the best codeword is u_min(C), d² = 1/λ_min', () => {
    const inverse = inverse2x2(c)
    const best = circle.reduce((winner, a) =>
      lagrangeTangency(inverse, a).multiplier >
      lagrangeTangency(inverse, winner).multiplier
        ? a
        : winner,
    )
    expect(Math.abs(best[0] * eig.u2[0] + best[1] * eig.u2[1])).toBeCloseTo(
      1,
      9,
    )
    const atMin = lagrangeTangency(inverse, eig.u2)
    expect(atMin.angle).toBeCloseTo(0, 9)
    expect(atMin.multiplier).toBeCloseTo(1 / eig.lambda2, 9)
  })
})

describe('error probability with unknown priors', () => {
  it('equals (1−p)α + p(1−P_D)', () => {
    const { total, falseAlarms, misses } = errorProbability({
      alpha: 0.1,
      distance: 2,
      priorH1: 0.3,
    })
    const pd = qFunc(qInv(0.1) - 2)
    expect(total).toBeCloseTo(0.7 * 0.1 + 0.3 * (1 - pd), 6)
    expect(total).toBe(falseAlarms + misses)
  })

  it('falls as d_M grows, for every prior (Oct 2025 Ex. 1f)', () => {
    for (const priorH1 of [0.05, 0.3, 0.5, 0.95]) {
      for (const alpha of [0.005, 0.1, 0.4]) {
        const curve = linspace(0, 5, 26).map(
          (distance) => errorProbability({ alpha, distance, priorH1 }).total,
        )
        curve.slice(1).forEach((value, i) => {
          expect(value).toBeLessThan(curve[i] ?? Number.NaN)
        })
      }
    }
  })

  it('never falls below the false alarms the budget allows', () => {
    const { total } = errorProbability({
      alpha: 0.1,
      distance: 12,
      priorH1: 0.5,
    })
    expect(total).toBeCloseTo(0.05, 6)
  })
})
