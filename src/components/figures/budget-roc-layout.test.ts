import { describe, expect, it } from 'vitest'
import {
  BUDGET_PILES_NARROW,
  BUDGET_PILES_WIDE,
  BUDGET_RANGE,
  PEAK,
  POINT_RADIUS,
  POINT_RIM,
  ROC_NARROW,
  ROC_ROW_PX,
  ROC_WIDE,
  SAMPLES_MAX,
  STATISTIC_RANGE,
  densityY,
  rocBudget,
  rocNames,
  rocX,
  rocY,
  statisticAt,
  statisticX,
} from '@/components/figures/budget-roc-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  cells,
  descent,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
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

/** Each layout of the plane at the largest scale it is drawn at. */
const PLANES = [
  ['wide', ROC_WIDE, 1.06],
  ['narrow', ROC_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', ROC_NARROW, 1.06],
] as const

describe.each(PLANES)(
  'the rows over the %s ROC plane',
  (_name, layout, unit) => {
    const top = layout.bottom - layout.size
    const text = widestLabelMetrics(ROC_ROW_PX, unit)
    /** The longest each name gets: a bound, two signs, every digit. */
    const reading = ['you: 50.0%, >99.9%', '50.0%, >99.9%']
    const compared = [
      ['slope 23.38'],
      ['+93.5 points caught', '+93.5 points'],
      ['−62.3 points caught', '−62.3 points'],
      ['least error 47.5%', 'least 47.5%'],
    ]

    it('keeps each row a line of its own, inside the plot', () => {
      expect(layout.names - ascent(ROC_ROW_PX, unit)).toBeGreaterThanOrEqual(1)
      expect(layout.names + descent(ROC_ROW_PX, unit)).toBeLessThanOrEqual(
        layout.title - ascent(ROC_ROW_PX, unit),
      )
    })

    it('keeps the name of the axis off the point at the top of the square', () => {
      // The point can stand on the upper side, where every signal is caught.
      const reach = POINT_RADIUS * unit + POINT_RIM / 2
      expect(
        layout.title + descent(ROC_ROW_PX, unit) + reach + unit,
      ).toBeLessThanOrEqual(top)
    })

    it.each(compared)(
      'says the reading and «%s» in full, side by side',
      (...wordings) => {
        const row = rocNames(layout, unit, reading, wordings)
        expect(row.reading?.text).toBe(reading[0])
        expect(row.compared?.text).toBe(wordings[0])
        const readingEnd =
          (row.reading?.spot.x ?? 0) + cells(reading[0] ?? '') * text.charWidth
        const comparedStart =
          (row.compared?.spot.x ?? 0) -
          cells(wordings[0] ?? '') * text.charWidth
        expect(row.reading?.spot.x).toBeGreaterThanOrEqual(2)
        expect(row.compared?.spot.x).toBeLessThanOrEqual(layout.width - 2)
        expect(comparedStart - readingEnd).toBeGreaterThanOrEqual(
          text.charWidth,
        )
        expect(row.reading?.spot.y).toBe(layout.names)
        expect(row.compared?.spot.y).toBe(layout.names)
      },
    )

    it('keeps the numbers of the upright axis off the point beside it', () => {
      // With the smallest budget the point stands almost on that axis.
      const reach = POINT_RADIUS * unit + POINT_RIM / 2
      expect(layout.left - layout.numbers).toBeLessThanOrEqual(
        rocX(layout, BUDGET_RANGE.min) - reach,
      )
      // The widest number, 0.5, still fits in the left margin.
      expect(
        layout.left - layout.numbers - 3 * text.charWidth,
      ).toBeGreaterThanOrEqual(2)
    })

    it('reads the point alone while nothing is compared', () => {
      const row = rocNames(layout, unit, reading, [])
      expect(row.reading?.text).toBe(reading[0])
      expect(row.compared).toBeNull()
    })
  },
)

describe('a plane too small for both names in full', () => {
  it('says them in fewer words before one could meet the other', () => {
    const cramped = { ...ROC_NARROW, width: 230 }
    const row = rocNames(
      cramped,
      LARGEST_UNIT,
      ['you: 50.0%, >99.9%', '50.0%, >99.9%'],
      ['+93.5 points caught', '+93.5 points'],
    )
    expect(row.reading?.text).toBe('50.0%, >99.9%')
    expect(row.compared?.text).toBe('+93.5 points')
  })
})
