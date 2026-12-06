import { describe, expect, it } from 'vitest'
import { powerToDb } from '@/domain/math/adaptive.ts'
import {
  ECHO_POWER,
  ECHO_TAPS,
  VOICE_RISE_DB,
  erleAround,
  runCall,
  stretchPower,
  tapMismatch,
} from '@/domain/math/echo.ts'
import type { CallEvent } from '@/domain/math/echo.ts'

const STEPS = 2400
const call = (event: CallEvent, echoToVoiceDb = 15) =>
  runCall({
    algorithm: { kind: 'nlms', mu: 0.2, epsilon: 0.05 },
    echoToVoiceDb,
    event,
    steps: STEPS,
    seed: 1,
  })
const dB = (signal: ReadonlyArray<number>, from: number, to: number) =>
  powerToDb(stretchPower(signal, from, to))

describe('the call, sample by sample', () => {
  const quiet = call('none')

  it('obeys e(n) − v(n) = (c(n) − h(n))ᵀx(n) at every sample, the first included', () => {
    // The echo is cᵀx, so the echo the taps predict is echo − leftover.
    for (const run of [quiet, call('room'), call('voice')]) {
      for (const n of [0, 1, 5, 600, 1199, 1200, 1201, 2399]) {
        expect(run.output[n]).toBeCloseTo(
          (run.microphone[n] ?? 0) -
            ((run.echo[n] ?? 0) - (run.leftover[n] ?? 0)),
          12,
        )
        expect(run.leftover[n]).toBeCloseTo(
          (run.output[n] ?? 0) - (run.voice[n] ?? 0),
          12,
        )
        expect(run.microphone[n]).toBeCloseTo(
          (run.echo[n] ?? 0) + (run.voice[n] ?? 0),
          12,
        )
      }
    }
  })

  it('starts from silent taps: the first output is the whole microphone', () => {
    expect(quiet.taps[0]).toEqual(Array.from({ length: ECHO_TAPS }, () => 0))
    expect(quiet.output[0]).toBe(quiet.microphone[0])
    expect(quiet.leftover[0]).toBeCloseTo(quiet.echo[0] ?? 0, 12)
  })

  it('holds one set of taps and one room per sample', () => {
    expect(quiet.taps).toHaveLength(STEPS)
    expect(quiet.room).toHaveLength(STEPS)
    expect(quiet.eventAt).toBe(1200)
  })

  it('sets echo and voice to the requested ratio', () => {
    expect(dB(quiet.echo, 0, STEPS)).toBeCloseTo(powerToDb(ECHO_POWER), 0)
    expect(
      dB(quiet.echo, 0, STEPS) - dB(quiet.voice, 0, STEPS),
    ).toBeGreaterThan(13.5)
    expect(dB(quiet.echo, 0, STEPS) - dB(quiet.voice, 0, STEPS)).toBeLessThan(
      16.5,
    )
  })

  it('learns the room: the taps close in and the output becomes the voice', () => {
    expect(tapMismatch(quiet, 0)).toBeGreaterThan(1)
    expect(tapMismatch(quiet, 1100)).toBeLessThan(0.15)
    expect(erleAround(quiet, 1100, 200)).toBeGreaterThan(15)
    expect(dB(quiet.leftover, 900, 1200)).toBeLessThan(
      dB(quiet.voice, 900, 1200) - 3,
    )
  })
})

describe('calls that differ only in their event', () => {
  const quiet = call('none')
  const room = call('room')
  const voice = call('voice')

  it('are identical up to the sample where it happens', () => {
    for (const other of [room, voice]) {
      expect(other.output.slice(0, 1200)).toEqual(quiet.output.slice(0, 1200))
      expect(other.taps[1200]).toEqual(quiet.taps[1200])
      expect(other.voice.slice(0, 1200)).toEqual(quiet.voice.slice(0, 1200))
    }
  })

  it('change the room at once and the taps only through their updates', () => {
    expect(room.room[1199]).toEqual(quiet.room[1199])
    expect(room.room[1200]).not.toEqual(quiet.room[1200])
    // The taps in use at the event are still those of the old room.
    expect(tapMismatch(room, 1199)).toBeLessThan(0.15)
    expect(tapMismatch(room, 1200)).toBeGreaterThan(1)
    expect(erleAround(room, 1260, 60)).toBeLessThan(6)
    expect(erleAround(room, 2300, 200)).toBeGreaterThan(15)
    expect(tapMismatch(room, 2300)).toBeLessThan(0.5)
  })

  it('keep the echo as loud in the second room as in the first', () => {
    expect(dB(room.echo, 1200, STEPS)).toBeCloseTo(
      dB(quiet.echo, 1200, STEPS),
      0,
    )
  })

  it('raise the voice by 10 dB from the event on, and nothing before', () => {
    expect(
      dB(voice.voice, 1200, STEPS) - dB(quiet.voice, 1200, STEPS),
    ).toBeCloseTo(VOICE_RISE_DB, 9)
    expect(voice.room).toEqual(quiet.room)
  })

  it('leave about 10 dB more echo once the voice is 10 dB louder', () => {
    const rise =
      dB(voice.leftover, 1900, STEPS) - dB(quiet.leftover, 1900, STEPS)
    expect(rise).toBeGreaterThan(8)
    expect(rise).toBeLessThan(12)
    // The room did not move: only the taps shake more around it.
    expect(tapMismatch(voice, 2300)).toBeGreaterThan(
      2 * tapMismatch(quiet, 2300),
    )
  })
})

describe('erleAround', () => {
  it('compares echo and leftover on the window that ends at the sample', () => {
    const run = call('none')
    expect(erleAround(run, 1100, 200)).toBeCloseTo(
      dB(run.echo, 901, 1101) - dB(run.leftover, 901, 1101),
      12,
    )
  })
})
