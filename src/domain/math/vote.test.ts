import { describe, expect, it } from 'vitest'
import {
  cheapestCut,
  leastRisk,
  voteLikelihoodRatio,
  voteRisk,
  voteRisks,
  voteThreshold,
  voteWeights,
} from '@/domain/math/vote.ts'
import type { VoteModel } from '@/domain/math/vote.ts'

const disk: VoteModel = { copies: 5, flip: 0.2, priorOne: 0.5, costRatio: 1 }
const rare: VoteModel = { ...disk, priorOne: 0.1 }

describe('the weighted masses', () => {
  it('add up to the two priors, the second times its cost', () => {
    const weights = voteWeights({ ...rare, costRatio: 4 })
    expect(weights.zero.reduce((a, b) => a + b, 0)).toBeCloseTo(0.9, 12)
    expect(weights.one.reduce((a, b) => a + b, 0)).toBeCloseTo(0.4, 12)
    expect(weights.zero).toHaveLength(6)
  })
})

describe('the risk of a cut', () => {
  it('is everything of one bit when the rule always reads the other', () => {
    const weights = voteWeights(rare)
    expect(voteRisk(weights, 0)).toBeCloseTo(0.9, 12)
    expect(voteRisk(weights, 6)).toBeCloseTo(0.1, 12)
  })

  it('changes by the two masses at the count the cut moves past', () => {
    const weights = voteWeights(rare)
    for (let cut = 0; cut < 6; cut += 1) {
      // Moving the cut past k = cut stops paying the blue mass there and
      // starts paying the amber one.
      expect(voteRisk(weights, cut + 1) - voteRisk(weights, cut)).toBeCloseTo(
        (weights.one[cut] ?? 0) - (weights.zero[cut] ?? 0),
        12,
      )
    }
  })

  it('makes majority the cheapest rule for equal priors and costs', () => {
    const weights = voteWeights(disk)
    expect(cheapestCut(weights)).toBe(3)
    expect(voteRisk(weights, 3)).toBeCloseTo(0.05792, 5)
  })

  it('asks for four ones when ones are written 1 time in 10', () => {
    const weights = voteWeights(rare)
    expect(voteRisk(weights, 3)).toBeCloseTo(0.0579, 4)
    expect(voteRisk(weights, 4)).toBeCloseTo(0.0323, 4)
    expect(voteRisk(weights, 5)).toBeCloseTo(0.0675, 4)
    expect(cheapestCut(weights)).toBe(4)
  })

  it('comes back to three ones when missing a rare one costs ten times more', () => {
    expect(cheapestCut(voteWeights({ ...rare, costRatio: 10 }))).toBe(3)
  })

  it('never lets any cut beat the cheapest, whatever the setting', () => {
    for (const flip of [0.02, 0.2, 0.45]) {
      for (const priorOne of [0.02, 0.1, 0.5, 0.9, 0.98]) {
        for (const costRatio of [0.1, 1, 3.2, 10]) {
          const weights = voteWeights({ copies: 5, flip, priorOne, costRatio })
          const risks = voteRisks(weights)
          const best = risks[cheapestCut(weights)] ?? Infinity
          expect(risks).toHaveLength(7)
          expect(Math.min(...risks)).toBeCloseTo(best, 14)
          // And the cheapest cut pays the shorter mass at every count.
          expect(best).toBeCloseTo(leastRisk(weights), 12)
        }
      }
    }
  })

  it('costs the same on both sides of a count where the two masses tie', () => {
    // Odds of 4 against cancel the ratio of 4 that one more 1 than 0 gives.
    const tie: VoteModel = { copies: 5, flip: 0.2, priorOne: 0.2, costRatio: 1 }
    const weights = voteWeights(tie)
    expect(weights.zero[3]).toBeCloseTo(weights.one[3] ?? 0, 12)
    expect(voteRisk(weights, 3)).toBeCloseTo(voteRisk(weights, 4), 12)
    expect(cheapestCut(weights)).toBe(3)
  })
})

describe('the same rule as a threshold on the likelihood ratio', () => {
  it('grows with every extra copy that reads 1', () => {
    for (let k = 1; k <= 5; k += 1) {
      expect(voteLikelihoodRatio(disk, k)).toBeGreaterThan(
        voteLikelihoodRatio(disk, k - 1),
      )
    }
    expect(voteLikelihoodRatio(disk, 3)).toBeCloseTo(4, 9)
  })

  it('reads 1 exactly where the ratio passes P₀C₁₀/(P₁C₀₁)', () => {
    for (const model of [disk, rare, { ...rare, costRatio: 10 }]) {
      const cut = cheapestCut(voteWeights(model))
      const eta = voteThreshold(model)
      for (let k = 0; k <= 5; k += 1) {
        expect(voteLikelihoodRatio(model, k) > eta).toBe(k >= cut)
      }
    }
    expect(voteThreshold(rare)).toBeCloseTo(9, 12)
  })
})
