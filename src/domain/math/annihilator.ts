/**
 * Predicting a sum of real tones from its own past, and what the predictor
 * leaves. The prediction-error filter of Q taps is
 *   e(n) = x(n) − Σ_k h_k x(n − k),  E(z) = 1 − h₁z⁻¹ − … − h_Q z⁻Q,
 * a polynomial with Q zeros. One real tone of frequency f is two spectral
 * lines, at ±f, and the factor 1 − 2cos(2πf)z⁻¹ + z⁻² puts a zero on each:
 * it removes the tone whatever its amplitude and phase. Without noise the
 * error vanishes exactly when the filter holds the factor of every tone.
 */
import {
  convolve,
  dotProduct,
  linearPredictor,
  solveLinearSystem,
  symmetricToeplitz,
  tonesInNoiseAutocorrelation,
} from '@/domain/math/wiener.ts'
import type { RealTone } from '@/domain/math/wiener.ts'

export type Complex = { readonly re: number; readonly im: number }

/** 1 − 2cos(2πf)z⁻¹ + z⁻²: zeros at e^{±j2πf}, on the unit circle. */
export function toneFactor(frequency: number): Array<number> {
  return [1, -2 * Math.cos(2 * Math.PI * frequency), 1]
}

/** The product of the factors: the shortest filter that removes every tone. */
export function annihilator(frequencies: ReadonlyArray<number>): Array<number> {
  return frequencies.reduce<Array<number>>(
    (product, frequency) => convolve(product, toneFactor(frequency)),
    [1],
  )
}

/**
 * The error filter of `taps` taps that removes every tone with the smallest
 * coefficients, or null when `taps` is too short to hold every factor. With
 * more taps than factors need, many filters remove the tones: each is the
 * annihilator times a free polynomial, and this one is where the Wiener
 * predictor goes as the noise vanishes, the solution of least norm of its
 * singular normal equations.
 */
export function leastNormErrorFilter(
  frequencies: ReadonlyArray<number>,
  taps: number,
): Array<number> | null {
  const base = annihilator(frequencies)
  const free = taps - (base.length - 1)
  if (free < 0) {
    return null
  }
  if (free === 0) {
    return base
  }
  // base ∗ [1, b₁ … b_free]: the b that makes the product shortest solve a
  // Toeplitz system in the autocorrelation of the base.
  const lag = (m: number) =>
    base.reduce((total, value, i) => total + value * (base[i + m] ?? 0), 0)
  const b = solveLinearSystem(
    symmetricToeplitz(lag, free),
    Array.from({ length: free }, (_, i) => -lag(i + 1)),
  )
  return convolve(base, [1, ...b])
}

export type Predictor = {
  /** h₁ … h_Q: the weights on x(n − 1) … x(n − Q). */
  readonly taps: Array<number>
  /** [1, −h₁, …, −h_Q]. */
  readonly errorFilter: Array<number>
  /** Error power the design promises: ξ_min. */
  readonly errorPower: number
}

/**
 * The Wiener predictor of tones in white noise of power `noisePower`, from
 * the autocorrelation alone. Without noise, and with taps enough to remove
 * every tone, the normal equations are singular and the least-norm solution
 * is built from the factors.
 */
export function tonePredictor(
  tones: ReadonlyArray<RealTone>,
  noisePower: number,
  taps: number,
): Predictor {
  if (noisePower <= 0) {
    const exact = leastNormErrorFilter(
      tones.map((tone) => tone.frequency),
      taps,
    )
    if (exact !== null) {
      return {
        taps: exact.slice(1).map((value) => -value),
        errorFilter: exact,
        errorPower: 0,
      }
    }
  }
  const solution = linearPredictor(
    tonesInNoiseAutocorrelation(tones, Math.max(noisePower, 0)),
    taps,
  )
  return {
    taps: solution.h,
    errorFilter: [1, ...solution.h.map((value) => -value)],
    errorPower: Math.max(solution.xiMin, 0),
  }
}

/** e(n) = Σ_k g_k x(n − k) for n from the length of the filter on. */
export function filterError(
  errorFilter: ReadonlyArray<number>,
  signal: ReadonlyArray<number>,
): Array<number> {
  const reach = errorFilter.length - 1
  return signal.map((_, n) =>
    n < reach
      ? 0
      : dotProduct(
          errorFilter,
          errorFilter.map((_unused, k) => signal[n - k] ?? 0),
        ),
  )
}

/** Mean of e²(n) once the filter is full: the error power on a record. */
export function measuredErrorPower(
  errorFilter: ReadonlyArray<number>,
  signal: ReadonlyArray<number>,
): number {
  const reach = errorFilter.length - 1
  const error = filterError(errorFilter, signal).slice(reach)
  return error.length === 0
    ? Number.NaN
    : dotProduct(error, error) / error.length
}

function times(a: Complex, b: Complex): Complex {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }
}

function over(a: Complex, b: Complex): Complex {
  const size = b.re * b.re + b.im * b.im
  return {
    re: (a.re * b.re + a.im * b.im) / size,
    im: (a.im * b.re - a.re * b.im) / size,
  }
}

/**
 * The zeros of 1 + g₁z⁻¹ + … + g_Q z⁻Q, the roots of
 * z^Q + g₁z^(Q−1) + … + g_Q, by the Durand–Kerner iteration: every root
 * moves at once, each pushed away from the others.
 */
export function filterZeros(filter: ReadonlyArray<number>): Array<Complex> {
  const lead = filter[0] ?? 1
  const monic = filter.map((value) => value / lead)
  const degree = monic.length - 1
  if (degree <= 0) {
    return []
  }
  const value = (z: Complex): Complex =>
    monic.reduce<Complex>(
      (acc, coefficient) => {
        const next = times(acc, z)
        return { re: next.re + coefficient, im: next.im }
      },
      { re: 0, im: 0 },
    )
  // Starting points on a circle, none of them real or a conjugate of another.
  let roots = Array.from({ length: degree }, (_, k) => {
    const angle = (2 * Math.PI * k) / degree + 0.4
    return { re: 0.9 * Math.cos(angle), im: 0.9 * Math.sin(angle) }
  })
  for (let pass = 0; pass < 400; pass += 1) {
    let moved = 0
    roots = roots.map((root, i) => {
      const spread = roots.reduce<Complex>(
        (product, other, j) =>
          j === i
            ? product
            : times(product, {
                re: root.re - other.re,
                im: root.im - other.im,
              }),
        { re: 1, im: 0 },
      )
      const shift = over(value(root), spread)
      moved = Math.max(moved, Math.hypot(shift.re, shift.im))
      return { re: root.re - shift.re, im: root.im - shift.im }
    })
    if (moved < 1e-14) {
      break
    }
  }
  return roots
}

/** The 2M points of the unit circle where M real tones have their lines. */
export function spectralLines(
  frequencies: ReadonlyArray<number>,
): Array<Complex> {
  return frequencies.flatMap((frequency) => {
    const angle = 2 * Math.PI * frequency
    return [
      { re: Math.cos(angle), im: Math.sin(angle) },
      { re: Math.cos(angle), im: -Math.sin(angle) },
    ]
  })
}

/** Distance from each spectral line to the zero nearest to it. */
export function lineGaps(
  frequencies: ReadonlyArray<number>,
  zeros: ReadonlyArray<Complex>,
): Array<number> {
  return spectralLines(frequencies).map((line) =>
    zeros.reduce(
      (nearest, zero) =>
        Math.min(nearest, Math.hypot(zero.re - line.re, zero.im - line.im)),
      Number.POSITIVE_INFINITY,
    ),
  )
}
