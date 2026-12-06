import { describe, expect, it } from 'vitest'
import {
  TONE,
  chain,
  chainLength,
  frequencyBoundStd,
  match,
  mlFrequency,
  recordOf,
  repeatedEstimates,
  summarize,
} from '@/domain/math/tone-search.ts'

/** The record of the figure, and its noise in the clear and buried steps. */
const SEED = 13
const CLEAR = 0.5
const BURIED = 2

describe('the chain of turned-back samples', () => {
  const clean = recordOf(SEED, 16, 1e-9)

  it('is straight at the tone: its length is the amplitude', () => {
    expect(chainLength(clean, TONE.frequency)).toBeCloseTo(TONE.amplitude, 6)
    const points = chain(clean, TONE.frequency)
    const end = points[points.length - 1] ?? { re: 0, im: 0 }
    // Every link points the same way, at the phase of the tone.
    expect(Math.atan2(end.im, end.re)).toBeCloseTo(TONE.phase, 6)
    points.slice(1).forEach((point, n) => {
      expect(Math.hypot(point.re, point.im)).toBeCloseTo((n + 1) / 16, 6)
    })
  })

  it('shortens to 2/π half a turn off and closes into a loop one turn off', () => {
    const count = 16
    expect(chainLength(clean, TONE.frequency + 0.5 / count)).toBeCloseTo(
      0.638,
      3,
    )
    expect(chainLength(clean, TONE.frequency + 1 / count)).toBeCloseTo(0, 6)
    expect(chainLength(clean, TONE.frequency - 1 / count)).toBeCloseTo(0, 6)
  })

  it('has N + 1 points and its squared length times N is the match', () => {
    const noisy = recordOf(SEED, 24, 1)
    for (const f of [0.03, TONE.frequency, 0.4]) {
      expect(chain(noisy, f)).toHaveLength(25)
      expect(24 * chainLength(noisy, f) ** 2).toBeCloseTo(match(noisy, f), 9)
    }
  })

  it('does not care about a phase common to every sample', () => {
    const noisy = recordOf(SEED, 16, 1)
    const turned = {
      re: noisy.re.map(
        (re, n) => re * Math.cos(1.3) - (noisy.im[n] ?? 0) * Math.sin(1.3),
      ),
      im: noisy.re.map(
        (re, n) => re * Math.sin(1.3) + (noisy.im[n] ?? 0) * Math.cos(1.3),
      ),
    }
    for (const f of [0.1, 0.21, 0.33]) {
      expect(match(turned, f)).toBeCloseTo(match(noisy, f), 9)
    }
  })
})

describe('the records of the figure', () => {
  it('begin alike: a shorter record is the start of a longer one', () => {
    const long = recordOf(SEED, 32, CLEAR)
    const short = recordOf(SEED, 16, CLEAR)
    expect(long.re.slice(0, 16)).toEqual(short.re)
    expect(long.im.slice(0, 16)).toEqual(short.im)
  })

  it('carry the same noise, louder, when the noise level rises', () => {
    const quiet = recordOf(SEED, 16, CLEAR)
    const loud = recordOf(SEED, 16, BURIED)
    const tone = recordOf(SEED, 16, 0)
    quiet.re.forEach((re, n) => {
      expect((loud.re[n] ?? 0) - (tone.re[n] ?? 0)).toBeCloseTo(
        (BURIED / CLEAR) * (re - (tone.re[n] ?? 0)),
        9,
      )
    })
  })

  it('finds the clear tone inside its main lobe', () => {
    const found = mlFrequency(recordOf(SEED, 16, CLEAR))
    expect(Math.abs(found.frequency - TONE.frequency)).toBeLessThan(0.01)
    expect(found.height).toBeGreaterThanOrEqual(
      match(recordOf(SEED, 16, CLEAR), TONE.frequency),
    )
  })

  it('loses the buried tone to a ripple of noise, in this record', () => {
    const record = recordOf(SEED, 16, BURIED)
    const found = mlFrequency(record)
    expect(Math.abs(found.frequency - TONE.frequency)).toBeGreaterThan(1 / 16)
    expect(found.height).toBeGreaterThan(2 * match(record, TONE.frequency))
  })

  it('returns the top of the lobe, not a point of the search grid', () => {
    const record = recordOf(SEED, 16, CLEAR)
    const found = mlFrequency(record)
    for (const nudge of [-1e-4, 1e-4]) {
      expect(match(record, found.frequency + nudge)).toBeLessThan(found.height)
    }
  })
})

describe('repeating the search', () => {
  it('sits on the bound when the tone is clear', () => {
    for (const count of [16, 32]) {
      const estimates = repeatedEstimates(SEED, 200, count, CLEAR)
      const summary = summarize(estimates, count)
      expect(summary.falsePeaks).toBe(0)
      const ratio = summary.rmse / frequencyBoundStd(count, CLEAR)
      expect(ratio).toBeGreaterThan(0.85)
      expect(ratio).toBeLessThan(1.2)
    }
  })

  it('shrinks its spread by about √8 when the record doubles', () => {
    const short = summarize(repeatedEstimates(SEED, 200, 16, CLEAR), 16)
    const long = summarize(repeatedEstimates(SEED, 200, 32, CLEAR), 32)
    expect(short.rmse / long.rmse).toBeGreaterThan(2.4)
    expect(short.rmse / long.rmse).toBeLessThan(3.3)
    expect(
      frequencyBoundStd(16, CLEAR) / frequencyBoundStd(32, CLEAR),
    ).toBeCloseTo(Math.sqrt((32 * (32 * 32 - 1)) / (16 * (16 * 16 - 1))), 12)
  })

  it('leaves the bound far behind when ripples win: false peaks', () => {
    const estimates = repeatedEstimates(SEED, 200, 16, BURIED)
    const summary = summarize(estimates, 16)
    expect(summary.falsePeaks).toBeGreaterThan(20)
    expect(summary.rmse / frequencyBoundStd(16, BURIED)).toBeGreaterThan(4)
    // Without them the rest is again of the size of the bound.
    expect(summary.rmseNear / frequencyBoundStd(16, BURIED)).toBeLessThan(2)
  })

  it('opens the repetitions with the record of the figure', () => {
    expect(repeatedEstimates(SEED, 3, 16, CLEAR)[0]).toBe(
      mlFrequency(recordOf(SEED, 16, CLEAR)).frequency,
    )
  })
})

describe('summarize', () => {
  it('counts as false every estimate further than 1/N from the tone', () => {
    const f = TONE.frequency
    const summary = summarize([f, f + 0.05, f - 0.07, f + 0.2], 16)
    expect(summary.falsePeaks).toBe(2)
    expect(summary.rmseNear).toBeCloseTo(Math.sqrt(0.05 ** 2 / 2), 12)
  })
})
