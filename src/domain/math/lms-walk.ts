/**
 * LMS on the one-knob canceller with a clean reference:
 *   x(n) = s(n) + h_opt(n) w(n),  y(n) = w(n),  z(n) = x(n) − h y(n),
 *   h(n + 1) = h(n) + μ y(n) z(n).
 * Music s and jackhammer w are independent with unit power, so the error
 * power is the parabola ξ(h) = 1 + (h_opt − h)², its floor ξ_min = 1.
 *
 * One sample gives the increment μ y z = μ w s + μ w² (h_opt − h). Its
 * average is μ(h_opt − h), the step of steepest descent, and at the bottom
 * the average is zero while the increment is not. With w Gaussian, the
 * distance d = h − h_opt of a still optimum obeys
 *   E{d²(n + 1)} = (1 − 2μ + 3μ²) E{d²(n)} + μ²,
 * so its steady value is μ/(2 − 3μ) exactly, close to μ/2 for a small step,
 * and it has no finite value from μ = 2/3 on.
 */
import { gaussian, makeRng } from '@/domain/math/kernel.ts'

/** What the best gain does over the run. */
export type Optimum = 'still' | 'drift'

/**
 * The recordings of the figure: one is drawn, and it is the first of the
 * 25 that are measured.
 */
export const WALK_SEED = 2000
export const WALK_RUNS = 25
export const WALK_STEPS = 3000

/** Period of the drifting optimum, in samples, and how far it swings. */
const DRIFT_PERIOD = 1400
const DRIFT_SWING = 0.45

/** A gain this far from the optimum has diverged. */
const RUNAWAY = 1e3

export function optimumAt(optimum: Optimum, n: number): number {
  return optimum === 'still'
    ? 1
    : 1 + DRIFT_SWING * Math.sin((2 * Math.PI * n) / DRIFT_PERIOD)
}

export type WalkRecord = {
  /** s(n): a tone of power 0.7 plus white noise of power 0.3. */
  readonly music: ReadonlyArray<number>
  /** w(n): white Gaussian jackhammer of power 1, also the reference y(n). */
  readonly hammer: ReadonlyArray<number>
}

/** One recording. The phase of the tone is drawn, so E{s²} = 1 exactly. */
export function drawWalkRecord(seed: number, steps: number): WalkRecord {
  const rng = makeRng(seed)
  const phase = 2 * Math.PI * rng()
  const music: Array<number> = []
  const hammer: Array<number> = []
  for (let n = 0; n < steps; n += 1) {
    music.push(
      Math.sqrt(2 * 0.7) * Math.sin(2 * Math.PI * 0.023 * n + phase) +
        Math.sqrt(0.3) * gaussian(rng),
    )
    hammer.push(gaussian(rng))
  }
  return { music, hammer }
}

/** z(n) for a gain h: the music plus the jackhammer the gain leaves. */
export function outputAt(
  record: WalkRecord,
  optimum: Optimum,
  n: number,
  gain: number,
): number {
  return (
    (record.music[n] ?? 0) +
    (optimumAt(optimum, n) - gain) * (record.hammer[n] ?? 0)
  )
}

/** μ y(n) z(n): what sample n alone tells LMS to add to the gain. */
export function kick(
  record: WalkRecord,
  optimum: Optimum,
  n: number,
  gain: number,
  mu: number,
): number {
  return mu * (record.hammer[n] ?? 0) * outputAt(record, optimum, n, gain)
}

/** μ(h_opt − h): the average of the kicks, the step of steepest descent. */
export function meanKick(
  optimum: Optimum,
  n: number,
  gain: number,
  mu: number,
): number {
  return mu * (optimumAt(optimum, n) - gain)
}

/** ξ(h) = 1 + (h_opt − h)²: the error power a fixed gain leaves. */
export function errorPower(gain: number, best: number): number {
  return 1 + (best - gain) ** 2
}

export type Walk = {
  /** h(n), the gain in use at sample n. */
  readonly gains: Array<number>
  /** First sample where the gain ran away, or null. */
  readonly divergedAt: number | null
}

/**
 * The gains LMS visits from `start`. A walk that runs away is frozen at
 * its last finite gain, never NaN.
 */
export function walk(
  record: WalkRecord,
  optimum: Optimum,
  mu: number,
  start: number,
): Walk {
  const gains: Array<number> = []
  let gain = start
  let divergedAt: number | null = null
  for (let n = 0; n < record.hammer.length; n += 1) {
    gains.push(gain)
    if (divergedAt !== null) {
      continue
    }
    const next = gain + kick(record, optimum, n, gain, mu)
    // Written so that NaN counts as runaway too.
    if (Math.abs(next) < RUNAWAY) {
      gain = next
    } else {
      divergedAt = n
    }
  }
  return { gains, divergedAt }
}

/** E{(h − h_opt)²} once a still walk has settled, from the two theories. */
export function steadySpread(mu: number): {
  /** μ/(2 − 3μ), or null from μ = 2/3 on, where it has no finite value. */
  readonly exact: number | null
  /** μ/2: the small-step approximation of the slides. */
  readonly smallStep: number
} {
  return { exact: mu < 2 / 3 ? mu / (2 - 3 * mu) : null, smallStep: mu / 2 }
}

/** The largest step whose steady spread is finite: 2/(3P_y), with P_y = 1. */
export const SPREAD_LIMIT = 2 / 3
/** The largest step whose mean still converges: 2/P_y. */
export const MEAN_LIMIT = 2

export type WalkEnsemble = {
  /** Mean of (h − h_opt)² over the last 30% of every run. */
  readonly spread: number
  /** Root mean square of h − h_opt over the second half of every run. */
  readonly trackingRms: number
  readonly divergedRuns: number
  /** The first run, drawn as the one walk. */
  readonly first: Walk
}

/** `runs` recordings of `steps` samples: recording r is drawn from seed + r. */
export function drawWalkRecords(
  seed: number,
  runs: number,
  steps: number,
): Array<WalkRecord> {
  return Array.from({ length: runs }, (_, run) =>
    drawWalkRecord(seed + run, steps),
  )
}

/** The sample from which a settled walk is measured: its last 30%. */
export function settledFrom(steps: number): number {
  return Math.floor(0.7 * steps)
}

/** One walk per recording, all from the same start and with the same step. */
export function ensembleOf(
  records: ReadonlyArray<WalkRecord>,
  optimum: Optimum,
  mu: number,
  start: number,
): WalkEnsemble {
  const runs = records.length
  let spread = 0
  let tracking = 0
  let divergedRuns = 0
  let first: Walk | null = null
  for (const record of records) {
    const steps = record.hammer.length
    const tail = settledFrom(steps)
    const half = Math.floor(steps / 2)
    const one = walk(record, optimum, mu, start)
    first ??= one
    divergedRuns += one.divergedAt === null ? 0 : 1
    for (let n = half; n < steps; n += 1) {
      const miss = ((one.gains[n] ?? 0) - optimumAt(optimum, n)) ** 2
      tracking += miss / (runs * (steps - half))
      if (n >= tail) {
        spread += miss / (runs * (steps - tail))
      }
    }
  }
  return {
    spread,
    trackingRms: Math.sqrt(tracking),
    divergedRuns,
    first: first ?? { gains: [], divergedAt: null },
  }
}

/** `runs` walks of `steps` samples from the same start, each on its own record. */
export function walkEnsemble(
  seed: number,
  runs: number,
  steps: number,
  optimum: Optimum,
  mu: number,
  start: number,
): WalkEnsemble {
  return ensembleOf(drawWalkRecords(seed, runs, steps), optimum, mu, start)
}
