import { describe, expect, it } from 'vitest'
import {
  COPIES,
  RISK_FULL,
  VOTE_NARROW,
  VOTE_WIDE,
  WEIGHT_FULL,
  countX,
  cutAt,
  cutX,
  riskRise,
  slotWidth,
  weightRise,
} from '@/components/figures/bit-vote-layout.ts'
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
