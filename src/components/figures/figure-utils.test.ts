import { describe, expect, it } from 'vitest'
import {
  clamp,
  linePath,
  niceTicks,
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
