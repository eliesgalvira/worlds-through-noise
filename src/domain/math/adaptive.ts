import { eigSym2 } from '@/domain/math/kernel.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'

/**
 * Adaptive filtering with the course's conventions: the step μ multiplies
 * (R h − r), without the factor 2 of the real gradient, and e(n) = d(n) −
 * hᵀx(n) is the error before the update of sample n.
 */

/** A run whose error power or coefficients pass this size has diverged. */
export const DIVERGENCE_LIMIT = 1e6

/** 10·log₁₀ of a power, floored at −120 dB so a zero stays drawable. */
export function powerToDb(power: number): number {
  return 10 * Math.log10(Math.max(power, 1e-12))
}

function mean(values: ReadonlyArray<number>): number {
  return values.length === 0
    ? 0
    : values.reduce((acc, v) => acc + v, 0) / values.length
}

/** Mean of each block of `size` consecutive values; the last one may be short. */
export function blockMeans(
  values: ReadonlyArray<number>,
  size: number,
): Array<number> {
  const out: Array<number> = []
  for (let start = 0; start < values.length; start += size) {
    out.push(mean(values.slice(start, start + size)))
  }
  return out
}

// --- Correlation matrices -------------------------------------------------

/** Autocorrelation matrix of a unit-power AR(1) input: r(m) = a^|m|. */
export function ar1Correlation(
  pole: number,
  order: number,
): Array<Array<number>> {
  return Array.from({ length: order }, (_, i) =>
    Array.from({ length: order }, (_unused, j) => pole ** Math.abs(i - j)),
  )
}

/** Eigenvalues of a symmetric matrix, largest first (cyclic Jacobi rotations). */
export function symmetricEigenvalues(
  matrix: ReadonlyArray<ReadonlyArray<number>>,
): Array<number> {
  const size = matrix.length
  const m = matrix.map((row) => [...row])
  const at = (i: number, j: number) => m[i]?.[j] ?? 0
  const put = (i: number, j: number, value: number) => {
    const row = m[i]
    if (row !== undefined) {
      row[j] = value
    }
  }
  for (let sweep = 0; sweep < 60; sweep += 1) {
    let offDiagonal = 0
    for (let p = 0; p < size; p += 1) {
      for (let q = p + 1; q < size; q += 1) {
        offDiagonal += at(p, q) ** 2
      }
    }
    if (offDiagonal < 1e-24) {
      break
    }
    for (let p = 0; p < size; p += 1) {
      for (let q = p + 1; q < size; q += 1) {
        const apq = at(p, q)
        if (apq === 0) {
          continue
        }
        const theta = (at(q, q) - at(p, p)) / (2 * apq)
        const t =
          (theta >= 0 ? 1 : -1) /
          (Math.abs(theta) + Math.sqrt(theta * theta + 1))
        const c = 1 / Math.sqrt(t * t + 1)
        const s = t * c
        for (let k = 0; k < size; k += 1) {
          const kp = at(k, p)
          const kq = at(k, q)
          put(k, p, c * kp - s * kq)
          put(k, q, s * kp + c * kq)
        }
        for (let k = 0; k < size; k += 1) {
          const pk = at(p, k)
          const qk = at(q, k)
          put(p, k, c * pk - s * qk)
          put(q, k, s * pk + c * qk)
        }
      }
    }
  }
  return m.map((_, i) => at(i, i)).sort((a, b) => b - a)
}

/** λ_max/λ_min of the `order`-tap correlation matrix of a unit-power AR(1) input. */
export function ar1EigenvalueSpread(pole: number, order: number): number {
  const eigenvalues = symmetricEigenvalues(ar1Correlation(pole, order))
  return (
    (eigenvalues[0] ?? 1) /
    Math.max(eigenvalues[order - 1] ?? 1, Number.EPSILON)
  )
}

// --- Steepest descent on a 2D bowl ----------------------------------------

export type DescentConfig = {
  /** Diagonal and off-diagonal of R_x = [[r0, r1], [r1, r0]]. */
  readonly r0: number
  readonly r1: number
  /** Regularization: the descent uses R_x + αI. */
  readonly alpha: number
  readonly hOpt: Vector2
  readonly mu: number
  readonly start: Vector2
  readonly steps: number
}

