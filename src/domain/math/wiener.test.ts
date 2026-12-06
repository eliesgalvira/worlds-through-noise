import { describe, expect, it } from 'vitest'
import { gaussianVector, makeRng } from '@/domain/math/kernel.ts'
import {
  ar1Denoiser,
  ar1DenoiserFloor,
  ar1DenoiserProblem,
  ar1FromUnitNoise,
  ar1InnovationPower,
  ar1SignalPower,
  convolve,
  cosineSimilarity,
  equalizerMseParts,
  equalizerProblem,
  errorPlaneAngleDeg,
  errorTriangle,
  excessMse,
  firFilter,
  identificationProblem,
  linearPredictor,
  matVec,
  matchedEqualizer,
  meanSquare,
  meanSquaredError,
  minimumMse,
  orthogonalityResidual,
  powerResponse,
  predictOneStep,
  predictionErrorResponse,
  realTones,
  solveLinearSystem,
  solveWiener,
  tonesInNoiseAutocorrelation,
  wienerMse,
  zeroForcingEqualizer,
} from '@/domain/math/wiener.ts'
import type { WienerProblem } from '@/domain/math/wiener.ts'

const db = (power: number) => 10 * Math.log10(power)

/** A generic 3-tap problem with a full, well-conditioned R_x. */
const generic: WienerProblem = {
  rx: [
    [2.0, 0.6, -0.3],
    [0.6, 1.5, 0.4],
    [-0.3, 0.4, 1.2],
  ],
  rxd: [0.9, -0.2, 0.5],
  pd: 1.7,
}

describe('solveLinearSystem', () => {
  it('solves a symmetric positive-definite system', () => {
    const x = solveLinearSystem(generic.rx, generic.rxd)
    matVec(generic.rx, x).forEach((value, i) => {
      expect(value).toBeCloseTo(generic.rxd[i] ?? Number.NaN, 12)
    })
  })

  it('matches the closed form of a 2×2 system', () => {
    const [x0, x1] = solveLinearSystem(
      [
        [4, 1],
        [1, 3],
      ],
      [1, 2],
    )
    expect(x0).toBeCloseTo(1 / 11, 12)
    expect(x1).toBeCloseTo(7 / 11, 12)
  })

  it('refuses a matrix that is not positive definite', () => {
    expect(() =>
      solveLinearSystem(
        [
          [1, 1],
          [1, 1],
        ],
        [1, 1],
      ),
    ).toThrow(RangeError)
    expect(() => solveLinearSystem([[1, 0]], [1])).toThrow(RangeError)
  })
})

