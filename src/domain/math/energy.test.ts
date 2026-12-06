import { describe, expect, it } from 'vitest'
import {
  EXACT_SAMPLES_MAX,
  averagePowerDensity,
  energyDeflection,
  energyDetection,
  energyDetectionGaussian,
  energyTail,
  energyThreshold,
  snrOnPath,
  waveformDeflection,
  waveformDetection,
} from '@/domain/math/energy.ts'
import { chi2Tail, qFunc, qInv } from '@/domain/math/kernel.ts'

/**
 * The chi-squared tail in closed form for an even number of degrees of
 * freedom: e^(−x/2) Σ_{i<k/2} (x/2)^i / i!, summed in logarithms.
 */
function closedFormTail(x: number, freedom: number): number {
  const terms = freedom / 2
  const logs: Array<number> = [0]
  let log = 0
  for (let i = 1; i < terms; i += 1) {
    log += Math.log(x / 2) - Math.log(i)
    logs.push(log)
  }
  const top = Math.max(...logs)
  const sum = logs.reduce((total, value) => total + Math.exp(value - top), 0)
  return Math.exp(-x / 2 + top + Math.log(sum))
}

describe('the chi-squared tail the energy detector stands on', () => {
  it('matches its closed form for every record length the figure calls exact', () => {
    for (const freedom of [2, 4, 8, 16, 64, 128, 256, EXACT_SAMPLES_MAX]) {
      for (const share of [0.4, 0.8, 0.95, 1, 1.05, 1.2, 1.6, 2.2]) {
        const x = freedom * share
        expect(chi2Tail(x, freedom)).toBeCloseTo(closedFormTail(x, freedom), 8)
      }
    }
  })
})

describe('the energy detector', () => {
  it('spends exactly its budget of false alarms', () => {
    for (const samples of [2, 10, 100, EXACT_SAMPLES_MAX]) {
      for (const alpha of [0.01, 0.1, 0.3]) {
        expect(
          energyTail(samples, 0, energyThreshold(samples, alpha)),
        ).toBeCloseTo(alpha, 8)
      }
    }
  })

  it('reproduces the two-sample case of the exercise, P_D = α^(1/2)', () => {
    expect(energyDetection(2, 1, 0.1)).toBeCloseTo(Math.sqrt(0.1), 8)
    expect(energyDetection(2, 3, 0.1)).toBeCloseTo(0.1 ** 0.25, 8)
  })

  it('detects better with more samples at a fixed power', () => {
    const pd = [2, 10, 30, 100, 300].map((n) => energyDetection(n, 0.3, 0.1))
    for (let index = 1; index < pd.length; index += 1) {
      expect(pd[index]).toBeGreaterThan(pd[index - 1] ?? 0)
    }
  })

  it('is beaten by the receiver that knows the waveform, most of all at low power', () => {
    for (const samples of [2, 10, 100]) {
      for (const snr of [0.05, 0.3, 1]) {
        expect(waveformDetection(samples, snr, 0.1)).toBeGreaterThan(
          energyDetection(samples, snr, 0.1),
        )
      }
    }
    expect(waveformDetection(100, 0.1, 0.1)).toBeCloseTo(0.97, 2)
    expect(energyDetection(100, 0.1, 0.1)).toBeCloseTo(0.281, 2)
  })

  it('has densities of area 1 centred on the two powers', () => {
    for (const [samples, snr] of [
      [10, 0],
      [10, 0.6],
      [100, 0.2],
    ] as const) {
      let area = 0
      let mean = 0
      const step = 0.002
      for (let p = step / 2; p < 8; p += step) {
        const density = averagePowerDensity(samples, snr, p)
        area += density * step
        mean += p * density * step
      }
      expect(area).toBeCloseTo(1, 4)
      expect(mean).toBeCloseTo(1 + snr, 3)
    }
  })
})

describe('the Gaussian approximation', () => {
  it('errs visibly for a short record and closes in as it grows', () => {
    const gap = (samples: number) =>
      Math.abs(
        energyDetectionGaussian(samples, 0.2, 0.1) -
          energyDetection(samples, 0.2, 0.1),
      )
    expect(gap(2)).toBeGreaterThan(0.015)
    expect(gap(EXACT_SAMPLES_MAX)).toBeLessThan(0.012)
    expect(gap(EXACT_SAMPLES_MAX)).toBeLessThan(gap(8))
  })

  it('reduces to Q(Q⁻¹(α) − √(N/2)·SNR) when the signal is weak', () => {
    const samples = 5000
    const snr = 0.01
    const full = energyDetectionGaussian(samples, snr, 0.1)
    // Same piles, with the spread of the signal pile taken as that of noise.
    const weak = qFunc(qInv(0.1) - energyDeflection(samples, snr))
    expect(energyDeflection(samples, snr)).toBeCloseTo(0.5, 12)
    expect(Math.abs(full - weak)).toBeLessThan(0.005)
    expect(full).toBeGreaterThan(0.1)
    expect(full).toBeLessThan(0.25)
  })
})

describe('lowering the power as the record grows', () => {
  const start = { samples: 10, snr: 0.6 }
  const alpha = 0.1

  it('follows the power law it is asked for', () => {
    expect(snrOnPath(10, start, 2 / 3)).toBe(0.6)
    expect(snrOnPath(80, start, 2 / 3)).toBeCloseTo(0.6 / 4, 12)
    expect(snrOnPath(1000, start, 1)).toBeCloseTo(0.006, 12)
  })

  it('keeps the energy detector level with N^(−1/2) and the receiver with N^(−1)', () => {
    for (const samples of [10, 1000, 1e5]) {
      expect(
        energyDeflection(samples, snrOnPath(samples, start, 1 / 2)),
      ).toBeCloseTo(energyDeflection(10, 0.6), 9)
      expect(
        waveformDeflection(samples, snrOnPath(samples, start, 1)),
      ).toBeCloseTo(waveformDeflection(10, 0.6), 9)
    }
  })

  it('sinks the energy detector and lifts the receiver with N^(−2/3)', () => {
    const lengths = [10, 100, 1000, 1e4, 1e5, 1e6]
    const energy = lengths.map((n) =>
      energyDetectionGaussian(n, snrOnPath(n, start, 2 / 3), alpha),
    )
    const waveform = lengths.map((n) =>
      waveformDetection(n, snrOnPath(n, start, 2 / 3), alpha),
    )
    for (let index = 1; index < lengths.length; index += 1) {
      expect(energy[index]).toBeLessThan(energy[index - 1] ?? 1)
      expect(waveform[index]).toBeGreaterThanOrEqual(waveform[index - 1] ?? 0)
    }
    expect(waveform.at(-1)).toBeGreaterThan(0.9999)
  })

  it('still leaves the energy detector above its false-alarm rate at a million samples', () => {
    const atMillion = energyDetectionGaussian(
      1e6,
      snrOnPath(1e6, start, 2 / 3),
      alpha,
    )
    // The approach to α is slow: the deflection only falls like N^(−1/6).
    expect(atMillion).toBeCloseTo(0.139, 2)
    expect(atMillion).toBeGreaterThan(alpha)
  })

  it('agrees with the exact tail where both are available', () => {
    for (const samples of [100, 256, EXACT_SAMPLES_MAX]) {
      const snr = snrOnPath(samples, start, 2 / 3)
      expect(
        Math.abs(
          energyDetection(samples, snr, alpha) -
            energyDetectionGaussian(samples, snr, alpha),
        ),
      ).toBeLessThan(0.03)
    }
  })
})
