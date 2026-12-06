import { describe, expect, it } from 'vitest'
import {
  approximatePercent,
  clamp,
  formatPercentValue,
  linePath,
  minusSign,
  niceTicks,
  percentInMath,
  signedNumber,
} from '@/components/figures/figure-utils.ts'

describe('niceTicks', () => {
  it('uses a 1, 2 or 5 step and stays inside the range', () => {
    expect(niceTicks(12.3, 4)).toEqual([0, 5, 10])
    expect(niceTicks(64, 4)).toEqual([0, 20, 40, 60])
    expect(niceTicks(0.9, 3)).toEqual([0, 0.5])
  })

  it('returns only zero for an empty range', () => {
    expect(niceTicks(0, 4)).toEqual([0])
  })
})

describe('clamp', () => {
  it('keeps a value inside its range', () => {
    expect(clamp(0.4, 0, 1)).toBe(0.4)
    expect(clamp(-3, 0, 1)).toBe(0)
    expect(clamp(7, 0, 1)).toBe(1)
  })
})

describe('linePath', () => {
  it('moves to the first point and draws to the others', () => {
    expect(
      linePath([
        [0, 1],
        [2.04, 3.96],
        [5, 6],
      ]),
    ).toBe('M 0.0 1.0 L 2.0 4.0 L 5.0 6.0')
  })

  it('is empty without points', () => {
    expect(linePath([])).toBe('')
  })
})

describe('numbers as they are printed', () => {
  it('writes a share as a percentage, and a tiny one as a bound', () => {
    expect(formatPercentValue(0.2335)).toBe('23.4%')
    expect(formatPercentValue(0.0004)).toBe('<0.1%')
    expect(formatPercentValue(0)).toBe('0.0%')
  })

  it('never rounds a share that is not all of it up to 100%', () => {
    expect(formatPercentValue(0.99986)).toBe('>99.9%')
    expect(formatPercentValue(0.9989)).toBe('99.9%')
    expect(formatPercentValue(1)).toBe('100.0%')
    // The two bounds mirror each other.
    expect(formatPercentValue(1 - 0.0004)).toBe('>99.9%')
  })

  it('marks an approximate share with ≈ unless it prints as a bound', () => {
    expect(approximatePercent(0.2335)).toBe('≈23.4%')
    expect(approximatePercent(0.0004)).toBe('<0.1%')
    expect(approximatePercent(0.99986)).toBe('>99.9%')
  })

  it('escapes the percent sign for a formula', () => {
    expect(percentInMath(0.2335)).toBe('23.4\\%')
    expect(percentInMath(0.0004)).toBe('<0.1\\%')
  })

  it('uses a true minus sign', () => {
    expect(minusSign('-0.75')).toBe('−0.75')
    expect(minusSign('0.75')).toBe('0.75')
  })

  it('writes the sign of a change, and none on what rounds to nothing', () => {
    expect(signedNumber(0.923, 3)).toBe('+0.923')
    expect(signedNumber(-0.147, 3)).toBe('−0.147')
    expect(signedNumber(0, 3)).toBe('0.000')
    // A value that prints as zero carries no sign either way.
    expect(signedNumber(-0.0004, 3)).toBe('0.000')
    expect(signedNumber(0.0004, 3)).toBe('0.000')
    expect(signedNumber(Number.NaN, 2)).toBe('—')
  })
})
