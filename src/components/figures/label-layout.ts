/**
 * Placing short SVG labels beside their marks so that they touch nothing
 * already drawn, at every slider value. A label is its anchor point and its
 * number of monospace characters. Everything is in viewBox units.
 */

export type Anchor = 'start' | 'middle' | 'end'

export type Spot = {
  readonly x: number
  /** Baseline of the text. */
  readonly y: number
  readonly anchor: Anchor
}

export type Box = {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  /**
   * How much a label loses by covering this box. A thin line it may cross
   * when nothing better is left costs 1, the default. A mark or another
   * label it must never cover is made `firm`.
   */
  readonly weight?: number
}

const FIRM = 100
/**
 * What covering one `firm` box costs. A place that costs this much lies on
 * a mark or on another name: a name that can do without one is better left
 * out than put there.
 */
export const FIRM_COST = FIRM
const OUTSIDE = 10 * FIRM

/** A box no label may cover while any other place is left. */
export function firm(box: Box): Box {
  return { ...box, weight: FIRM }
}

export type LabelMetrics = {
  /** Advance of one character of the mono plot face. */
  readonly charWidth: number
  /** Line height of the label. */
  readonly height: number
}

/**
 * Size of a mono plot label of `fontPx` apparent pixels when one CSS pixel
 * spans `unit` viewBox units (the `--plot-px` that `Plot` publishes). The
 * plot face advances 0.6 em per character.
 */
export function labelMetrics(fontPx: number, unit: number): LabelMetrics {
  return { charWidth: 0.6 * fontPx * unit, height: 1.25 * fontPx * unit }
}

/**
 * The same label at its widest. At one device pixel per CSS pixel a browser
 * may round every advance to a whole pixel, 7 px instead of 6.6 at 11 px. A
 * label that must stay inside the plot is measured with this one.
 */
export function widestLabelMetrics(fontPx: number, unit: number): LabelMetrics {
  const advance = Math.max(0.6 * fontPx, Math.round(0.6 * fontPx))
  return { charWidth: advance * unit, height: 1.25 * fontPx * unit }
}

/**
 * The most viewBox units one CSS pixel spans in a compact layout: a plot
 * 340 units wide drawn 254 px wide on a phone 320 px wide, or held at the
 * least height its grid allows in a short window. Labels keep their
 * apparent size, so this is where they take the most room, and a compact
 * layout must still hold them there.
 */
export const LARGEST_UNIT = 1.34

/** How far a label of `fontPx` apparent pixels reaches under its baseline. */
export function descent(fontPx: number, unit: number): number {
  return 0.3 * fontPx * unit
}

/** How far it reaches above its baseline. */
export function ascent(fontPx: number, unit: number): number {
  return fontPx * unit
}

/** The room a label of `chars` characters takes when anchored at `spot`. */
export function textBox(spot: Spot, chars: number, metrics: LabelMetrics): Box {
  const width = chars * metrics.charWidth
  const left =
    spot.anchor === 'start'
      ? spot.x
      : spot.anchor === 'middle'
        ? spot.x - width / 2
        : spot.x - width
  return {
    left,
    top: spot.y - 0.8 * metrics.height,
    right: left + width,
    bottom: spot.y + 0.2 * metrics.height,
  }
}

/**
 * A box grown by a margin on every side: for a placed name, so the next one
 * keeps a little air, and so a glyph the mono face lacks (∇, σ) may run
 * wider than its estimate.
 */
export function padded(box: Box, margin: number): Box {
  return {
    ...box,
    left: box.left - margin,
    top: box.top - margin,
    right: box.right + margin,
    bottom: box.bottom + margin,
  }
}

export function dotBox(x: number, y: number, r: number): Box {
  return { left: x - r, top: y - r, right: x + r, bottom: y + r }
}

/** A line as a chain of small boxes, one about every `r` units. */
export function segmentBoxes(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: number,
): Array<Box> {
  const count = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / r))
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = index / count
    return dotBox(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, r)
  })
}

export function hits(a: Box, b: Box): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  )
}

export function inside(box: Box, frame: Box): boolean {
  return (
    box.left >= frame.left &&
    box.right <= frame.right &&
    box.top >= frame.top &&
    box.bottom <= frame.bottom
  )
}

/**
 * The eight places a label can sit around a marker, nearest sides first,
 * each `gap` away from it.
 */
