/**
 * Geometry of the gain panel of the canceller, kept apart from its drawing
 * so its promises can be tested: the curve and its two bands share one scale
 * of power, each band is named inside itself at every leak, out of reach of
 * the knob that rides on the curve, and the line of the knob leaves out the
 * name it would cross.
 */
import {
  ascent,
  clearStretches,
  descent,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box, Spot } from '@/components/figures/label-layout.ts'
import { cancellerGains } from '@/domain/math/canceller.ts'

export type GainLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
  /** Baselines of the two rows of names above the panel. */
  readonly rowA: number
  readonly rowB: number
  /**
   * How far left of the upright axis its numbers end. With the knob at
   * gain 0 the output stands on that axis, beside one of them.
   */
  readonly numbers: number
}

export const GAIN_WIDE: GainLayout = {
  width: 300,
  height: 330,
  left: 30,
  right: 292,
  top: 48,
  bottom: 288,
  rowA: 16,
  rowB: 35,
  numbers: 9,
}

export const GAIN_NARROW: GainLayout = {
  width: 340,
  height: 250,
  left: 28,
  right: 332,
  top: 50,
  bottom: 204,
  rowA: 15,
  rowB: 35,
  numbers: 11,
}

/** The knob turns from no cancellation to twice microphone 2. */
export const GAIN_MAX = 2
/** The panel shows powers up to this. No gain in range exceeds 2. */
export const POWER_MAX = 2.1
/** Radius of the knob, in pixels of the screen. */
export const KNOB_RADIUS = 6
/** Width of the rim around it, in viewBox units. */
export const KNOB_RIM = 1.5
/**
 * Font of the names of the two bands, in pixels of the screen: the small
 * one, so that the upper name fits between the curve under it and the reach
 * of the knob over it on a phone 320 px wide.
 */
export const BAND_NAME_PX = 10
/** The gain at which the names of the two bands start. */
const BAND_NAME_AT = 0.07
/** Half the width of the curve that parts the two bands. */
const PARTING_HALF = 0.6

export function gainX(layout: GainLayout, gain: number): number {
  return layout.left + (gain / GAIN_MAX) * (layout.right - layout.left)
}

/** The gain under a point of the panel, not yet held to the range. */
export function gainAt(layout: GainLayout, x: number): number {
  return ((x - layout.left) / (layout.right - layout.left)) * GAIN_MAX
}

export function powerY(layout: GainLayout, power: number): number {
  return (
    layout.bottom -
    (Math.min(power, POWER_MAX) / POWER_MAX) * (layout.bottom - layout.top)
  )
}

/** The jackhammer power a gain leaves, the lower band. It needs no leak. */
export function hammerPower(gain: number): number {
  return cancellerGains(gain, 0).hammer ** 2
}

export type BandName = {
  readonly text: string
  readonly spot: Spot
  /** The room its letters take, from the top of a capital to its foot. */
  readonly box: Box
}

/**
 * The names of the two bands under the curve, each inside its band. The
 * jackhammer band does not depend on the leak, so neither name moves when
 * the leak does: the lower one stands in the middle of its band, and the
 * upper one just over the curve that parts the two, as far under the knob
 * as the band allows.
 */
export function bandNames(
  layout: GainLayout,
  unit: number,
): { readonly hammer: BandName; readonly music: BandName } {
  const text = widestLabelMetrics(BAND_NAME_PX, unit)
  const x = gainX(layout, BAND_NAME_AT)
  const named = (name: string, y: number): BandName => ({
    text: name,
    spot: { x, y, anchor: 'start' },
    box: {
      left: x,
      top: y - ascent(BAND_NAME_PX, unit),
      right: x + name.length * text.charWidth,
      bottom: y + descent(BAND_NAME_PX, unit),
    },
  })
  // The curve falls to the right, so it is highest at the left end of the
  // name: the foot of the upper name clears it there, a pixel beyond.
  const parting = powerY(
    layout,
    hammerPower(Math.max(gainAt(layout, x - unit), 0)),
  )
  return {
    hammer: named('B²', powerY(layout, 0.4 * hammerPower(BAND_NAME_AT))),
    music: named(
      'A²',
      parting - PARTING_HALF - 2.5 * unit - descent(BAND_NAME_PX, unit),
    ),
  }
}

/** The room the knob takes at a point of the curve, rim included. */
export function knobBox(x: number, y: number, unit: number): Box {
  const reach = KNOB_RADIUS * unit + KNOB_RIM / 2
  return {
    left: x - reach,
    top: y - reach,
    right: x + reach,
    bottom: y + reach,
  }
}

/**
 * The stretches of the line that drops from the knob to the axis, out of
 * the names it would cross: none of them is struck out wherever the knob
 * stands.
 */
export function knobLine(
  layout: GainLayout,
  unit: number,
  knob: { readonly x: number; readonly y: number },
  names: ReadonlyArray<BandName>,
): Array<readonly [number, number]> {
  const bands = names
    .filter(
      ({ box }) =>
        knob.x >= box.left - 3 * unit && knob.x <= box.right + 3 * unit,
    )
    .map(({ box }): readonly [number, number] => [
      box.top - unit,
      box.bottom + unit,
    ])
  return clearStretches(knob.y, layout.bottom, bands)
}
