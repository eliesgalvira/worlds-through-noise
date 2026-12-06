import { describe, expect, it } from 'vitest'
import {
  LARGEST_UNIT,
  around,
  ascent,
  awayFrom,
  besideLine,
  descent,
  dotBox,
  firm,
  flankingNames,
  hits,
  inside,
  labelMetrics,
  padded,
  pickSpot,
  segmentBoxes,
  spotCost,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box, Spot } from '@/components/figures/label-layout.ts'

const metrics = labelMetrics(10, 1)
const frame: Box = { left: 0, top: 0, right: 200, bottom: 100 }
const fallback: Spot = { x: 4, y: 12, anchor: 'start' }

describe('labelMetrics', () => {
  it('grows with the viewBox units one pixel spans', () => {
    expect(labelMetrics(10, 1)).toEqual({ charWidth: 6, height: 12.5 })
    expect(labelMetrics(10, 1.3).charWidth).toBeCloseTo(7.8, 12)
  })
})

describe('widestLabelMetrics', () => {
  it('counts whole pixels per character where the face rounds up', () => {
    expect(widestLabelMetrics(11, 1).charWidth).toBe(7)
    expect(widestLabelMetrics(10, 1).charWidth).toBe(6)
    expect(widestLabelMetrics(11, 1.2).charWidth).toBeCloseTo(8.4, 12)
  })

  it('is never narrower than the plain estimate', () => {
    for (const size of [9, 10, 11, 12, 13]) {
      expect(widestLabelMetrics(size, 1).charWidth).toBeGreaterThanOrEqual(
        labelMetrics(size, 1).charWidth,
      )
      expect(widestLabelMetrics(size, 1).height).toBe(
        labelMetrics(size, 1).height,
      )
    }
  })
})

describe('textBox', () => {
  it('extends from the anchor on the side the anchor names', () => {
    const at = (anchor: Spot['anchor']) =>
      textBox({ x: 50, y: 40, anchor }, 5, metrics)
    expect(at('start')).toMatchObject({ left: 50, right: 80 })
    expect(at('middle')).toMatchObject({ left: 35, right: 65 })
    expect(at('end')).toMatchObject({ left: 20, right: 50 })
  })

  it('sits on its baseline, mostly above it', () => {
    const box = textBox({ x: 0, y: 40, anchor: 'start' }, 1, metrics)
    expect(box.top).toBe(30)
    expect(box.bottom).toBe(42.5)
  })
})

describe('hits and inside', () => {
  it('sees overlap, and not mere contact', () => {
    const a = dotBox(10, 10, 5)
    expect(hits(a, dotBox(14, 14, 5))).toBe(true)
    expect(hits(a, dotBox(20, 10, 5))).toBe(false)
    expect(hits(a, dotBox(40, 10, 5))).toBe(false)
  })

  it('tells a box inside the frame from one that leaves it', () => {
    expect(inside(dotBox(10, 10, 5), frame)).toBe(true)
    expect(inside(dotBox(2, 10, 5), frame)).toBe(false)
    expect(inside(dotBox(100, 98, 5), frame)).toBe(false)
  })
})

describe('padded', () => {
  it('grows a box by its margin on every side and keeps its weight', () => {
    const box = padded(firm(dotBox(10, 10, 5)), 3)
    expect(box).toMatchObject({ left: 2, top: 2, right: 18, bottom: 18 })
    expect(box.weight).toBe(firm(dotBox(0, 0, 1)).weight)
  })
})

describe('segmentBoxes', () => {
  it('covers a line from end to end', () => {
    const boxes = segmentBoxes(0, 0, 30, 40, 5)
    expect(boxes).toHaveLength(11)
    expect(boxes[0]).toEqual(dotBox(0, 0, 5))
    expect(boxes[10]).toEqual(dotBox(30, 40, 5))
    // Neighbouring boxes overlap, so no label slips between them.
    boxes.slice(1).forEach((box, index) => {
      expect(hits(box, boxes[index] ?? box)).toBe(true)
    })
  })

  it('still marks a point when the line has no length', () => {
    expect(segmentBoxes(3, 4, 3, 4, 5)).toEqual([
      dotBox(3, 4, 5),
      dotBox(3, 4, 5),
    ])
  })
})

describe('around and awayFrom', () => {
  it('offers eight places around a marker', () => {
    const spots = around(100, 50, 10, metrics)
    expect(spots).toHaveLength(8)
    expect(spots[0]).toEqual({ x: 110, y: 53.75, anchor: 'start' })
  })

  it('puts the places farthest from a point first', () => {
    const [first] = awayFrom(around(100, 50, 10, metrics), 200, 50)
    expect(first?.x).toBeLessThan(100)
  })
})

