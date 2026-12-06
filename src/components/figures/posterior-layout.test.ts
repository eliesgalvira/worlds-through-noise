import { describe, expect, it } from 'vitest'
import {
  LARGEST_UNIT,
  ascent,
  descent,
} from '@/components/figures/label-layout.ts'
import {
  POSTERIOR_NARROW,
  POSTERIOR_WIDE,
  densityY,
  stripY,
  valueAt,
  valueX,
} from '@/components/figures/posterior-layout.ts'

const LAYOUTS = [
  ['wide', POSTERIOR_WIDE, 1.06],
  ['narrow', POSTERIOR_NARROW, LARGEST_UNIT],
] as const
const UNIT = { min: 0, max: 1 }
const VOLTS = { min: -1.5, max: 6.5 }

describe.each(LAYOUTS)(
  'the %s plot of the posterior',
  (_name, layout, unit) => {
    it('serves curves, report and strip with one axis of candidates', () => {
      for (const axis of [UNIT, VOLTS]) {
        expect(valueX(layout, axis, axis.min)).toBe(layout.left)
        expect(valueX(layout, axis, axis.max)).toBeCloseTo(layout.right, 12)
      }
      expect(valueX(layout, UNIT, 0.5)).toBeCloseTo(
        (layout.left + layout.right) / 2,
        12,
      )
    })

    it('reads back the value under a point, on its grid and in its range', () => {
      const range = { min: 0.02, max: 0.98 }
      for (const value of [0.02, 0.3, 0.667, 0.715, 0.98]) {
        expect(
          valueAt(layout, UNIT, valueX(layout, UNIT, value), 0.005, range),
        ).toBeCloseTo(Math.round(value / 0.005) * 0.005, 9)
      }
      expect(valueAt(layout, UNIT, -900, 0.005, range)).toBe(range.min)
      expect(valueAt(layout, UNIT, 9000, 0.005, range)).toBe(range.max)
    })

    it('holds a density above its scale at the top, and a price likewise', () => {
      expect(densityY(layout, 0, 3)).toBe(layout.axis)
      expect(densityY(layout, 3, 3)).toBe(layout.top)
      expect(densityY(layout, 40, 3)).toBe(layout.top)
      expect(stripY(layout, 0, 0.15)).toBe(layout.stripBottom)
      expect(stripY(layout, 0.15, 0.15)).toBe(layout.stripTop)
      expect(stripY(layout, 2, 0.15)).toBe(layout.stripTop)
      // The price of a report is drawn to scale between the two.
      expect(layout.stripBottom - stripY(layout, 0.05, 0.15)).toBeCloseTo(
        (layout.stripBottom - layout.stripTop) / 3,
        12,
      )
    })

    it('names the curves and what the learner moves on two rows', () => {
      // The caption of the curves, then the name of the pointer under it:
      // side by side they met wherever the pointer stood under the caption.
      expect(layout.names - ascent(10, unit)).toBeGreaterThanOrEqual(0)
      expect(layout.names + descent(10, unit)).toBeLessThanOrEqual(
        layout.moved - ascent(11, unit),
      )
      expect(layout.moved + descent(11, unit)).toBeLessThan(layout.top)
    })

    it('stacks the marks and the strip under the axis, inside the plot', () => {
      expect(layout.marks).toBeGreaterThan(layout.axis)
      expect(layout.shortHeight).toBeGreaterThan(layout.marks)
      expect(layout.stripName).toBeGreaterThan(layout.marks)
      expect(layout.stripTop).toBeGreaterThan(layout.stripName)
      expect(layout.stripBottom).toBeLessThan(layout.height)
    })
  },
)
