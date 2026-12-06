import { describe, expect, it } from 'vitest'
import {
  COLUMNS_FLAT,
  COLUMNS_UPRIGHT,
  LIBRARY_NARROW,
  LIBRARY_WIDE,
  PAGE_KNOB_RADIUS,
  PAGE_KNOB_RIM,
  VALUE_HALF,
  VALUE_TICKS,
  WIDE_UNIT,
  dotOffset,
  flatHeight,
  keysRow,
  pageAt,
  pageLabel,
  pageX,
  valueX,
  valueY,
  valuesOffFrame,
} from '@/components/figures/ensemble-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  cells,
  descent,
  dotBox,
  hits,
  rowBand,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'

const PAGES = 96

describe.each([
  ['wide', LIBRARY_WIDE],
  ['narrow', LIBRARY_NARROW],
])('the %s library plot', (_name, layout) => {
  it('spreads the pages evenly from edge to edge', () => {
    expect(pageX(layout, 0, PAGES)).toBe(layout.left)
    expect(pageX(layout, PAGES - 1, PAGES)).toBeCloseTo(layout.right, 9)
    expect(pageX(layout, 31, PAGES) - pageX(layout, 30, PAGES)).toBeCloseTo(
      pageX(layout, 62, PAGES) - pageX(layout, 61, PAGES),
      9,
    )
  })

  it('finds the page under a point, and stays inside the book', () => {
    for (const page of [0, 30, 62, 95]) {
      expect(pageAt(layout, pageX(layout, page, PAGES), PAGES)).toBe(page)
    }
    expect(pageAt(layout, -100, PAGES)).toBe(0)
    expect(pageAt(layout, 9999, PAGES)).toBe(PAGES - 1)
  })

  it('uses one scale for every value and clips at the frame', () => {
    const perUnit = (layout.bottom - layout.top) / (2 * VALUE_HALF)
    expect(valueY(layout, 0)).toBeCloseTo((layout.top + layout.bottom) / 2, 9)
    expect(valueY(layout, 1) - valueY(layout, 2)).toBeCloseTo(perUnit, 9)
    expect(valueY(layout, -3) - valueY(layout, -2)).toBeCloseTo(perUnit, 9)
    expect(valueY(layout, 40)).toBe(layout.top)
    expect(valueY(layout, -40)).toBe(layout.bottom)
  })
})

describe('the columns beside the library', () => {
  it('stand at the height of the traces they were cut from', () => {
    if (COLUMNS_UPRIGHT.kind !== 'upright') {
      throw new Error('wrong layout')
    }
    expect(COLUMNS_UPRIGHT.height).toBe(LIBRARY_WIDE.height)
    for (const value of [-4.5, -1.3, 0, 0.42, 2.25, 4.5]) {
      expect(valueY(COLUMNS_UPRIGHT, value)).toBe(valueY(LIBRARY_WIDE, value))
    }
  })

  it('keep every slot inside the panel, clear of the axis', () => {
    if (COLUMNS_UPRIGHT.kind !== 'upright') {
      throw new Error('wrong layout')
    }
    for (const x of [
      ...COLUMNS_UPRIGHT.slots.two,
      ...COLUMNS_UPRIGHT.slots.three,
    ]) {
      expect(x - 34).toBeGreaterThan(COLUMNS_UPRIGHT.axis)
      expect(x + 34).toBeLessThan(COLUMNS_UPRIGHT.width)
    }
  })
})

describe('the columns under the library', () => {
  it('run the same value scale along the width', () => {
    if (COLUMNS_FLAT.kind !== 'flat') {
      throw new Error('wrong layout')
    }
    const perUnit = (COLUMNS_FLAT.right - COLUMNS_FLAT.left) / (2 * VALUE_HALF)
    expect(valueX(COLUMNS_FLAT, 0)).toBeCloseTo(
      (COLUMNS_FLAT.left + COLUMNS_FLAT.right) / 2,
      9,
    )
    expect(valueX(COLUMNS_FLAT, 2) - valueX(COLUMNS_FLAT, 1)).toBeCloseTo(
      perUnit,
      9,
    )
    expect(valueX(COLUMNS_FLAT, 99)).toBe(COLUMNS_FLAT.right)
  })

  it('grows by one row gap per extra column', () => {
    if (COLUMNS_FLAT.kind !== 'flat') {
      throw new Error('wrong layout')
    }
    expect(flatHeight(COLUMNS_FLAT, 3) - flatHeight(COLUMNS_FLAT, 2)).toBe(
      COLUMNS_FLAT.rowGap,
    )
  })
})

describe('what the frame cannot show', () => {
  it('counts the values beyond it, and only those', () => {
    expect(
      valuesOffFrame([
        [0, VALUE_HALF - 0.1, -VALUE_HALF - 0.1],
        [7, -1, VALUE_HALF],
      ]),
    ).toBe(2)
  })
})

describe('dotOffset', () => {
  it('gives a book the same place in every column', () => {
    expect(dotOffset(7)).toBe(dotOffset(7))
    expect(new Set(Array.from({ length: 28 }, (_, i) => dotOffset(i)))).toEqual(
      new Set([-2, -1, 0, 1, 2]),
    )
  })
})