describe('the error bowl', () => {
  const solution = solveWiener(generic)

  it('has its bottom where the normal equations hold', () => {
    matVec(generic.rx, solution.h).forEach((value, i) => {
      expect(value).toBeCloseTo(generic.rxd[i] ?? Number.NaN, 12)
    })
    expect(wienerMse(generic, solution.h)).toBeCloseTo(solution.xiMin, 12)
    expect(minimumMse(generic, solution.h)).toBe(solution.xiMin)
  })

  it('leaves no input–error correlation at the bottom', () => {
    orthogonalityResidual(generic, solution.h).forEach((value) => {
      expect(value).toBeCloseTo(0, 12)
    })
  })

  it('has E{x e} = r_xd when the filter is silent', () => {
    expect(orthogonalityResidual(generic, [0, 0, 0])).toEqual([...generic.rxd])
    expect(wienerMse(generic, [0, 0, 0])).toBe(generic.pd)
  })

  it('pays exactly Δhᵀ R_x Δh for standing off the bottom', () => {
    for (const h of [
      [0, 0, 0],
      [1, -1, 0.5],
      [-0.4, 0.55, 2],
    ]) {
      expect(wienerMse(generic, h)).toBeCloseTo(
        solution.xiMin + excessMse(generic, h, solution.h),
        12,
      )
      expect(wienerMse(generic, h)).toBeGreaterThan(solution.xiMin)
    }
  })

  it('stands the error at 90° to the input plane only at the bottom', () => {
    expect(errorPlaneAngleDeg(generic, solution.h)).toBeCloseTo(90, 9)
    const h = [1, -1, 0.5]
    const angle = errorPlaneAngleDeg(generic, h)
    expect(angle).toBeGreaterThan(0)
    expect(angle).toBeLessThan(90)
    // cos²θ = Δξ / ξ: the share of the error power that lies in the plane.
    expect(Math.cos((angle * Math.PI) / 180) ** 2).toBeCloseTo(
      excessMse(generic, h, solution.h) / wienerMse(generic, h),
      12,
    )
  })

  it('stays silent when the input is uncorrelated with the reference', () => {
    const blind = solveWiener({ ...generic, rxd: [0, 0, 0] })
    expect(blind.h).toEqual([0, 0, 0])
    expect(blind.xiMin).toBe(generic.pd)
  })

  it('splits the error into two perpendicular legs, at any filter', () => {
    for (const h of [
      [0, 0, 0],
      [1, -1, 0.5],
      [-0.4, 0.55, 2],
    ]) {
      const triangle = errorTriangle(generic, h, solution)
      // Pythagoras in powers: ξ = Δξ + ξ_min.
      expect(triangle.error ** 2).toBeCloseTo(wienerMse(generic, h), 12)
      expect(triangle.inPlane ** 2).toBeCloseTo(
        excessMse(generic, h, solution.h),
        12,
      )
      // The orthogonal leg does not depend on the filter.
      expect(triangle.orthogonal).toBe(Math.sqrt(solution.xiMin))
    }
    expect(errorTriangle(generic, solution.h, solution).inPlane).toBeCloseTo(
      0,
      7,
    )
  })

  it('adds the output power to the reference when they share nothing', () => {
    // r_xd = 0: E{e²} = E{d²} + E{y²} for every filter.
    const blind: WienerProblem = { ...generic, rxd: [0, 0, 0] }
    const h = [0.7, -0.2, 0.4]
    const triangle = errorTriangle(blind, h)
    expect(triangle.orthogonal ** 2).toBeCloseTo(generic.pd, 12)
    expect(triangle.inPlane ** 2).toBeCloseTo(
      wienerMse(blind, h) - generic.pd,
      12,
    )
  })
})

describe('identification (slides, Example 1)', () => {
  const system = [0.8, -0.5]
  const base = {
    system,
    signalPower: 1,
    signalCorrelation: 0,
    inputNoisePower: 0.5,
    outputNoisePower: 0.1225,
  }

  it('shrinks h_opt to SNR/(SNR+1)·c for a white probe', () => {
    for (const inputNoisePower of [0.1, 0.5, 2]) {
      const snr = 1 / inputNoisePower
      const { h, xiMin } = solveWiener(
        identificationProblem({ ...base, inputNoisePower }),
      )
      h.forEach((value, i) => {
        expect(value).toBeCloseTo((snr / (snr + 1)) * (system[i] ?? 0), 12)
      })
      // ξ_min = σ²_wd + P_s‖c‖²/(SNR + 1)
      expect(xiMin).toBeCloseTo(0.1225 + (0.64 + 0.25) / (snr + 1), 12)
      expect(cosineSimilarity(h, system)).toBeCloseTo(1, 12)
    }
  })

  it('recovers c exactly without input noise, whatever the coloring', () => {
    for (const signalCorrelation of [0, 0.5, 0.9]) {
      const { h, xiMin } = solveWiener(
        identificationProblem({
          ...base,
          signalCorrelation,
          inputNoisePower: 0,
        }),
      )
      expect(h[0]).toBeCloseTo(0.8, 10)
      expect(h[1]).toBeCloseTo(-0.5, 10)
      expect(xiMin).toBeCloseTo(0.1225, 10)
    }
  })

  it('rotates h_opt off c when the probe is colored and the input noisy', () => {
    const { h } = solveWiener(
      identificationProblem({ ...base, signalCorrelation: 0.6 }),
    )
    expect(cosineSimilarity(h, system)).toBeLessThan(0.999)
  })
})

