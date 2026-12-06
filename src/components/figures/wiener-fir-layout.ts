/**
 * Geometry of the figure of the two small Wiener filters, kept apart from
 * its drawing so its promises can be tested: a strip of the record on top,
 * and under it two panels, one of stems and one of errors. The two parts of
 * the error of an equalizer are stacked on one scale, so the bar is as tall
 * as their sum.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

export type Panel = {
  readonly left: number
  readonly right: number
  /** Baseline of the name of the panel. */
  readonly name: number
  readonly top: number
  readonly bottom: number
}

export type FirLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the name of the strip, its centre line and its half height. */
  readonly stripName: number
  readonly strip: number
  readonly stripHalf: number
  /** The panel of stems and the panel of errors. */
  readonly stems: Panel
  readonly errors: Panel
}

export const FIR_WIDE: FirLayout = {
  width: 640,
  height: 372,
  left: 34,
  right: 626,
  stripName: 16,
  strip: 80,
  stripHalf: 50,
  stems: { left: 34, right: 300, name: 172, top: 188, bottom: 322 },
  errors: { left: 366, right: 626, name: 172, top: 188, bottom: 322 },
}

export const FIR_NARROW: FirLayout = {
  width: 340,
  height: 526,
  left: 32,
  right: 334,
  stripName: 15,
  strip: 72,
  stripHalf: 44,
  stems: { left: 32, right: 334, name: 148, top: 164, bottom: 284 },
  errors: { left: 32, right: 334, name: 336, top: 352, bottom: 478 },
}

/** x of sample `index` of the `count` the strip shows. */
export function stripX(
  layout: FirLayout,
  index: number,
  count: number,
): number {
  return layout.left + (index / (count - 1)) * (layout.right - layout.left)
}

/** Height of a value in the strip, on a scale that reaches `full` at its edge. */
export function stripY(layout: FirLayout, value: number, full: number): number {
  return layout.strip - (clamp(value, -full, full) / full) * layout.stripHalf
}

/** x of slot `index` of `slots` equal slots across a panel. */
export function slotX(panel: Panel, index: number, slots: number): number {
  const width = (panel.right - panel.left) / slots
  return panel.left + width * (index + 0.5)
}

/**
 * Height of a value in a panel whose bottom is `low` and whose top is
 * `high`. A value outside is held at the edge it passes.
 */
export function panelY(
  panel: Panel,
  value: number,
  low: number,
  high: number,
): number {
  return (
    panel.bottom -
    ((clamp(value, low, high) - low) / (high - low)) *
      (panel.bottom - panel.top)
  )
}

/** The slot of a panel under a point of the plot, from 0 to `slots` − 1. */
export function slotAt(panel: Panel, x: number, slots: number): number {
  const width = (panel.right - panel.left) / slots
  return clamp(Math.floor((x - panel.left) / width), 0, slots - 1)
}