export function around(
  x: number,
  y: number,
  gap: number,
  metrics: LabelMetrics,
): Array<Spot> {
  const d = gap * 0.75
  // Baseline drops that centre a line on the marker, or hang it below.
  const level = 0.3 * metrics.height
  const below = 0.75 * metrics.height
  return [
    { x: x + gap, y: y + level, anchor: 'start' },
    { x: x - gap, y: y + level, anchor: 'end' },
    { x, y: y - gap, anchor: 'middle' },
    { x, y: y + gap + below, anchor: 'middle' },
    { x: x + d, y: y - d, anchor: 'start' },
    { x: x - d, y: y - d, anchor: 'end' },
    { x: x + d, y: y + d + below, anchor: 'start' },
    { x: x - d, y: y + d + below, anchor: 'end' },
  ]
}

export type SideName = { readonly text: string; readonly spot: Spot }

/**
 * The names of the two sides of a cutoff that stands at `x`, flanking it on
 * the first of two rows. Each name comes in a long and a short form. The
 * long pair is used wherever the plot is wide enough to hold both side by
 * side, whatever `x` is, so a name never changes as the cutoff moves. A
 * name with no room on its own side drops to the second row on the other
 * side, which only happens close to an end of the axis.
 */
export function flankingNames(
  x: number,
  rows: readonly [number, number],
  gap: number,
  frame: { readonly left: number; readonly right: number },
  metrics: LabelMetrics,
  before: readonly [string, string],
  after: readonly [string, string],
): { readonly before: SideName; readonly after: SideName } {
  // One character of slack each: an arrow runs wider than a mono advance.
  const room = (name: string) => (name.length + 1) * metrics.charWidth
  const long =
    room(before[0]) + room(after[0]) + 2 * gap <= frame.right - frame.left
  const names = { before: before[long ? 0 : 1], after: after[long ? 0 : 1] }
  const beforeFits = x - gap - room(names.before) >= frame.left
  const afterFits = x + gap + room(names.after) <= frame.right
  // Each name on its own side, or on the other side when it has no room.
  const toLeft = (name: string, row: number): Spot => ({
    x: Math.max(x - gap, frame.left + room(name)),
    y: row,
    anchor: 'end',
  })
  const toRight = (name: string, row: number): Spot => ({
    x: Math.min(x + gap, frame.right - room(name)),
    y: row,
    anchor: 'start',
  })
  return {
    before: {
      text: names.before,
      spot:
        beforeFits || !afterFits
          ? toLeft(names.before, rows[0])
          : toRight(names.before, rows[1]),
    },
    after: {
      text: names.after,
      spot: afterFits
        ? toRight(names.after, rows[0])
        : beforeFits
          ? toLeft(names.after, rows[1])
          : // A plot too small for either: one row each, kept inside.
            toRight(names.after, rows[1]),
    },
  }
}

/**
 * Where a name sits beside a vertical line at `x`: on the preferred side
 * when the plot has room for it there, on the other side when it does not.
 * A name too long for either side is held against the edge it overflows.
 */
export function besideLine(
  x: number,
  y: number,
  chars: number,
  gap: number,
  frame: { readonly left: number; readonly right: number },
  metrics: LabelMetrics,
  prefer: 'start' | 'end' = 'start',
): Spot {
  const width = chars * metrics.charWidth
  const fitsAfter = x + gap + width <= frame.right
  const fitsBefore = x - gap - width >= frame.left
  const after: Spot = { x: x + gap, y, anchor: 'start' }
  const before: Spot = { x: x - gap, y, anchor: 'end' }
  if (prefer === 'start' ? fitsAfter : fitsBefore) {
    return prefer === 'start' ? after : before
  }
  if (prefer === 'start' ? fitsBefore : fitsAfter) {
    return prefer === 'start' ? before : after
  }
  return x - frame.left > frame.right - x
    ? { x: Math.max(x - gap, frame.left + width), y, anchor: 'end' }
    : { x: Math.min(x + gap, frame.right - width), y, anchor: 'start' }
}

/** Candidates ordered so the ones farthest from a point come first. */
export function awayFrom(
  spots: ReadonlyArray<Spot>,
  px: number,
  py: number,
): Array<Spot> {
  const distance = (spot: Spot) => Math.hypot(spot.x - px, spot.y - py)
  return [...spots].sort((a, b) => distance(b) - distance(a))
}

/**
 * What a label loses at a spot: the weight of everything it covers, and
 * far more than any of them when it leaves the frame. It is 0 only where
 * the label touches nothing, so a figure with a shorter name to offer can
 * tell when the long one has no clear place.
 */
