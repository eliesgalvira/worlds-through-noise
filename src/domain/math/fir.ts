/**
 * Two Wiener filters of a few taps, each run on one fixed record.
 *
 * The denoiser estimates s(n) from x(n) = s(n) + w(n), where
 * s(n) = a s(n − 1) + v(n) has memory and w(n) is white. Its numbers open
 * on Exercise 4.1 of the collection: a = 0.8, σ_v² = 0.49, σ_w² = 1.
 *
 * The equalizer returns the symbol s(n − 1) from x(n) = s(n) + c₁s(n − 1) +
 * w(n). Whatever taps it uses, its error has two parts that add up: the
 * interference between symbols it leaves and the noise it lets through.
 */
import { gaussianVector, makeRng } from '@/domain/math/kernel.ts'
import {
  ar1Denoiser,
  ar1DenoiserFloor,
  ar1FromUnitNoise,
  convolve,
  equalizerMseParts,
  equalizerProblem,
  firFilter,
  matchedEqualizer,
  meanSquare,
  meanSquaredError,
  solveWiener,
  zeroForcingEqualizer,
} from '@/domain/math/wiener.ts'
import type { EqualizerSpec } from '@/domain/math/wiener.ts'

/** r_s(0) of Exercise 4.1: σ_v²/(1 − a²) = 0.49/0.36. Kept as a changes. */
export const SIGNAL_POWER = 49 / 36
/** σ_w² of Exercise 4.1. */
export const NOISE_POWER = 1
/** The memory of Exercise 4.1. */
export const EXERCISE_POLE = 0.8
export const MAX_DENOISER_TAPS = 10

export type DenoiserDesign = {
  /** h₀ … h_{M−1}. */
  readonly taps: Array<number>
  /** ξ_min of this length. */
  readonly error: number
  /** ξ_min of every length from 1 to the longest offered. */
  readonly curve: Array<number>
  /** Where the curve lies down as M grows without end. */
  readonly floor: number
}

/** The denoiser of `taps` taps for a signal of memory `pole`. */
export function denoiserDesign(pole: number, taps: number): DenoiserDesign {
  const spec = { pole, signalPower: SIGNAL_POWER, noisePower: NOISE_POWER }
  const lengths = Array.from({ length: MAX_DENOISER_TAPS }, (_, i) => i + 1)
  const designs = lengths.map((length) =>
    ar1Denoiser({ ...spec, taps: length }),
  )
  const chosen = designs[taps - 1] ?? ar1Denoiser({ ...spec, taps })
  return {
    taps: chosen.h,
    error: chosen.xiMin,
    curve: designs.map((design) => design.xiMin),
    floor: ar1DenoiserFloor(spec),
  }
}

/** r_s(m)/r_s(0) = a^m: how much sample n − m still shares with s(n). */
export function memoryAt(pole: number, lag: number): number {
  return pole ** lag
}

export type DenoiserRecord = {
  /** Unit white draws behind the signal and behind the noise. */
  readonly signalDraws: ReadonlyArray<number>
  readonly noiseDraws: ReadonlyArray<number>
}

/** The draws of one record: a memory or a filter reshapes them, never redraws. */
export function drawDenoiserRecord(
  seed: number,
  count: number,
): DenoiserRecord {
  const rng = makeRng(seed)
  return {
    signalDraws: gaussianVector(rng, count + 1),
    noiseDraws: gaussianVector(rng, count),
  }
}

export type DenoiserRun = {
  readonly signal: Array<number>
  readonly observed: Array<number>
  readonly estimate: Array<number>
  /** Mean of (ŝ − s)² after the first `skip` samples. */
  readonly measuredError: number
}

/** The record with memory `pole`, filtered by `taps`. */
export function runDenoiser(
  record: DenoiserRecord,
  pole: number,
  taps: ReadonlyArray<number>,
  skip: number,
): DenoiserRun {
  const signal = ar1FromUnitNoise(pole, SIGNAL_POWER, record.signalDraws)
  const sigma = Math.sqrt(NOISE_POWER)
  const observed = signal.map(
    (value, n) => value + sigma * (record.noiseDraws[n] ?? 0),
  )
  const estimate = firFilter(taps, observed)
  return {
    signal,
    observed,
    estimate,
    measuredError: meanSquaredError(estimate, signal, skip),
  }
}

