/**
 * Wiener filtering for real signals: the error bowl, its bottom, and the four
 * architectures of the topic (identification, denoising, equalization,
 * prediction). Everything a Wiener figure displays is computed here.
 *
 * Conventions follow the course slides, real case:
 *   y(n) = hᵀx(n),  e(n) = d(n) − y(n),
 *   ξ(h) = P_d − 2hᵀr_xd + hᵀR_x h,  R_x h_opt = r_xd.
 */

export type Vector = ReadonlyArray<number>
export type Matrix = ReadonlyArray<Vector>

function at(vector: Vector, index: number): number {
  return vector[index] ?? 0
}

function entry(matrix: Matrix, row: number, column: number): number {
  return matrix[row]?.[column] ?? 0
}

export function dotProduct(a: Vector, b: Vector): number {
  if (a.length !== b.length) {
    throw new RangeError('dot product requires equal vector lengths')
  }
  let total = 0
  for (let index = 0; index < a.length; index += 1) {
    total += at(a, index) * at(b, index)
  }
  return total
}

export function norm(vector: Vector): number {
  return Math.sqrt(dotProduct(vector, vector))
}

/** cos of the angle between two vectors; 0 when either one is zero. */
export function cosineSimilarity(a: Vector, b: Vector): number {
  const scale = norm(a) * norm(b)
  return scale > 0 ? dotProduct(a, b) / scale : 0
}

export function matVec(matrix: Matrix, vector: Vector): Array<number> {
  return matrix.map((row) => dotProduct(row, vector))
}

/** vᵀ M v. */
export function quadraticForm(matrix: Matrix, vector: Vector): number {
  return dotProduct(vector, matVec(matrix, vector))
}

/** Symmetric Toeplitz matrix [r(|i − j|)] of a real stationary process. */
export function symmetricToeplitz(
  autocorrelation: (lag: number) => number,
  size: number,
): Array<Array<number>> {
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) =>
      autocorrelation(Math.abs(row - column)),
    ),
  )
}

/**
 * Solves M x = b for a symmetric positive-definite M by Cholesky
 * factorization, M = L Lᵀ, then two triangular substitutions. Only the lower
 * triangle of M is read. Throws when M is not positive definite, which for a
 * correlation matrix means a noiseless, perfectly predictable input.
 */
export function solveLinearSystem(matrix: Matrix, rhs: Vector): Array<number> {
  const n = rhs.length
  if (matrix.length !== n || matrix.some((row) => row.length !== n)) {
    throw new RangeError('linear system requires a square matrix')
  }
  const lower = new Float64Array(n * n)
  const l = (row: number, column: number) => lower[row * n + column] ?? 0
  for (let row = 0; row < n; row += 1) {
    for (let column = 0; column <= row; column += 1) {
      let sum = entry(matrix, row, column)
      for (let k = 0; k < column; k += 1) {
        sum -= l(row, k) * l(column, k)
      }
      if (row === column) {
        if (!(sum > 0)) {
          throw new RangeError('matrix is not positive definite')
        }
        lower[row * n + column] = Math.sqrt(sum)
      } else {
        lower[row * n + column] = sum / l(column, column)
      }
    }
  }
  // L z = b
  const z = new Float64Array(n)
  for (let row = 0; row < n; row += 1) {
    let sum = at(rhs, row)
    for (let k = 0; k < row; k += 1) {
      sum -= l(row, k) * (z[k] ?? 0)
    }
    z[row] = sum / l(row, row)
  }
  // Lᵀ x = z
  const x = new Float64Array(n)
  for (let row = n - 1; row >= 0; row -= 1) {
    let sum = z[row] ?? 0
    for (let k = row + 1; k < n; k += 1) {
      sum -= l(k, row) * (x[k] ?? 0)
    }
    x[row] = sum / l(row, row)
  }
  return Array.from(x)
}