export function spotCost(
  spot: Spot,
  chars: number,
  taken: ReadonlyArray<Box>,
  frame: Box,
  metrics: LabelMetrics,
): number {
  const box = textBox(spot, chars, metrics)
  return (
    taken.reduce(
      (total, other) =>
        hits(box, other) ? total + (other.weight ?? 1) : total,
      0,
    ) + (inside(box, frame) ? 0 : OUTSIDE)
  )
}

/**
 * The first candidate that stays in the frame and touches nothing taken.
 * When none is free it returns the one that costs the least: crossing a
 * line before covering a mark, and anything before leaving the frame. It
 * returns `fallback` only when there are no candidates at all.
 */
export function pickSpot(
  candidates: ReadonlyArray<Spot>,
  chars: number,
  taken: ReadonlyArray<Box>,
  frame: Box,
  metrics: LabelMetrics,
  fallback: Spot,
): Spot {
  let best = fallback
  let bestCost = Number.POSITIVE_INFINITY
  for (const spot of candidates) {
    const cost = spotCost(spot, chars, taken, frame, metrics)
    if (cost < bestCost) {
      best = spot
      bestCost = cost
    }
    if (cost === 0) {
      break
    }
  }
  return best
}

/** A polyline as a chain of small boxes: every leg of it, end to end. */
export function pathBoxes(
  points: ReadonlyArray<readonly [number, number]>,
  r: number,
): Array<Box> {
  const first = points[0]
  if (first === undefined) {
    return []
  }
  if (points.length === 1) {
    return [dotBox(first[0], first[1], r)]
  }
  return points
    .slice(1)
    .flatMap((point, index) =>
      segmentBoxes(
        points[index]?.[0] ?? point[0],
        points[index]?.[1] ?? point[1],
        point[0],
        point[1],
        r,
      ),
    )
}

/**
 * The outline of an ellipse as a chain of small boxes. Its half axes are
 * `rx` and `ry`, and `turn` is the angle, in radians, that the SVG
 * `rotate` of its drawing turns it by: clockwise on the screen.
 */
export function ellipseBoxes(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  turn: number,
  r: number,
): Array<Box> {
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  // One box about every `r` units of the longer half axis.
  const count = Math.max(
    12,
    Math.ceil((2 * Math.PI * Math.max(rx, ry)) / Math.max(r, 1e-6)),
  )
  return Array.from({ length: count }, (_, index) => {
    const a = (index / count) * 2 * Math.PI
    const px = rx * Math.cos(a)
    const py = ry * Math.sin(a)
    return dotBox(cx + px * cos - py * sin, cy + px * sin + py * cos, r)
  })
}

/**
 * The first candidate that stays in the frame and touches nothing taken, or
 * nothing at all: for a name that would rather be left out than laid on a
 * line or a mark.
 */
export function clearSpot(
  candidates: ReadonlyArray<Spot>,
  chars: number,
  taken: ReadonlyArray<Box>,
  frame: Box,
  metrics: LabelMetrics,
): Spot | null {
  return (
    candidates.find(
      (spot) => spotCost(spot, chars, taken, frame, metrics) === 0,
    ) ?? null
  )
}

/**
 * The stretches of an upright line from `from` down to `to` that stay out
 * of the `bands` it would cross, each band the top and the bottom of a row
 * of names: so the line strikes none of them out.
 */
export function clearStretches(
  from: number,
  to: number,
  bands: ReadonlyArray<readonly [number, number]>,
): Array<readonly [number, number]> {
  const sorted = [...bands].sort((a, b) => a[0] - b[0])
  const stretches: Array<readonly [number, number]> = []
  let at = from
  for (const [top, bottom] of sorted) {
    if (bottom <= at || top >= to) {
      continue
    }
    if (top > at) {
      stretches.push([at, top])
    }
    at = Math.max(at, bottom)
  }
  if (to > at) {
    stretches.push([at, to])
  }
  return stretches
}

/** The band a row of names takes around its baseline, with a little air. */
export function rowBand(
  baseline: number,
  metrics: LabelMetrics,
  air = 0,
): readonly [number, number] {
  return [
    baseline - 0.8 * metrics.height - air,
    baseline + 0.2 * metrics.height + air,
  ]
}

export type RowName = { readonly text: string; readonly spot: Spot }

/**
 * Names set side by side on one row, from `from` on, in the first wording
 * that fits before `to`. Each wording is the same names said in fewer
 * words, an empty one left out. With no wording that fits it returns the
 * last one, which a figure makes short enough for its smallest plot.
 */