describe('pickSpot', () => {
  it('takes the first free candidate', () => {
    const spots = around(100, 50, 10, metrics)
    expect(pickSpot(spots, 4, [], frame, metrics, fallback)).toEqual(spots[0])
  })

  it('skips a candidate that would cover something drawn', () => {
    const spots = around(100, 50, 10, metrics)
    const taken = [textBox(spots[0] ?? fallback, 4, metrics)]
    const picked = pickSpot(spots, 4, taken, frame, metrics, fallback)
    expect(picked).toEqual(spots[1])
    expect(hits(textBox(picked, 4, metrics), taken[0] ?? frame)).toBe(false)
  })

  it('keeps the label inside the frame', () => {
    // Against the right edge only the places on the left fit.
    const picked = pickSpot(
      around(196, 50, 10, metrics),
      4,
      [],
      frame,
      metrics,
      fallback,
    )
    expect(inside(textBox(picked, 4, metrics), frame)).toBe(true)
    expect(picked.anchor).toBe('end')
  })

  it('settles for the least crowded place when none is free', () => {
    const spots: ReadonlyArray<Spot> = [
      { x: 50, y: 40, anchor: 'start' },
      { x: 50, y: 70, anchor: 'start' },
    ]
    const taken = [dotBox(55, 36, 4), dotBox(65, 36, 4), dotBox(55, 66, 4)]
    expect(pickSpot(spots, 4, taken, frame, metrics, fallback)).toEqual(
      spots[1],
    )
  })

  it('crosses a line before it covers a mark', () => {
    const spots: ReadonlyArray<Spot> = [
      { x: 50, y: 40, anchor: 'start' },
      { x: 50, y: 70, anchor: 'start' },
    ]
    // One mark under the first place, three pieces of a line under the other.
    const taken = [
      firm(dotBox(55, 36, 4)),
      dotBox(52, 66, 2),
      dotBox(60, 66, 2),
      dotBox(68, 66, 2),
    ]
    expect(pickSpot(spots, 4, taken, frame, metrics, fallback)).toEqual(
      spots[1],
    )
  })

  it('covers a mark before it leaves the frame', () => {
    const spots: ReadonlyArray<Spot> = [
      { x: 190, y: 40, anchor: 'start' },
      { x: 50, y: 40, anchor: 'start' },
    ]
    const taken = [firm(dotBox(55, 36, 4))]
    expect(pickSpot(spots, 4, taken, frame, metrics, fallback)).toEqual(
      spots[1],
    )
  })

  it('returns the fallback only when there is nowhere to try', () => {
    expect(pickSpot([], 4, [], frame, metrics, fallback)).toEqual(fallback)
  })
})

describe('flankingNames', () => {
  const rows = [16, 30] as const
  const plot = { left: 2, right: 338 }
  const before = ['← call it anemia', '← anemia'] as const
  const after = ['call it healthy →', 'healthy →'] as const
  /** Left and right edge of a placed name, with its character of slack. */
  const span = (
    name: { readonly text: string; readonly spot: Spot },
    charWidth: number,
  ) => {
    const width = (name.text.length + 1) * charWidth
    return name.spot.anchor === 'end'
      ? { left: name.spot.x - width, right: name.spot.x }
      : { left: name.spot.x, right: name.spot.x + width }
  }

  it('sets both names on the first row, one on each side of the cutoff', () => {
    const text = widestLabelMetrics(11, 1)
    const names = flankingNames(170, rows, 8, plot, text, before, after)
    expect(names.before).toEqual({
      text: before[0],
      spot: { x: 162, y: 16, anchor: 'end' },
    })
    expect(names.after).toEqual({
      text: after[0],
      spot: { x: 178, y: 16, anchor: 'start' },
    })
  })

  it('drops a name with no room to the second row on the other side', () => {
    const text = widestLabelMetrics(11, 1)
    const low = flankingNames(40, rows, 8, plot, text, before, after)
    expect(low.before.spot).toEqual({ x: 48, y: 30, anchor: 'start' })
    expect(low.after.spot).toEqual({ x: 48, y: 16, anchor: 'start' })
    const high = flankingNames(310, rows, 8, plot, text, before, after)
    expect(high.after.spot).toEqual({ x: 302, y: 30, anchor: 'end' })
    expect(high.before.spot).toEqual({ x: 302, y: 16, anchor: 'end' })
  })

  it('keeps one form of the names along the whole axis', () => {
    // On a phone the long names fit, on a plot a quarter smaller they do not.
    for (const [unit, form] of [
      [1.04, 0],
      [1.34, 1],
    ] as const) {
      const text = widestLabelMetrics(11, unit)
      for (let x = 10; x <= 330; x += 4) {
        const names = flankingNames(
          x,
          rows,
          8 * unit,
          plot,
          text,
          before,
          after,
        )
        expect(names.before.text).toBe(before[form])
        expect(names.after.text).toBe(after[form])
      }
    }
  })

  it('keeps every name inside the plot and off the other one', () => {
    for (const unit of [0.6, 1, 1.04, 1.2, 1.34, 1.6]) {
      const text = widestLabelMetrics(11, unit)
      for (let x = 2; x <= 338; x += 2) {
        const names = flankingNames(
          x,
          rows,
          8 * unit,
          plot,
          text,
          before,
          after,
        )
        const a = span(names.before, text.charWidth)
        const b = span(names.after, text.charWidth)
        expect(a.left).toBeGreaterThanOrEqual(plot.left - 1e-9)
        expect(b.right).toBeLessThanOrEqual(plot.right + 1e-9)
        expect(a.right).toBeLessThanOrEqual(plot.right + 1e-9)
        expect(b.left).toBeGreaterThanOrEqual(plot.left - 1e-9)
        if (names.before.spot.y === names.after.spot.y) {
          expect(a.right).toBeLessThanOrEqual(b.left)
        }
      }
    }
  })
})

