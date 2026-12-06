import { describe, expect, it } from 'vitest'
import { gaussian, makeRng } from '@/domain/math/kernel.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'
import {
  COLORED_NOISE,
  PULSE_SHIFT,
  bestDetector,
  bestSeparation,
  carry,
  carryBack,
  covariancePower,
  directionDegrees,
  drawTrials,
  gap,
  measuredGap,
  noiseWidth,
  normalized,
  scoreInWidths,
  scoreVariance,
  separation,
  separationInView,
  whiten,
} from '@/domain/math/whitening.ts'
import type { Noise2 } from '@/domain/math/whitening.ts'

const noise: Noise2 = { angle: Math.PI / 6, loud: 2.1, quiet: 0.65 }
const PULSE_ANGLE = (75 * Math.PI) / 180
const shift: Vector2 = [
  2.6 * Math.cos(PULSE_ANGLE),
  2.6 * Math.sin(PULSE_ANGLE),
]
const direction = (degrees: number): Vector2 => [
  Math.cos((degrees * Math.PI) / 180),
  Math.sin((degrees * Math.PI) / 180),
]
const dot2 = (a: Vector2, b: Vector2) => a[0] * b[0] + a[1] * b[1]

describe('powers of the noise covariance', () => {
  it('scale each principal axis by its variance', () => {
    const loudAxis = direction(30)
    const quietAxis = direction(120)
    expect(covariancePower(noise, loudAxis, 1)[0]).toBeCloseTo(
      2.1 ** 2 * loudAxis[0],
      12,
    )
    expect(covariancePower(noise, quietAxis, 1)[1]).toBeCloseTo(
      0.65 ** 2 * quietAxis[1],
      12,
    )
  })

  it('undo each other', () => {
    const v: Vector2 = [0.4, -1.3]
    const back = covariancePower(noise, covariancePower(noise, v, 0.5), -0.5)
    expect(back[0]).toBeCloseTo(v[0], 12)
    expect(back[1]).toBeCloseTo(v[1], 12)
  })
})

describe('carrying a detector along with the points', () => {
  const trials = (() => {
    const rng = makeRng(7)
    return Array.from(
      { length: 40 },
      (): Vector2 => [3 * gaussian(rng), 3 * gaussian(rng)],
    )
  })()

  it('leaves every trial its score, at any share of whitening', () => {
    for (const h of [direction(75), direction(10), direction(140)]) {
      for (const t of [0, 0.3, 0.7, 1]) {
        const carried = carry(noise, h, t)
        for (const x of trials) {
          expect(dot2(carried, whiten(noise, x, t))).toBeCloseTo(dot2(h, x), 10)
        }
      }
    }
  })

  it('keeps the separation of that detector while the noise turns round', () => {
    for (const degrees of [0, 30, 75, 114.5, 160]) {
      const h = direction(degrees)
      const before = separation(noise, shift, h)
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const inView = separationInView(
          noise,
          shift,
          normalized(carry(noise, h, t)),
          t,
        )
        expect(Math.abs(inView - before) / before).toBeLessThan(1e-9)
      }
    }
  })

  it('comes back to where it started', () => {
    const h = direction(75)
    const round = normalized(carry(noise, h, 1))
    expect(directionDegrees(carryBack(noise, round, 1))).toBeCloseTo(75, 9)
  })
})

describe('what a direction can separate', () => {
  it('gives 2.80 along the pulse and 8.77 at best', () => {
    expect(separation(noise, shift, direction(75))).toBeCloseTo(2.8, 2)
    expect(bestSeparation(noise, shift)).toBeCloseTo(8.77, 2)
  })

  it('reaches the best along C⁻¹Δ, at 114.5°, and nowhere above it', () => {
    const best = bestDetector(noise, shift)
    expect(directionDegrees(best)).toBeCloseTo(114.5, 1)
    expect(separation(noise, shift, best)).toBeCloseTo(
      bestSeparation(noise, shift),
      9,
    )
    for (let degrees = 0; degrees < 180; degrees += 1) {
      expect(separation(noise, shift, direction(degrees))).toBeLessThanOrEqual(
        bestSeparation(noise, shift) + 1e-9,
      )
    }
  })

  it('does not depend on the length of the detector', () => {
    const h = direction(100)
    expect(separation(noise, shift, [3 * h[0], 3 * h[1]])).toBeCloseTo(
      separation(noise, shift, h),
      12,
    )
    expect(scoreVariance(noise, [3 * h[0], 3 * h[1]])).toBeCloseTo(
      9 * scoreVariance(noise, h),
      10,
    )
  })
})

