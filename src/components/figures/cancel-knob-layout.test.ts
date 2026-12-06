import { describe, expect, it } from 'vitest'
import {
  GAIN_MAX,
  GAIN_NARROW,
  GAIN_WIDE,
  POWER_MAX,
  bandNames,
  gainAt,
  gainX,
  hammerPower,
  knobBox,
  knobLine,
  powerY,
} from '@/components/figures/cancel-knob-layout.ts'
import {
  LARGEST_UNIT,
  hits,
  padded,
} from '@/components/figures/label-layout.ts'
import { cancellerGains, leastPowerGain } from '@/domain/math/canceller.ts'

/** Each layout at the scales it is drawn at, the largest one included. */
const DRAWN = [
  ['wide', GAIN_WIDE, 0.82],
  ['wide, in a window 768 px wide', GAIN_WIDE, 1.07],
  ['narrow', GAIN_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', GAIN_NARROW, 1.06],
] as const

const LEAKS = Array.from({ length: 101 }, (_, index) => index / 100)
const GAINS = Array.from({ length: 401 }, (_, index) => index / 200)
/** The leaks of the two steps where the learner turns the knob. */
const TURNED = [0, 0.5]

const totalPower = (gain: number, leak: number) =>
  cancellerGains(gain, leak).power

describe.each([
  ['wide', GAIN_WIDE],
  ['narrow', GAIN_NARROW],
])('the %s panel of the gain', (_name, layout) => {
  it('reads a gain back from a point', () => {
    for (const gain of [0, 0.37, 1, 1.2, GAIN_MAX]) {
      expect(gainAt(layout, gainX(layout, gain))).toBeCloseTo(gain, 12)
    }
    expect(gainX(layout, 0)).toBe(layout.left)
    expect(gainX(layout, GAIN_MAX)).toBe(layout.right)
  })

  it('draws every power on one scale, and holds the loudest output', () => {
    expect(powerY(layout, 0)).toBe(layout.bottom)
    expect(powerY(layout, POWER_MAX)).toBe(layout.top)
    expect(powerY(layout, 1) - powerY(layout, 2)).toBeCloseTo(
      powerY(layout, 0) - powerY(layout, 1),
      9,
    )
    for (const leak of LEAKS) {
      for (const gain of GAINS) {
        expect(totalPower(gain, leak)).toBeLessThanOrEqual(POWER_MAX)
      }
    }
  })

  it('keeps the two rows of names over the panel', () => {
    expect(layout.rowB).toBeGreaterThan(layout.rowA + 14)
    expect(layout.top).toBeGreaterThan(layout.rowB + 8)
  })
})

describe('the jackhammer band', () => {
  it('is the same at every leak, so its name never has to move', () => {
    for (const leak of LEAKS) {
      for (const gain of [0, 0.07, 0.5, 1, 1.7]) {
        expect(cancellerGains(gain, leak).hammer ** 2).toBeCloseTo(
          hammerPower(gain),
          12,
        )
      }
    }
  })
})

describe.each(DRAWN)(
  'the names of the two bands in the %s panel',
  (_name, layout, unit) => {
    const names = bandNames(layout, unit)
    /** Gains across a name, a pixel beyond each end. */
    const across = (box: { readonly left: number; readonly right: number }) =>
      Array.from({ length: 41 }, (_, index) =>
        gainAt(
          layout,
          box.left - unit + ((box.right - box.left + 2 * unit) * index) / 40,
        ),
      ).filter((gain) => gain >= 0 && gain <= GAIN_MAX)

    it('stand inside the panel, right of the upright axis', () => {
      for (const { box } of [names.hammer, names.music]) {
        expect(box.left).toBeGreaterThan(layout.left + 4 * unit)
        expect(box.right).toBeLessThan(layout.right)
        expect(box.top).toBeGreaterThan(layout.top)
        expect(box.bottom).toBeLessThan(layout.bottom - unit)
      }
      expect(names.music.box.bottom).toBeLessThan(names.hammer.box.top)
    })

    it('name the jackhammer band under the curve that tops it', () => {
      for (const gain of across(names.hammer.box)) {
        // The curve is a line 1.2 wide: its lower edge stays over the name.
        expect(powerY(layout, hammerPower(gain)) + 0.6 + unit).toBeLessThan(
          names.hammer.box.top,
        )
      }
    })

    it('name the music band between its two curves, at every leak', () => {
      for (const gain of across(names.music.box)) {
        expect(names.music.box.bottom + unit).toBeLessThan(
          powerY(layout, hammerPower(gain)) - 0.6,
        )
        for (const leak of LEAKS) {
          // The curve of the output power is a line 2 wide.
          expect(
            powerY(layout, totalPower(gain, leak)) + 1 + unit,
          ).toBeLessThan(names.music.box.top)
        }
      }
    })

    it('leave the numbers of the upright axis clear of the knob at gain 0', () => {
      const knob = knobBox(layout.left, layout.top, unit)
      expect(layout.left - layout.numbers).toBeLessThanOrEqual(knob.left)
      expect(layout.left - layout.numbers - unit * 6).toBeGreaterThanOrEqual(2)
    })

    it('are out of reach of the knob wherever the learner turns it', () => {
      for (const leak of TURNED) {
        for (const gain of GAINS) {
          const knob = padded(
            knobBox(
              gainX(layout, gain),
              powerY(layout, totalPower(gain, leak)),
              unit,
            ),
            unit,
          )
          expect(hits(knob, names.hammer.box)).toBe(false)
          expect(hits(knob, names.music.box)).toBe(false)
        }
      }
    })

    it('are out of reach of the knob where the least-power rule puts it', () => {
      for (const leak of LEAKS) {
        const gain = leastPowerGain(leak)
        const knob = padded(
          knobBox(
            gainX(layout, gain),
            powerY(layout, totalPower(gain, leak)),
            unit,
          ),
          unit,
        )
        expect(hits(knob, names.hammer.box)).toBe(false)
        expect(hits(knob, names.music.box)).toBe(false)
      }
    })

    it('are left out by the line of the knob, which is whole elsewhere', () => {
      const both = [names.hammer, names.music]
      let cut = 0
      for (const leak of TURNED) {
        for (const gain of GAINS) {
          const knob = {
            x: gainX(layout, gain),
            y: powerY(layout, totalPower(gain, leak)),
          }
          const stretches = knobLine(layout, unit, knob, both)
          const over = both.filter(
            ({ box }) => knob.x >= box.left && knob.x <= box.right,
          )
          for (const { box } of over) {
            for (const [from, to] of stretches) {
              expect(to <= box.top || from >= box.bottom).toBe(true)
            }
          }
          const near = both.some(
            ({ box }) =>
              knob.x >= box.left - 3 * unit && knob.x <= box.right + 3 * unit,
          )
          if (near) {
            cut += 1
            expect(stretches.length).toBeGreaterThan(1)
          } else {
            expect(stretches).toEqual([[knob.y, layout.bottom]])
          }
          // The stretches run down from the knob to the axis, in order.
          expect(stretches[0]?.[0]).toBe(knob.y)
          expect(stretches.at(-1)?.[1]).toBe(layout.bottom)
          stretches.forEach(([from, to], index) => {
            expect(to).toBeGreaterThan(from)
            expect(from).toBeGreaterThanOrEqual(stretches[index - 1]?.[1] ?? 0)
          })
        }
      }
      // The knob does pass over the names: the cut is not an idle promise.
      expect(cut).toBeGreaterThan(10)
    })
  },
)