export function rowOfNames(
  wordings: ReadonlyArray<ReadonlyArray<string>>,
  from: number,
  to: number,
  y: number,
  gap: number,
  metrics: LabelMetrics,
): Array<RowName> {
  const width = (names: ReadonlyArray<string>) => {
    const shown = names.filter((name) => name !== '')
    return (
      shown.reduce(
        (total, name) => total + cells(name) * metrics.charWidth,
        0,
      ) +
      Math.max(shown.length - 1, 0) * gap
    )
  }
  const names =
    wordings.find((wording) => width(wording) <= to - from) ??
    wordings.at(-1) ??
    []
  let x = from
  return names.map((text): RowName => {
    const spot: Spot = { x, y, anchor: 'start' }
    if (text !== '') {
      x += cells(text) * metrics.charWidth + gap
    }
    return { text, spot }
  })
}

/**
 * A row with names from `from` on and a note that ends at `to`. Both come
 * in several wordings, and the row takes the first pair that fits side by
 * side: the wordings of the names in turn, each with every wording of the
 * note. With no names, or no note, the other has the row to itself.
 */
export function rowWithNote(
  names: ReadonlyArray<ReadonlyArray<string>>,
  notes: ReadonlyArray<string>,
  from: number,
  to: number,
  y: number,
  gap: number,
  metrics: LabelMetrics,
): { readonly names: Array<RowName>; readonly note: RowName | null } {
  const width = (texts: ReadonlyArray<string>) =>
    texts.reduce((total, text) => total + cells(text) * metrics.charWidth, 0) +
    Math.max(texts.length - 1, 0) * gap
  const nameWordings = names.length > 0 ? names : [[]]
  const noteWordings = notes.length > 0 ? notes : ['']
  const pairs = nameWordings.flatMap((wording) =>
    noteWordings.map((note) => ({ wording, note })),
  )
  const chosen = pairs.find(
    (pair) =>
      width(pair.wording) +
        (pair.note === '' ? 0 : cells(pair.note) * metrics.charWidth) +
        (pair.wording.length > 0 && pair.note !== '' ? gap : 0) <=
      to - from,
  ) ??
    pairs.at(-1) ?? { wording: [], note: '' }
  return {
    names: rowOfNames([chosen.wording], from, to, y, gap, metrics),
    note:
      chosen.note === ''
        ? null
        : { text: chosen.note, spot: { x: to, y, anchor: 'end' } },
  }
}

/**
 * Where a name that follows a mark sits on a row of its own: centred on the
 * mark at `x`, and held inside the row from `from` to `to` near its ends.
 */
export function overMark(
  x: number,
  y: number,
  chars: number,
  from: number,
  to: number,
  metrics: LabelMetrics,
): Spot {
  const half = (chars * metrics.charWidth) / 2
  const centre =
    from + half > to - half
      ? (from + to) / 2
      : Math.min(Math.max(x, from + half), to - half)
  return { x: centre, y, anchor: 'middle' }
}

/**
 * Two readings set on one row on either side of a cutoff that stands at
 * `x`. Each comes in a long and a short form, and takes the long one where
 * it has room on its own side. Close to an end of the row the pair keeps
 * its order and slides inward, as far as the frame needs, so one of the two
 * may stand over the cutoff: the line of the cutoff leaves that row out.
 */
export function flankingPair(
  x: number,
  y: number,
  gap: number,
  frame: { readonly left: number; readonly right: number },
  metrics: LabelMetrics,
  before: readonly [string, string],
  after: readonly [string, string],
): { readonly before: SideName; readonly after: SideName } {
  const width = (name: string) => name.length * metrics.charWidth
  const left = x - gap - width(before[0]) >= frame.left ? before[0] : before[1]
  const right = x + gap + width(after[0]) <= frame.right ? after[0] : after[1]
  const clampTo = (value: number, low: number, high: number) =>
    Math.min(Math.max(value, low), Math.max(low, high))
  // The right edge of the first reading, and the left edge of the second.
  const a = clampTo(
    x - gap,
    frame.left + width(left),
    frame.right - width(right) - gap,
  )
  const b = clampTo(
    x + gap,
    frame.left + width(left) + gap,
    frame.right - width(right),
  )
  return {
    before: { text: left, spot: { x: a, y, anchor: 'end' } },
    after: { text: right, spot: { x: b, y, anchor: 'start' } },
  }
}

/**
 * How many cells of the mono plot face a name may take. A glyph the face
 * lacks, such as ∇, σ, an arrow or a dot, is set in another face and may
 * run wider than a cell: it counts for a cell and a half.
 */
export function cells(text: string): number {
  let count = 0
  for (const char of text) {
    count += (char.codePointAt(0) ?? 0) > 0xff ? 1.5 : 1
  }
  return count
}