/** The largest unit each layout of the library is drawn at. */
const DRAWN = [
  ['wide', LIBRARY_WIDE, WIDE_UNIT],
  ['wide, in a large window', LIBRARY_WIDE, 0.85],
  ['narrow', LIBRARY_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', LIBRARY_NARROW, 1.06],
] as const

describe.each(DRAWN)('the rows over the %s library', (_name, layout, unit) => {
  const names = widestLabelMetrics(11, unit)
  const keys = widestLabelMetrics(10, unit)

  it('stand over the frame, one clear of the other and of the plot edge', () => {
    const upper = rowBand(layout.keys, keys)
    const lower = rowBand(layout.names, names)
    expect(upper[0]).toBeGreaterThanOrEqual(0)
    expect(upper[1]).toBeLessThanOrEqual(lower[0])
    expect(lower[1]).toBeLessThanOrEqual(layout.top)
  })

  it('name the page the learner holds over its rule, inside the plot', () => {
    for (let page = 0; page < PAGES; page += 1) {
      for (const reading of [', x = 0.04', ', x = −4.60']) {
        const held = pageLabel(
          layout,
          pageX(layout, page, PAGES),
          [
            [`your page ${String(page)}`, reading],
            [`page ${String(page)}`, reading],
          ],
          names,
        )
        const box = textBox(
          held.spot,
          held.name.length + held.reading.length,
          names,
        )
        expect(box.left).toBeGreaterThanOrEqual(2 - 1e-9)
        expect(box.right).toBeLessThanOrEqual(layout.width - 2 + 1e-9)
        // The rule of the page passes under its own name.
        expect(box.left).toBeLessThanOrEqual(pageX(layout, page, PAGES))
        expect(box.right).toBeGreaterThanOrEqual(pageX(layout, page, PAGES))
        expect(held.reading).toBe(reading)
      }
    }
  })

  it('hold what a comparison draws and what the frame cuts off, side by side', () => {
    const wordings = (book: string) => [
      ['law, ±σ(n)', 'measured, ±s(n)', `average along ${book}`],
      ['law ±σ(n)', 'measured ±s(n)', `${book} average`],
      ['law ±σ', 'measured ±s', `${book} average`],
      ['law', 'measured', `${book} average`],
    ]
    const notes = (count: number) => [
      `${String(count)} values off the frame`,
      `${String(count)} off the frame`,
      `${String(count)} off`,
    ]
    const cases = [
      { names: [], notes: [] },
      { names: [], notes: notes(13) },
      { names: wordings('book 28').map((w) => w.slice(0, 2)), notes: [] },
      {
        names: wordings('book 28').map((w) => w.slice(0, 2)),
        notes: notes(113),
      },
      { names: wordings('book 28'), notes: [] },
      { names: wordings('book 28'), notes: notes(7) },
    ]
    for (const one of cases) {
      const row = keysRow(
        layout,
        one.names,
        one.notes,
        2 * keys.charWidth,
        keys,
      )
      const boxes = [
        ...row.names.map((name) => textBox(name.spot, cells(name.text), keys)),
        ...(row.note === null
          ? []
          : [textBox(row.note.spot, cells(row.note.text), keys)]),
      ]
      expect(row.names).toHaveLength(one.names[0]?.length ?? 0)
      expect(row.note === null).toBe(one.notes.length === 0)
      for (const [index, box] of boxes.entries()) {
        expect(box.left).toBeGreaterThanOrEqual(2)
        expect(box.right).toBeLessThanOrEqual(layout.width - 2)
        for (const other of boxes.slice(index + 1)) {
          expect(hits(box, other)).toBe(false)
        }
      }
    }
  })
})

describe('the row of the comparison', () => {
  it('says the names whole wherever the plot is wide enough', () => {
    const keys = widestLabelMetrics(10, 0.85)
    const row = keysRow(
      LIBRARY_WIDE,
      [
        ['law, ±σ(n)', 'measured, ±s(n)'],
        ['law', 'measured'],
      ],
      ['13 values off the frame', '13 off'],
      2 * keys.charWidth,
      keys,
    )
    expect(row.names.map((name) => name.text)).toEqual([
      'law, ±σ(n)',
      'measured, ±s(n)',
    ])
    expect(row.note?.text).toBe('13 values off the frame')
  })
})

describe.each(DRAWN)(
  'the numbers of the upright axis of the %s library',
  (_name, layout, unit) => {
    const small = widestLabelMetrics(10, unit)
    // Each number ends left of the axis, a little under its tick.
    const numbers = VALUE_TICKS.map((value) => {
      const label = String(value).replace('-', '−')
      const baseline = valueY(layout, value) + 3
      const right = layout.left - layout.numbers
      return {
        left: right - label.length * small.charWidth,
        top: baseline - ascent(10, unit),
        right,
        bottom: baseline + descent(10, unit),
      }
    })

    it('keep clear of the knob that rests in the corner at the first page', () => {
      const knob = dotBox(
        pageX(layout, 0, 61),
        layout.bottom,
        PAGE_KNOB_RADIUS * unit + PAGE_KNOB_RIM / 2,
      )
      expect(knob.left).toBeLessThan(layout.left)
      for (const number of numbers) {
        expect(hits(knob, number)).toBe(false)
      }
    })

    it('fit in the left margin', () => {
      for (const number of numbers) {
        expect(number.left).toBeGreaterThanOrEqual(2)
      }
    })
  },
)