/** The second-order statistics that define one Wiener design. */
export type WienerProblem = {
  /** R_x = E{x xᵀ}. */
  readonly rx: Matrix
  /** r_xd = E{x d}. */
  readonly rxd: Vector
  /** P_d = E{d²}. */
  readonly pd: number
}

export type WienerSolution = {
  readonly h: Array<number>
  readonly xiMin: number
}

/** Error power ξ(h) = P_d − 2hᵀr_xd + hᵀR_x h. */
export function wienerMse(problem: WienerProblem, h: Vector): number {
  return (
    problem.pd - 2 * dotProduct(h, problem.rxd) + quadraticForm(problem.rx, h)
  )
}

/**
 * E{x e} = r_xd − R_x h: the correlation left between the input and the
 * error. It is minus half the gradient of the bowl, so it points downhill and
 * vanishes at the bottom (orthogonality principle).
 */
export function orthogonalityResidual(
  problem: WienerProblem,
  h: Vector,
): Array<number> {
  const rh = matVec(problem.rx, h)
  return problem.rxd.map((value, index) => value - at(rh, index))
}

/** ξ_min = P_d − h_optᵀ r_xd. */
export function minimumMse(problem: WienerProblem, hOpt: Vector): number {
  return problem.pd - dotProduct(hOpt, problem.rxd)
}

/** Solves the Wiener–Hopf equations R_x h_opt = r_xd. */
export function solveWiener(problem: WienerProblem): WienerSolution {
  const h = solveLinearSystem(problem.rx, problem.rxd)
  return { h, xiMin: minimumMse(problem, h) }
}

/** Excess error Δξ = Δhᵀ R_x Δh of a filter that is off the optimum. */
export function excessMse(
  problem: WienerProblem,
  h: Vector,
  hOpt: Vector,
): number {
  const delta = h.map((value, index) => value - at(hOpt, index))
  return quadraticForm(problem.rx, delta)
}

/**
 * Angle, in degrees, between the error e = d − hᵀx and the plane spanned by
 * the inputs, with E{ab} as inner product. The error splits into the part
 * inside the plane, (h_opt − h)ᵀx of power Δξ, and the part orthogonal to it,
 * of power ξ_min, so tan θ = √(ξ_min / Δξ) and θ = 90° exactly at h_opt.
 */
export function errorPlaneAngleDeg(
  problem: WienerProblem,
  h: Vector,
  solution: WienerSolution = solveWiener(problem),
): number {
  const inPlane = Math.sqrt(Math.max(excessMse(problem, h, solution.h), 0))
  const orthogonal = Math.sqrt(Math.max(solution.xiMin, 0))
  if (inPlane === 0 && orthogonal === 0) {
    return 90
  }
  return (Math.atan2(orthogonal, inPlane) * 180) / Math.PI
}

/**
 * The right triangle the error forms over the plane of the inputs, as RMS
 * lengths with E{ab} as inner product. `inPlane` = √Δξ is the leg a better
 * filter removes, `orthogonal` = √ξ_min the leg no filter reaches, and
 * `error` = √ξ the hypotenuse, so error² = inPlane² + orthogonal².
 */
export type ErrorTriangle = {
  readonly inPlane: number
  readonly orthogonal: number
  readonly error: number
}

export function errorTriangle(
  problem: WienerProblem,
  h: Vector,
  solution: WienerSolution = solveWiener(problem),
): ErrorTriangle {
  const inPlane = Math.sqrt(Math.max(excessMse(problem, h, solution.h), 0))
  const orthogonal = Math.sqrt(Math.max(solution.xiMin, 0))
  return { inPlane, orthogonal, error: Math.hypot(inPlane, orthogonal) }
}

/* ───────────── Identification (slides, Example 1) ───────────── */

export type IdentificationSpec = {
  /** Unknown FIR system c; the filter has as many taps. */
  readonly system: Vector
  /** Power P_s of the probing signal s(n). */
  readonly signalPower: number
  /** r_s(m) = P_s ρ^|m|; ρ = 0 is the white probe of the slides. */
  readonly signalCorrelation: number
  /** Power of the white noise w_x(n) on the filter input. */
  readonly inputNoisePower: number
  /** Power of the white noise w_d(n) on the reference. */
  readonly outputNoisePower: number
}

