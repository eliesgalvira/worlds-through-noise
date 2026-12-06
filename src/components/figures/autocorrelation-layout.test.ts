import { describe, expect, it } from 'vitest'
import {
  LAG_NARROW,
  LAG_WIDE,
  PROBE_RADIUS,
  PROBE_RIM,
  RECORD_NARROW,
  RECORD_WIDE,
  SPECTRUM_NARROW,
  SPECTRUM_WIDE,
  frequencyAt,
  frequencyX,
  guideStretches,
  lagAt,
  lagAxisTitleY,
  lagX,
  slotWidth,
  slotX,
  spectrumAxisTitleY,
  spectrumNumbersY,
  spectrumRows,
  spectrumY,
} from '@/components/figures/autocorrelation-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  descent,
  hits,
  overMark,
  rowBand,
  textBox,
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

describe.each([
  ['wide', SPECTRUM_WIDE, 1],
  ['wide, in a large window', SPECTRUM_WIDE, 0.75],
  ['narrow', SPECTRUM_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', SPECTRUM_NARROW, 1.06],
] as const)('the rows over the %s spectrum', (_name, layout, unit) => {
  const text = widestLabelMetrics(11, unit)
  const small = widestLabelMetrics(10, unit)
  const headings = [
    'the lags by frequency, area 1.000',
    'by frequency, area 1.000',
  ]
  const notes = [
    '÷ pairs runs off the top, to 17.0',
    '÷ pairs off the top, to 17.0',
    '÷ pairs, to 17.0',
  ]

  it('stand over the frame, where no curve is drawn', () => {
    const heading = rowBand(layout.heading, text)
    const clip = rowBand(layout.clip, small)
    const tone = rowBand(layout.tone, small)
    expect(heading[0]).toBeGreaterThanOrEqual(0)
    expect(tone[1]).toBeLessThanOrEqual(layout.top)
    expect(heading[1]).toBeLessThanOrEqual(tone[0])
    if (layout.clip !== layout.heading) {
      expect(heading[1]).toBeLessThanOrEqual(clip[0])
      expect(clip[1]).toBeLessThanOrEqual(tone[0])
    }
  })

  it('hold the heading and what leaves the frame, apart and inside', () => {
    for (const offered of [notes, []]) {
      const rows = spectrumRows(layout, headings, offered, text, small)
      const heading = textBox(rows.heading.spot, rows.heading.text.length, text)
      expect(headings).toContain(rows.heading.text)
      expect(heading.right).toBeLessThanOrEqual(layout.width - 2)
      expect(rows.note === null).toBe(offered.length === 0)
      if (rows.note !== null) {
        const note = textBox(rows.note.spot, rows.note.text.length, small)
        expect(note.left).toBeGreaterThanOrEqual(2)
        expect(note.right).toBeLessThanOrEqual(layout.width - 2)
        expect(hits(heading, note)).toBe(false)
      }
    }
  })

  it('hold the name of the dashed lines of a tone, between the two', () => {
    for (const name of [
      '1/4: one cycle every 4 samples',
      '1/16: one cycle every 16 samples',
    ]) {
      const spot = overMark(
        frequencyX(layout, 0),
        layout.tone,
        name.length,
        4,
        layout.width - 4,
        small,
      )
      const box = textBox(spot, name.length, small)
      expect(box.left).toBeGreaterThanOrEqual(4 - 1e-9)
      expect(box.right).toBeLessThanOrEqual(layout.width - 4 + 1e-9)
    }
  })
})

describe('the rows over the wide spectrum', () => {
  it('say everything whole on the row of the heading', () => {
    const rows = spectrumRows(
      SPECTRUM_WIDE,
      ['the lags by frequency, area 1.000', 'by frequency, area 1.000'],
      ['÷ pairs runs off the top, to 7.0', '÷ pairs, to 7.0'],
      widestLabelMetrics(11, 1),
      widestLabelMetrics(10, 1),
    )
    expect(rows.heading.text).toBe('the lags by frequency, area 1.000')
    expect(rows.note?.text).toBe('÷ pairs runs off the top, to 7.0')
    expect(rows.note?.spot.y).toBe(rows.heading.spot.y)
  })
})

describe.each([
  ['wide', RECORD_WIDE, 1],
  ['narrow', RECORD_NARROW, LARGEST_UNIT],
] as const)('the guides of the %s record', (_name, layout, unit) => {
  const text = widestLabelMetrics(11, unit)
  const names = [
    textBox(
      {
        x: layout.left,
        y: layout.copy - layout.reach - 6 * unit,
        anchor: 'start',
      },
      'copy, slid by m'.length,
      text,
    ),
    textBox(
      {
        x: layout.left,
        y: layout.products - layout.productReach - 6 * unit,
        anchor: 'start',
      },
      'products of the pairs, sum −8.00'.length,
      text,
    ),
  ]

  it('leave out the names they would cross, wherever a pair stands', () => {
    for (let n = 0; n < 8; n += 1) {
      const x = slotX(layout, n, 8, 7)
      const stretches = guideStretches(layout, x, names, unit)
      expect(stretches[0]?.[0]).toBe(layout.record + 4)
      expect(stretches.at(-1)?.[1]).toBe(layout.products - 4)
      for (const [from, to] of stretches) {
        const line = { left: x - 0.5, right: x + 0.5, top: from, bottom: to }
        for (const name of names) {
          expect(hits(line, name)).toBe(false)
        }
      }
      // Each guide still reaches the sample of the copy it joins.
      expect(
        stretches.some(
          ([from, to]) => from <= layout.copy && to >= layout.copy,
        ),
      ).toBe(true)
    }
  })

  it('run whole where they meet no name', () => {
    expect(guideStretches(layout, layout.right, names, unit)).toEqual([
      [layout.record + 4, layout.products - 4],
    ])
  })
})

describe.each([
  ['wide', SPECTRUM_WIDE, 1],
  ['narrow', SPECTRUM_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', SPECTRUM_NARROW, 1.06],
] as const)(
  'the numbers of the frequency axis of the %s spectrum',
  (_name, layout, unit) => {
    it('stand under the probe when a sum of zero rests it on the axis', () => {
      const reach = PROBE_RADIUS * unit + PROBE_RIM / 2
      expect(
        spectrumNumbersY(layout, unit) - ascent(10, unit),
      ).toBeGreaterThanOrEqual(layout.bottom + reach)
    })

    it('leave the name of the axis a line of its own under them', () => {
      expect(
        spectrumNumbersY(layout, unit) + descent(10, unit),
      ).toBeLessThanOrEqual(spectrumAxisTitleY(layout, unit) - ascent(10, unit))
    })
  },
)
