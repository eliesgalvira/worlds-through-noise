/**
 * Reporting one number from a posterior density f(θ|x). Two prices for an
 * error give two reports. Paying the squared error, the cheapest report is
 * the mean of the posterior. Paying a fixed price unless the report lands
 * within ε of the truth, the cheapest report is the centre of the window of
 * width 2ε that holds the most probability, which tends to the peak of the
 * posterior as ε shrinks.
 */

export type Support = { readonly min: number; readonly max: number }

/**
 * The probability a posterior puts below each θ of its support, as a
 * function: a running trapezoid sum over `cells` equal cells, read between
 * its points by a straight line. The density is zero outside the support.
 */
export function cumulativeOf(
  pdf: (theta: number) => number,
  support: Support,
  cells = 800,
): (theta: number) => number {
  const step = (support.max - support.min) / cells
  const sums = [0]
  let previous = pdf(support.min)
  for (let i = 1; i <= cells; i += 1) {
    const height = pdf(support.min + i * step)
    sums.push((sums[i - 1] ?? 0) + ((previous + height) * step) / 2)
    previous = height
  }
  const total = sums[cells] ?? 1
  return (theta) => {
    if (theta <= support.min) {
      return 0
    }
    if (theta >= support.max) {
      return 1
    }
    const at = (theta - support.min) / step
    const cell = Math.min(cells - 1, Math.floor(at))
    const low = sums[cell] ?? 0
    const high = sums[cell + 1] ?? low
    return (low + (high - low) * (at - cell)) / total
  }
}

/** Pr{|θ − guess| < ε | x}: the probability the report is a hit. */
export function hitProbability(
  cumulative: (theta: number) => number,
  guess: number,
  halfWidth: number,
): number {
  return cumulative(guess + halfWidth) - cumulative(guess - halfWidth)
}

/**
 * The report with the highest probability of a hit, searched on `cells`
 * equal cells of the support. With the window wider than the support every
 * report near the middle is a certain hit, and the first one found is
 * returned.
 */
export function bestHit(
  cumulative: (theta: number) => number,
  support: Support,
  halfWidth: number,
  cells = 1000,
): { readonly guess: number; readonly probability: number } {
  let guess = support.min
  let probability = -1
  for (let i = 0; i <= cells; i += 1) {
    const candidate = support.min + ((support.max - support.min) * i) / cells
    const value = hitProbability(cumulative, candidate, halfWidth)
    if (value > probability + 1e-12) {
      probability = value
      guess = candidate
    }
  }
  return { guess, probability }
}
