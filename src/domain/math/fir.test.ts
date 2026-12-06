import { describe, expect, it } from 'vitest'
import {
  EXERCISE_POLE,
  MAX_DENOISER_TAPS,
  NOISE_POWER,
  SIGNAL_POWER,
  denoiserDesign,
  drawDenoiserRecord,
  drawEqualizerRecord,
  equalizerDesign,
  memoryAt,
  runDenoiser,
  runEqualizer,
} from '@/domain/math/fir.ts'

describe('the denoiser of Exercise 4.1', () => {
  it('prints h = [0.462, 0.248] and an error of 0.462 with two taps', () => {
    const design = denoiserDesign(EXERCISE_POLE, 2)
    expect(design.taps[0]).toBeCloseTo(7301 / 15801, 10)
    expect(design.taps[1]).toBeCloseTo(3920 / 15801, 10)
    expect(design.error).toBeCloseTo(0.462, 3)
  })

  it('costs 49/85 with one tap: the share of the signal in what is heard', () => {
    const design = denoiserDesign(EXERCISE_POLE, 1)
    expect(design.taps[0]).toBeCloseTo(49 / 85, 10)
    expect(design.error).toBeCloseTo(49 / 85, 10)
  })

  it('lists the error of every length, falling to a floor of 0.434', () => {
    const { curve, floor } = denoiserDesign(EXERCISE_POLE, 2)
    expect(curve).toHaveLength(MAX_DENOISER_TAPS)
    curve.slice(1).forEach((error, i) => {
      expect(error).toBeLessThan(curve[i] ?? 0)
      expect(error).toBeGreaterThan(floor)
    })
    expect(floor).toBeCloseTo(0.434, 3)
    expect(curve[9]).toBeCloseTo(0.434, 3)
    // Two taps already take 95% of what any causal filter can take off 1.
    expect((1 - (curve[1] ?? 0)) / (1 - floor)).toBeCloseTo(0.95, 2)
  })

  it('obeys ξ_min = σ_w² h₀ at every length and memory', () => {
    for (const pole of [0, 0.5, 0.8, 0.95]) {
      for (const taps of [1, 2, 5, 10]) {
        const design = denoiserDesign(pole, taps)
        expect(design.error).toBeCloseTo(
          NOISE_POWER * (design.taps[0] ?? 0),
          10,
        )
      }
    }
  })

  it('zeroes every old tap when the signal has no memory', () => {
    const design = denoiserDesign(0, 10)
    expect(design.taps[0]).toBeCloseTo(SIGNAL_POWER / (SIGNAL_POWER + 1), 10)
    design.taps.slice(1).forEach((tap) => {
      expect(Math.abs(tap)).toBeLessThan(1e-12)
    })
    expect(new Set(design.curve.map((error) => error.toFixed(10))).size).toBe(1)
    expect(memoryAt(0, 1)).toBe(0)
    expect(memoryAt(0.8, 2)).toBeCloseTo(0.64, 12)
  })

  it('measures on its record about the error it promises', () => {
    const record = drawDenoiserRecord(3, 2400)
    for (const [pole, taps] of [
      [0.8, 1],
      [0.8, 2],
      [0.8, 10],
      [0, 10],
    ] as const) {
      const design = denoiserDesign(pole, taps)
      const run = runDenoiser(record, pole, design.taps, 40)
      expect(run.measuredError / design.error).toBeGreaterThan(0.88)
      expect(run.measuredError / design.error).toBeLessThan(1.12)
      expect(run.signal).toHaveLength(2400)
    }
  })

  it('reshapes one record when the memory changes: the noise stays', () => {
    const record = drawDenoiserRecord(3, 200)
    const a = runDenoiser(record, 0.8, [1], 0)
    const b = runDenoiser(record, 0.2, [1], 0)
    a.observed.forEach((value, n) => {
      expect(value - (a.signal[n] ?? 0)).toBeCloseTo(
        (b.observed[n] ?? 0) - (b.signal[n] ?? 0),
        12,
      )
    })
  })
})

