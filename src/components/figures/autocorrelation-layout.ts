/**
 * Geometry of the autocorrelation figure, kept apart from its drawing so
 * its promises can be tested: a sample of the shifted copy stands exactly
 * under the sample of the record it is multiplied with, the product bars
 * share one scale, and the lag axis treats both signs of the shift alike.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import { clearStretches } from '@/components/figures/label-layout.ts'
import type {
  Box,
  LabelMetrics,
  RowName,
} from '@/components/figures/label-layout.ts'

export type RecordLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** Baseline of the line that names the shift. */
  readonly header: number
  /** Zero lines of the three rows. */
  readonly record: number
  readonly copy: number
  readonly products: number
  /** Room a stem may take above or below its zero line. */
  readonly reach: number
  readonly productReach: number
}

export const RECORD_WIDE: RecordLayout = {
  width: 640,
  height: 214,
  left: 14,
  right: 626,
  header: 16,
  record: 62,
  copy: 122,
  products: 184,
  reach: 22,
  productReach: 20,
}

export const RECORD_NARROW: RecordLayout = {
  width: 340,
  height: 236,
  left: 10,
  right: 330,
  header: 15,
  record: 70,
  copy: 136,
  products: 204,
  reach: 20,
  productReach: 18,
}

/**
 * Where position p of the sample axis falls. The record occupies positions
 * 0 … samples − 1, and the copy can slide `maxLag` positions to either side.
 */
export function slotX(
  layout: RecordLayout,
  position: number,
  samples: number,
  maxLag: number,
): number {
  const slots = samples - 1 + 2 * maxLag
  return (
    layout.left + ((position + maxLag) / slots) * (layout.right - layout.left)
  )
}

/** Width of one sample position. */
export function slotWidth(
  layout: RecordLayout,
  samples: number,
  maxLag: number,
): number {
  return (layout.right - layout.left) / (samples - 1 + 2 * maxLag)
}

/**
 * The shift that puts the middle of the copy under a point of the plot,
 * within the shifts the figure allows.
 */
export function lagAt(
  layout: RecordLayout,
  x: number,
  samples: number,
  maxLag: number,
): number {
  const middle = slotX(layout, (samples - 1) / 2, samples, maxLag)
  return clamp(
    Math.round((x - middle) / slotWidth(layout, samples, maxLag)),
    -maxLag,
    maxLag,
  )
}

/**
 * The stretches of the guide that joins a pair, at `x`, from under the
 * record down to the products. It leaves out every name of a row it would
 * cross, so it strikes none of them out, and it runs whole where it meets
 * none.
 */
export function guideStretches(
  layout: RecordLayout,
  x: number,
  names: ReadonlyArray<Box>,
  unit: number,
): Array<readonly [number, number]> {
  return clearStretches(
    layout.record + 4,
    layout.products - 4,
    names
      .filter((box) => x >= box.left - 3 * unit && x <= box.right + 3 * unit)
      .map((box): readonly [number, number] => [
        box.top - unit,
        box.bottom + unit,
      ]),
  )
}

export type LagLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** The zero line, and the room for a stem on either side of it. */
  readonly zero: number
  readonly reach: number
  /** Baseline of the lag numbers. */
  readonly ticks: number
}

export const LAG_WIDE: LagLayout = {
  width: 640,
  height: 176,
  left: 40,
  right: 628,
  zero: 82,
  reach: 60,
  ticks: 160,
}

export const LAG_NARROW: LagLayout = {
  width: 340,
  height: 190,
  left: 30,
  right: 332,
  zero: 86,
  reach: 60,
  ticks: 168,
}

/** Baseline of the title of the lag axis, under its numbers. */
export function lagAxisTitleY(layout: LagLayout, unit: number): number {
  return layout.ticks + 12 * unit
}

/** Where a shift falls on the lag axis: zero in the middle. */
export function lagX(layout: LagLayout, lag: number, maxLag: number): number {
  const half = (layout.right - layout.left) / 2
  return layout.left + half + (lag / (maxLag + 0.6)) * half
}