describe('AR(1) denoiser (Exercise 4.1)', () => {
  const exercise = {
    pole: 0.8,
    signalPower: ar1SignalPower(0.8, 0.49),
    noisePower: 1,
    taps: 2,
  }

  it('builds r_s(0) = 49/36 from the recursion', () => {
    expect(exercise.signalPower).toBeCloseTo(49 / 36, 12)
    expect(ar1InnovationPower(0.8, 49 / 36)).toBeCloseTo(0.49, 12)
    const { rx, rxd } = ar1DenoiserProblem(exercise)
    expect(rx[0]?.[0]).toBeCloseTo(49 / 36 + 1, 12)
    expect(rx[0]?.[1]).toBeCloseTo((49 / 36) * 0.8, 12)
    expect(rxd[1]).toBeCloseTo((49 / 36) * 0.8, 12)
  })

  it('reproduces the printed solution h = [0.462, 0.248], E_min = 0.462', () => {
    const { h, xiMin } = ar1Denoiser(exercise)
    expect(h[0]).toBeCloseTo(0.462, 3)
    expect(h[1]).toBeCloseTo(0.248, 3)
    expect(xiMin).toBeCloseTo(0.462, 3)
  })

  it('obeys ξ_min = σ_w² h₀ for any signal in white noise', () => {
    for (const taps of [1, 2, 5, 10]) {
      for (const noisePower of [0.1, 1, 3]) {
        const { h, xiMin } = ar1Denoiser({ ...exercise, taps, noisePower })
        expect(xiMin).toBeCloseTo(noisePower * (h[0] ?? Number.NaN), 12)
      }
    }
  })

  it('never gets worse with more taps, and beats the raw observation', () => {
    let previous = exercise.noisePower
    for (let taps = 1; taps <= 10; taps += 1) {
      const { xiMin } = ar1Denoiser({ ...exercise, taps })
      expect(xiMin).toBeLessThanOrEqual(previous + 1e-12)
      previous = xiMin
    }
    expect(previous).toBeLessThan(0.44)
  })

  it('approaches the closed-form causal floor as M grows', () => {
    const floor = ar1DenoiserFloor(exercise)
    expect(floor).toBeCloseTo(0.43439, 4)
    expect(ar1Denoiser({ ...exercise, taps: 10 }).xiMin).toBeGreaterThan(floor)
    expect(ar1Denoiser({ ...exercise, taps: 40 }).xiMin).toBeCloseTo(floor, 9)
    // Without memory the one-tap filter already sits on the floor.
    const white = { ...exercise, pole: 0 }
    expect(ar1DenoiserFloor(white)).toBeCloseTo(
      ar1Denoiser({ ...white, taps: 1 }).xiMin,
      12,
    )
  })

  it('cannot use extra taps on a signal without memory', () => {
    const { h, xiMin } = ar1Denoiser({ ...exercise, pole: 0, taps: 4 })
    const gain = exercise.signalPower / (exercise.signalPower + 1)
    expect(h[0]).toBeCloseTo(gain, 12)
    h.slice(1).forEach((value) => {
      expect(value).toBeCloseTo(0, 12)
    })
    expect(xiMin).toBeCloseTo(gain, 12)
  })

  it('measures the theoretical MMSE on a filtered realization', () => {
    const rng = makeRng(11)
    const count = 40000
    const clean = ar1FromUnitNoise(
      exercise.pole,
      exercise.signalPower,
      gaussianVector(rng, count + 1),
    )
    const noise = gaussianVector(rng, count)
    const noisy = clean.map((s, n) => s + (noise[n] ?? 0))
    expect(clean).toHaveLength(count)
    expect(meanSquare(clean)).toBeCloseTo(exercise.signalPower, 1)
    expect(meanSquaredError(noisy, clean)).toBeCloseTo(1, 1)
    for (const taps of [1, 2, 6]) {
      const { h, xiMin } = ar1Denoiser({ ...exercise, taps })
      const measured = meanSquaredError(firFilter(h, noisy), clean, taps)
      expect(Math.abs(measured - xiMin) / xiMin).toBeLessThan(0.05)
    }
  })
})