export type DescentRun = {
  readonly lambdaMax: number
  readonly lambdaMin: number
  /** Eigenvalue spread of the matrix the descent uses, R_x + αI. */
  readonly spread: number
  /** Unit eigenvectors of λ_max and λ_min. */
  readonly axes: readonly [Vector2, Vector2]
  /** h_r = (R_x + αI)⁻¹ R_x h_opt, where the descent ends when it converges. */
  readonly hReg: Vector2
  /** Δξ(h_r): what the regularization costs on the true bowl, for good. */
  readonly excessAtHReg: number
  readonly muMax: number
  readonly muOpt: number
  /** 1 − μ(λ_i + α) for the steep mode and the shallow one. */
  readonly factors: Vector2
  readonly converges: boolean
  /** h_0 … h_K; shorter than K + 1 only when the run passed the limit. */
  readonly trajectory: ReadonlyArray<Vector2>
  /** z_k = Uᵀ(h_k − h_r): [steep mode, shallow mode]. */
  readonly modes: ReadonlyArray<Vector2>
  /** Δξ(h_k) = (h_k − h_opt)ᵀ R_x (h_k − h_opt), on the true bowl. */
  readonly excess: ReadonlyArray<number>
}

/** h_{k+1} = h_k − μ((R_x + αI) h_k − r_xd), with r_xd = R_x h_opt. */
export function steepestDescent(config: DescentConfig): DescentRun {
  const { r0, r1, alpha, hOpt, mu, start, steps } = config
  const { lambda1: lambdaMax, lambda2: lambdaMin, u1, u2 } = eigSym2(r0, r1, r0)
  const steep = lambdaMax + alpha
  const shallow = lambdaMin + alpha

  const along = (axis: Vector2, v: Vector2) => axis[0] * v[0] + axis[1] * v[1]
  // h_r keeps the fraction λ_i/(λ_i + α) of h_opt along each eigenvector.
  const c1 = (lambdaMax / steep) * along(u1, hOpt)
  const c2 = (lambdaMin / shallow) * along(u2, hOpt)
  const hReg: Vector2 = [c1 * u1[0] + c2 * u2[0], c1 * u1[1] + c2 * u2[1]]

  const excessAt = (h: Vector2) => {
    const d0 = h[0] - hOpt[0]
    const d1 = h[1] - hOpt[1]
    return r0 * d0 * d0 + 2 * r1 * d0 * d1 + r0 * d1 * d1
  }
  const modesAt = (h: Vector2): Vector2 => {
    const miss: Vector2 = [h[0] - hReg[0], h[1] - hReg[1]]
    return [along(u1, miss), along(u2, miss)]
  }

  const rxd: Vector2 = [
    r0 * hOpt[0] + r1 * hOpt[1],
    r1 * hOpt[0] + r0 * hOpt[1],
  ]
  const trajectory: Array<Vector2> = [start]
  let h = start
  for (let k = 0; k < steps; k += 1) {
    const g0 = (r0 + alpha) * h[0] + r1 * h[1] - rxd[0]
    const g1 = r1 * h[0] + (r0 + alpha) * h[1] - rxd[1]
    h = [h[0] - mu * g0, h[1] - mu * g1]
    // Written so that NaN stops the run too.
    if (!(Math.hypot(h[0], h[1]) < DIVERGENCE_LIMIT)) {
      break
    }
    trajectory.push(h)
  }

  const muMax = 2 / steep
  return {
    lambdaMax,
    lambdaMin,
    spread: steep / Math.max(shallow, Number.EPSILON),
    axes: [u1, u2],
    hReg,
    excessAtHReg: excessAt(hReg),
    muMax,
    muOpt: 2 / (steep + shallow),
    factors: [1 - mu * steep, 1 - mu * shallow],
    converges: mu > 0 && mu < muMax,
    trajectory,
    modes: trajectory.map(modesAt),
    excess: trajectory.map(excessAt),
  }
}

// --- LMS, NLMS and RLS ----------------------------------------------------

export type AdaptiveAlgorithm =
  | { readonly kind: 'lms'; readonly mu: number }
  | {
      readonly kind: 'nlms'
      /** Normalized step, stable for 0 < μ̃ < 2 at any input power. */
      readonly mu: number
      /** Keeps the step finite when the input falls silent. */
      readonly epsilon: number
    }
  | {
      readonly kind: 'rls'
      /** Forgetting factor λ in (0, 1]: 1 remembers everything. */
      readonly lambda: number
      /** P(0) = I/δ: small δ means no trust in h(0) = 0. */
      readonly delta: number
    }

