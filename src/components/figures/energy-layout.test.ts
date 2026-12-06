import { describe, expect, it } from 'vitest'
import {
  ALPHA_RANGE,
  CURVE_NARROW,
  CURVE_ROW_PX,
  CURVE_WIDE,
  DENSITY_FULL,
  RECORD_RADIUS,
  RECORD_RIM,
  ROWS_NARROW,
  ROWS_WIDE,
  RUNGS,
  SAMPLES_RANGE,
  SHARE_AXIS,
  WIDTHS_RANGE,
  curveNamesRow,
  curveTitleRow,
  densityRise,
  gapNameX,
  gapNameY,
  nearestRung,
  probabilityY,
  recordAxisTitleY,
  recordNumbersY,
  rowTitle,
  samplesAt,
  samplesX,
  widthsAt,
  widthsX,
} from '@/components/figures/energy-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  cells,
  descent,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import { normalPdf } from '@/domain/math/distributions.ts'
import {
  EXACT_SAMPLES_MAX,
  averagePowerDensity,
  energyThreshold,
} from '@/domain/math/energy.ts'
import { qInv } from '@/domain/math/kernel.ts'

/** The energy statistic in noise widths: (y/N − 1)·√(N/2). */
const standardized = (samples: number, snr: number, z: number) => {
  const step = Math.sqrt(2 / samples)
  return step * averagePowerDensity(samples, snr, 1 + z * step)
}

describe.each([
  ['wide', ROWS_WIDE],
  ['narrow', ROWS_NARROW],
])('the %s rows of piles', (_name, layout) => {
  it('reads a statistic back from a point', () => {
    for (const z of [-2, 0, 1.28, 7.5]) {
      expect(widthsAt(layout, widthsX(layout, z))).toBeCloseTo(z, 12)
    }
    expect(widthsX(layout, WIDTHS_RANGE.min)).toBe(layout.left)
    expect(widthsX(layout, WIDTHS_RANGE.max)).toBe(layout.right)
  })

  it('draws both detectors on one height scale', () => {
    const bell = normalPdf(0, 0, 1)
    expect(densityRise(layout, bell)).toBeCloseTo(bell * layout.rise, 12)
    expect(densityRise(layout, 2 * bell)).toBeCloseTo(
      2 * densityRise(layout, bell),
      12,
    )
  })

  it('holds the tallest pile, two samples squared and added, without clipping', () => {
    // An exponential that starts one noise width below its mean, at height 1.
    expect(standardized(2, 0, -0.999)).toBeGreaterThan(0.99)
    expect(standardized(2, 0, -0.999)).toBeLessThanOrEqual(DENSITY_FULL)
    for (const samples of [3, 4, 8, 32, 128, EXACT_SAMPLES_MAX]) {
      for (let z = -3; z <= 6; z += 0.05) {
        expect(standardized(samples, 0, z)).toBeLessThan(DENSITY_FULL)
      }
    }
  })

  it('leaves each row its room', () => {
    const tall = DENSITY_FULL * layout.rise
    expect(layout.energyAxis - tall).toBeGreaterThanOrEqual(46)
    const bell = normalPdf(0, 0, 1) * layout.rise
    expect(layout.receiverAxis - bell).toBeGreaterThan(
      layout.receiverTitle + 20,
    )
    expect(layout.receiverTitle).toBeGreaterThan(layout.energyAxis + 50)
    expect(layout.receiverAxis).toBeLessThanOrEqual(layout.height - 50)
  })

  it('keeps the threshold of every budget and record on the axis', () => {
    for (const alpha of [ALPHA_RANGE.min, 0.1, ALPHA_RANGE.max]) {
      for (const samples of [2, 3, 16, EXACT_SAMPLES_MAX]) {
        const z = (energyThreshold(samples, alpha) - 1) * Math.sqrt(samples / 2)
        expect(z).toBeGreaterThan(WIDTHS_RANGE.min)
        expect(z).toBeLessThan(WIDTHS_RANGE.max - 3)
      }
      expect(qInv(alpha)).toBeGreaterThan(WIDTHS_RANGE.min)
    }
  })
})

