/**
 * Geometry of the library figure, kept apart from its drawing so its
 * promises can be tested: the books and the columns cut from them share one
 * value scale, so a book's dot in a column stands at the height of its
 * trace, and what leaves the frame is counted instead of rescaled.
 */
import { clamp } from '@/components/figures/figure-utils.ts'
import { overMark, rowWithNote } from '@/components/figures/label-layout.ts'
import type {
  LabelMetrics,
  RowName,
} from '@/components/figures/label-layout.ts'

/** The frame shows values from −VALUE_HALF to VALUE_HALF. */
export const VALUE_HALF = 4.6

export type LibraryLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /**
   * Baselines of the two rows over the frame, where no trace runs: what a
   * comparison draws and what the frame cuts off, then the page the
   * learner holds with what the book in ink reads there.
   */
  readonly keys: number
  readonly names: number
  readonly top: number
  readonly bottom: number
  /**
   * How far left of the upright axis its numbers end. The knob of the page
   * rests in the corner of the two axes at page 0, beside the lowest one.
   */
  readonly numbers: number
}

export const LIBRARY_WIDE: LibraryLayout = {
  width: 470,
  height: 318,
  left: 34,
  right: 462,
  keys: 15,
  names: 35,
  top: 42,
  bottom: 280,
  numbers: 6,
}

export const LIBRARY_NARROW: LibraryLayout = {
  width: 340,
  height: 282,
  left: 30,
  right: 334,
  keys: 15,
  names: 37,
  top: 44,
  bottom: 242,
  numbers: 11,
}

/** The values the upright axis of the library is numbered at. */
export const VALUE_TICKS: ReadonlyArray<number> = [4, 2, 0, -2, -4]
/** Radius of the knob of the page, in pixels of the screen. */
export const PAGE_KNOB_RADIUS = 6.5
/** Width of the rim around it, in viewBox units. */
export const PAGE_KNOB_RIM = 1.5

/** The most viewBox units one CSS pixel spans where the wide layout is drawn. */
export const WIDE_UNIT = 1.15

/**
 * The name of the page the learner holds, over its rule: centred on it and
 * held inside the plot near its ends, in the first wording the plot is wide
 * enough for. A wording is the name of the page and the reading beside it.
 */
export function pageLabel(
  layout: LibraryLayout,
  x: number,
  wordings: ReadonlyArray<readonly [string, string]>,
  metrics: LabelMetrics,
): {
  readonly name: string
  readonly reading: string
  readonly spot: RowName['spot']
} {
  const room = layout.width - 4
  const [name, reading] = wordings.find(
    (wording) =>
      (wording[0].length + wording[1].length) * metrics.charWidth <= room,
  ) ??
    wordings.at(-1) ?? ['', '']
  return {
    name,
    reading,
    spot: overMark(
      x,
      layout.names,
      name.length + reading.length,
      2,
      layout.width - 2,
      metrics,
    ),
  }
}

/**
 * The row over the frame: the names of what a comparison draws, from the
 * left, and what the frame cuts off, at the right end. Both come in several
 * wordings, and the row takes the first pair that fits side by side, the
 * names before the note.
 */
export function keysRow(
  layout: LibraryLayout,
  names: ReadonlyArray<ReadonlyArray<string>>,
  notes: ReadonlyArray<string>,
  gap: number,
  metrics: LabelMetrics,
): { readonly names: ReadonlyArray<RowName>; readonly note: RowName | null } {
  // Over the frame itself where everything is said whole there, and across
  // the whole plot where that saves a word.
  const over = rowWithNote(
    names,
    notes,
    layout.left,
    layout.right,
    layout.keys,
    gap,
    metrics,
  )
  const whole =
    over.names.every((name, index) => name.text === names[0]?.[index]) &&
    (over.note?.text ?? '') === (notes[0] ?? '')
  return whole
    ? over
    : rowWithNote(names, notes, 6, layout.width - 6, layout.keys, gap, metrics)
}

export function pageX(
  layout: LibraryLayout,
  page: number,
  pages: number,
): number {
  return layout.left + (page / (pages - 1)) * (layout.right - layout.left)
}

/** The page under a point of the plot, kept inside the book. */
export function pageAt(
  layout: LibraryLayout,
  x: number,
  pages: number,
): number {
  return clamp(
    Math.round(
      ((x - layout.left) / (layout.right - layout.left)) * (pages - 1),
    ),
    0,
    pages - 1,
  )
}

/** Height of a value between two ends of a value axis, clamped to it. */
function along(
  value: number,
  negativeEnd: number,
  positiveEnd: number,
): number {
  const share =
    (clamp(value, -VALUE_HALF, VALUE_HALF) + VALUE_HALF) / (2 * VALUE_HALF)
  return negativeEnd + share * (positiveEnd - negativeEnd)
}

export function valueY(
  layout: { readonly top: number; readonly bottom: number },
  value: number,
): number {
  return along(value, layout.bottom, layout.top)
}

/** How many values of a library the frame cannot show. */
export function valuesOffFrame(
  library: ReadonlyArray<ReadonlyArray<number>>,
): number {
  let count = 0
  for (const book of library) {
    for (const value of book) {
      if (Math.abs(value) > VALUE_HALF) {
        count += 1
      }
    }
  }
  return count
}

/**
 * The columns panel. Upright, it stands beside the library with the same
 * value axis. Flat, for a small plot under the library, the values run
 * along the width and each column lies on a row of its own.
 */
export type ColumnsLayout =
  | {
      readonly kind: 'upright'
      readonly width: number
      readonly height: number
      readonly top: number
      readonly bottom: number
      /** x of the value axis. */
      readonly axis: number
      /** Where a panel of two columns, and of three, puts them. */
      readonly slots: {
        readonly two: readonly [number, number]
        readonly three: readonly [number, number, number]
      }
    }
  | {
      readonly kind: 'flat'
      readonly width: number
      readonly left: number
      readonly right: number
      /** y of the first row, and the distance between rows. */
      readonly firstRow: number
      readonly rowGap: number
      /** Room under the last row for the value axis. */
      readonly foot: number
    }

export const COLUMNS_UPRIGHT: ColumnsLayout = {
  kind: 'upright',
  width: 270,
  height: LIBRARY_WIDE.height,
  top: LIBRARY_WIDE.top,
  bottom: LIBRARY_WIDE.bottom,
  axis: 30,
  slots: { two: [100, 196], three: [76, 152, 228] },
}

export const COLUMNS_FLAT: ColumnsLayout = {
  kind: 'flat',
  width: 340,
  left: 14,
  right: 326,
  firstRow: 44,
  rowGap: 56,
  foot: 34,
}

/** Height of the flat panel for a number of rows. */
export function flatHeight(
  layout: Extract<ColumnsLayout, { kind: 'flat' }>,
  rows: number,
): number {
  return layout.firstRow + (rows - 1) * layout.rowGap + layout.foot + 20
}

/** Where a value falls along the width of the flat panel. */
export function valueX(
  layout: Extract<ColumnsLayout, { kind: 'flat' }>,
  value: number,
): number {
  return along(value, layout.left, layout.right)
}

/**
 * Sideways offset of a book's dot inside its column, in steps: the same for
 * a book in every column, so the eye can follow it.
 */
export function dotOffset(book: number): number {
  return (book % 5) - 2
}