export type AlgorithmKind = AdaptiveAlgorithm['kind']

export type AdaptiveRun = {
  /** e(n) = d(n) − h(n)ᵀx(n), before the update of sample n. */
  readonly error: ReadonlyArray<number>
  /** The coefficients that produced e(n), one vector per sample. */
  readonly weights: ReadonlyArray<ReadonlyArray<number>>
  readonly finalWeights: ReadonlyArray<number>
  /** First sample where the run blew up, or null. */
  readonly divergedAt: number | null
}

/**
 * Runs one adaptive filter from h(0) = 0. `input` holds order − 1 samples
 * more than `desired`, so x(n) = [x(n), …, x(n−Q+1)] is full from n = 0 on.
 * A run that blows up is frozen: its error stays at √DIVERGENCE_LIMIT and its
 * coefficients at their last finite values, never NaN.
 */
export function runAdaptiveFilter(
  algorithm: AdaptiveAlgorithm,
  input: ReadonlyArray<number>,
  desired: ReadonlyArray<number>,
  order: number,
): AdaptiveRun {
  const error: Array<number> = []
  const weights: Array<ReadonlyArray<number>> = []
  let h: ReadonlyArray<number> = Array.from({ length: order }, () => 0)
  let p: ReadonlyArray<ReadonlyArray<number>> =
    algorithm.kind === 'rls'
      ? h.map((_, i) =>
          h.map((_unused, j) => (i === j ? 1 / algorithm.delta : 0)),
        )
      : []
  let divergedAt: number | null = null

  for (let n = 0; n < desired.length; n += 1) {
    if (divergedAt !== null) {
      error.push(Math.sqrt(DIVERGENCE_LIMIT))
      weights.push(h)
      continue
    }
    const x = h.map((_, i) => input[n + order - 1 - i] ?? 0)
    const e =
      (desired[n] ?? 0) - h.reduce((acc, hi, i) => acc + hi * (x[i] ?? 0), 0)

    let gain: ReadonlyArray<number>
    if (algorithm.kind === 'rls') {
      const { lambda } = algorithm
      const u = p.map((row) =>
        row.reduce((acc, pij, j) => acc + pij * (x[j] ?? 0), 0),
      )
      const denominator =
        lambda + x.reduce((acc, xi, i) => acc + xi * (u[i] ?? 0), 0)
      gain = u.map((ui) => ui / denominator)
      // k uᵀ is symmetric on paper; u_i u_j / den keeps it so in floats.
      p = p.map((row, i) =>
        row.map(
          (pij, j) =>
            (pij - ((u[i] ?? 0) * (u[j] ?? 0)) / denominator) / lambda,
        ),
      )
    } else {
      const step =
        algorithm.kind === 'lms'
          ? algorithm.mu
          : algorithm.mu /
            (algorithm.epsilon + x.reduce((acc, xi) => acc + xi * xi, 0))
      gain = x.map((xi) => step * xi)
    }

    const next = h.map((hi, i) => hi + (gain[i] ?? 0) * e)
    // Both tests are written so that NaN counts as diverged.
    const alive =
      e * e < DIVERGENCE_LIMIT &&
      next.reduce((acc, hi) => acc + hi * hi, 0) < DIVERGENCE_LIMIT
    if (!alive) {
      divergedAt = n
      error.push(Math.sqrt(DIVERGENCE_LIMIT))
      weights.push(h)
      continue
    }
    error.push(e)
    weights.push(h)
    h = next
  }
  return { error, weights, finalWeights: h, divergedAt }
}

/** Small-step theory of the slides: M = (μ/2) tr(R_x). */
export function lmsMisadjustment(mu: number, trace: number): number {
  return (mu / 2) * trace
}

/**
 * Multiplications and divisions per sample, in the textbook recursions:
 * filter + step·error + update, plus ‖x‖² and its division in NLMS,
 * plus P·x, xᵀu, the gain and the two Q² passes over P in RLS.
 */
export function operationsPerSample(
  kind: AlgorithmKind,
  order: number,
): number {
  switch (kind) {
    case 'lms':
      return 2 * order + 1
    case 'nlms':
      return 3 * order + 2
    case 'rls':
      return 3 * order * order + 4 * order
  }
}
