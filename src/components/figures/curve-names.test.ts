import { describe, expect, it } from 'vitest'
import { curveNames, uprightPath } from '@/components/figures/curve-names.ts'
import type { NamedMark } from '@/components/figures/curve-names.ts'
import {
  LARGEST_UNIT,
  dotBox,
  hits,
  inside,
  pathBoxes,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box } from '@/components/figures/label-layout.ts'

/**
 * A plot the size of the small panels of the figures that use these names:
 * a law that swings twice across the width, with its top and its bottom
 * marked, and a reading that rides along it.
 */
const PLOT = { left: 36, right: 318, top: 28, bottom: 180 }
const frame: Box = {
  left: PLOT.left + 2,
  top: PLOT.top - 4,
  right: PLOT.right - 2,
  bottom: PLOT.bottom - 2,
}
const xOf = (share: number) => PLOT.left + share * (PLOT.right - PLOT.left)
const yOf = (value: number) =>
  PLOT.bottom - value * (PLOT.bottom - PLOT.top) * 0.86
const height = (share: number) => 0.55 + 0.4 * Math.cos(2 * Math.PI * share)
const law = Array.from(
  { length: 121 },
  (_, index): readonly [number, number] => [
    xOf(index / 120),
    yOf(height(index / 120)),
  ],
)
const marks: ReadonlyArray<NamedMark> = [
  { x: xOf(0), y: yOf(height(0)), names: ['top 0.95', '0.95'], drop: 180 },
  { x: xOf(0.5), y: yOf(height(0.5)), names: ['bottom 0.15', '0.15'] },
]

const UNITS = [0.82, 1.06, LARGEST_UNIT]
const SHARES = Array.from({ length: 61 }, (_, index) => index / 60)

function namesAt(share: number, unit: number, comparing = true) {
  const text = widestLabelMetrics(11, unit)
  const cursor = { x: xOf(share), y: yOf(height(share)) }
  return {
    text,
    cursor,
    names: curveNames({
      law: comparing ? law : [],
      marks: comparing ? marks : [],
      lines: [],
      cursor,
      base: PLOT.bottom,
      trail: comparing
        ? []
        : SHARES.filter((_, index) => index % 4 === 0).map((at) => ({
            x: xOf(at),
            y: yOf(height(at)),
          })),
      reading: ['you, 0.50', 'you'],
      frame,
      unit,
      text,
    }),
  }
}

