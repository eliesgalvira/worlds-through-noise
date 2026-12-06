import { describe, expect, it } from 'vitest'
import {
  ESTIMATE_RANGE,
  FUSION_NARROW,
  FUSION_WIDE,
  HUMIDITY_RANGE,
  PULL_SCALE,
  estimateAt,
  humidityX,
  pullArrow,
  stripRow,
} from '@/components/figures/fusion-layout.ts'
import { pulls } from '@/domain/math/fusion.ts'

const LAYOUTS = [
  ['wide', FUSION_WIDE],
  ['narrow', FUSION_NARROW],
] as const

describe.each(LAYOUTS)('the %s plot of the sensors', (_name, layout) => {
  const perUnit =
    (layout.right - layout.left) / (HUMIDITY_RANGE.max - HUMIDITY_RANGE.min)

  it('serves readings, estimate and repetitions with one humidity scale', () => {
    expect(humidityX(layout, HUMIDITY_RANGE.min)).toBe(layout.left)
    expect(humidityX(layout, HUMIDITY_RANGE.max)).toBeCloseTo(layout.right, 12)
    expect(humidityX(layout, 51) - humidityX(layout, 50)).toBeCloseTo(
      perUnit,
      12,
    )
  })

  it('reads back the estimate under a point, and holds it in its range', () => {
    for (const estimate of [40, 46.3, 50, 52.7, 66]) {
      expect(estimateAt(layout, humidityX(layout, estimate))).toBeCloseTo(
        estimate,
        9,
      )
    }
    expect(estimateAt(layout, -300)).toBe(ESTIMATE_RANGE.min)
    expect(estimateAt(layout, 3000)).toBe(ESTIMATE_RANGE.max)
  })

  it('draws every pull with one length per unit of pull', () => {
    const from = humidityX(layout, 50)
    for (const pull of [-1.5, -0.2, 0.4, 2]) {
      const arrow = pullArrow(layout, 50, pull)
      expect(arrow.cut).toBe(false)
      expect(arrow.tip - from).toBeCloseTo(pull * PULL_SCALE * perUnit, 9)
    }
  })

  it('adds the arrows of the sensors, tip to tail, to the arrow of their sum', () => {
    // The three sensors of the figure, pulling on an estimate between them.
    const each = pulls([52.1, 47.3, 51.6], [2, 3.5, 5], 49)
    const net = each.reduce((total, pull) => total + pull, 0)
    const from = humidityX(layout, 49)
    const lengths = each.map((pull) => pullArrow(layout, 49, pull).tip - from)
    expect(lengths.reduce((total, length) => total + length, 0)).toBeCloseTo(
      pullArrow(layout, 49, net).tip - from,
      9,
    )
  })

  it('cuts an arrow at the edge of the plot, and says it did', () => {
    const arrow = pullArrow(layout, 60, 5)
    expect(arrow.cut).toBe(true)
    expect(arrow.tip).toBeCloseTo(layout.right, 12)
    const other = pullArrow(layout, 40, -5)
    expect(other.cut).toBe(true)
    expect(other.tip).toBe(layout.left)
  })

  it('stacks its rows from the names down to the axis', () => {
    const rows = [...layout.rows, layout.priorRow, layout.net, layout.axis]
    expect(layout.names).toBeLessThan(rows[0] ?? 0)
    for (let index = 1; index < rows.length; index += 1) {
      expect(rows[index] ?? 0).toBeGreaterThan(rows[index - 1] ?? 0)
    }
    expect(layout.axis).toBeLessThan(layout.height)
    for (const strip of layout.strips) {
      expect(strip).toBeLessThan(layout.axis)
    }
  })
})

describe('the rows of a strip of repetitions', () => {
  it('spread them over seven rows around its centre line', () => {
    const rows = Array.from({ length: 28 }, (_, index) => stripRow(index))
    expect(new Set(rows)).toEqual(new Set([-3, -2, -1, 0, 1, 2, 3]))
    expect(rows.reduce((total, row) => total + row, 0)).toBe(0)
  })
})
