/**
 * One hands-free call. The loudspeaker plays the far-end voice x(n), the
 * room returns it as an echo cᵀ(n)x(n), and the microphone adds the
 * near-end voice v(n):
 *   d(n) = cᵀ(n)x(n) + v(n),  e(n) = d(n) − hᵀ(n)x(n).
 * Everything is indexed by the sample it belongs to: h(n) is the filter
 * that produced e(n), before sample n updated it, and c(n) is the room at
 * that same sample. So at every n, the first one included,
 *   e(n) − v(n) = (c(n) − h(n))ᵀx(n),
 * the echo the filter left. Only a simulation can split e(n) this way.
 */
import { powerToDb, runAdaptiveFilter } from '@/domain/math/adaptive.ts'
import type { AdaptiveAlgorithm } from '@/domain/math/adaptive.ts'
import { ar1, makeRng } from '@/domain/math/kernel.ts'

/** AR(1) pole that gives the loudspeaker signal a speech-like correlation. */
export const FAR_END_POLE = 0.8

const ROOM_BEFORE = [0.9, -0.55, 0.35, 0.2, -0.15, 0.08]
const ROOM_AFTER_SHAPE = [0.2, 0.75, -0.5, 0.35, 0.15, -0.1]

export const ECHO_TAPS = ROOM_BEFORE.length

/** hᵀRh for a unit-power AR(1) input: the power the taps h give the echo. */
function echoPowerOf(taps: ReadonlyArray<number>): number {
  return taps.reduce(
    (total, hi, i) =>
      total +
      taps.reduce(
        (row, hj, j) => row + hi * hj * FAR_END_POLE ** Math.abs(i - j),
        0,
      ),
    0,
  )
}

/** Average echo power cᵀR_x c, the same in both rooms. */
export const ECHO_POWER = echoPowerOf(ROOM_BEFORE)

/** The second room, scaled so that its echo is just as loud as the first. */
const ROOM_AFTER = ROOM_AFTER_SHAPE.map(
  (c) => c * Math.sqrt(ECHO_POWER / echoPowerOf(ROOM_AFTER_SHAPE)),
)

/** Memory of the running powers behind the ERLE curve, in samples. */
export const ERLE_MEMORY = 60

/** What happens halfway through the call. */
export type CallEvent = 'none' | 'room' | 'voice'

/** How much louder the near-end speaker gets in the `voice` event. */
export const VOICE_RISE_DB = 10

export type CallConfig = {
  readonly algorithm: AdaptiveAlgorithm
  /** 10 log₁₀ of echo power over near-end voice power, before any event. */
  readonly echoToVoiceDb: number
  readonly event: CallEvent
  readonly steps: number
  readonly seed: number
}

export type Call = {
  /** The sample where the event happens: N/2. */
  readonly eventAt: number
  /** v(n), what the far end should hear. */
  readonly voice: Array<number>
  /** cᵀ(n)x(n). */
  readonly echo: Array<number>
  /** d(n). */
  readonly microphone: Array<number>
  /** e(n), what is sent to the far end. */
  readonly output: ReadonlyArray<number>
  /** e(n) − v(n) = (c(n) − h(n))ᵀx(n): the echo left in the output. */
  readonly leftover: Array<number>
  /** h(n): the taps that produced e(n). */
  readonly taps: ReadonlyArray<ReadonlyArray<number>>
  /** c(n): the room at sample n. */
  readonly room: ReadonlyArray<ReadonlyArray<number>>
  /** Running echo power over running leftover power, in dB. */
  readonly erleDb: Array<number>
  readonly divergedAt: number | null
}

/**
 * A signal of average power 1 whose level rises and falls like syllables:
 * an AR(1) process times √(1 + depth·sin), which has mean square 1 over a
 * period.
 */
function speechLike(
  rng: () => number,
  count: number,
  pole: number,
  period: number,
  depth: number,
): Array<number> {
  const phase = 2 * Math.PI * rng()
  return ar1(rng, count, pole).map(
    (x, n) =>
      x * Math.sqrt(1 + depth * Math.sin((2 * Math.PI * n) / period + phase)),
  )
}

/**
 * Runs the call. The same seed gives the same far-end voice and the same
 * near-end voice whatever the event, so two calls that differ only in their
 * event are identical up to the sample where it happens.
 */
export function runCall(config: CallConfig): Call {
  const { algorithm, echoToVoiceDb, event, steps, seed } = config
  const rng = makeRng(seed)
  const eventAt = Math.floor(steps / 2)
  const roomAt = (n: number): ReadonlyArray<number> =>
    event === 'room' && n >= eventAt ? ROOM_AFTER : ROOM_BEFORE
  const voiceGain = Math.sqrt(ECHO_POWER / 10 ** (echoToVoiceDb / 10))
  const rise = 10 ** (VOICE_RISE_DB / 20)

  const farEnd = speechLike(rng, steps + ECHO_TAPS - 1, FAR_END_POLE, 250, 0.8)
  const voice = speechLike(rng, steps, 0.9, 400, 0.9).map(
    (v, n) => voiceGain * (event === 'voice' && n >= eventAt ? rise : 1) * v,
  )
  // x(n) = [x(n), …, x(n − Q + 1)], full from n = 0 thanks to the lead.
  const inputAt = (n: number, i: number) => farEnd[n + ECHO_TAPS - 1 - i] ?? 0
  const room = voice.map((_, n) => roomAt(n))
  const echo = room.map((c, n) =>
    c.reduce((total, ci, i) => total + ci * inputAt(n, i), 0),
  )
  const microphone = voice.map((v, n) => v + (echo[n] ?? 0))
  const run = runAdaptiveFilter(algorithm, farEnd, microphone, ECHO_TAPS)
  const leftover = run.error.map((e, n) => e - (voice[n] ?? 0))

  const keep = 1 - 1 / ERLE_MEMORY
  let echoPower = 0
  let leftoverPower = 0
  const erleDb = leftover.map((r, n) => {
    echoPower = keep * echoPower + (echo[n] ?? 0) ** 2
    leftoverPower = keep * leftoverPower + r * r
    return powerToDb(echoPower) - powerToDb(leftoverPower)
  })
  return {
    eventAt,
    voice,
    echo,
    microphone,
    output: run.error,
    leftover,
    taps: run.weights,
    room,
    erleDb,
    divergedAt: run.divergedAt,
  }
}

/** Mean of the squares of a stretch of a signal, `from` included, `to` not. */
export function stretchPower(
  signal: ReadonlyArray<number>,
  from: number,
  to: number,
): number {
  const piece = signal.slice(Math.max(from, 0), to)
  return piece.length === 0
    ? Number.NaN
    : piece.reduce((total, value) => total + value * value, 0) / piece.length
}

/** ‖h(n) − c(n)‖: how far the taps in use at sample n are from the room. */
export function tapMismatch(call: Call, n: number): number {
  const h = call.taps[n] ?? []
  const c = call.room[n] ?? []
  return Math.sqrt(
    c.reduce((total, ci, i) => total + ((h[i] ?? 0) - ci) ** 2, 0),
  )
}

/**
 * Echo power over leftover power on the window of `width` samples ending at
 * n, in dB: how much echo the filter was removing around that instant.
 */
export function erleAround(call: Call, n: number, width: number): number {
  const from = Math.max(0, n + 1 - width)
  return (
    powerToDb(stretchPower(call.echo, from, n + 1)) -
    powerToDb(stretchPower(call.leftover, from, n + 1))
  )
}