describe.each(UNITS)('the names on a curve, at %s units a pixel', (unit) => {
  it('leaves the name of a mark where it is while the learner moves', () => {
    const first = namesAt(0, unit).names.marks
    expect(first.length).toBeGreaterThan(0)
    for (const share of SHARES) {
      expect(namesAt(share, unit).names.marks).toEqual(first)
    }
  })

  it('lays no name on the curve, on a mark or outside the plot', () => {
    for (const share of SHARES) {
      const { names, text } = namesAt(share, unit)
      const curve = pathBoxes(law, 2 * unit)
      const dots = marks.map((mark) => dotBox(mark.x, mark.y, 5 * unit))
      const boxes = [
        ...names.marks.map(({ name, spot }) =>
          textBox(spot, name.length, text),
        ),
        ...(names.reading === null
          ? []
          : [textBox(names.reading.spot, names.reading.name.length, text)]),
      ]
      for (const box of boxes) {
        expect(inside(box, frame)).toBe(true)
        expect([...curve, ...dots].some((other) => hits(box, other))).toBe(
          false,
        )
      }
    }
  })

  it('keeps the name of a mark out of reach of the mark that rides the curve', () => {
    const { names, text } = namesAt(0, unit)
    const riding = (6 + 0.75) * unit
    for (const { name, spot } of names.marks) {
      const box = textBox(spot, name.length, text)
      for (const [x, y] of law) {
        expect(hits(box, dotBox(x, y, riding))).toBe(false)
      }
    }
  })

  it('keeps the names apart, and the reading off its own mark and line', () => {
    for (const share of SHARES) {
      const { names, text, cursor } = namesAt(share, unit)
      const markBoxes = names.marks.map(({ name, spot }) =>
        textBox(spot, name.length, text),
      )
      for (const [index, box] of markBoxes.entries()) {
        for (const other of markBoxes.slice(index + 1)) {
          expect(hits(box, other)).toBe(false)
        }
      }
      if (names.reading !== null) {
        const own = textBox(names.reading.spot, names.reading.name.length, text)
        expect(hits(own, dotBox(cursor.x, cursor.y, 7 * unit))).toBe(false)
        expect(
          hits(own, {
            left: cursor.x - unit,
            right: cursor.x + unit,
            top: cursor.y,
            bottom: PLOT.bottom,
          }),
        ).toBe(false)
        for (const box of markBoxes) {
          expect(hits(own, box)).toBe(false)
        }
      }
    }
  })

  it('cuts the line of the reading out of every name it would cross', () => {
    for (const share of SHARES) {
      const { names, text, cursor } = namesAt(share, unit)
      const stretches = names.cursorLine
      // The line still runs from the reading to the axis, in order.
      expect(stretches[0]?.[0] ?? cursor.y).toBeGreaterThanOrEqual(cursor.y)
      expect(stretches.at(-1)?.[1] ?? PLOT.bottom).toBeLessThanOrEqual(
        PLOT.bottom,
      )
      for (const { name, spot } of names.marks) {
        const box = textBox(spot, name.length, text)
        for (const [from, to] of stretches) {
          expect(
            hits(box, {
              left: cursor.x - 0.5,
              right: cursor.x + 0.5,
              top: from,
              bottom: to,
            }),
          ).toBe(false)
        }
      }
    }
  })

  it('names the reading clear of its trail before the law is drawn', () => {
    let named = 0
    for (const share of SHARES) {
      const { names, text } = namesAt(share, unit, false)
      expect(names.marks).toEqual([])
      if (names.reading !== null) {
        named += 1
        const own = textBox(names.reading.spot, names.reading.name.length, text)
        for (const at of SHARES.filter((_, index) => index % 4 === 0)) {
          expect(hits(own, dotBox(xOf(at), yOf(height(at)), 2 * unit))).toBe(
            false,
          )
        }
      }
    }
    // With nothing but a few dots drawn, the reading is named almost always.
    expect(named).toBeGreaterThan(0.9 * SHARES.length)
  })
})

describe('a name with no clear place', () => {
  it('gives way to a shorter one, then to nothing', () => {
    const text = widestLabelMetrics(11, 1)
    const cursor = { x: xOf(0.3), y: yOf(height(0.3)) }
    const tight: Box = { left: 100, top: 60, right: 160, bottom: 110 }
    const one = curveNames({
      law: [],
      marks: [{ x: 130, y: 90, names: ['a name far too long', 'ab'] }],
      lines: [],
      cursor,
      base: PLOT.bottom,
      trail: [],
      reading: ['you'],
      frame: tight,
      unit: 1,
      text,
    })
    expect(one.marks.map((mark) => mark.name)).toEqual(['ab'])
    const none = curveNames({
      law: [],
      marks: [{ x: 130, y: 90, names: ['a name far too long'] }],
      lines: [],
      cursor,
      base: PLOT.bottom,
      trail: [],
      reading: ['you'],
      frame: tight,
      unit: 1,
      text,
    })
    expect(none.marks).toEqual([])
    // The reading stands outside that frame: it has no place either.
    expect(none.reading).toBeNull()
  })
})

describe('uprightPath', () => {
  it('draws each stretch as its own stroke', () => {
    expect(
      uprightPath(12, [
        [10, 20],
        [30, 44.5],
      ]),
    ).toBe('M 12.0 10.0 V 20.0 M 12.0 30.0 V 44.5')
    expect(uprightPath(12, [])).toBe('')
  })
})