describe('FIR filtering helpers', () => {
  it('convolves causally from a zero state', () => {
    expect(firFilter([1, 2], [1, 0, 0, 3])).toEqual([1, 2, 0, 3])
    expect(convolve([1, 0.5], [1, -0.5])).toEqual([1, 0, -0.25])
  })

  it('reads the power response of a two-tap filter', () => {
    expect(powerResponse([1, 1], 0)).toBeCloseTo(4, 12)
    expect(powerResponse([1, 1], 0.5)).toBeCloseTo(0, 12)
    expect(powerResponse([1, -1], 0.25)).toBeCloseTo(2, 12)
  })
})

describe('equalizer (slides, Example 2)', () => {
  const channel = [1, 0.6]

  it('satisfies the normal equations of R_x = CᵀC + I/SNR', () => {
    const problem = equalizerProblem({ channel, taps: 2, delay: 1, snr: 4 })
    expect(problem.rx[0]?.[0]).toBeCloseTo(1.36 + 0.25, 12)
    expect(problem.rx[0]?.[1]).toBeCloseTo(0.6, 12)
    expect(problem.rxd).toEqual([0.6, 1])
    const { h } = solveWiener(problem)
    orthogonalityResidual(problem, h).forEach((value) => {
      expect(value).toBeCloseTo(0, 12)
    })
  })

  it('becomes the zero-forcer at high SNR', () => {
    for (const taps of [2, 6]) {
      const zf = zeroForcingEqualizer(channel, taps, 1)
      const { h } = solveWiener(
        equalizerProblem({ channel, taps, delay: 1, snr: 1e9 }),
      )
      h.forEach((value, i) => {
        expect(value).toBeCloseTo(zf[i] ?? Number.NaN, 6)
      })
    }
    // With enough taps the zero-forcer really undoes the channel.
    const long = zeroForcingEqualizer(channel, 12, 1)
    convolve(channel, long).forEach((value, n) => {
      expect(value).toBeCloseTo(n === 1 ? 1 : 0, 2)
    })
  })

  it('becomes the matched filter, scaled by SNR, at low SNR', () => {
    const matched = matchedEqualizer(channel, 2, 1)
    expect(matched).toEqual([0.6, 1])
    const snr = 1e-6
    const { h } = solveWiener(
      equalizerProblem({ channel, taps: 2, delay: 1, snr }),
    )
    expect(cosineSimilarity(h, matched)).toBeCloseTo(1, 9)
    h.forEach((value, i) => {
      expect(value / snr).toBeCloseTo(matched[i] ?? Number.NaN, 4)
    })
  })

  it('splits ξ into residual ISI plus filtered noise', () => {
    const spec = { channel, taps: 4, delay: 1, snr: 10 }
    const problem = equalizerProblem(spec)
    const { h, xiMin } = solveWiener(problem)
    const parts = equalizerMseParts(spec, h)
    expect(parts.isi + parts.noise).toBeCloseTo(xiMin, 12)
    // The zero-forcer has less ISI but more noise, and a larger total.
    const zf = zeroForcingEqualizer(channel, 4, 1)
    const zfParts = equalizerMseParts(spec, zf)
    expect(zfParts.isi).toBeLessThan(parts.isi)
    expect(zfParts.noise).toBeGreaterThan(parts.noise)
    expect(zfParts.isi + zfParts.noise).toBeCloseTo(wienerMse(problem, zf), 12)
    expect(zfParts.isi + zfParts.noise).toBeGreaterThan(xiMin)
  })
})

