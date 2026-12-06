import { describe, expect, it } from 'vitest'
import {
  TRUE_LEVEL,
  boundStd,
  drawUnitExperiments,
  hillDrop,
  information,
  peakSpread,
  readingDrop,
  readingsFrom,
  repeatedPeaks,
  score,
} from '@/domain/math/curvature.ts'
import { sampleMean } from '@/domain/math/estimation.ts'

const experiments = drawUnitExperiments(21, 200, 30)
const first = experiments[0] ?? []

describe('the hill of one set of readings', () => {
  const readings = readingsFrom(first, 5, 1)
  const peak = sampleMean(readings)

  it('peaks at the sample mean, whatever noise the model assumes', () => {
    for (const sigma of [0.4, 1, 2.5]) {
      expect(hillDrop(readings, peak, sigma)).toBe(0)
      expect(hillDrop(readings, peak + 0.3, sigma)).toBeGreaterThan(0)
      expect(hillDrop(readings, peak - 0.3, sigma)).toBeGreaterThan(0)
      expect(score(readings, peak, sigma)).toBeCloseTo(0, 12)
    }
  })

  it('drops a quarter as much when the assumed noise doubles', () => {
    for (const candidate of [-1, 0.2, 2.7]) {
      expect(hillDrop(readings, candidate, 2)).toBeCloseTo(
        hillDrop(readings, candidate, 1) / 4,
        12,
      )
    }
  })

  it('is the sum of one equal parabola per reading', () => {
    for (const candidate of [-0.5, 1.4]) {
      const shares = readings.map((x) => readingDrop(x, peak, candidate, 1.3))
      expect(shares.reduce((a, b) => a + b, 0)).toBeCloseTo(
        hillDrop(readings, candidate, 1.3),
        10,
      )
    }
  })

  it('has dropped half a unit exactly one bound away from its peak', () => {
    for (const [count, sigma] of [
      [1, 2.5],
      [5, 1],
      [30, 0.4],
    ] as const) {
      const some = readingsFrom(first, count, 1)
      const top = sampleMean(some)
      const half = boundStd(count, sigma)
      expect(hillDrop(some, top + half, sigma)).toBeCloseTo(0.5, 10)
      expect(hillDrop(some, top - half, sigma)).toBeCloseTo(0.5, 10)
    }
  })

  it('has a straight score whose slope is minus the information', () => {
    const sigma = 0.8
    const slope =
      (score(readings, 2, sigma) - score(readings, 1, sigma)) / (2 - 1)
    expect(slope).toBeCloseTo(-information(readings.length, sigma), 10)
    // It factors as information times (sample mean minus candidate).
    expect(score(readings, 0.3, sigma)).toBeCloseTo(
      information(readings.length, sigma) * (peak - 0.3),
      10,
    )
  })

  it('leaves the readings alone when only the assumed noise changes', () => {
    expect(readingsFrom(first, 5, 1)).toEqual(readings)
    expect(readingsFrom(first, 5, 2)[0]).not.toBe(readings[0])
  })
})

describe('the peaks of repeated experiments', () => {
  it('spread by the noise that generated them, not by the assumed one', () => {
    for (const [count, sigma] of [
      [5, 1],
      [5, 2],
      [20, 1],
    ] as const) {
      const spread = peakSpread(repeatedPeaks(experiments, count, sigma))
      const law = boundStd(count, sigma)
      expect(spread / law).toBeGreaterThan(0.85)
      expect(spread / law).toBeLessThan(1.15)
    }
  })

  it('stretch with the generating noise, experiment by experiment', () => {
    const narrow = repeatedPeaks(experiments, 5, 1)
    const wide = repeatedPeaks(experiments, 5, 2)
    narrow.forEach((peak, run) => {
      expect((wide[run] ?? 0) - TRUE_LEVEL).toBeCloseTo(
        2 * (peak - TRUE_LEVEL),
        10,
      )
    })
  })

  it('put the first experiment where the hill of the figure peaks', () => {
    expect(repeatedPeaks(experiments, 5, 1)[0]).toBeCloseTo(
      sampleMean(readingsFrom(first, 5, 1)),
      12,
    )
  })
})
