import { describe, expect, it } from 'vitest'
import {
  cancellerGains,
  cancellerOutput,
  leastPowerGain,
  makeCancellerScene,
} from '@/domain/math/canceller.ts'
import { dotProduct } from '@/domain/math/wiener.ts'

const LEAKS = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]

describe('the one-knob canceller', () => {
  it('removes all of the jackhammer at h = 1, whatever the leak', () => {
    for (const leak of LEAKS) {
      const { music, hammer, power } = cancellerGains(1, leak)
      expect(hammer).toBe(0)
      expect(music).toBeCloseTo(1 - leak, 12)
      expect(power).toBeCloseTo((1 - leak) ** 2, 12)
    }
  })

  it('finds the least power at (α + 1)/(α² + 1)', () => {
    for (const leak of LEAKS) {
      const best = leastPowerGain(leak)
      const floor = cancellerGains(best, leak).power
      for (const step of [-0.2, -0.01, 0.01, 0.2]) {
        expect(cancellerGains(best + step, leak).power).toBeGreaterThan(floor)
      }
    }
  })

  it('separates the two gains once the reference leaks', () => {
    // Half of the music leaks: the quietest output is not the cleanest one.
    expect(leastPowerGain(0.5)).toBeCloseTo(6 / 5, 12)
    const clean = cancellerGains(1, 0.5)
    const quiet = cancellerGains(6 / 5, 0.5)
    expect(clean.power).toBeCloseTo(1 / 4, 12)
    expect(quiet.power).toBeCloseTo(1 / 5, 12)
    expect(quiet.music).toBeCloseTo(2 / 5, 12)
    expect(quiet.hammer).toBeCloseTo(-1 / 5, 12)
    expect(quiet.power).toBeLessThan(clean.power)
  })

  it('leaves an output SNR of 1/α² at the least-power gain', () => {
    for (const leak of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      const { music, hammer } = cancellerGains(leastPowerGain(leak), leak)
      expect((music * music) / (hammer * hammer)).toBeCloseTo(
        1 / (leak * leak),
        9,
      )
    }
  })

  it('agrees on both gains only at the two ends of the leak', () => {
    expect(leastPowerGain(0)).toBe(1)
    expect(leastPowerGain(1)).toBe(1)
    // With α = 1 both microphones hear the same: the quietest output is silence.
    expect(cancellerGains(1, 1).power).toBe(0)
    for (const leak of [0.1, 0.5, 0.9]) {
      expect(leastPowerGain(leak)).toBeGreaterThan(1)
    }
  })
})

describe('the recording behind the canceller figure', () => {
  const samples = 300
  const scene = makeCancellerScene(9, samples)

  it('holds unit-power, zero-mean, orthogonal music and jackhammer', () => {
    const mean = (values: ReadonlyArray<number>) =>
      values.reduce((total, value) => total + value, 0) / values.length
    expect(scene.music).toHaveLength(samples)
    expect(scene.hammer).toHaveLength(samples)
    expect(mean(scene.music)).toBeCloseTo(0, 12)
    expect(dotProduct(scene.music, scene.music) / samples).toBeCloseTo(1, 12)
    expect(dotProduct(scene.hammer, scene.hammer) / samples).toBeCloseTo(1, 12)
    expect(dotProduct(scene.music, scene.hammer) / samples).toBeCloseTo(0, 12)
  })

  it('is the same recording every time', () => {
    expect(makeCancellerScene(9, samples)).toEqual(scene)
  })

  it('measures on z(n) exactly what the algebra predicts', () => {
    for (const leak of LEAKS) {
      for (const gain of [0, 0.37, 1, leastPowerGain(leak), 2]) {
        const measured = cancellerOutput(scene, gain, leak)
        const theory = cancellerGains(gain, leak)
        expect(measured.power).toBeCloseTo(theory.power, 10)
        expect(measured.music).toBeCloseTo(theory.music, 10)
        expect(measured.hammer).toBeCloseTo(theory.hammer, 10)
      }
    }
  })

  it('compares both gains on the same samples', () => {
    const clean = cancellerOutput(scene, 1, 0.5)
    const quiet = cancellerOutput(scene, 6 / 5, 0.5)
    expect(clean.hammer).toBeCloseTo(0, 12)
    expect(clean.power).toBeCloseTo(0.25, 10)
    expect(quiet.power).toBeCloseTo(0.2, 10)
    expect(quiet.hammer).toBeCloseTo(-0.2, 10)
    // At h = 1 the output is the music at half amplitude, sample by sample.
    clean.z.forEach((value, n) => {
      expect(value).toBeCloseTo(0.5 * (scene.music[n] ?? Number.NaN), 12)
    })
  })
})
