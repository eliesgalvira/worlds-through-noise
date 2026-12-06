import { describe, expect, it } from 'vitest'
import {
  around,
  awayFrom,
  dotBox,
  firm,
  hits,
  inside,
  labelMetrics,
  pickSpot,
  segmentBoxes,
  textBox,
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
