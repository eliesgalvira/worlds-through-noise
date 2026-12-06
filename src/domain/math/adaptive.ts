import { ar1, eigSym2, gaussian, makeRng } from '@/domain/math/kernel.ts'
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

/** hᵀ R h: the power of a unit-power AR(1) input after the filter h. */
function ar1OutputPower(taps: ReadonlyArray<number>, pole: number): number {
  return taps.reduce(
    (acc, hi, i) =>
      acc +
      taps.reduce((row, hj, j) => row + hi * hj * pole ** Math.abs(i - j), 0),
    0,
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
 * Multiplications and divisions per sample, as `runAdaptiveFilter` spends
 * them: filter + step·error + update, plus ‖x‖² and its division in NLMS,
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

// --- Scalar canceller (Final Jun 2026, Ex. 2 with α = 0) ------------------

/** ξ_min of the canceller: the music power P_s, 1 by construction. */
export const CANCELLER_XI_MIN = 1

/** Power of the reference y(n) = w(n), also tr(R_y): one coefficient. */
export const CANCELLER_REFERENCE_POWER = 1

/** What the gain of the jackhammer, and with it h_opt(n), does over the run. */
export type CancellerWorld = 'still' | 'drift' | 'jump'

/** Period of the drifting optimum, in samples. */
const DRIFT_PERIOD = 1400

export function cancellerOptimum(
  world: CancellerWorld,
  n: number,
  steps: number,
): number {
  switch (world) {
    case 'still':
      return 1
    case 'drift':
      return 1 + 0.45 * Math.sin((2 * Math.PI * n) / DRIFT_PERIOD)
    case 'jump':
      return n < steps / 2 ? 1 : 0.4
  }
}

export type CancellerRun = {
  /** h(n), the coefficient in use at sample n. */
  readonly h: ReadonlyArray<number>
  /** |z(n)|² */
  readonly errorPower: ReadonlyArray<number>
  /** Jackhammer power left in z(n): ((h_opt(n) − h(n)) w(n))². */
  readonly residualPower: ReadonlyArray<number>
  readonly divergedAt: number | null
}

/**
 * x = s + h_opt(n)·w, y = w, z = x − h·y and h(n+1) = h(n) + μ y(n) z(n).
 * The music s is a tone of power 0.7 and random phase plus noise of power
 * 0.3, so P_s = 1 exactly; w is white Gaussian of power 1.
 */
export function runCanceller(
  mu: number,
  world: CancellerWorld,
  steps: number,
  seed: number,
): CancellerRun {
  const rng = makeRng(seed)
  const phase = 2 * Math.PI * rng()
  const reference: Array<number> = []
  const primary: Array<number> = []
  for (let n = 0; n < steps; n += 1) {
    const music =
      Math.sqrt(2 * 0.7) * Math.sin(2 * Math.PI * 0.023 * n + phase) +
      Math.sqrt(0.3) * gaussian(rng)
    const w = gaussian(rng)
    reference.push(w)
    primary.push(music + cancellerOptimum(world, n, steps) * w)
  }
  const run = runAdaptiveFilter({ kind: 'lms', mu }, reference, primary, 1)
  const h = run.weights.map((taps) => taps[0] ?? 0)
  return {
    h,
    errorPower: run.error.map((z) => z * z),
    residualPower: h.map((value, n) =>
      run.divergedAt !== null && n >= run.divergedAt
        ? DIVERGENCE_LIMIT
        : ((cancellerOptimum(world, n, steps) - value) * (reference[n] ?? 0)) **
          2,
    ),
    divergedAt: run.divergedAt,
  }
}

export type CancellerEnsemble = {
  /** The realization drawn as "one run". */
  readonly single: CancellerRun
  readonly optimum: ReadonlyArray<number>
  /** E|z(n)|² estimated over the runs. */
  readonly mse: ReadonlyArray<number>
  /** Jackhammer power left at the output over the last 30% of every run. */
  readonly residualTail: number
  /** Measured (ξ − ξ_min)/ξ_min over the same window. */
  readonly misadjustment: number
  /** Measured P_s / P_noise at the output over the same window. */
  readonly outputSnr: number
  /** RMS of h(n) − h_opt(n) over the second half of every run. */
  readonly trackingRmse: number
  readonly divergedRuns: number
}

export function cancellerEnsemble(
  mu: number,
  world: CancellerWorld,
  steps: number,
  runs: number,
  seed: number,
): CancellerEnsemble {
  const all = Array.from({ length: runs }, (_, r) =>
    runCanceller(mu, world, steps, seed * 1000 + r),
  )
  const optimum = Array.from({ length: steps }, (_, n) =>
    cancellerOptimum(world, n, steps),
  )
  const tailStart = Math.floor(0.7 * steps)
  const half = Math.floor(steps / 2)
  const residualTail = mean(
    all.map((run) => mean(run.residualPower.slice(tailStart))),
  )
  return {
    single: all[0] ?? runCanceller(mu, world, steps, seed * 1000),
    optimum,
    mse: optimum.map((_, n) => mean(all.map((run) => run.errorPower[n] ?? 0))),
    residualTail,
    // The music is independent of the residual, so ξ − ξ_min is its power.
    misadjustment: residualTail / CANCELLER_XI_MIN,
    outputSnr: CANCELLER_XI_MIN / Math.max(residualTail, 1e-12),
    trackingRmse: Math.sqrt(
      mean(
        all.map((run) =>
          mean(
            run.h
              .slice(half)
              .map((h, i) => (h - (optimum[half + i] ?? 0)) ** 2),
          ),
        ),
      ),
    ),
    divergedRuns: all.filter((run) => run.divergedAt !== null).length,
  }
}

// --- LMS, NLMS and RLS on the same identification problem -----------------

/** Taps of the unknown channel before and after the optional switch. */
export const BENCHMARK_CHANNELS = {
  before: [0.8, -0.5, 0.3, 0.2],
  after: [-0.3, 0.7, 0.5, -0.4],
}

export const BENCHMARK_ORDER = BENCHMARK_CHANNELS.before.length

/** Power of the noise v(n) in d(n) = cᵀx(n) + v(n): −20 dB. */
export const BENCHMARK_XI_MIN = 0.01

export type BenchmarkScenario = {
  /** AR(1) pole of the unit-power input. */
  readonly pole: number
  /** The input power is multiplied by 4 from n = N/2 on. */
  readonly powerJump: boolean
  /** The channel changes at n = N/2. */
  readonly channelSwitch: boolean
  readonly steps: number
  readonly runs: number
  readonly seed: number
}

type BenchmarkRealization = {
  readonly input: ReadonlyArray<number>
  readonly desired: ReadonlyArray<number>
}

/** The realizations every algorithm is run on, and the channel behind them. */
export type BenchmarkData = {
  readonly steps: number
  readonly realizations: ReadonlyArray<BenchmarkRealization>
  /** c(n), one entry per sample. */
  readonly channel: ReadonlyArray<ReadonlyArray<number>>
}

export type BenchmarkCurve = {
  /** Ensemble average of e²(n). */
  readonly mse: ReadonlyArray<number>
  /** Ensemble average of ‖h(n) − c(n)‖². */
  readonly misalignment: ReadonlyArray<number>
  /** Mean of `mse` over the last fifth of the run. */
  readonly finalMse: number
  readonly divergedRuns: number
}

/** d(n) = cᵀx(n) + v(n) with AR(1) input: one system to identify, many times. */
export function makeBenchmarkData(scenario: BenchmarkScenario): BenchmarkData {
  const { pole, powerJump, channelSwitch, steps, runs, seed } = scenario
  const lead = BENCHMARK_ORDER - 1
  const half = Math.floor(steps / 2)
  const channel = Array.from({ length: steps }, (_, n) =>
    channelSwitch && n >= half
      ? BENCHMARK_CHANNELS.after
      : BENCHMARK_CHANNELS.before,
  )
  const realizations = Array.from({ length: runs }, (_, r) => {
    const rng = makeRng(seed * 1000 + r)
    const input = ar1(rng, steps + lead, pole).map((x, i) =>
      powerJump && i - lead >= half ? 2 * x : x,
    )
    const desired = channel.map((taps, n) =>
      taps.reduce(
        (acc, c, i) => acc + c * (input[n + lead - i] ?? 0),
        Math.sqrt(BENCHMARK_XI_MIN) * gaussian(rng),
      ),
    )
    return { input, desired }
  })
  return { steps, realizations, channel }
}

/** Runs one algorithm on every realization and averages what it did. */
export function benchmarkCurve(
  data: BenchmarkData,
  algorithm: AdaptiveAlgorithm,
): BenchmarkCurve {
  const { steps, realizations, channel } = data
  const runs = realizations.length
  const mse = Array.from({ length: steps }, () => 0)
  const misalignment = Array.from({ length: steps }, () => 0)
  let divergedRuns = 0
  for (const { input, desired } of realizations) {
    const run = runAdaptiveFilter(algorithm, input, desired, BENCHMARK_ORDER)
    divergedRuns += run.divergedAt === null ? 0 : 1
    for (let n = 0; n < steps; n += 1) {
      const miss =
        run.divergedAt !== null && n >= run.divergedAt
          ? DIVERGENCE_LIMIT
          : squaredDistance(run.weights[n] ?? [], channel[n] ?? [])
      mse[n] = (mse[n] ?? 0) + (run.error[n] ?? 0) ** 2 / runs
      misalignment[n] = (misalignment[n] ?? 0) + miss / runs
    }
  }
  return {
    mse,
    misalignment,
    finalMse: mean(mse.slice(Math.floor(0.8 * steps))),
    divergedRuns,
  }
}

/**
 * Samples from `from` until the error power, averaged over blocks, is first
 * within 3 dB of `floor`, or null when it never is.
 */
export function settlingTime(
  mse: ReadonlyArray<number>,
  floor: number,
  from: number,
  block: number,
): number | null {
  const index = blockMeans(mse.slice(from), block).findIndex(
    (power) => power <= 2 * floor,
  )
  return index === -1 ? null : index * block
}

function squaredDistance(
  a: ReadonlyArray<number>,
  b: ReadonlyArray<number>,
): number {
  return b.reduce((acc, value, i) => acc + ((a[i] ?? 0) - value) ** 2, 0)
}

// --- Acoustic echo canceller ----------------------------------------------

/** AR(1) pole that gives the loudspeaker signal its speech-like correlation. */
export const ECHO_INPUT_POLE = 0.8

const ECHO_PATH_BEFORE = [0.9, -0.55, 0.35, 0.2, -0.15, 0.08]
const ECHO_PATH_AFTER = [0.2, 0.75, -0.5, 0.35, 0.15, -0.1]

export const ECHO_ORDER = ECHO_PATH_BEFORE.length

/** Average echo power cᵀR_x c, the same before and after the path change. */
export const ECHO_POWER = ar1OutputPower(ECHO_PATH_BEFORE, ECHO_INPUT_POLE)

/** The echo path after the change, scaled so that the echo is just as loud. */
const ECHO_PATH_AFTER_SCALED = ECHO_PATH_AFTER.map(
  (c) =>
    c *
    Math.sqrt(ECHO_POWER / ar1OutputPower(ECHO_PATH_AFTER, ECHO_INPUT_POLE)),
)

/** Memory of the ERLE power averages, in samples. */
export const ERLE_MEMORY = 60

/** ERLE that counts as "locked in". */
export const ERLE_TARGET_DB = 15

export type EchoConfig = {
  readonly algorithm: AdaptiveAlgorithm
  /** 10 log₁₀ of echo power over near-end voice power at the microphone. */
  readonly echoToVoiceDb: number
  /** The room changes at n = N/2. */
  readonly pathChange: boolean
  readonly steps: number
  readonly seed: number
}

export type EchoRun = {
  /** Near-end voice v(n), what the far end should hear. */
  readonly voice: ReadonlyArray<number>
  /** Microphone d(n) = cᵀx(n) + v(n). */
  readonly mic: ReadonlyArray<number>
  /** Canceller output e(n) = d(n) − hᵀ(n)x(n). */
  readonly cleaned: ReadonlyArray<number>
  /** Running echo power over residual echo power, in dB. */
  readonly erleDb: ReadonlyArray<number>
  /** P_v: the error power a perfect canceller leaves, ξ_min. */
  readonly voicePower: number
  /** Residual echo power over the last fifth of the call. */
  readonly residualEchoPower: number
  /** ERLE over the last fifth of the call, in dB. */
  readonly steadyErleDb: number
  readonly finalWeights: ReadonlyArray<number>
  /** The echo path at the end of the call. */
  readonly path: ReadonlyArray<number>
  /** ‖h(N) − c‖₂ */
  readonly tapMismatch: number
  /** Samples until ERLE first reaches the target, or null. */
  readonly lockTime: number | null
  /** The same counted from the path change; null without one. */
  readonly relockTime: number | null
  readonly divergedAt: number | null
}

/**
 * Speech-like signal of average power 1: an AR(1) process whose level rises
 * and falls like syllables do (1 + depth·sin has mean 1 over a period).
 */
function speechLike(
  rng: () => number,
  count: number,
  pole: number,
  period: number,
  depth: number,
): Array<number> {
  const phase = 2 * Math.PI * rng()
  return ar1(rng, count, pole).map(
    (x, n) =>
      x * Math.sqrt(1 + depth * Math.sin((2 * Math.PI * n) / period + phase)),
  )
}

/** One hands-free call: the loudspeaker echo, the near-end voice, the canceller. */
export function runEchoCanceller(config: EchoConfig): EchoRun {
  const { algorithm, echoToVoiceDb, pathChange, steps, seed } = config
  const rng = makeRng(seed)
  const order = ECHO_ORDER
  const half = Math.floor(steps / 2)
  const pathAt = (n: number): ReadonlyArray<number> =>
    pathChange && n >= half ? ECHO_PATH_AFTER_SCALED : ECHO_PATH_BEFORE
  const voicePower = ECHO_POWER / 10 ** (echoToVoiceDb / 10)

  const farEnd = speechLike(rng, steps + order - 1, ECHO_INPUT_POLE, 250, 0.8)
  const voice = speechLike(rng, steps, 0.9, 400, 0.9).map(
    (v) => Math.sqrt(voicePower) * v,
  )
  const echo = voice.map((_, n) =>
    pathAt(n).reduce(
      (acc, c, i) => acc + c * (farEnd[n + order - 1 - i] ?? 0),
      0,
    ),
  )
  const mic = voice.map((v, n) => v + (echo[n] ?? 0))
  const run = runAdaptiveFilter(algorithm, farEnd, mic, order)
  // e(n) − v(n) is the echo the filter left; only a simulation can split it.
  const residual = run.error.map((e, n) =>
    run.divergedAt !== null && n >= run.divergedAt
      ? Math.sqrt(DIVERGENCE_LIMIT)
      : e - (voice[n] ?? 0),
  )

  const keep = 1 - 1 / ERLE_MEMORY
  let echoPower = 0
  let residualPower = 0
  const erleDb = residual.map((r, n) => {
    echoPower = keep * echoPower + (echo[n] ?? 0) ** 2
    residualPower = keep * residualPower + r * r
    return powerToDb(echoPower) - powerToDb(residualPower)
  })
  const lockAfter = (from: number, to: number): number | null => {
    const index = erleDb.findIndex(
      (value, n) => n >= from && n < to && value >= ERLE_TARGET_DB,
    )
    return index === -1 ? null : index - from
  }
  // After the change the running average still holds the old, high ERLE for
  // some samples: the search starts once it has fallen below the target.
  const lost = erleDb.findIndex(
    (value, n) => n >= half && value < ERLE_TARGET_DB,
  )
  const relock = lost === -1 ? null : lockAfter(lost, steps)

  const tail = Math.floor(0.8 * steps)
  const residualEchoPower = mean(residual.slice(tail).map((r) => r * r))
  const path = pathAt(steps - 1)
  return {
    voice,
    mic,
    cleaned: run.error,
    erleDb,
    voicePower,
    residualEchoPower,
    steadyErleDb:
      powerToDb(mean(echo.slice(tail).map((y) => y * y))) -
      powerToDb(residualEchoPower),
    finalWeights: run.finalWeights,
    path,
    tapMismatch: Math.sqrt(squaredDistance(run.finalWeights, path)),
    lockTime: lockAfter(0, pathChange ? half : steps),
    relockTime: pathChange && relock !== null ? relock + (lost - half) : null,
    divergedAt: run.divergedAt,
  }
}
