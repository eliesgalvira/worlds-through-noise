import { describe, expect, it } from 'vitest'
import {
  complexPeriodogramAt,
  complexToneInNoise,
  makeRng,
  quadraticContour,
} from '@/domain/math/kernel.ts'

describe('complex tone periodogram', () => {
  const clean = complexToneInNoise(makeRng(1), 32, 2, 0.25, 0, 0.7)

  it('peaks at N|A|² on the tone frequency', () => {
    expect(complexPeriodogramAt(clean, 0.25)).toBeCloseTo(32 * 4, 6)
  })

  it('is zero on another DFT bin', () => {
    expect(complexPeriodogramAt(clean, 0.25 + 3 / 32)).toBeCloseTo(0, 6)
  })

  it('has no mirror peak at -f, unlike a real tone', () => {
    expect(complexPeriodogramAt(clean, 0.75)).toBeCloseTo(0, 6)
  })
})

describe('quadraticContour', () => {
  /** A few points of the ellipse a contour describes. */
  const points = (a: number, b: number, d: number, level: number) => {
    const { major, minor, angle } = quadraticContour(a, b, d, level)
    const along = { x: Math.cos(angle), y: Math.sin(angle) }
    const across = { x: -Math.sin(angle), y: Math.cos(angle) }
    return [0, 0.6, 1.3, 2.9, 4.4].map((t) => ({
      x: major * Math.cos(t) * along.x + minor * Math.sin(t) * across.x,
      y: major * Math.cos(t) * along.y + minor * Math.sin(t) * across.y,
    }))
  }

  it.each([
    ['round', 2, 0, 2],
    ['stretched', 1, 0.9, 1],
    ['tilted', 3, 0.5, 1],
    ['nearly singular', 1, 0.999, 1],
  ])('keeps vᵀMv on the level for a %s matrix', (_name, a, b, d) => {
    for (const level of [0.05, 1, 3.5]) {
      for (const { x, y } of points(a, b, d, level)) {
        expect(a * x * x + 2 * b * x * y + d * y * y).toBeCloseTo(level, 9)
      }
    }
  })

  it('lays the long axis along the flat direction of the bowl', () => {
    // [[1, 0.5], [0.5, 1]]: λ = 1.5 along (1, 1) and 0.5 along (1, −1).
    const { major, minor, angle } = quadraticContour(1, 0.5, 1, 1)
    expect(major).toBeCloseTo(Math.sqrt(2), 12)
    expect(minor).toBeCloseTo(Math.sqrt(1 / 1.5), 12)
    expect(Math.tan(angle)).toBeCloseTo(-1, 12)
  })
})