describe('the equalizer of the channel [1, 0.6]', () => {
  const ECHO = 0.6

  it('splits its error into interference left plus noise let through', () => {
    for (const kind of ['wiener', 'zeroForcer', 'matched'] as const) {
      for (const snrDb of [-10, 0, 10, 30]) {
        const design = equalizerDesign(kind, ECHO, 8, snrDb)
        expect(design.error).toBeCloseTo(design.interference + design.noise, 12)
        expect(design.endToEnd).toHaveLength(9)
      }
    }
  })

  it('has a zero-forcer that ignores the noise: same taps at every SNR', () => {
    const quiet = equalizerDesign('zeroForcer', ECHO, 8, 30)
    const loud = equalizerDesign('zeroForcer', ECHO, 8, -10)
    expect(loud.taps).toEqual(quiet.taps)
    expect(loud.interference).toBe(quiet.interference)
    // Its noise share follows the noise, decibel for decibel.
    expect(loud.noise / quiet.noise).toBeCloseTo(10 ** 4, 6)
  })

  it('has a zero-forcer that leaves almost no interference', () => {
    const design = equalizerDesign('zeroForcer', ECHO, 8, 10)
    expect(design.interference).toBeLessThan(1e-3)
    // The end-to-end response is close to one spike at the delay.
    expect(design.endToEnd[1]).toBeCloseTo(1, 2)
  })

  it('never does worse than the zero-forcer or the matched filter', () => {
    for (const taps of [2, 4, 8]) {
      for (let snrDb = -10; snrDb <= 40; snrDb += 5) {
        const wiener = equalizerDesign('wiener', ECHO, taps, snrDb)
        expect(wiener.error).toBeLessThanOrEqual(
          equalizerDesign('zeroForcer', ECHO, taps, snrDb).error + 1e-12,
        )
        expect(wiener.error).toBeLessThanOrEqual(
          equalizerDesign('matched', ECHO, taps, snrDb).error + 1e-12,
        )
      }
    }
  })

  it('leaves more interference than the zero-forcer, and less noise', () => {
    for (const snrDb of [-10, 0, 10]) {
      const wiener = equalizerDesign('wiener', ECHO, 8, snrDb)
      const forcer = equalizerDesign('zeroForcer', ECHO, 8, snrDb)
      expect(wiener.interference).toBeGreaterThan(forcer.interference)
      expect(wiener.noise).toBeLessThan(forcer.noise)
    }
  })

  it('measures both parts on its record, and they add up to the error', () => {
    const record = drawEqualizerRecord(7, 2400)
    for (const kind of ['wiener', 'zeroForcer'] as const) {
      for (const snrDb of [0, 10]) {
        const design = equalizerDesign(kind, ECHO, 8, snrDb)
        const run = runEqualizer(record, ECHO, snrDb, design.taps, 40)
        const near = (measured: number, law: number) => {
          expect(Math.abs(measured - law)).toBeLessThan(0.12 * law + 0.004)
        }
        near(run.measuredNoise, design.noise)
        near(run.measuredInterference, design.interference)
        near(run.measuredError, design.error)
      }
    }
  })

  it('runs every equalizer on the same symbols and the same noise', () => {
    const record = drawEqualizerRecord(7, 300)
    const a = runEqualizer(
      record,
      ECHO,
      10,
      equalizerDesign('wiener', ECHO, 8, 10).taps,
      40,
    )
    const b = runEqualizer(
      record,
      ECHO,
      10,
      equalizerDesign('zeroForcer', ECHO, 8, 10).taps,
      40,
    )
    expect(a.received).toEqual(b.received)
    expect(a.wanted).toEqual(b.wanted)
    expect(a.wanted[5]).toBe(record.symbols[4])
  })
})