describe('linear prediction of tones in white noise', () => {
  const f0 = 0.12
  const f1 = 0.31
  const omega = 2 * Math.PI * f0
  const predictor = (tones: number, taps: number, snrDb: number) => {
    const snr = 10 ** (snrDb / 10)
    const noisePower = 1 / (1 + tones * snr)
    const specs = [f0, f1]
      .slice(0, tones)
      .map((frequency) => ({ frequency, power: snr * noisePower }))
    return {
      noisePower,
      specs,
      ...linearPredictor(tonesInNoiseAutocorrelation(specs, noisePower), taps),
    }
  }

  it('cannot predict white noise', () => {
    const { h, xiMin } = linearPredictor((lag) => (lag === 0 ? 2 : 0), 3)
    expect(h).toEqual([0, 0, 0])
    expect(xiMin).toBe(2)
  })

  it('gives the one-tap predictor r_x(1)/r_x(0)', () => {
    const { h, xiMin, noisePower } = predictor(1, 1, 10)
    const tone = 1 - noisePower
    expect(h[0]).toBeCloseTo(tone * Math.cos(omega), 12)
    expect(xiMin).toBeCloseTo(1 - (tone * Math.cos(omega)) ** 2, 12)
  })

  it('notches one real tone with two taps: zeros at e^{±jω₀}', () => {
    const { h, xiMin, noisePower } = predictor(1, 2, 60)
    expect(h[0]).toBeCloseTo(2 * Math.cos(omega), 3)
    expect(h[1]).toBeCloseTo(-1, 3)
    expect(db(predictionErrorResponse(h, f0))).toBeLessThan(-60)
    expect(predictionErrorResponse(h, -f0)).toBeCloseTo(
      predictionErrorResponse(h, f0),
      12,
    )
    // The error keeps the noise floor plus the noise the predictor lets in,
    // σ_w²‖h‖², plus a tone residue that is negligible at this SNR.
    const [h0 = 0, h1 = 0] = h
    const leaked = noisePower * (1 + h0 * h0 + h1 * h1)
    expect(xiMin).toBeGreaterThan(noisePower)
    expect(xiMin).toBeGreaterThanOrEqual(leaked * (1 - 1e-9))
    expect(xiMin).toBeLessThan(leaked * 1.01)
  })

  it('cannot notch a real tone with one tap, however clean it is', () => {
    const { h } = predictor(1, 1, 60)
    // |1 − cos ω₀ e^{−jω₀}|² = sin² ω₀
    expect(predictionErrorResponse(h, f0)).toBeCloseTo(Math.sin(omega) ** 2, 4)
    expect(db(predictionErrorResponse(h, f0))).toBeGreaterThan(-6)
  })

  it('needs four taps for two real tones: one zero per spectral line', () => {
    const shallow = predictor(2, 3, 40)
    expect(
      Math.max(
        db(predictionErrorResponse(shallow.h, f0)),
        db(predictionErrorResponse(shallow.h, f1)),
      ),
    ).toBeGreaterThan(-15)
    const deep = predictor(2, 4, 40)
    expect(db(predictionErrorResponse(deep.h, f0))).toBeLessThan(-30)
    expect(db(predictionErrorResponse(deep.h, f1))).toBeLessThan(-30)
  })

  it('digs the notch deeper as the SNR grows', () => {
    const depths = [0, 10, 20, 30].map((snrDb) =>
      db(predictionErrorResponse(predictor(1, 4, snrDb).h, f0)),
    )
    depths.slice(1).forEach((depth, i) => {
      expect(depth).toBeLessThan(depths[i] ?? Number.NaN)
    })
  })

  it('predicts a clean tone sample by sample', () => {
    const tone = realTones([{ frequency: f0, power: 0.5 }], [0.7], 200)
    expect(tone[0]).toBeCloseTo(Math.cos(0.7), 12)
    const { prediction, error } = predictOneStep(
      [2 * Math.cos(omega), -1],
      tone,
    )
    expect(prediction[0]).toBe(0)
    expect(meanSquare(error, 2)).toBeCloseTo(0, 20)
  })

  it('measures ξ_min = σ_w² + E{(y − t)²} on a realization', () => {
    const { h, xiMin, noisePower, specs } = predictor(1, 4, 6)
    const count = 40000
    const tone = realTones(specs, [1.1], count)
    const noise = gaussianVector(makeRng(5), count)
    const x = tone.map((t, n) => t + Math.sqrt(noisePower) * (noise[n] ?? 0))
    const { prediction, error } = predictOneStep(h, x)
    const measured = meanSquare(error, 4)
    expect(Math.abs(measured - xiMin) / xiMin).toBeLessThan(0.05)
    const tracking = meanSquaredError(prediction, tone, 4)
    expect(Math.abs(noisePower + tracking - xiMin) / xiMin).toBeLessThan(0.05)
  })
})