/** The symbol the equalizer must give back: s(n − 1). */
export const EQUALIZER_DELAY = 1

export type EqualizerKind = 'wiener' | 'zeroForcer' | 'matched'

export type EqualizerDesign = {
  readonly taps: Array<number>
  /** c ∗ h: what a lone symbol becomes after channel and equalizer. */
  readonly endToEnd: Array<number>
  /** ‖c ∗ h − δ‖²: interference between symbols left in the output. */
  readonly interference: number
  /** σ_w²‖h‖²: noise let through. */
  readonly noise: number
  /** Their sum, the error power ξ(h). */
  readonly error: number
}

function specOf(echo: number, taps: number, snrDb: number): EqualizerSpec {
  return {
    channel: [1, echo],
    taps,
    delay: EQUALIZER_DELAY,
    snr: 10 ** (snrDb / 10),
  }
}

/**
 * One equalizer for the channel [1, c₁] at an SNR: the Wiener filter, the
 * zero-forcer, which ignores the noise, or the matched filter, the channel
 * reversed, which ignores the interference.
 */
export function equalizerDesign(
  kind: EqualizerKind,
  echo: number,
  taps: number,
  snrDb: number,
): EqualizerDesign {
  const spec = specOf(echo, taps, snrDb)
  const raw =
    kind === 'wiener'
      ? solveWiener(equalizerProblem(spec)).h
      : kind === 'zeroForcer'
        ? zeroForcingEqualizer(spec.channel, taps, EQUALIZER_DELAY)
        : matchedEqualizer(spec.channel, taps, EQUALIZER_DELAY)
  const parts = equalizerMseParts(spec, raw)
  return {
    taps: raw,
    endToEnd: convolve(spec.channel, raw),
    interference: parts.isi,
    noise: parts.noise,
    error: parts.isi + parts.noise,
  }
}

export type EqualizerRecord = {
  /** ±1 symbols of unit power. */
  readonly symbols: ReadonlyArray<number>
  /** Unit white draws behind the channel noise. */
  readonly noiseDraws: ReadonlyArray<number>
}

export function drawEqualizerRecord(
  seed: number,
  count: number,
): EqualizerRecord {
  const rng = makeRng(seed)
  return {
    symbols: Array.from({ length: count }, () => (rng() < 0.5 ? -1 : 1)),
    noiseDraws: gaussianVector(rng, count),
  }
}

export type EqualizerRun = {
  /** What the equalizer should give back, s(n − 1). */
  readonly wanted: Array<number>
  readonly received: Array<number>
  readonly output: Array<number>
  /** The two parts of the output error, each measured by itself. */
  readonly measuredInterference: number
  readonly measuredNoise: number
  /** Mean of (y − s(n − 1))² on the record. */
  readonly measuredError: number
}

/**
 * The record through the channel and one equalizer. The simulation knows
 * symbols and noise apart, so it can pass each through the equalizer alone
 * and measure the two parts of the error separately.
 */
export function runEqualizer(
  record: EqualizerRecord,
  echo: number,
  snrDb: number,
  taps: ReadonlyArray<number>,
  skip: number,
): EqualizerRun {
  const sigma = Math.sqrt(1 / 10 ** (snrDb / 10))
  const channel = [1, echo]
  const clean = firFilter(channel, record.symbols)
  const noise = record.noiseDraws.map((draw) => sigma * draw)
  const received = clean.map((value, n) => value + (noise[n] ?? 0))
  const wanted = record.symbols.map(
    (_, n) => record.symbols[n - EQUALIZER_DELAY] ?? 0,
  )
  const symbolPart = firFilter(taps, clean)
  const noisePart = firFilter(taps, noise)
  const output = symbolPart.map((value, n) => value + (noisePart[n] ?? 0))
  return {
    wanted,
    received,
    output,
    measuredInterference: meanSquaredError(symbolPart, wanted, skip),
    measuredNoise: meanSquare(noisePart, skip),
    measuredError: meanSquaredError(output, wanted, skip),
  }
}