describe.each([
  ['wide', CURVE_WIDE],
  ['narrow', CURVE_NARROW],
])('the %s axis of record lengths', (_name, layout) => {
  it('is logarithmic: every decade is as long as the next', () => {
    const decade = samplesX(layout, 100) - samplesX(layout, 10)
    expect(samplesX(layout, 1000) - samplesX(layout, 100)).toBeCloseTo(
      decade,
      9,
    )
    expect(samplesX(layout, 1e6) - samplesX(layout, 1e5)).toBeCloseTo(decade, 9)
    expect(samplesX(layout, SAMPLES_RANGE.min)).toBe(layout.left)
    expect(samplesX(layout, SAMPLES_RANGE.max)).toBeCloseTo(layout.right, 9)
  })

  it('reads a record length back from a point and stays in range', () => {
    for (const samples of [2, 16, 512, 30000]) {
      expect(samplesAt(layout, samplesX(layout, samples))).toBeCloseTo(
        samples,
        6,
      )
    }
    expect(samplesAt(layout, -100)).toBeCloseTo(SAMPLES_RANGE.min, 9)
    expect(samplesAt(layout, 5000)).toBeCloseTo(SAMPLES_RANGE.max, 3)
  })

  it('runs probabilities from the bottom at 0 to the top at 1', () => {
    expect(probabilityY(layout, 0)).toBe(layout.bottom)
    expect(probabilityY(layout, 1)).toBe(layout.top)
    expect(probabilityY(layout, 0.5)).toBeCloseTo(
      (layout.top + layout.bottom) / 2,
      12,
    )
  })

  it('keeps two neighbouring rungs far enough apart to tell', () => {
    for (let index = 1; index < RUNGS.length; index += 1) {
      const a = RUNGS[index - 1] ?? 0
      const b = RUNGS[index] ?? 0
      expect(samplesX(layout, b) - samplesX(layout, a)).toBeGreaterThan(3)
    }
  })
})

describe('the rungs of record lengths', () => {
  it('climb from 2 samples to a million', () => {
    expect(RUNGS[0]).toBe(SAMPLES_RANGE.min)
    expect(RUNGS.at(-1)).toBe(SAMPLES_RANGE.max)
    for (let index = 1; index < RUNGS.length; index += 1) {
      expect(RUNGS[index] ?? 0).toBeGreaterThan(RUNGS[index - 1] ?? 0)
    }
  })

  it('hold every power of two, and the last record that is still exact', () => {
    for (let power = 1; power <= 19; power += 1) {
      expect(RUNGS).toContain(2 ** power)
    }
    expect(RUNGS).toContain(EXACT_SAMPLES_MAX)
  })

  it('land on a rung again when a power of two is quadrupled', () => {
    for (const samples of [2, 4, 16, 64, 512, 2048]) {
      const index = nearestRung(4 * samples)
      expect(RUNGS[index]).toBe(4 * samples)
    }
  })

  it('find the nearest rung of any record length', () => {
    expect(RUNGS[nearestRung(2)]).toBe(2)
    expect(RUNGS[nearestRung(1)]).toBe(2)
    expect(RUNGS[nearestRung(500)]).toBe(512)
    expect(RUNGS[nearestRung(5e7)]).toBe(SAMPLES_RANGE.max)
  })
})

describe('the number of each gap, under its row', () => {
  it.each([
    ['wide', ROWS_WIDE, 1.06],
    ['narrow', ROWS_NARROW, LARGEST_UNIT],
  ] as const)('touches nothing in the %s rows', (_name, layout, unit) => {
    // Clear of the name of the lower detector, and inside the plot.
    expect(gapNameY(layout.energyAxis, unit) + descent(10, unit)).toBeLessThan(
      layout.receiverTitle - ascent(11, unit),
    )
    expect(
      gapNameY(layout.receiverAxis, unit) + descent(10, unit),
    ).toBeLessThanOrEqual(layout.height - 1)
  })
})

