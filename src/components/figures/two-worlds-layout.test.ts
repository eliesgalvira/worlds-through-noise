import { describe, expect, it } from 'vitest'
import {
  CUTOFF_RANGE,
  DAYS_MAX,
  DENSITY_FULL,
  PILES_NARROW,
  PILES_RANGE,
  PILES_WIDE,
  WIDE_UNIT,
  cutoffStretches,
  headRows,
  patientsNote,
  pileNameY,
  pilesCutoff,
  pilesX,
  pilesY,
} from '@/components/figures/two-worlds-layout.ts'
import {
  LARGEST_UNIT,
  flankingNames,
  flankingPair,
  hits,
  rowBand,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import { normalPdf } from '@/domain/math/distributions.ts'
import {
  SCREEN,
  drawPatients,
  patientAverage,
} from '@/domain/math/screening.ts'

describe.each([
  ['wide', PILES_WIDE],
  ['narrow', PILES_NARROW],
])('the %s two-piles plot', (_name, layout) => {
  it('keeps the two means and every cutoff inside its axis', () => {
    for (const value of [
      SCREEN.anemicMean,
      SCREEN.healthyMean,
      CUTOFF_RANGE.min,
      CUTOFF_RANGE.max,
    ]) {
      expect(pilesX(layout, value)).toBeGreaterThan(layout.left)
      expect(pilesX(layout, value)).toBeLessThan(layout.right)
    }
    expect(pilesX(layout, PILES_RANGE.min)).toBe(layout.left)
    expect(pilesX(layout, PILES_RANGE.max)).toBe(layout.right)
  })

  it('reads the cutoff back on half units and keeps it in range', () => {
    for (const value of [22, 30, 49.5, 50, 77.5]) {
      expect(pilesCutoff(layout, pilesX(layout, value))).toBe(value)
    }
    expect(pilesCutoff(layout, -999)).toBe(CUTOFF_RANGE.min)
    expect(pilesCutoff(layout, 9999)).toBe(CUTOFF_RANGE.max)
  })

  it('uses one height scale for every number of days', () => {
    const peak = (days: number) =>
      normalPdf(0, 0, SCREEN.sigma / Math.sqrt(days))
    // The narrowest pile reaches the top of the frame, and no pile is cut.
    expect(pilesY(layout, peak(DAYS_MAX))).toBeCloseTo(layout.top, 9)
    for (let days = 1; days <= DAYS_MAX; days += 1) {
      expect(peak(days)).toBeLessThanOrEqual(DENSITY_FULL + 1e-12)
    }
    // Heights are proportional to densities: a pile of four days stands
    // twice as tall as a pile of one, and it is half as wide.
    const one = layout.axis - pilesY(layout, peak(1))
    const four = layout.axis - pilesY(layout, peak(4))
    expect(four / one).toBeCloseTo(2, 9)
    expect(one).toBeGreaterThan(40)
  })

  it('draws the patients on the scale of the piles, under the axis', () => {
    const patients = drawPatients(126, 20, DAYS_MAX)
    for (const patient of patients) {
      for (const days of [1, 4, 9]) {
        const x = pilesX(layout, patientAverage(patient, days))
        expect(x).toBeGreaterThan(layout.left)
        expect(x).toBeLessThan(layout.right)
      }
    }
    expect(layout.rowAnemic).toBeGreaterThan(layout.axis + 28)
    expect(layout.rowHealthy).toBeGreaterThan(
      layout.rowAnemic + 2 * layout.mark,
    )
    expect(layout.countsSecond ?? layout.counts).toBeLessThan(layout.height - 4)
  })
})

/** Each layout at the most units one pixel spans where it is drawn. */
describe.each([
  ['wide', PILES_WIDE, WIDE_UNIT],
  ['narrow', PILES_NARROW, LARGEST_UNIT],
] as const)('the rows over the %s piles', (_name, layout, unit) => {
  const text = widestLabelMetrics(11, unit)
  const rows = headRows(layout, text)
  const peakOf = (days: number) =>
    pilesY(layout, normalPdf(0, 0, SCREEN.sigma / Math.sqrt(days)))
  const cutoffs = Array.from(
    { length: 2 * (CUTOFF_RANGE.max - CUTOFF_RANGE.min) + 1 },
    (_, index) => CUTOFF_RANGE.min + index / 2,
  )
  const frame = { left: 2, right: layout.width - 2 }
  const gap = 8 * unit

  it('stand one under the other, inside the plot', () => {
    const bands = [rows.names[0], rows.shares, rows.names[1]].map((y) =>
      rowBand(y, text),
    )
    expect(bands[0]?.[0]).toBeGreaterThanOrEqual(0)
    expect(bands[0]?.[1]).toBeLessThanOrEqual(bands[1]?.[0] ?? 0)
    expect(bands[1]?.[1]).toBeLessThanOrEqual(bands[2]?.[0] ?? 0)
  })

  it('leave a line for the names of the piles, over every pile', () => {
    for (let days = 1; days <= DAYS_MAX; days += 1) {
      const peak = peakOf(days)
      const band = rowBand(pileNameY(layout, peak, unit, text), text)
      expect(band[0]).toBeGreaterThanOrEqual(rowBand(rows.names[1], text)[1])
      // Clear of the outline of the pile, a line 2 units wide.
      expect(band[1]).toBeLessThanOrEqual(peak - 1)
    }
  })

  it('keep the two shares apart and inside, wherever the cutoff stands', () => {
    for (const cutoff of cutoffs) {
      const x = pilesX(layout, cutoff)
      for (const [alarmed, missed] of [
        ['<0.1%', '>99.9%'],
        ['23.4%', '23.4%'],
        ['>99.9%', '<0.1%'],
      ] as const) {
        const pair = flankingPair(
          x,
          rows.shares,
          gap,
          frame,
          text,
          [`alarmed ${alarmed}`, alarmed],
          [`missed ${missed}`, missed],
        )
        const left = textBox(pair.before.spot, pair.before.text.length, text)
        const right = textBox(pair.after.spot, pair.after.text.length, text)
        expect(left.left).toBeGreaterThanOrEqual(frame.left - 1e-9)
        expect(right.right).toBeLessThanOrEqual(frame.right + 1e-9)
        expect(right.left).toBeGreaterThanOrEqual(left.right + gap - 1e-9)
      }
    }
  })

  it('keep the shares off the names of the sides, on any row they take', () => {
    for (const cutoff of cutoffs) {
      const x = pilesX(layout, cutoff)
      const sides = flankingNames(
        x,
        rows.names,
        gap,
        frame,
        text,
        ['← call it anemia', '← anemia'],
        ['call it healthy →', 'healthy →'],
      )
      const pair = flankingPair(
        x,
        rows.shares,
        gap,
        frame,
        text,
        ['alarmed 23.4%', '23.4%'],
        ['missed 86.2%', '86.2%'],
      )
      for (const side of [sides.before, sides.after]) {
        const name = textBox(side.spot, side.text.length + 1, text)
        for (const share of [pair.before, pair.after]) {
          expect(hits(name, textBox(share.spot, share.text.length, text))).toBe(
            false,
          )
        }
      }
    }
  })

  it('cut the line of the cutoff out of every name it would cross', () => {
    let whole = 0
    for (const days of [1, 4, DAYS_MAX]) {
      const nameY = pileNameY(layout, peakOf(days), unit, text)
      const piles = [
        textBox(
          {
            x: pilesX(layout, SCREEN.anemicMean) + 12 * unit,
            y: nameY,
            anchor: 'end',
          },
          'anemic, mean 42'.length,
          text,
        ),
        textBox(
          {
            x: pilesX(layout, SCREEN.healthyMean) - 12 * unit,
            y: nameY,
            anchor: 'start',
          },
          'healthy, mean 58'.length,
          text,
        ),
      ]
      for (const cutoff of cutoffs) {
        const x = pilesX(layout, cutoff)
        const pair = flankingPair(
          x,
          rows.shares,
          gap,
          frame,
          text,
          ['alarmed 23.4%', '23.4%'],
          ['missed 86.2%', '86.2%'],
        )
        const names = [
          ...piles,
          textBox(pair.before.spot, pair.before.text.length, text),
          textBox(pair.after.spot, pair.after.text.length, text),
        ]
        const stretches = cutoffStretches(layout, x, names, unit)
        // It begins under the names of the sides, or under a share that is
        // held over it close to an end of the axis.
        expect(stretches[0]?.[0]).toBeGreaterThanOrEqual(layout.sides + 6)
        expect(stretches[0]?.[0]).toBeLessThan(rows.names[1])
        expect(stretches.at(-1)?.[1]).toBe(layout.axis)
        for (const [from, to] of stretches) {
          const line = { left: x - 1, right: x + 1, top: from, bottom: to }
          for (const name of names) {
            expect(hits(line, name)).toBe(false)
          }
        }
        // Most of the line is still drawn: the piles stand on it.
        const drawn = stretches.reduce(
          (total, [from, to]) => total + to - from,
          0,
        )
        expect(drawn).toBeGreaterThan(0.7 * (layout.axis - layout.sides - 6))
        whole += stretches.length === 1 ? 1 : 0
      }
    }
    // Between the two piles the line meets no name and runs whole.
    expect(whole).toBeGreaterThan(0)
  })
})

describe.each([
  ['wide', PILES_WIDE, WIDE_UNIT],
  ['narrow', PILES_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', PILES_NARROW, 1.06],
] as const)('what the %s plot says of its patients', (_name, layout, unit) => {
  const text = widestLabelMetrics(11, unit)
  const days = Array.from({ length: DAYS_MAX }, (_, index) => index + 1)

  it('ends inside the plot for every number of days', () => {
    for (const n of days) {
      const note = patientsNote(layout, 40, n, text)
      expect(layout.left + note.length * text.charWidth).toBeLessThanOrEqual(
        layout.width - 2,
      )
    }
  })

  it('says how many patients and how many days in every wording', () => {
    expect(patientsNote(layout, 40, 1, text)).toBe(
      '40 patients, one reading each',
    )
    for (const n of days.slice(1)) {
      const note = patientsNote(layout, 40, n, text)
      expect(note.startsWith('40 patients, ')).toBe(true)
      expect(note.endsWith(`average of ${String(n)} days`)).toBe(true)
    }
  })
})

describe('what the plot says of its patients, by size', () => {
  it('is said in full wherever the plot has room for it', () => {
    for (const [layout, unit] of [
      [PILES_WIDE, WIDE_UNIT],
      [PILES_NARROW, 1.06],
    ] as const) {
      expect(patientsNote(layout, 40, 9, widestLabelMetrics(11, unit))).toBe(
        '40 patients, each the average of 9 days',
      )
    }
  })

  it('takes fewer words on a phone 320 px wide', () => {
    expect(
      patientsNote(PILES_NARROW, 40, 9, widestLabelMetrics(11, LARGEST_UNIT)),
    ).toBe('40 patients, average of 9 days')
  })
})
