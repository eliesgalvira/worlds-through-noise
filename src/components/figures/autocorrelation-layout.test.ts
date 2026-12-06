import { describe, expect, it } from 'vitest'
import {
  LAG_NARROW,
  LAG_WIDE,
  RECORD_NARROW,
  RECORD_WIDE,
  SPECTRUM_NARROW,
  SPECTRUM_WIDE,
  frequencyAt,
  frequencyX,
  lagAt,
  lagAxisTitleY,
  lagX,
  slotWidth,
  slotX,
  spectrumAxisTitleY,
  spectrumY,
} from '@/components/figures/autocorrelation-layout.ts'
import {
  LARGEST_UNIT,
  descent,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import { lagPairs } from '@/domain/math/correlation.ts'
import { EXERCISE_TONE } from '@/domain/math/correlation.ts'

const CASES = [
  ['eight samples', 8, 7],
  ['a long record', 64, 24],
] as const

describe.each([
  ['wide', RECORD_WIDE],
  ['narrow', RECORD_NARROW],
])('the %s record panel', (_name, layout) => {
  it.each(CASES)(
    'holds the copy at every shift of %s',
    (_case, samples, maxLag) => {
      expect(slotX(layout, -maxLag, samples, maxLag)).toBe(layout.left)
      expect(slotX(layout, samples - 1 + maxLag, samples, maxLag)).toBeCloseTo(
        layout.right,
        9,
      )
    },
  )

  it('puts each sample of the copy under the sample it is multiplied with', () => {
    const samples = EXERCISE_TONE.length
    for (let lag = -7; lag <= 7; lag += 1) {
      for (const pair of lagPairs(EXERCISE_TONE, lag)) {
        // The copy's sample `partner` has slid to position partner + lag.
        expect(slotX(layout, pair.partner + lag, samples, 7)).toBe(
          slotX(layout, pair.n, samples, 7),
        )
      }
    }
  })

  it.each(CASES)(
    'reads the shift back from the middle of the copy, for %s',
    (_case, samples, maxLag) => {
      for (const lag of [-maxLag, -2, 0, 1, maxLag]) {
        const middle = slotX(layout, (samples - 1) / 2 + lag, samples, maxLag)
        expect(lagAt(layout, middle, samples, maxLag)).toBe(lag)
      }
      expect(lagAt(layout, -9999, samples, maxLag)).toBe(-maxLag)
      expect(lagAt(layout, 9999, samples, maxLag)).toBe(maxLag)
    },
  )

  it('keeps the three rows apart, each with room for its stems', () => {
    expect(layout.record - layout.reach).toBeGreaterThan(layout.header + 4)
    expect(layout.copy - layout.reach).toBeGreaterThan(
      layout.record + layout.reach,
    )
    expect(layout.products - layout.productReach).toBeGreaterThan(
      layout.copy + layout.reach,
    )
    expect(layout.products + layout.productReach).toBeLessThanOrEqual(
      layout.height - 2,
    )
    expect(slotWidth(layout, 8, 7)).toBeGreaterThan(10)
  })
})

describe.each([
  ['wide', LAG_WIDE],
  ['narrow', LAG_NARROW],
])('the %s lag panel', (_name, layout) => {
  it('mirrors the two signs of the shift around zero', () => {
    const middle = (layout.left + layout.right) / 2
    expect(lagX(layout, 0, 7)).toBeCloseTo(middle, 9)
    for (const lag of [1, 3, 7]) {
      expect(lagX(layout, lag, 7) - middle).toBeCloseTo(
        middle - lagX(layout, -lag, 7),
        9,
      )
    }
  })

  it('keeps every stem inside the panel', () => {
    for (const maxLag of [7, 24]) {
      expect(lagX(layout, -maxLag, maxLag)).toBeGreaterThan(layout.left)
      expect(lagX(layout, maxLag, maxLag)).toBeLessThan(layout.right)
    }
    expect(layout.zero - layout.reach).toBeGreaterThan(10)
    expect(layout.zero + layout.reach).toBeLessThan(layout.ticks - 8)
  })
})

describe.each([
  ['wide', SPECTRUM_WIDE],
  ['narrow', SPECTRUM_NARROW],
])('the %s spectrum panel', (_name, layout) => {
  it('spans one period of frequency, zero in the middle', () => {
    expect(frequencyX(layout, -0.5)).toBe(layout.left)
    expect(frequencyX(layout, 0.5)).toBe(layout.right)
    expect(frequencyX(layout, 0)).toBeCloseTo(
      (layout.left + layout.right) / 2,
      9,
    )
  })

  it('reads a frequency back on the grid of the probe', () => {
    for (const f of [-0.5, -0.25, 0, 0.125, 0.5]) {
      expect(frequencyAt(layout, frequencyX(layout, f), 0.005)).toBeCloseTo(
        f,
        9,
      )
    }
    expect(frequencyAt(layout, 99999, 0.005)).toBe(0.5)
  })

  it('draws heights on one scale and clamps what leaves the frame', () => {
    expect(spectrumY(layout, -2, -2, 5)).toBe(layout.bottom)
    expect(spectrumY(layout, 5, -2, 5)).toBe(layout.top)
    expect(spectrumY(layout, 8, -2, 5)).toBe(layout.top)
    const one = spectrumY(layout, 1, -2, 5)
    const two = spectrumY(layout, 2, -2, 5)
    const three = spectrumY(layout, 3, -2, 5)
    expect(one - two).toBeCloseTo(two - three, 9)
  })
})

describe('the names of the two axes', () => {
  // The wide plots span the figure, which is wider than their 640 units
  // wherever they are used. The compact ones shrink with a small phone.
  it.each([
    ['wide', LAG_WIDE, 1],
    ['narrow', LAG_NARROW, LARGEST_UNIT],
  ] as const)('stay inside the %s lag plot', (_name, layout, unit) => {
    expect(lagAxisTitleY(layout, unit) + descent(10, unit)).toBeLessThanOrEqual(
      layout.height - 1,
    )
  })

  it.each([
    ['wide', SPECTRUM_WIDE, 1],
    ['narrow', SPECTRUM_NARROW, LARGEST_UNIT],
  ] as const)('stay inside the %s spectrum', (_name, layout, unit) => {
    expect(
      spectrumAxisTitleY(layout, unit) + descent(10, unit),
    ).toBeLessThanOrEqual(layout.height - 1)
    // The number under the last tick, 0.5, is centred on the right end.
    const half = (3 * widestLabelMetrics(10, unit).charWidth) / 2
    expect(frequencyX(layout, 0.5) + half).toBeLessThanOrEqual(layout.width)
    expect(frequencyX(layout, -0.5) - (4 / 3) * half).toBeGreaterThanOrEqual(0)
  })
})
