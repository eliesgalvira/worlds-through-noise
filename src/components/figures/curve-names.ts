/**
 * The names on a plot of a law against what the learner moves: the curve of
 * the law, a few marks on it and the reading that rides along it. Kept apart
 * from the drawing so its promises can be tested: the name of a mark does
 * not move when the learner does, no name lies on the curve, on a mark or on
 * a line, and the line of the reading strikes out no name.
 */
import {
  around,
  clearSpot,
  clearStretches,
  dotBox,
  firm,
  padded,
  pathBoxes,
  segmentBoxes,
  textBox,
} from '@/components/figures/label-layout.ts'
import type {
  Box,
  LabelMetrics,
  Spot,
} from '@/components/figures/label-layout.ts'

export type NamedMark = {
  /** Where the mark stands, in viewBox units. */
  readonly x: number
  readonly y: number
  /** Its name, and what is left of it where the whole has no clear place. */
  readonly names: ReadonlyArray<string>
  /** Where the line that drops from the mark ends, if it has one. */
  readonly drop?: number
}

export type CurveNamesInput = {
  /** The points the curve of the law is drawn through: none before comparing. */
  readonly law: ReadonlyArray<readonly [number, number]>
  readonly marks: ReadonlyArray<NamedMark>
  /** Lines across the plot that a name laid on would read as struck out. */
  readonly lines: ReadonlyArray<Box>
  /** The reading the learner moves, and where its line ends. */
  readonly cursor: { readonly x: number; readonly y: number }
  readonly base: number
  /** Where the reading has been, drawn as dots before comparing. */
  readonly trail: ReadonlyArray<{ readonly x: number; readonly y: number }>
  /** The name of the reading, and shorter ones to fall back on. */
  readonly reading: ReadonlyArray<string>
  readonly frame: Box
  readonly unit: number
  readonly text: LabelMetrics
}

export type PlacedName = { readonly name: string; readonly spot: Spot }

export type CurveNames = {
  /** The name of each mark that found a clear place, by its index. */
  readonly marks: ReadonlyArray<PlacedName & { readonly index: number }>
  /** The name of the reading, or nothing where it has no clear place. */
  readonly reading: PlacedName | null
  /** The stretches of the line of the reading, out of the names it meets. */
  readonly cursorLine: ReadonlyArray<readonly [number, number]>
}

/** How far the mark of the reading reaches from the curve it rides on. */
const RIDING_MARK = 11

export function curveNames({
  law,
  marks,
  lines,
  cursor,
  base,
  trail,
  reading,
  frame,
  unit,
  text,
}: CurveNamesInput): CurveNames {
  const gap = 12 * unit
  const beside = (x: number, y: number) =>
    [1, 2.2, 3.4, 4.8].flatMap((reach) => around(x, y, reach * gap, text))
  const markBoxes = marks.flatMap((mark) => [
    dotBox(mark.x, mark.y, 7 * unit),
    ...(mark.drop === undefined
      ? []
      : segmentBoxes(mark.x, mark.y, mark.x, mark.drop, 3 * unit)),
  ])

  // The names of the marks first, without a thought for the reading: they
  // must not move when the learner does. They keep clear of the curve by
  // more than the mark that rides on it.
  const fixed = [
    ...pathBoxes(law, RIDING_MARK * unit),
    ...markBoxes,
    ...lines,
  ].map(firm)
  const named: Array<Box> = []
  const placed = marks.flatMap((mark, index) => {
    for (const name of mark.names) {
      const spot = clearSpot(
        beside(mark.x, mark.y),
        name.length,
        [...fixed, ...named],
        frame,
        text,
      )
      if (spot !== null) {
        named.push(firm(padded(textBox(spot, name.length, text), 3 * unit)))
        return [{ index, name, spot }]
      }
    }
    return []
  })

  // Then the name of the reading, clear of all of it and of its own trail.
  const taken = [
    ...named,
    ...markBoxes,
    ...lines,
    ...pathBoxes(law, 4 * unit),
    dotBox(cursor.x, cursor.y, 9 * unit),
    ...segmentBoxes(cursor.x, cursor.y, cursor.x, base, 4 * unit),
    ...trail.map((dot) => dotBox(dot.x, dot.y, 3 * unit)),
  ].map(firm)
  let readingName: PlacedName | null = null
  for (const name of reading) {
    const spot = clearSpot(
      beside(cursor.x, cursor.y),
      name.length,
      taken,
      frame,
      text,
    )
    if (spot !== null) {
      readingName = { name, spot }
      break
    }
  }

  // The line of the reading leaves out the names it would cross.
  const bands = placed
    .map(({ name, spot }) => textBox(spot, name.length, text))
    .filter(
      (box) =>
        cursor.x >= box.left - 3 * unit && cursor.x <= box.right + 3 * unit,
    )
    .map((box): readonly [number, number] => [
      box.top - unit,
      box.bottom + unit,
    ])
  return {
    marks: placed,
    reading: readingName,
    cursorLine: clearStretches(
      Math.min(cursor.y, base),
      Math.max(cursor.y, base),
      bands,
    ),
  }
}

/** The stretches of an upright line at `x`, as the path that draws them. */
export function uprightPath(
  x: number,
  stretches: ReadonlyArray<readonly [number, number]>,
): string {
  return stretches
    .map(
      ([from, to]) => `M ${x.toFixed(1)} ${from.toFixed(1)} V ${to.toFixed(1)}`,
    )
    .join(' ')
}