describe('in the round space', () => {
  it('has unit noise in every direction', () => {
    for (let degrees = 0; degrees < 180; degrees += 20) {
      const d = direction(degrees)
      expect(dot2(d, covariancePower(noise, d, 0))).toBeCloseTo(1, 12)
    }
  })

  it('is best straight at the whitened pulse', () => {
    const aim = normalized(whiten(noise, shift, 1))
    expect(separationInView(noise, shift, aim, 1)).toBeCloseTo(
      bestSeparation(noise, shift),
      9,
    )
    // The pulse turned on its way there: it no longer points at 75°.
    expect(directionDegrees(aim)).toBeCloseTo(102.8, 1)
    expect(
      directionDegrees(normalized(carry(noise, direction(75), 1))),
    ).toBeCloseTo(47.2, 1)
  })

  it('carries that aim back onto C⁻¹Δ with its separation intact', () => {
    const aim = normalized(whiten(noise, shift, 1))
    const back = carryBack(noise, aim, 1)
    expect(directionDegrees(back)).toBeCloseTo(
      directionDegrees(bestDetector(noise, shift)),
      9,
    )
    expect(separation(noise, shift, back)).toBeCloseTo(
      bestSeparation(noise, shift),
      9,
    )
  })
})

describe('the ruler of a detector, one noise width per mark', () => {
  it('is the spread of the noise along the direction, and 1 once round', () => {
    expect(noiseWidth(noise, direction(30), 0)).toBeCloseTo(2.1, 12)
    expect(noiseWidth(noise, direction(120), 0)).toBeCloseTo(0.65, 12)
    for (let degrees = 0; degrees < 180; degrees += 15) {
      expect(noiseWidth(noise, direction(degrees), 1)).toBeCloseTo(1, 12)
    }
  })

  it('reads the gap as the shadow of the pulse over the width of the noise', () => {
    for (const degrees of [10, 75, 114.5, 150]) {
      const h = direction(degrees)
      for (const t of [0, 0.4, 1]) {
        const u = normalized(carry(noise, h, t))
        const shadow = Math.abs(dot2(u, whiten(noise, shift, t)))
        expect(shadow / noiseWidth(noise, u, t)).toBeCloseTo(
          gap(noise, shift, h),
          9,
        )
      }
    }
  })

  it('is 1.67 along the pulse and 2.96 at best', () => {
    expect(gap(noise, shift, direction(75))).toBeCloseTo(1.67, 2)
    expect(gap(noise, shift, bestDetector(noise, shift))).toBeCloseTo(2.96, 2)
  })

  it('in round noise is the length of the shadow of the pulse', () => {
    const pulse = whiten(noise, shift, 1)
    const length = Math.hypot(pulse[0], pulse[1])
    const apart = (55.6 * Math.PI) / 180
    expect(gap(noise, shift, direction(75))).toBeCloseTo(
      length * Math.cos(apart),
      2,
    )
  })
})

describe('scores in noise widths', () => {
  // Enough trials for the sample gap to sit within 0.2 of the model's.
  const trials = drawTrials(11, 2000, noise, shift)

  it('put the pulse on the positive side whichever way the detector points', () => {
    for (const degrees of [75, 255, 114.5, 294.5]) {
      const h = direction(degrees)
      expect(scoreInWidths(noise, shift, h, shift)).toBeCloseTo(
        gap(noise, shift, h),
        9,
      )
    }
  })

  it('do not change when the detector is carried into another view', () => {
    const h = direction(75)
    for (const t of [0.3, 1]) {
      const carried = carry(noise, h, t)
      for (const x of trials.pulse.slice(0, 20)) {
        // The same trial and the same detector, both written in the view.
        const inView =
          dot2(carried, whiten(noise, x, t)) /
          Math.sqrt(scoreVariance(noise, h))
        expect(inView).toBeCloseTo(scoreInWidths(noise, shift, h, x), 9)
      }
    }
  })

  it('have unit spread without the pulse and sit one gap away with it', () => {
    const h = direction(100)
    const alone = trials.alone.map((x) => scoreInWidths(noise, shift, h, x))
    const pulse = trials.pulse.map((x) => scoreInWidths(noise, shift, h, x))
    const mean = (values: ReadonlyArray<number>) =>
      values.reduce((total, value) => total + value, 0) / values.length
    const spread = Math.sqrt(mean(alone.map((s) => (s - mean(alone)) ** 2)))
    expect(spread).toBeGreaterThan(0.9)
    expect(spread).toBeLessThan(1.1)
    expect(Math.abs(mean(pulse) - gap(noise, shift, h))).toBeLessThan(0.15)
    expect(
      Math.abs(measuredGap(alone, pulse) - gap(noise, shift, h)),
    ).toBeLessThan(0.2)
  })
})

describe('the trials of the figure', () => {
  it('are the same every time and as many as asked', () => {
    const a = drawTrials(5, 30, COLORED_NOISE, PULSE_SHIFT)
    const b = drawTrials(5, 30, COLORED_NOISE, PULSE_SHIFT)
    expect(a).toEqual(b)
    expect(a.alone).toHaveLength(30)
    expect(a.pulse).toHaveLength(30)
  })

  it('use the case the tests above describe', () => {
    expect(COLORED_NOISE).toEqual(noise)
    expect(PULSE_SHIFT[0]).toBeCloseTo(shift[0], 12)
    expect(PULSE_SHIFT[1]).toBeCloseTo(shift[1], 12)
  })

  it('measures a gap of zero between two identical sets', () => {
    expect(measuredGap([1, 2, 3], [1, 2, 3])).toBe(0)
    expect(measuredGap([0, 2], [3, 5])).toBeCloseTo(3 / Math.sqrt(2), 12)
  })
})
