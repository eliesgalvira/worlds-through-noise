/**
 * One bit stored in several copies on an unreliable disk. Each copy flips
 * with probability ε, independently, so the count k of copies that read 1
 * is binomial: with parameter ε if a 0 was stored, 1 − ε if a 1 was. A rule
 * "read it as 1 from k = cut on" pays, at every count, one of two weighted
 * masses, and its Bayes risk is their sum.
 */
import { binomialPmf } from '@/domain/math/kernel.ts'

export type VoteModel = {
  readonly copies: number
  /** Probability that one copy flips. */
  readonly flip: number
  /** Prior probability that a 1 was stored. */
  readonly priorOne: number
  /** Cost of reading a stored 1 as 0, in units of the opposite mistake. */
  readonly costRatio: number
}

export type VoteWeights = {
  /** P₀ Pr(k | 0): what reading a 1 at this count costs. */
  readonly zero: ReadonlyArray<number>
  /** C P₁ Pr(k | 1): what reading a 0 at this count costs. */
  readonly one: ReadonlyArray<number>
}

export function voteWeights(model: VoteModel): VoteWeights {
  const counts = Array.from({ length: model.copies + 1 }, (_, k) => k)
  return {
    zero: counts.map(
      (k) => (1 - model.priorOne) * binomialPmf(model.copies, k, model.flip),
    ),
    one: counts.map(
      (k) =>
        model.costRatio *
        model.priorOne *
        binomialPmf(model.copies, k, 1 - model.flip),
    ),
  }
}

/**
 * Bayes risk of the rule "read 1 when k ≥ cut". A cut of 0 always reads 1,
 * and a cut one past the number of copies always reads 0.
 */
export function voteRisk(weights: VoteWeights, cut: number): number {
  let risk = 0
  weights.zero.forEach((weight, k) => {
    risk += k >= cut ? weight : (weights.one[k] ?? 0)
  })
  return risk
}

/** The risk of every cut, from "always 1" to "always 0". */
export function voteRisks(weights: VoteWeights): Array<number> {
  return Array.from({ length: weights.zero.length + 1 }, (_, cut) =>
    voteRisk(weights, cut),
  )
}

/** The cut of least risk. When two cuts tie, the lower one. */
export function cheapestCut(weights: VoteWeights): number {
  const risks = voteRisks(weights)
  let best = 0
  risks.forEach((risk, cut) => {
    if (risk < (risks[best] ?? Infinity) - 1e-15) {
      best = cut
    }
  })
  return best
}

/** The least any rule can pay: the shorter of the two masses at each count. */
export function leastRisk(weights: VoteWeights): number {
  return weights.zero.reduce(
    (total, weight, k) => total + Math.min(weight, weights.one[k] ?? 0),
    0,
  )
}

/** Likelihood ratio Pr(k | 1)/Pr(k | 0) of a count. */
export function voteLikelihoodRatio(model: VoteModel, k: number): number {
  return (
    binomialPmf(model.copies, k, 1 - model.flip) /
    binomialPmf(model.copies, k, model.flip)
  )
}

/** The threshold the ratio is compared with: P₀ C₁₀ / (P₁ C₀₁). */
export function voteThreshold(model: VoteModel): number {
  return (1 - model.priorOne) / (model.costRatio * model.priorOne)
}
