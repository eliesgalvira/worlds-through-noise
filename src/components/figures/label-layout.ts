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
