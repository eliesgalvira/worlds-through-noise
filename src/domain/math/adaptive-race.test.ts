import { describe, expect, it } from 'vitest'
import { powerToDb } from '@/domain/math/adaptive.ts'
import {
  RACE_NOISE_POWER,
  RACE_SYSTEM,
  hopAt,
  makeRaceData,
  memoryWeight,
  raceCurve,
  samplesToFloor,
  stretchMean,
} from '@/domain/math/adaptive-race.ts'
import type { Pair } from '@/domain/math/adaptive-race.ts'

const BASE = {
  pole: 0,
  powerJump: false,
  systemSwitch: false,
  steps: 400,
  runs: 40,
  seed: 3,
}
const NLMS = { kind: 'nlms', mu: 0.5, epsilon: 0.05 } as const
const dB = (curve: ReadonlyArray<number>, from: number, to: number) =>
  powerToDb(stretchMean(curve, from, to))

describe('one update against the line of a sample', () => {
  const c = RACE_SYSTEM.before
  const x: Pair = [1.05, -0.71]
  const desired = c[0] * x[0] + c[1] * x[1]
  const h: Pair = [0, 0]

  it('finds the line: its foot explains the sample, and so does the system', () => {
    const hop = hopAt(h, x, desired, 0.25, 0.5, 0)
    expect(hop.foot[0] * x[0] + hop.foot[1] * x[1]).toBeCloseTo(desired, 12)
    expect(c[0] * x[0] + c[1] * x[1]).toBeCloseTo(desired, 12)
    expect(hop.distance).toBeCloseTo(
      Math.hypot(hop.foot[0] - h[0], hop.foot[1] - h[1]),
      12,
    )
  })

  it('moves LMS by μ e x, the share μ‖x‖² of the way to the line', () => {
    const mu = 0.25
    const hop = hopAt(h, x, desired, mu, 0.5, 0)
    expect(hop.lmsLanding[0]).toBeCloseTo(h[0] + mu * hop.error * x[0], 12)
    expect(hop.lmsLanding[1]).toBeCloseTo(h[1] + mu * hop.error * x[1], 12)
    expect(hop.lmsShare).toBeCloseTo(mu * (x[0] ** 2 + x[1] ** 2), 12)
  })

  it('quadruples the LMS share when the input doubles, on the same line', () => {
    const quiet = hopAt(h, x, desired, 0.25, 0.5, 0)
    const loud = hopAt(h, [2 * x[0], 2 * x[1]], 2 * desired, 0.25, 0.5, 0)
    expect(loud.lmsShare).toBeCloseTo(4 * quiet.lmsShare, 12)
    expect(loud.foot[0]).toBeCloseTo(quiet.foot[0], 12)
    expect(loud.foot[1]).toBeCloseTo(quiet.foot[1], 12)
    expect(loud.nlmsShare).toBeCloseTo(quiet.nlmsShare, 12)
  })

  it('lands NLMS on the line with a step of 1 and no regularizer', () => {
    const hop = hopAt(h, x, desired, 0.25, 1, 0)
    expect(hop.nlmsShare).toBe(1)
    expect(hop.nlmsLanding[0]).toBeCloseTo(hop.foot[0], 12)
    expect(hop.nlmsLanding[1]).toBeCloseTo(hop.foot[1], 12)
  })

  it('counts the regularizer: the NLMS share is a little under its step', () => {
    const hop = hopAt(h, x, desired, 0.25, 0.5, 0.05)
    const energy = x[0] ** 2 + x[1] ** 2
    expect(hop.nlmsShare).toBeCloseTo((0.5 * energy) / (0.05 + energy), 12)
    expect(hop.nlmsShare).toBeLessThan(0.5)
  })

  it('ends further from the line than it began once the share passes 2', () => {
    const far = hopAt(h, [3 * x[0], 3 * x[1]], 3 * desired, 0.25, 0.5, 0)
    expect(far.lmsShare).toBeGreaterThan(2)
    const after = hopAt(
      far.lmsLanding,
      [3 * x[0], 3 * x[1]],
      3 * desired,
      0.25,
      0.5,
      0,
    )
    expect(after.distance).toBeGreaterThan(far.distance)
  })

  it('stands still on a silent sample', () => {
    const hop = hopAt([0.3, 0.1], [0, 0], 0, 0.25, 0.5, 0.05)
    expect(hop.lmsLanding).toEqual([0.3, 0.1])
    expect(hop.distance).toBe(0)
  })
})

describe('the realizations', () => {
  it('are the same data for every algorithm, with the event at N/2', () => {
    const calm = makeRaceData(BASE)
    const jump = makeRaceData({ ...BASE, powerJump: true })
    const one = calm.realizations[0]
    const other = jump.realizations[0]
    // Identical up to the event, then twice the amplitude.
    expect(other?.input.slice(0, 201)).toEqual(one?.input.slice(0, 201))
    expect(other?.input[300]).toBeCloseTo(2 * (one?.input[300] ?? 0), 12)
    expect(calm.system[0]).toEqual(RACE_SYSTEM.before)
    expect(makeRaceData({ ...BASE, systemSwitch: true }).system[200]).toEqual(
      RACE_SYSTEM.after,
    )
  })

  it('obey d(n) = cᵀx(n) + v(n) with the noise at −20 dB', () => {
    const { realizations } = makeRaceData(BASE)
    const c = RACE_SYSTEM.before
    const noise = realizations.flatMap(({ input, desired }) =>
      desired.map(
        (d, n) => d - c[0] * (input[n + 1] ?? 0) - c[1] * (input[n] ?? 0),
      ),
    )
    expect(
      noise.reduce((total, v) => total + v * v, 0) / noise.length,
    ).toBeCloseTo(RACE_NOISE_POWER, 3)
  })
})