/** Each layout of the plot of record lengths, at the scales it is drawn at. */
const CURVES = [
  ['wide', CURVE_WIDE, 0.83],
  ['wide, in a window 768 px wide', CURVE_WIDE, 1.06],
  ['narrow', CURVE_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', CURVE_NARROW, 1.06],
] as const

describe.each(CURVES)(
  'the rows over the %s plot of record lengths',
  (_name, layout, unit) => {
    const text = widestLabelMetrics(CURVE_ROW_PX, unit)
    const width = (name: string) => cells(name) * text.charWidth
    /** The row of the widest names: none meets the next, all are inside. */
    const fits = (
      row: ReadonlyArray<{
        readonly text: string
        readonly spot: { readonly x: number }
      }>,
    ) => {
      const shown = row.filter((entry) => entry.text !== '')
      shown.forEach((entry, index) => {
        const next = shown[index + 1]
        const end = entry.spot.x + width(entry.text)
        expect(end).toBeLessThanOrEqual(layout.width - 2)
        if (next !== undefined) {
          expect(next.spot.x - end).toBeGreaterThanOrEqual(text.charWidth)
        }
      })
      expect(shown[0]?.spot.x).toBeGreaterThanOrEqual(2)
    }

    it('keeps each row a line of its own, inside the plot', () => {
      expect(layout.title - ascent(CURVE_ROW_PX, unit)).toBeGreaterThanOrEqual(
        1,
      )
      expect(layout.title + descent(CURVE_ROW_PX, unit)).toBeLessThanOrEqual(
        layout.names - ascent(CURVE_ROW_PX, unit),
      )
    })

    it('keeps the lower row off a point that stands at the top of the plot', () => {
      // A detector that catches every signal puts its point on the upper line.
      const reach = RECORD_RADIUS * unit + RECORD_RIM / 2
      expect(
        layout.names + descent(CURVE_ROW_PX, unit) + reach + unit,
      ).toBeLessThanOrEqual(layout.top)
    })

    it('leaves the numbers and the name of the lower axis their room', () => {
      expect(
        recordNumbersY(layout, unit) + descent(CURVE_ROW_PX, unit),
      ).toBeLessThanOrEqual(
        recordAxisTitleY(layout, unit) - ascent(CURVE_ROW_PX, unit),
      )
      expect(
        recordAxisTitleY(layout, unit) + descent(CURVE_ROW_PX, unit),
      ).toBeLessThanOrEqual(layout.height - 1)
    })

    it('keeps the numbers of both axes off the point of the record', () => {
      const reach = RECORD_RADIUS * unit + RECORD_RIM / 2
      // The shortest record stands on the upright axis, at any height.
      expect(layout.numbers).toBeGreaterThanOrEqual(reach)
      expect(
        layout.left - layout.numbers - 3 * text.charWidth,
      ).toBeGreaterThanOrEqual(2)
      // A detector that tells nothing stands just over the lower axis.
      const lowest = probabilityY(layout, ALPHA_RANGE.min)
      expect(
        recordNumbersY(layout, unit) - ascent(CURVE_ROW_PX, unit),
      ).toBeGreaterThanOrEqual(lowest + reach)
    })

    it.each(['false alarms 1.0%', 'false alarms 50.0%'])(
      'names the axis and the floor on one row, «%s»',
      (floor) => {
        const row = curveTitleRow(layout, unit, floor)
        expect(SHARE_AXIS).toContain(row.axis?.text)
        expect(row.floor?.text).toBe(floor)
        const axisEnd = (row.axis?.spot.x ?? 0) + width(row.axis?.text ?? '')
        const floorStart = (row.floor?.spot.x ?? 0) - width(floor)
        expect(floorStart - axisEnd).toBeGreaterThanOrEqual(text.charWidth)
        expect(row.axis?.spot.x).toBeGreaterThanOrEqual(2)
        expect(row.floor?.spot.x).toBeLessThanOrEqual(layout.width - 2)
        expect(row.axis?.spot.y).toBe(layout.title)
        expect(row.floor?.spot.y).toBe(layout.title)
      },
    )

    it('reads the two points of the record side by side', () => {
      for (const points of [
        ['energy >99.9%', 'receiver >99.9%'],
        ['energy ≈100.0%', 'receiver 100.0%'],
      ]) {
        const row = curveNamesRow(layout, unit, [points])
        expect(row.map((entry) => entry.text)).toEqual(points)
        fits(row)
      }
    })

    it('names the three curves with the readings, in fewer words if it must', () => {
      // The widest readings, read from the exact curve and from the other.
      for (const wordings of [
        [
          ['energy, exact >99.9%', 'approximation', 'receiver >99.9%'],
          ['energy, exact >99.9%', 'approx.', 'receiver >99.9%'],
          ['exact >99.9%', 'approx.', 'receiver >99.9%'],
        ],
        [
          ['energy, exact', 'approximation ≈100.0%', 'receiver 100.0%'],
          ['energy, exact', 'approx. ≈100.0%', 'receiver 100.0%'],
          ['exact', 'approx. ≈100.0%', 'receiver 100.0%'],
        ],
      ]) {
        const row = curveNamesRow(layout, unit, wordings)
        expect(wordings).toContainEqual(row.map((entry) => entry.text))
        fits(row)
        for (const entry of row) {
          expect(entry.spot.y).toBe(layout.names)
        }
      }
    })
  },
)

describe('the rows over the plot of record lengths, by size', () => {
  it('say every name in full where the plot is drawn large', () => {
    const row = curveNamesRow(CURVE_WIDE, 0.83, [
      ['energy, exact >99.9%', 'approximation', 'receiver >99.9%'],
      ['exact >99.9%', 'approx.', 'receiver >99.9%'],
    ])
    expect(row.map((entry) => entry.text)).toEqual([
      'energy, exact >99.9%',
      'approximation',
      'receiver >99.9%',
    ])
    expect(
      curveTitleRow(CURVE_WIDE, 0.83, 'false alarms 50.0%').axis?.text,
    ).toBe(SHARE_AXIS[0])
    expect(
      curveTitleRow(CURVE_NARROW, 1.06, 'false alarms 50.0%').axis?.text,
    ).toBe(SHARE_AXIS[0])
  })

  it('take fewer words on a phone 320 px wide', () => {
    expect(
      curveTitleRow(CURVE_NARROW, LARGEST_UNIT, 'false alarms 10.0%').axis
        ?.text,
    ).toBe(SHARE_AXIS[1])
    const row = curveNamesRow(CURVE_NARROW, LARGEST_UNIT, [
      ['energy, exact 31.6%', 'approximation', 'receiver 55.3%'],
      ['energy, exact 31.6%', 'approx.', 'receiver 55.3%'],
      ['exact 31.6%', 'approx.', 'receiver 55.3%'],
    ])
    expect(row.map((entry) => entry.text)).toEqual([
      'exact 31.6%',
      'approx.',
      'receiver 55.3%',
    ])
  })
})

describe.each([
  ['wide', ROWS_WIDE, 1.07],
  ['narrow', ROWS_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', ROWS_NARROW, 1.06],
] as const)(
  'what is written over and under the %s rows',
  (_name, layout, unit) => {
    const title = widestLabelMetrics(11, unit)
    const small = widestLabelMetrics(10, unit)

    it('names each detector inside the plot, approximated or not', () => {
      // Only the piles of the energy detector are ever approximated.
      for (const [name, approximate] of [
        ['energy detector', false],
        ['energy detector', true],
        ['receiver that knows the waveform', false],
      ] as const) {
        const said = rowTitle(layout, unit, name, approximate)
        expect(said.startsWith(name)).toBe(true)
        expect(said.includes('approx')).toBe(approximate)
        expect(layout.left + cells(said) * title.charWidth).toBeLessThanOrEqual(
          layout.width - 2,
        )
      }
    })

    it('holds the name of a gap inside the plot, wherever its bar is', () => {
      for (const name of [
        'gap 1.00',
        'gap √(N/2) P/σ² = 4.00',
        'gap √(N/2) P/σ² = 707.11, off this axis',
        'gap √(NP/σ²) = 1000.00, off this axis',
      ]) {
        const half = (cells(name) * small.charWidth) / 2
        for (const middle of [layout.left, layout.width / 2, layout.right]) {
          const x = gapNameX(layout, unit, middle, name)
          expect(x - half).toBeGreaterThanOrEqual(2)
          expect(x + half).toBeLessThanOrEqual(layout.width - 2)
        }
      }
    })

    it('centres a short name on the middle of its bar', () => {
      expect(gapNameX(layout, unit, layout.width / 2, 'gap 1.00')).toBe(
        layout.width / 2,
      )
    })
  },
)

describe('the name of the energy detector past the last exact record', () => {
  it('says Gaussian approximation wherever the plot has room for it', () => {
    for (const [layout, unit] of [
      [ROWS_WIDE, 1.07],
      [ROWS_NARROW, 1.06],
    ] as const) {
      expect(rowTitle(layout, unit, 'energy detector', true)).toBe(
        'energy detector, Gaussian approximation',
      )
    }
  })

  it('takes fewer words on a phone 320 px wide', () => {
    expect(rowTitle(ROWS_NARROW, LARGEST_UNIT, 'energy detector', true)).toBe(
      'energy detector, approximation',
    )
  })
})