/**
 * x(n) = s(n) + w_x(n), d(n) = cᵀs(n) + w_d(n):
 * R_x = R_s + σ²_wx I, r_xd = R_s c, P_d = cᵀR_s c + σ²_wd.
 */
export function identificationProblem(spec: IdentificationSpec): WienerProblem {
  const size = spec.system.length
  const rs = symmetricToeplitz(
    (lag) => spec.signalPower * spec.signalCorrelation ** lag,
    size,
  )
  const rxd = matVec(rs, spec.system)
  return {
    rx: rs.map((row, i) =>
      row.map((value, j) => value + (i === j ? spec.inputNoisePower : 0)),
    ),
    rxd,
    pd: dotProduct(spec.system, rxd) + spec.outputNoisePower,
  }
}

/* ───────────── FIR denoiser of an AR(1) signal in white noise ───────────── */

export type Ar1DenoiserSpec = {
  /** Pole a of s(n) = a s(n−1) + v(n), |a| < 1. */
  readonly pole: number
  /** σ_s² = r_s(0) = σ_v² / (1 − a²). */
  readonly signalPower: number
  /** σ_w² of the white observation noise. */
  readonly noisePower: number
  /** Filter length M. */
  readonly taps: number
}

/** r_s(0) of the AR(1) process driven by white noise of power σ_v². */
export function ar1SignalPower(pole: number, innovationPower: number): number {
  return innovationPower / (1 - pole * pole)
}

/** σ_v² that gives the AR(1) process the power σ_s². */
export function ar1InnovationPower(pole: number, signalPower: number): number {
  return signalPower * (1 - pole * pole)
}

/**
 * x(n) = s(n) + w(n), d(n) = s(n): r_s(m) = σ_s² a^|m|,
 * r_x(m) = r_s(m) + σ_w² δ(m), r_xd(i) = r_s(i).
 */
export function ar1DenoiserProblem(spec: Ar1DenoiserSpec): WienerProblem {
  const rs = (lag: number) => spec.signalPower * spec.pole ** lag
  return {
    rx: symmetricToeplitz(
      (lag) => rs(lag) + (lag === 0 ? spec.noisePower : 0),
      spec.taps,
    ),
    rxd: Array.from({ length: spec.taps }, (_, lag) => rs(lag)),
    pd: spec.signalPower,
  }
}

export function ar1Denoiser(spec: Ar1DenoiserSpec): WienerSolution {
  return solveWiener(ar1DenoiserProblem(spec))
}

/**
 * The floor ξ_min(M → ∞) of the causal denoiser, in closed form. The
 * observation is an ARMA(1,1) process with innovation power σ_ε², the larger
 * root of σ_ε⁴ − (σ_v² + σ_w²(1 + a²))σ_ε² + σ_w⁴a² = 0, and the causal
 * Wiener filter leaves ξ = σ_w²(1 − σ_w²/σ_ε²).
 */
export function ar1DenoiserFloor(spec: Omit<Ar1DenoiserSpec, 'taps'>): number {
  const innovation = ar1InnovationPower(spec.pole, spec.signalPower)
  const sum = innovation + spec.noisePower * (1 + spec.pole * spec.pole)
  const product = (spec.noisePower * spec.pole) ** 2
  const epsilon = (sum + Math.sqrt(Math.max(sum * sum - 4 * product, 0))) / 2
  return spec.noisePower * (1 - spec.noisePower / epsilon)
}

/**
 * A stationary AR(1) realization built from unit-variance white draws: the
 * first draw sets the initial state, each later one is an innovation.
 */