describe('a power jump of 4', () => {
  const data = makeRaceData({ ...BASE, powerJump: true })

  it('breaks an LMS step that had converged', () => {
    const lms = raceCurve(data, { kind: 'lms', mu: 0.25 })
    expect(dB(lms.errorPower, 120, 200)).toBeLessThan(-15)
    expect(dB(lms.errorPower, 320, 400)).toBeGreaterThan(20)
    expect(lms.divergedRuns).toBeGreaterThan(20)
  })

  it('spares LMS at a quarter of that step, which is slower from the start', () => {
    const safe = raceCurve(data, { kind: 'lms', mu: 0.06 })
    const bold = raceCurve(data, { kind: 'lms', mu: 0.25 })
    expect(safe.divergedRuns).toBe(0)
    expect(dB(safe.errorPower, 320, 400)).toBeLessThan(-15)
    expect(samplesToFloor(safe.errorPower, 0, 200, 5) ?? 999).toBeGreaterThan(
      samplesToFloor(bold.errorPower, 0, 200, 5) ?? 0,
    )
  })

  it('leaves the NLMS error where it was and brings its taps closer', () => {
    const nlms = raceCurve(data, NLMS)
    expect(nlms.divergedRuns).toBe(0)
    expect(
      Math.abs(dB(nlms.errorPower, 320, 400) - dB(nlms.errorPower, 120, 200)),
    ).toBeLessThan(2)
    // The same noise is a smaller error in the taps once the input is louder.
    expect(
      dB(nlms.tapError, 120, 200) - dB(nlms.tapError, 320, 400),
    ).toBeGreaterThan(3)
  })
})

describe('a correlated input', () => {
  const settle = (pole: number, algorithm: Parameters<typeof raceCurve>[1]) =>
    samplesToFloor(
      raceCurve(makeRaceData({ ...BASE, pole }), algorithm).errorPower,
      0,
      400,
      5,
    ) ?? 400

  it('slows LMS a lot, NLMS less, and RLS not at all', () => {
    const lms = { kind: 'lms', mu: 0.06 } as const
    const rls = { kind: 'rls', lambda: 1, delta: 0.01 } as const
    expect(settle(0.9, lms)).toBeGreaterThan(3 * settle(0, lms))
    expect(settle(0.9, NLMS)).toBeGreaterThan(settle(0, NLMS))
    expect(settle(0.9, NLMS)).toBeLessThan(settle(0.9, lms))
    expect(settle(0.9, rls)).toBe(settle(0, rls))
    expect(settle(0.9, rls)).toBeLessThanOrEqual(10)
  })
})

describe('a system that switches', () => {
  const data = makeRaceData({ ...BASE, systemSwitch: true })

  it('strands RLS that never forgets, and frees RLS that does', () => {
    const never = raceCurve(data, { kind: 'rls', lambda: 1, delta: 0.01 })
    const forgets = raceCurve(data, { kind: 'rls', lambda: 0.95, delta: 0.01 })
    expect(samplesToFloor(never.errorPower, 0, 200, 5)).toBeLessThanOrEqual(10)
    expect(samplesToFloor(never.errorPower, 200, 400, 5)).toBeNull()
    expect(dB(never.errorPower, 350, 400)).toBeGreaterThan(-10)
    expect(samplesToFloor(forgets.errorPower, 200, 400, 5)).not.toBeNull()
    expect(dB(forgets.errorPower, 350, 400)).toBeLessThan(-18)
  })

  it('recovers sooner the faster RLS forgets', () => {
    const relock = (lambda: number) =>
      samplesToFloor(
        raceCurve(data, { kind: 'rls', lambda, delta: 0.01 }).errorPower,
        200,
        400,
        5,
      ) ?? 400
    expect(relock(0.9)).toBeLessThan(relock(0.95))
    expect(relock(0.95)).toBeLessThan(relock(0.97))
  })

  it('weighs a sample k steps back by λ to the k', () => {
    expect(memoryWeight(1, 500)).toBe(1)
    expect(memoryWeight(0.95, 20)).toBeCloseTo(0.3585, 4)
  })
})

describe('samplesToFloor', () => {
  it('counts from the given start to the first block within 3 dB', () => {
    const curve = [1, 1, 1, 1, 0.5, 0.5, 0.019, 0.019, 0.01, 0.01]
    expect(samplesToFloor(curve, 0, 10, 2)).toBe(6)
    expect(samplesToFloor(curve, 4, 10, 2)).toBe(2)
    expect(samplesToFloor(curve, 0, 6, 2)).toBeNull()
  })
})
