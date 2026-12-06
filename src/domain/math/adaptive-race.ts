/**
 * LMS, NLMS and RLS learning the same two-tap system from the same data,
 *   d(n) = cᵀx(n) + v(n),  x(n) = [x(n), x(n − 1)]ᵀ,
 * and the geometry of one update.
 *
 * Without noise, one sample leaves a whole line of filters that explain
 * it, { g : gᵀx(n) = d(n) }, and the true system c lies on every such
 * line. The filter h stands |e|/‖x‖ away from the line, along x. LMS moves
 * μ e x, which covers the share μ‖x‖² of that distance: louder input,
 * longer share. NLMS divides by the energy and covers μ̃‖x‖²/(ε + ‖x‖²),
 * about μ̃ whatever the level. A share of 1 lands on the line, a share of 2
 * lands as far beyond it, and past 2 the hop ends further than it began.
 */
import { DIVERGENCE_LIMIT, runAdaptiveFilter } from '@/domain/math/adaptive.ts'
import type { AdaptiveAlgorithm } from '@/domain/math/adaptive.ts'
import { ar1, gaussian, makeRng } from '@/domain/math/kernel.ts'

export type Pair = readonly [number, number]

/** The system to learn, and the one it switches to in the last step. */
export const RACE_SYSTEM: { readonly before: Pair; readonly after: Pair } = {
  before: [0.8, -0.5],
  after: [-0.3, 0.6],
}

/** Power of v(n): the floor of the error power, −20 dB. */
export const RACE_NOISE_POWER = 0.01

export type Hop = {
  /** e = d − hᵀx. */
  readonly error: number
  /** |e|/‖x‖: how far h stands from the line of this sample. */
  readonly distance: number
  /** Where the perpendicular from h meets the line. */
  readonly foot: Pair
  /** Share of the way to the line that LMS covers: μ‖x‖². */
  readonly lmsShare: number
  /** Share that NLMS covers: μ̃‖x‖²/(ε + ‖x‖²). */
  readonly nlmsShare: number
  readonly lmsLanding: Pair
  readonly nlmsLanding: Pair
}

/** One update of each algorithm from the filter h on the sample (x, d). */
export function hopAt(
  h: Pair,
  x: Pair,
  desired: number,
  mu: number,
  normalizedMu: number,
  epsilon: number,
): Hop {
  const energy = x[0] * x[0] + x[1] * x[1]
  const error = desired - (h[0] * x[0] + h[1] * x[1])
  const towards = (share: number): Pair =>
    energy === 0
      ? h
      : [
          h[0] + (share * error * x[0]) / energy,
          h[1] + (share * error * x[1]) / energy,
        ]
  const lmsShare = mu * energy
  const nlmsShare = (normalizedMu * energy) / (epsilon + energy)
  return {
    error,
    distance: energy === 0 ? 0 : Math.abs(error) / Math.sqrt(energy),
    foot: towards(1),
    lmsShare,
    nlmsShare,
    lmsLanding: towards(lmsShare),
    nlmsLanding: towards(nlmsShare),
  }
}

export type RaceScenario = {
  /** Pole of the unit-power AR(1) input: 0 is white. */
  readonly pole: number
  /** The input amplitude doubles, its power ×4, from n = N/2 on. */
  readonly powerJump: boolean
  /** The system changes at n = N/2. */
  readonly systemSwitch: boolean
  readonly steps: number
  readonly runs: number
  readonly seed: number
}

export type RaceData = {
  readonly steps: number
  readonly realizations: ReadonlyArray<{
    readonly input: ReadonlyArray<number>
    readonly desired: ReadonlyArray<number>
  }>
  /** c(n), the system in force at each sample. */
  readonly system: ReadonlyArray<Pair>
}

/** The realizations every algorithm is run on. */
export function makeRaceData(scenario: RaceScenario): RaceData {
  const { pole, powerJump, systemSwitch, steps, runs, seed } = scenario
  const half = Math.floor(steps / 2)
  const system = Array.from({ length: steps }, (_, n) =>
    systemSwitch && n >= half ? RACE_SYSTEM.after : RACE_SYSTEM.before,
  )
  const realizations = Array.from({ length: runs }, (_, run) => {
    const rng = makeRng(seed * 1000 + run)
    // One sample of lead, so x(n − 1) exists at n = 0.
    const input = ar1(rng, steps + 1, pole).map((x, i) =>
      powerJump && i - 1 >= half ? 2 * x : x,
    )
    const desired = system.map(
      (c, n) =>
        c[0] * (input[n + 1] ?? 0) +
        c[1] * (input[n] ?? 0) +
        Math.sqrt(RACE_NOISE_POWER) * gaussian(rng),
    )
    return { input, desired }
  })
  return { steps, realizations, system }
}

export type RaceCurve = {
  /** Average of e²(n) over the realizations. */
  readonly errorPower: Array<number>
  /** Average of ‖h(n) − c(n)‖² over the realizations. */
  readonly tapError: Array<number>
  readonly divergedRuns: number
}

/** One algorithm on every realization, averaged sample by sample. */
export function raceCurve(
  data: RaceData,
  algorithm: AdaptiveAlgorithm,
): RaceCurve {
  const { steps, realizations, system } = data
  const runs = realizations.length
  const errorPower = Array.from({ length: steps }, () => 0)
  const tapError = Array.from({ length: steps }, () => 0)
  let divergedRuns = 0
  for (const { input, desired } of realizations) {
    const run = runAdaptiveFilter(algorithm, input, desired, 2)
    divergedRuns += run.divergedAt === null ? 0 : 1
    for (let n = 0; n < steps; n += 1) {
      const gone = run.divergedAt !== null && n >= run.divergedAt
      const h = run.weights[n] ?? []
      const c = system[n] ?? RACE_SYSTEM.before
      const miss = gone
        ? DIVERGENCE_LIMIT
        : ((h[0] ?? 0) - c[0]) ** 2 + ((h[1] ?? 0) - c[1]) ** 2
      errorPower[n] = (errorPower[n] ?? 0) + (run.error[n] ?? 0) ** 2 / runs
      tapError[n] = (tapError[n] ?? 0) + miss / runs
    }
  }
  return { errorPower, tapError, divergedRuns }
}

/** Mean of a stretch of a curve, `from` included and `to` not. */
export function stretchMean(
  curve: ReadonlyArray<number>,
  from: number,
  to: number,
): number {
  const piece = curve.slice(from, to)
  return piece.length === 0
    ? Number.NaN
    : piece.reduce((total, value) => total + value, 0) / piece.length
}

/**
 * Samples from `from` until the error power, averaged over blocks of
 * `block`, first comes within 3 dB of the floor, or null when it never
 * does before `to`.
 */
export function samplesToFloor(
  errorPower: ReadonlyArray<number>,
  from: number,
  to: number,
  block: number,
): number | null {
  for (let start = from; start + block <= to; start += block) {
    if (stretchMean(errorPower, start, start + block) <= 2 * RACE_NOISE_POWER) {
      return start - from
    }
  }
  return null
}

/** λ^k: what a sample k steps back still weighs in RLS. */
export function memoryWeight(lambda: number, back: number): number {
  return lambda ** back
}