export function ar1FromUnitNoise(
  pole: number,
  signalPower: number,
  unitNoise: Vector,
): Array<number> {
  const innovationStd = Math.sqrt(ar1InnovationPower(pole, signalPower))
  const out: Array<number> = []
  let state = Math.sqrt(signalPower) * at(unitNoise, 0)
  for (let n = 1; n < unitNoise.length; n += 1) {
    state = pole * state + innovationStd * at(unitNoise, n)
    out.push(state)
  }
  return out
}

/** Causal FIR filtering y(n) = Σ_k h_k x(n − k), with x(n) = 0 for n < 0. */
export function firFilter(h: Vector, x: Vector): Array<number> {
  return x.map((_, n) => {
    let acc = 0
    for (let k = 0; k < h.length && k <= n; k += 1) {
      acc += at(h, k) * at(x, n - k)
    }
    return acc
  })
}

/** Mean of (a − b)² from sample `from` on (to skip a filter transient). */
export function meanSquaredError(a: Vector, b: Vector, from = 0): number {
  const count = Math.min(a.length, b.length) - from
  if (count <= 0) {
    return Number.NaN
  }
  let total = 0
  for (let n = from; n < from + count; n += 1) {
    const difference = at(a, n) - at(b, n)
    total += difference * difference
  }
  return total / count
}

export function meanSquare(values: Vector, from = 0): number {
  return meanSquaredError(
    values,
    values.map(() => 0),
    from,
  )
}

/* ───────────── Equalizer (slides, Example 2) ───────────── */

export type EqualizerSpec = {
  /** Real FIR channel c: x(n) = Σ_k c_k s(n − k) + w(n). */
  readonly channel: Vector
  /** Equalizer length Q. */
  readonly taps: number
  /** Delay n₀ of the reference d(n) = s(n − n₀). */
  readonly delay: number
  /** SNR = P_s / σ_w², with unit-power white symbols. */
  readonly snr: number
}

export function convolve(a: Vector, b: Vector): Array<number> {
  if (a.length === 0 || b.length === 0) {
    return []
  }
  const out = Array.from({ length: a.length + b.length - 1 }, () => 0)
  a.forEach((av, i) => {
    b.forEach((bv, j) => {
      out[i + j] = (out[i + j] ?? 0) + av * bv
    })
  })
  return out
}

/** Channel autocorrelation Σ_k c_k c_{k+lag}: the entries of CᵀC. */
function channelCorrelation(channel: Vector, lag: number): number {
  let total = 0
  for (let k = 0; k + lag < channel.length; k += 1) {
    total += at(channel, k) * at(channel, k + lag)
  }
  return total
}

/**
 * The matched filter of the slides, Cᵀδ(n₀ + 1): the time-reversed channel
 * placed so that tap i holds c_{n₀ − i}. It is the direction h_opt takes as
 * SNR → 0, and also r_xd for unit-power symbols.
 */
export function matchedEqualizer(
  channel: Vector,
  taps: number,
  delay: number,
): Array<number> {
  return Array.from({ length: taps }, (_, i) =>
    delay - i >= 0 && delay - i < channel.length ? at(channel, delay - i) : 0,
  )
}

/**
 * R_x = P_s CᵀC + σ_w² I and r_xd = P_s Cᵀδ(n₀ + 1), with P_s = 1 and
 * σ_w² = 1/SNR.
 */
export function equalizerProblem(spec: EqualizerSpec): WienerProblem {
  const noisePower = 1 / spec.snr
  return {
    rx: symmetricToeplitz(
      (lag) =>
        channelCorrelation(spec.channel, lag) + (lag === 0 ? noisePower : 0),
      spec.taps,
    ),
    rxd: matchedEqualizer(spec.channel, spec.taps, spec.delay),
    pd: 1,
  }
}

/** The zero-forcer (CᵀC)⁻¹Cᵀδ(n₀ + 1): the limit of h_opt as SNR → ∞. */
export function zeroForcingEqualizer(
  channel: Vector,
  taps: number,
  delay: number,
): Array<number> {
  return solveLinearSystem(
    symmetricToeplitz((lag) => channelCorrelation(channel, lag), taps),
    matchedEqualizer(channel, taps, delay),
  )
}

