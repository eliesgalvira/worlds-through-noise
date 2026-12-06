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
    const box = textBox(spot, chars, metrics)
    const cost =
      taken.reduce(
        (total, other) =>
          hits(box, other) ? total + (other.weight ?? 1) : total,
        0,
      ) + (inside(box, frame) ? 0 : OUTSIDE)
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
