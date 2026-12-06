import { describe, expect, it } from 'vitest'
import {
  COLUMNS_FLAT,
  COLUMNS_UPRIGHT,
  LIBRARY_NARROW,
  LIBRARY_WIDE,
  VALUE_HALF,
  dotOffset,
  flatHeight,
  pageAt,
  pageX,
  valueX,
  valueY,
  valuesOffFrame,
} from '@/components/figures/ensemble-layout.ts'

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