/**
 * The two things an equalizer h leaves in its error, for unit-power white
 * symbols: residual intersymbol interference ‖c ∗ h − δ_{n₀}‖² and filtered
 * noise σ_w²‖h‖². Their sum is ξ(h).
 */
export function equalizerMseParts(
  spec: EqualizerSpec,
  h: Vector,
): { readonly isi: number; readonly noise: number } {
  const combined = convolve(spec.channel, h)
  let isi = 0
  combined.forEach((value, n) => {
    const target = n === spec.delay ? 1 : 0
    isi += (value - target) * (value - target)
  })
  return { isi, noise: dotProduct(h, h) / spec.snr }
}

/** |Σ_k h_k e^{−j2πfk}|²: power response of a real FIR filter. */
export function powerResponse(h: Vector, frequency: number): number {
  let re = 0
  let im = 0
  h.forEach((hk, k) => {
    const angle = -2 * Math.PI * frequency * k
    re += hk * Math.cos(angle)
    im += hk * Math.sin(angle)
  })
  return re * re + im * im
}

/* ───────────── Linear prediction of tones in white noise ───────────── */

/** A real sinusoid A cos(2πfn + φ) with φ uniform: power A²/2, lines at ±f. */
export type RealTone = {
  readonly frequency: number
  readonly power: number
}

/** r_x(m) = Σ_k P_k cos(2π f_k m) + σ_w² δ(m). */
export function tonesInNoiseAutocorrelation(
  tones: ReadonlyArray<RealTone>,
  noisePower: number,
): (lag: number) => number {
  return (lag) =>
    tones.reduce(
      (acc, tone) =>
        acc + tone.power * Math.cos(2 * Math.PI * tone.frequency * lag),
      lag === 0 ? noisePower : 0,
    )
}

/**
 * One-step forward predictor x̂(n) = Σ_k h_k x(n − 1 − k) of Q taps:
 * R_x h_opt = [r_x(1) … r_x(Q)]ᵀ and ξ_min = r_x(0) − r_xᵀh_opt.
 */
export function linearPredictor(
  autocorrelation: (lag: number) => number,
  taps: number,
): WienerSolution {
  return solveWiener({
    rx: symmetricToeplitz(autocorrelation, taps),
    rxd: Array.from({ length: taps }, (_, k) => autocorrelation(k + 1)),
    pd: autocorrelation(0),
  })
}

/** The prediction-error filter h_eq = [1, −h₀, …, −h_{Q−1}]. */
export function predictionErrorFilter(h: Vector): Array<number> {
  return [1, ...h.map((value) => -value)]
}

/** |H_eq(f)|² = |1 − Σ_k h_k e^{−j2πf(k+1)}|². */
export function predictionErrorResponse(h: Vector, frequency: number): number {
  return powerResponse(predictionErrorFilter(h), frequency)
}

/** Runs the predictor over a signal: x̂(n) and e(n) = x(n) − x̂(n). */
export function predictOneStep(
  h: Vector,
  x: Vector,
): { readonly prediction: Array<number>; readonly error: Array<number> } {
  const prediction = firFilter([0, ...h], x)
  return {
    prediction,
    error: x.map((value, n) => value - at(prediction, n)),
  }
}

/** Σ_k A_k cos(2π f_k n + φ_k) for n = 0 … count − 1, with A_k = √(2P_k). */
export function realTones(
  tones: ReadonlyArray<RealTone>,
  phases: Vector,
  count: number,
): Array<number> {
  return Array.from({ length: count }, (_, n) =>
    tones.reduce(
      (acc, tone, k) =>
        acc +
        Math.sqrt(2 * tone.power) *
          Math.cos(2 * Math.PI * tone.frequency * n + at(phases, k)),
      0,
    ),
  )
}
