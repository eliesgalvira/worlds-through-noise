/**
 * The one-knob noise canceller with two microphones:
 *   x(n) = s(n) + w(n)      microphone 1: music plus jackhammer,
 *   y(n) = α s(n) + w(n)    microphone 2: jackhammer plus a leak α of music,
 *   z(n) = x(n) − h y(n)    output, with a single gain h.
 * Music and jackhammer are zero-mean, unit-power and uncorrelated, so
 * z = A s + B w with A = 1 − hα and B = 1 − h, and P_z = A² + B².
 */
import { gaussian, makeRng } from '@/domain/math/kernel.ts'
import { dotProduct } from '@/domain/math/wiener.ts'

export type CancellerGains = {
  /** A: the amplitude the output keeps of the music. */
  readonly music: number
  /** B: the amplitude the output keeps of the jackhammer, sign included. */
  readonly hammer: number
  /** P_z = A² + B². */
  readonly power: number
}

/** What a gain h leaves of each source when microphone 2 leaks α. */
export function cancellerGains(gain: number, leak: number): CancellerGains {
  const music = 1 - gain * leak
  const hammer = 1 - gain
  return { music, hammer, power: music * music + hammer * hammer }
}

/** The gain of least output power, h_opt = (α + 1)/(α² + 1). */
export function leastPowerGain(leak: number): number {
  return (leak + 1) / (leak * leak + 1)
}

export type CancellerScene = {
  readonly music: ReadonlyArray<number>
  readonly hammer: ReadonlyArray<number>
}

function centred(values: ReadonlyArray<number>): Array<number> {
  const mean = values.reduce((total, value) => total + value, 0) / values.length
  return values.map((value) => value - mean)
}

function unitPower(values: ReadonlyArray<number>): Array<number> {
  const power = dotProduct(values, values) / values.length
  const scale = 1 / Math.sqrt(Math.max(power, 1e-12))
  return values.map((value) => value * scale)
}

/**
 * One recording of music and jackhammer as the problem states them. Over
 * these samples both have exactly zero mean and unit power, and the
 * jackhammer is made exactly orthogonal to the music, so every power
 * measured on the record obeys the algebra to the last digit.
 */
export function makeCancellerScene(
  seed: number,
  samples: number,
): CancellerScene {
  const rng = makeRng(seed)
  const music: Array<number> = []
  const hammer: Array<number> = []
  for (let n = 0; n < samples; n += 1) {
    music.push(
      0.9 * Math.sin(2 * Math.PI * 0.021 * n) +
        0.45 * Math.sin(2 * Math.PI * 0.053 * n + 1.2) +
        0.12 * gaussian(rng),
    )
    // Jackhammer: hard periodic bursts.
    const phase = (n % 46) / 46
    const burst = phase < 0.3 ? Math.sign(Math.sin(2 * Math.PI * 0.23 * n)) : 0
    hammer.push(1.15 * burst + 0.1 * gaussian(rng))
  }
  const s = unitPower(centred(music))
  const raw = centred(hammer)
  const leak = dotProduct(raw, s) / dotProduct(s, s)
  const w = unitPower(raw.map((value, n) => value - leak * (s[n] ?? 0)))
  return { music: s, hammer: w }
}

export type CancellerOutput = CancellerGains & {
  /** z(n) = x(n) − h y(n) on the recording. */
  readonly z: Array<number>
}

/**
 * Runs the canceller on a recording and measures the result: the power of
 * z(n), and its correlation with each unit-power source, E{zs} and E{zw},
 * which are the gains A and B.
 */
export function cancellerOutput(
  scene: CancellerScene,
  gain: number,
  leak: number,
): CancellerOutput {
  const samples = scene.music.length
  const z = scene.music.map((s, n) => {
    const w = scene.hammer[n] ?? 0
    return s + w - gain * (leak * s + w)
  })
  return {
    z,
    power: dotProduct(z, z) / samples,
    music: dotProduct(z, scene.music) / samples,
    hammer: dotProduct(z, scene.hammer) / samples,
  }
}
