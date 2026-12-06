import { describe, expect, it } from 'vitest'
import {
  BAR_NAMES,
  COPIES,
  FRAME_RISE,
  RISK_FULL,
  VOTE_NAME_PX,
  VOTE_NARROW,
  VOTE_WIDE,
  WEIGHT_FULL,
  barNames,
  countX,
  cutAt,
  cutX,
  riskRise,
  slotWidth,
  weightRise,
} from '@/components/figures/bit-vote-layout.ts'
import {
  LARGEST_UNIT,
  ascent,
  cells,
  descent,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import { cheapestCut, voteRisks, voteWeights } from '@/domain/math/vote.ts'
import type { VoteModel } from '@/domain/math/vote.ts'

/** The settings each step of the figure opens with. */
const STEPS: ReadonlyArray<VoteModel> = [
  { copies: COPIES, flip: 0.2, priorOne: 0.5, costRatio: 1 },
  { copies: COPIES, flip: 0.2, priorOne: 0.1, costRatio: 1 },
  { copies: COPIES, flip: 0.2, priorOne: 0.1, costRatio: 10 },
]

describe.each([
  ['wide', VOTE_WIDE],
  ['narrow', VOTE_NARROW],
])('the %s vote', (_name, layout) => {
  it('stands a cut between the counts it separates', () => {
    for (let cut = 1; cut <= COPIES; cut += 1) {
      expect(cutX(layout, cut)).toBeGreaterThan(countX(layout, cut - 1))
      expect(cutX(layout, cut)).toBeLessThan(countX(layout, cut))
      expect(cutX(layout, cut) - countX(layout, cut - 1)).toBeCloseTo(
        countX(layout, cut) - cutX(layout, cut),
        9,
      )
    }
    expect(cutX(layout, 0)).toBe(layout.left)
    expect(cutX(layout, COPIES + 1)).toBeCloseTo(layout.right, 9)
  })

  it('reads the nearest cut back from a point and stays in range', () => {
    for (let cut = 0; cut <= COPIES + 1; cut += 1) {
      expect(cutAt(layout, cutX(layout, cut))).toBe(cut)
      expect(cutAt(layout, cutX(layout, cut) + 0.3 * slotWidth(layout))).toBe(
        cut,
      )
    }
    expect(cutAt(layout, -400)).toBe(0)
    expect(cutAt(layout, 4000)).toBe(COPIES + 1)
  })

  it('gives the two bars of a count their room, apart from the cut', () => {
    expect(2 * layout.bar + 4).toBeLessThan(slotWidth(layout) - 12)
  })

  it('draws equal weights equally tall and twice a weight twice as tall', () => {
    expect(weightRise(layout, 0.1).height).toBeCloseTo(
      2 * weightRise(layout, 0.05).height,
      9,
    )
    expect(weightRise(layout, WEIGHT_FULL).height).toBeCloseTo(
      layout.base - layout.top,
      9,
    )
    expect(weightRise(layout, 0).height).toBe(0)
  })

  it('cuts off a bar taller than the frame and says so', () => {
    const tall = weightRise(layout, 3.9)
    expect(tall.cutOff).toBe(true)
    expect(tall.height).toBeCloseTo(layout.base - layout.top, 9)
    expect(weightRise(layout, WEIGHT_FULL).cutOff).toBe(false)
    const risky = riskRise(layout, 0.9)
    expect(risky.cutOff).toBe(true)
    expect(risky.height).toBeCloseTo(layout.riskBase - layout.riskTop, 9)
    expect(riskRise(layout, RISK_FULL).cutOff).toBe(false)
  })

  it('holds every bar of the three opening settings without cutting any', () => {
    for (const model of STEPS) {
      const weights = voteWeights(model)
      for (const weight of [...weights.zero, ...weights.one]) {
        expect(weightRise(layout, weight).cutOff).toBe(false)
      }
    }
  })

  it('shows the cheapest cut and its neighbours on the scale of the strip', () => {
    for (const model of STEPS) {
      const weights = voteWeights(model)
      const risks = voteRisks(weights)
      const best = cheapestCut(weights)
      const least = risks[best] ?? 0
      expect(riskRise(layout, least).cutOff).toBe(false)
      // The cheapest bar is visibly shorter than the ones beside it.
      for (const beside of [best - 1, best + 1]) {
        const risk = risks[beside]
        if (risk !== undefined) {
          expect(
            riskRise(layout, risk).height - riskRise(layout, least).height,
          ).toBeGreaterThan(4)
        }
      }
    }
  })

  it('stacks its rows without overlap', () => {
    expect(layout.top).toBeGreaterThan(layout.sides + 20)
    expect(layout.counts).toBeGreaterThan(layout.base + 10)
    expect(layout.riskTop).toBeGreaterThan(layout.counts + 30)
    expect(layout.riskNumbers).toBeGreaterThan(layout.riskBase + 10)
    expect(layout.riskNumbers).toBeLessThanOrEqual(layout.height - 8)
  })
})

describe.each([
  ['wide', VOTE_WIDE, 1.06],
  ['narrow', VOTE_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', VOTE_NARROW, 1.06],
] as const)('the names of the bars in the %s vote', (_name, layout, unit) => {
  const text = widestLabelMetrics(VOTE_NAME_PX, unit)
  const names = barNames(layout, unit)

  it('stand on a row of their own, under the names of the two sides', () => {
    expect(layout.sides + descent(VOTE_NAME_PX, unit)).toBeLessThanOrEqual(
      layout.names - ascent(VOTE_NAME_PX, unit),
    )
    expect(names.zero.spot.y).toBe(layout.names)
    expect(names.one.spot.y).toBe(layout.names)
  })

  it('stand over everything the bars and the two cuts can reach', () => {
    const foot = layout.names + descent(VOTE_NAME_PX, unit)
    // The frame of the bars, where the lines of the two cuts start.
    expect(foot + 2 * unit).toBeLessThanOrEqual(layout.top - FRAME_RISE)
    // The number over a bar that is cut off, one line of small text.
    expect(foot + unit).toBeLessThanOrEqual(
      layout.top - 5 * unit - ascent(10, unit),
    )
  })

  it('say both names in full, each at its end of the row', () => {
    expect([names.zero.text, names.one.text]).toEqual(BAR_NAMES[0])
    const zeroEnd = names.zero.spot.x + cells(names.zero.text) * text.charWidth
    const oneStart = names.one.spot.x - cells(names.one.text) * text.charWidth
    expect(names.zero.spot.x).toBeGreaterThanOrEqual(2)
    expect(names.one.spot.x).toBeLessThanOrEqual(layout.width - 2)
    expect(oneStart - zeroEnd).toBeGreaterThanOrEqual(2 * text.charWidth)
  })
})

describe('the names of the bars in a plot too small for them', () => {
  it('take fewer words, the two together', () => {
    const cramped = { ...VOTE_NARROW, left: 60, right: 280 }
    const names = barNames(cramped, LARGEST_UNIT)
    expect([names.zero.text, names.one.text]).toEqual(BAR_NAMES[1])
  })
})
