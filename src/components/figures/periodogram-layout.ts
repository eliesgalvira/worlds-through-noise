/**
 * Geometry of the frequency figure, kept apart from its drawing so its
 * promises can be tested. The chain of turned-back samples is drawn in a
 * plane with one length per unit of amplitude in both directions, so its
 * straight length is what it reads, and the height of a candidate on the
 * sweep is the square of that length on a scale that no setting changes.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import { BAND } from '@/domain/math/tone-search.ts'

export const FREQUENCY_STEP = 0.001
/** The sweep shows squared lengths up to this. A higher one is held at the top. */
export const HEIGHT_MAX = 1.6
/** Amplitude from the centre of the chain plane to its nearest edge. */
export const CHAIN_REACH = 1.4

export type SweepLayout = {
  readonly width: number
  /** Height with the strip of repeated estimates, and without it. */
  readonly height: number
  readonly shortHeight: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the vertical axis. */
  readonly names: number
  readonly top: number
  readonly axis: number
  /** Centre line of the strip of repeated estimates. */
  readonly strip: number
}

export const SWEEP_WIDE: SweepLayout = {
  width: 400,
  height: 330,
  shortHeight: 282,
  left: 36,
  right: 392,
  names: 16,
  top: 40,
  axis: 232,
  strip: 296,
}

export const SWEEP_NARROW: SweepLayout = {
  width: 340,
  height: 326,
  shortHeight: 256,
  left: 32,
  right: 334,
  names: 15,
  top: 38,
  axis: 206,
  strip: 290,
}

export function frequencyX(layout: SweepLayout, frequency: number): number {
  return (
    layout.left +
    ((frequency - BAND.from) / (BAND.to - BAND.from)) *
      (layout.right - layout.left)
  )
}

/** The candidate under a point of the plot, on its grid and in the band. */
export function frequencyAt(layout: SweepLayout, x: number): number {
  const value =
    BAND.from +
    ((x - layout.left) / (layout.right - layout.left)) * (BAND.to - BAND.from)
  return clamp(
    Math.round(value / FREQUENCY_STEP) * FREQUENCY_STEP,
    BAND.from,
    BAND.to,
  )
}

/** Height of a squared length on the sweep. */
export function heightY(layout: SweepLayout, squaredLength: number): number {
  return (
    layout.axis -
    (clamp(squaredLength, 0, HEIGHT_MAX) / HEIGHT_MAX) *
      (layout.axis - layout.top)
  )
}

/** Up-and-down offset of an estimate in its strip, in steps: five rows. */
export function stripRow(index: number): number {
  return (index % 5) - 2
}

export type ChainLayout = {
  readonly width: number
  readonly height: number
  /** The origin of the plane, where the chain starts. */
  readonly cx: number
  readonly cy: number
  /** viewBox units from the origin to the edge `CHAIN_REACH` away. */
  readonly radius: number
  /** Baselines of the caption on top and of the length at the bottom. */
  readonly names: number
  readonly foot: number
}

export const CHAIN_WIDE: ChainLayout = {
  width: 300,
  height: 330,
  cx: 150,
  cy: 168,
  radius: 132,
  names: 16,
  foot: 320,
}

export const CHAIN_NARROW: ChainLayout = {
  width: 340,
  height: 262,
  cx: 170,
  cy: 132,
  radius: 104,
  names: 15,
  foot: 252,
}

/** A point of the complex plane in the chain plot: the same scale both ways. */
export function chainPoint(
  layout: ChainLayout,
  z: { readonly re: number; readonly im: number },
): { readonly x: number; readonly y: number } {
  const scale = layout.radius / CHAIN_REACH
  return { x: layout.cx + z.re * scale, y: layout.cy - z.im * scale }
}