describe('the smallest size a compact layout is drawn at', () => {
  it('is a plot 340 units wide on a phone 320 px wide', () => {
    // 320 px less the gutters of the page and the padding of the figure.
    const drawn = 320 - 2 * 16 - 2 * 16 - 2
    expect(340 / drawn).toBeLessThanOrEqual(LARGEST_UNIT)
    expect(340 / drawn).toBeGreaterThan(LARGEST_UNIT - 0.01)
  })

  it('gives a label the room its line takes around the baseline', () => {
    expect(ascent(10, 1) + descent(10, 1)).toBeCloseTo(13, 12)
    expect(descent(10, LARGEST_UNIT)).toBeCloseTo(4.02, 12)
  })
})

describe('besideLine', () => {
  const sides = { left: 10, right: 210 }

  it('puts a name on the side it prefers when the plot has room there', () => {
    expect(besideLine(100, 40, 6, 5, sides, metrics)).toEqual({
      x: 105,
      y: 40,
      anchor: 'start',
    })
    expect(besideLine(100, 40, 6, 5, sides, metrics, 'end')).toEqual({
      x: 95,
      y: 40,
      anchor: 'end',
    })
  })

  it('moves it to the other side when its own has no room', () => {
    // Six characters are 36 units wide: no room right of a line at 190.
    expect(besideLine(190, 40, 6, 5, sides, metrics)).toEqual({
      x: 185,
      y: 40,
      anchor: 'end',
    })
    expect(besideLine(30, 40, 6, 5, sides, metrics, 'end')).toEqual({
      x: 35,
      y: 40,
      anchor: 'start',
    })
  })

  it('holds a name too long for either side against the edge it would pass', () => {
    // Thirty characters are 180 units wide in a plot 200 wide.
    const late = besideLine(150, 40, 30, 5, sides, metrics)
    expect(late.anchor).toBe('end')
    expect(textBox(late, 30, metrics).left).toBeCloseTo(sides.left, 12)
    const early = besideLine(60, 40, 30, 5, sides, metrics)
    expect(early.anchor).toBe('start')
    expect(textBox(early, 30, metrics).right).toBeCloseTo(sides.right, 12)
  })

  it('keeps every name inside the plot, wherever the line stands', () => {
    for (let x = sides.left; x <= sides.right; x += 5) {
      for (const chars of [4, 12, 20]) {
        const box = textBox(
          besideLine(x, 40, chars, 6, sides, metrics),
          chars,
          metrics,
        )
        expect(box.left).toBeGreaterThanOrEqual(sides.left - 1e-9)
        expect(box.right).toBeLessThanOrEqual(sides.right + 1e-9)
      }
    }
  })
})

describe('spotCost', () => {
  const spot: Spot = { x: 50, y: 40, anchor: 'start' }

  it('is nothing where nothing is covered', () => {
    expect(spotCost(spot, 4, [dotBox(150, 80, 4)], frame, metrics)).toBe(0)
  })

  it('counts one for each piece of a line a label crosses', () => {
    const line = [dotBox(52, 36, 2), dotBox(60, 36, 2), dotBox(68, 36, 2)]
    expect(spotCost(spot, 4, line, frame, metrics)).toBe(3)
  })

  it('counts a mark far above any line, and the frame above any mark', () => {
    const onMark = spotCost(spot, 4, [firm(dotBox(55, 36, 4))], frame, metrics)
    const outside: Spot = { x: 190, y: 40, anchor: 'start' }
    expect(onMark).toBeGreaterThan(50)
    expect(spotCost(outside, 4, [], frame, metrics)).toBeGreaterThan(onMark)
  })
})
