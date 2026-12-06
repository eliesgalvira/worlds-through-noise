import { describe, expect, it } from 'vitest'
import {
  FIR_NARROW,
  FIR_WIDE,
  panelY,
  slotAt,
  slotX,
  stripX,
  stripY,
} from '@/components/figures/wiener-fir-layout.ts'

const LAYOUTS = [
  ['wide', FIR_WIDE],
  ['narrow', FIR_NARROW],
] as const

describe.each(LAYOUTS)('the %s plot of the two filters', (_name, layout) => {
  it('spreads the record across the strip and clips it at its edges', () => {
    expect(stripX(layout, 0, 60)).toBe(layout.left)
    expect(stripX(layout, 59, 60)).toBeCloseTo(layout.right, 12)
    expect(stripY(layout, 0, 4.5)).toBe(layout.strip)
    expect(stripY(layout, 4.5, 4.5)).toBe(layout.strip - layout.stripHalf)
    expect(stripY(layout, -30, 4.5)).toBe(layout.strip + layout.stripHalf)
  })

  it('gives each tap and each length a slot, and finds it again', () => {
    for (const panel of [layout.stems, layout.errors]) {
      const width = (panel.right - panel.left) / 10
      for (let index = 0; index < 10; index += 1) {
        const x = slotX(panel, index, 10)
        expect(x).toBeCloseTo(panel.left + width * (index + 0.5), 12)
        expect(slotAt(panel, x, 10)).toBe(index)
      }
      expect(slotAt(panel, panel.left - 80, 10)).toBe(0)
      expect(slotAt(panel, panel.right + 80, 10)).toBe(9)
    }
  })

  it('stacks the two parts of an error to the height of their sum', () => {
    const panel = layout.errors
    const rise = (value: number) => panel.bottom - panelY(panel, value, 0, 2)
    for (const [interference, noise] of [
      [0.001, 0.016],
      [0.05, 0.6],
      [0.3, 1.2],
    ] as const) {
      expect(rise(interference) + rise(noise)).toBeCloseTo(
        rise(interference + noise),
        12,
      )
    }
    expect(panelY(panel, 0, 0, 2)).toBe(panel.bottom)
    expect(panelY(panel, 2, 0, 2)).toBe(panel.top)
    // An error past the scale is held at the top of its panel.
    expect(panelY(panel, 7, 0, 2)).toBe(panel.top)
  })

  it('keeps the strip over the panels, and the panels inside the plot', () => {
    for (const panel of [layout.stems, layout.errors]) {
      expect(panel.name).toBeGreaterThan(layout.strip + layout.stripHalf)
      expect(panel.top).toBeGreaterThan(panel.name)
      expect(panel.bottom).toBeLessThan(layout.height)
      expect(panel.left).toBeGreaterThanOrEqual(layout.left)
      expect(panel.right).toBeLessThanOrEqual(layout.right)
    }
  })
})

describe('the two panels', () => {
  it('stand side by side in the wide plot and stacked in the narrow one', () => {
    expect(FIR_WIDE.stems.right).toBeLessThan(FIR_WIDE.errors.left)
    expect(FIR_WIDE.stems.top).toBe(FIR_WIDE.errors.top)
    expect(FIR_NARROW.stems.bottom).toBeLessThan(FIR_NARROW.errors.name)
    expect(FIR_NARROW.stems.left).toBe(FIR_NARROW.errors.left)
  })
})