export type SpectrumLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /**
   * Baselines of the rows over the frame, where no curve runs: the heading,
   * what is said of a curve that leaves the frame, on the row of the
   * heading where the plot is wide enough for both, and the name of the
   * dashed lines of a tone.
   */
  readonly heading: number
  readonly clip: number
  readonly tone: number
  readonly top: number
  readonly bottom: number
}

export const SPECTRUM_WIDE: SpectrumLayout = {
  width: 640,
  height: 211,
  left: 40,
  right: 628,
  heading: 15,
  clip: 15,
  tone: 32,
  top: 40,
  bottom: 172,
}

export const SPECTRUM_NARROW: SpectrumLayout = {
  width: 340,
  height: 242,
  left: 30,
  right: 324,
  heading: 15,
  clip: 33,
  tone: 50,
  top: 60,
  bottom: 194,
}

/** Radius of the probe, in pixels of the screen. */
export const PROBE_RADIUS = 6
/** Width of the rim around it, in viewBox units. */
export const PROBE_RIM = 1.5
/**
 * How far under the frequency axis its numbers start, before the room
 * their own size takes. Where a sum is zero the probe rests on the axis, so
 * the numbers go lower than under an axis no handle reaches.
 */
const SPECTRUM_NUMBERS = 12

/** Baseline of the numbers of the frequency axis. */
export function spectrumNumbersY(layout: SpectrumLayout, unit: number): number {
  return layout.bottom + SPECTRUM_NUMBERS + 9 * unit
}

/**
 * The heading of the spectrum and what is said of a curve that runs off its
 * top, each in the first wording that fits. Where both share a row they are
 * chosen together, the heading from the left and the note at the right end.
 */
export function spectrumRows(
  layout: SpectrumLayout,
  headings: ReadonlyArray<string>,
  notes: ReadonlyArray<string>,
  text: LabelMetrics,
  small: LabelMetrics,
): { readonly heading: RowName; readonly note: RowName | null } {
  const from = layout.left + 6
  const to = layout.width - 4
  const gap = 2 * small.charWidth
  const shared = layout.clip === layout.heading
  const noteWordings = notes.length > 0 ? notes : ['']
  const pairs = headings.flatMap((heading) =>
    noteWordings.map((note) => ({ heading, note })),
  )
  const fits = (pair: { heading: string; note: string }) => {
    const headingWidth = (pair.heading.length + 1) * text.charWidth
    const noteWidth = pair.note.length * small.charWidth
    return shared
      ? headingWidth + (pair.note === '' ? 0 : gap + noteWidth) <= to - from
      : headingWidth <= to - from && noteWidth <= to - from
  }
  const chosen = pairs.find(fits) ?? pairs.at(-1) ?? { heading: '', note: '' }
  return {
    heading: {
      text: chosen.heading,
      spot: { x: from, y: layout.heading, anchor: 'start' },
    },
    note:
      chosen.note === ''
        ? null
        : {
            text: chosen.note,
            spot: { x: to, y: layout.clip, anchor: 'end' },
          },
  }
}

/** Baseline of the title of the frequency axis, under its numbers. */
export function spectrumAxisTitleY(
  layout: SpectrumLayout,
  unit: number,
): number {
  return layout.bottom + SPECTRUM_NUMBERS + 2 + 21 * unit
}

/** Where a frequency falls: −1/2 at the left edge, 1/2 at the right. */
export function frequencyX(layout: SpectrumLayout, frequency: number): number {
  return layout.left + (frequency + 0.5) * (layout.right - layout.left)
}

/** The frequency under a point of the plot, on the grid of the probe. */
export function frequencyAt(
  layout: SpectrumLayout,
  x: number,
  step: number,
): number {
  const frequency = (x - layout.left) / (layout.right - layout.left) - 0.5
  return clamp(Math.round(frequency / step) * step, -0.5, 0.5)
}

/**
 * Height of a spectrum value between `floor` (at the bottom of the frame)
 * and `ceiling` (at its top). Values beyond are clamped to the frame.
 */
export function spectrumY(
  layout: SpectrumLayout,
  value: number,
  floor: number,
  ceiling: number,
): number {
  const share = (clamp(value, floor, ceiling) - floor) / (ceiling - floor)
  return layout.bottom - share * (layout.bottom - layout.top)
}
