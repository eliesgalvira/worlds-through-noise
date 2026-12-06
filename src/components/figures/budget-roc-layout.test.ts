import { describe, expect, it } from 'vitest'
import {
  BUDGET_PILES_NARROW,
  BUDGET_PILES_WIDE,
  BUDGET_RANGE,
  PEAK,
  ROC_NARROW,
  ROC_WIDE,
  SAMPLES_MAX,
  STATISTIC_RANGE,
  densityY,
  rocBudget,
  rocX,
  rocY,
  statisticAt,
  statisticX,
} from '@/components/figures/budget-roc-layout.ts'
import { normalPdf } from '@/domain/math/distributions.ts'
import { separationOf, thresholdForBudget } from '@/domain/math/roc.ts'

describe.each([
  ['wide', BUDGET_PILES_WIDE],
  ['narrow', BUDGET_PILES_NARROW],
])('the %s piles of the statistic', (_name, layout) => {
  it('holds the signal pile of every number of samples, with its right tail', () => {
    const farthest = separationOf(SAMPLES_MAX, 1)
    expect(statisticX(layout, farthest + 3)).toBeLessThanOrEqual(layout.right)
    expect(statisticX(layout, -3)).toBeGreaterThanOrEqual(layout.left)
    expect(STATISTIC_RANGE.max).toBeGreaterThanOrEqual(farthest + 3)
  })

  it('reads the statistic back from a point', () => {
    for (const value of [-1.5, 0, 1.28, 4]) {
      expect(statisticAt(layout, statisticX(layout, value))).toBeCloseTo(
        value,
        12,
      )
    }
  })

  it('keeps every threshold a budget can ask for on the axis', () => {
    for (const budget of [BUDGET_RANGE.min, 0.1, BUDGET_RANGE.max]) {
      const x = statisticX(layout, thresholdForBudget(budget))
      expect(x).toBeGreaterThan(layout.left)
      expect(x).toBeLessThan(layout.right)
    }
  })

  it('draws both piles on one height scale, a weighted pile lower', () => {
    expect(densityY(layout, PEAK)).toBeCloseTo(layout.top, 9)
    expect(densityY(layout, normalPdf(0, 0, 1))).toBeCloseTo(layout.top, 9)
    const whole = layout.axis - densityY(layout, PEAK)
    const fifth = layout.axis - densityY(layout, 0.2 * PEAK)
    expect(fifth / whole).toBeCloseTo(0.2, 9)
  })

  it('leaves three rows under the axis for what is measured there', () => {
    expect(layout.rowOne).toBeGreaterThan(layout.axis + 30)
    expect(layout.rowTwo).toBeGreaterThan(layout.rowOne + 20)
    expect(layout.rowThree).toBeGreaterThan(layout.rowTwo + 20)
    expect(layout.rowThree).toBeLessThan(layout.height - 8)
  })
})

describe('the two plots side by side', () => {
  it('are equally tall, so the pair of cards ends on one line', () => {
    expect(BUDGET_PILES_WIDE.height).toBe(ROC_WIDE.height)
  })
})

describe.each([
  ['wide', ROC_WIDE],
  ['narrow', ROC_NARROW],
])('the %s ROC plane', (_name, layout) => {
  it('is a square: one point of false alarm is as long as one of detection', () => {
    expect(rocX(layout, 1) - rocX(layout, 0)).toBe(layout.size)
    expect(rocY(layout, 0) - rocY(layout, 1)).toBe(layout.size)
    expect(rocX(layout, 0.3) - rocX(layout, 0.2)).toBeCloseTo(
      rocY(layout, 0.2) - rocY(layout, 0.3),
      9,
    )
  })

  it('fits inside its plot with room for the axis numbers', () => {
    expect(layout.left + layout.size).toBeLessThanOrEqual(layout.width - 12)
    expect(layout.bottom - layout.size).toBeGreaterThanOrEqual(22)
    expect(layout.bottom).toBeLessThanOrEqual(layout.height - 38)
  })

  it('reads a budget back from a point and keeps it in range', () => {
    expect(rocBudget(layout, rocX(layout, 0.1))).toBeCloseTo(0.1, 12)
    expect(rocBudget(layout, -50)).toBe(BUDGET_RANGE.min)
    expect(rocBudget(layout, 5000)).toBe(BUDGET_RANGE.max)
  })
})
