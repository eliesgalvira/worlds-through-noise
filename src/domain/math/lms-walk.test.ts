import { describe, expect, it } from 'vitest'
import {
  MEAN_LIMIT,
  SPREAD_LIMIT,
  drawWalkRecord,
  errorPower,
  kick,
  meanKick,
  optimumAt,
  outputAt,
  steadySpread,
  walk,
  walkEnsemble,
} from '@/domain/math/lms-walk.ts'

const SEED = 2000
const STEPS = 3000
const record = drawWalkRecord(SEED, STEPS)
const mean = (values: ReadonlyArray<number>) =>
  values.reduce((total, value) => total + value, 0) / values.length

describe('the recording', () => {
  it('has music and jackhammer of unit power that share nothing', () => {
    expect(mean(record.music.map((s) => s * s))).toBeCloseTo(1, 1)
    expect(mean(record.hammer.map((w) => w * w))).toBeCloseTo(1, 1)
    expect(
      Math.abs(mean(record.music.map((s, n) => s * (record.hammer[n] ?? 0)))),
    ).toBeLessThan(0.05)
  })

  it('leaves the music alone at the best gain', () => {
    for (const n of [0, 17, 2999]) {
      expect(outputAt(record, 'still', n, 1)).toBe(record.music[n])
    }
    expect(errorPower(1, 1)).toBe(1)
    expect(errorPower(0, 1)).toBe(2)
  })
})

describe('the kick of one sample', () => {
  const mu = 0.1

  it('is μ y(n) z(n), by hand on the first sample', () => {
    const w = record.hammer[0] ?? 0
    const s = record.music[0] ?? 0
    expect(kick(record, 'still', 0, 0.4, mu)).toBeCloseTo(
      mu * w * (s + 0.6 * w),
      12,
    )
  })

  it('does not vanish at the bottom, although its average does', () => {
    const kicks = record.hammer.map((_, n) => kick(record, 'still', n, 1, mu))
    expect(meanKick('still', 0, 1, mu)).toBe(0)
    expect(Math.abs(mean(kicks))).toBeLessThan(0.006)
    const rms = Math.sqrt(mean(kicks.map((k) => k * k)))
    // E{(μ w s)²} = μ² when music and jackhammer have unit power.
    expect(rms / mu).toBeGreaterThan(0.9)
    expect(rms / mu).toBeLessThan(1.1)
    expect(kicks.filter((k) => k > 0).length).toBeGreaterThan(1000)
    expect(kicks.filter((k) => k < 0).length).toBeGreaterThan(1000)
  })

  it('averages to the step of steepest descent away from the bottom', () => {
    for (const gain of [0, 0.5, 1.8]) {
      const kicks = record.hammer.map((_, n) =>
        kick(record, 'still', n, gain, mu),
      )
      expect(mean(kicks)).toBeCloseTo(meanKick('still', 0, gain, mu), 2)
    }
    expect(meanKick('still', 0, 0, mu)).toBeCloseTo(mu, 12)
  })
})

describe('the walk', () => {
  it('applies the kicks one after another', () => {
    const { gains } = walk(record, 'still', 0.05, 0)
    expect(gains[0]).toBe(0)
    for (const n of [0, 1, 250]) {
      expect(gains[n + 1]).toBeCloseTo(
        (gains[n] ?? 0) + kick(record, 'still', n, gains[n] ?? 0, 0.05),
        12,
      )
    }
  })

  it('keeps moving once it has arrived', () => {
    const { gains } = walk(record, 'still', 0.05, 1)
    const late = gains.slice(2000)
    expect(Math.max(...late) - Math.min(...late)).toBeGreaterThan(0.2)
    expect(mean(late)).toBeCloseTo(1, 1)
  })

  it('freezes a walk that runs away, without producing NaN', () => {
    const run = walk(record, 'still', 3, 0)
    expect(run.divergedAt).not.toBeNull()
    expect(run.gains.every((gain) => Number.isFinite(gain))).toBe(true)
  })
})

describe('the steady spread of a still walk', () => {
  it('is μ/(2 − 3μ) exactly and μ/2 for a small step', () => {
    expect(steadySpread(0.1).exact).toBeCloseTo(0.1 / 1.7, 12)
    expect(steadySpread(0.1).smallStep).toBeCloseTo(0.05, 12)
    expect(steadySpread(0.01).exact).toBeCloseTo(0.005, 3)
    expect(steadySpread(SPREAD_LIMIT).exact).toBeNull()
    expect(steadySpread(0.9).exact).toBeNull()
    expect(SPREAD_LIMIT).toBeLessThan(MEAN_LIMIT)
  })

  it.each([0.025, 0.05, 0.1, 0.2])(
    'is what 25 runs measure at μ = %f',
    (mu) => {
      const measured = walkEnsemble(SEED, 25, STEPS, 'still', mu, 0).spread
      const exact = steadySpread(mu).exact ?? Number.NaN
      expect(measured / exact).toBeGreaterThan(0.85)
      expect(measured / exact).toBeLessThan(1.15)
    },
  )

  it('halves, nearly, when a small step is halved', () => {
    const full = walkEnsemble(SEED, 25, STEPS, 'still', 0.05, 0).spread
    const half = walkEnsemble(SEED, 25, STEPS, 'still', 0.025, 0).spread
    expect(full / half).toBeGreaterThan(1.8)
    expect(full / half).toBeLessThan(2.4)
    // The exact law says a little more than two.
    expect(
      (steadySpread(0.05).exact ?? 0) / (steadySpread(0.025).exact ?? 1),
    ).toBeCloseTo((2 * (2 - 0.075)) / (2 - 0.15), 12)
  })

  it('is far above the small-step rule for a large step', () => {
    const measured = walkEnsemble(SEED, 25, STEPS, 'still', 0.4, 0).spread
    expect(measured).toBeGreaterThan(1.7 * steadySpread(0.4).smallStep)
  })

  it('uses the first run as the walk that is drawn', () => {
    const ensemble = walkEnsemble(SEED, 3, 500, 'still', 0.05, 0)
    expect(ensemble.first.gains).toEqual(
      walk(drawWalkRecord(SEED, 500), 'still', 0.05, 0).gains,
    )
  })
})

describe('following a drifting optimum', () => {
  it('swings the best gain slowly around 1', () => {
    expect(optimumAt('drift', 0)).toBe(1)
    expect(optimumAt('drift', 350)).toBeCloseTo(1.45, 12)
    expect(optimumAt('still', 350)).toBe(1)
  })

  it('is worst at both ends of the range of steps and best in between', () => {
    const rms = (mu: number) =>
      walkEnsemble(SEED, 25, STEPS, 'drift', mu, 1).trackingRms
    const slow = rms(0.004)
    const middle = rms(0.02)
    const fast = rms(0.25)
    expect(middle).toBeLessThan(0.6 * slow)
    expect(middle).toBeLessThan(0.6 * fast)
  })
})
