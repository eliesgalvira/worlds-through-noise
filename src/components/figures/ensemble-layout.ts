/**
 * Geometry of the library figure, kept apart from its drawing so its
 * promises can be tested: the books and the columns cut from them share one
 * value scale, so a book's dot in a column stands at the height of its
 * trace, and what leaves the frame is counted instead of rescaled.
 */
import { clamp } from '@/components/figures/figure-utils.ts'

/** The frame shows values from −VALUE_HALF to VALUE_HALF. */
export const VALUE_HALF = 4.6

export type LibraryLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

export const LIBRARY_WIDE: LibraryLayout = {
  width: 470,
  height: 300,
  left: 34,
  right: 462,
  top: 24,
  bottom: 262,
}

export const LIBRARY_NARROW: LibraryLayout = {
  width: 340,
  height: 262,
  left: 30,
  right: 334,
  top: 24,
  bottom: 222,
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
