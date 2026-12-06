/**
 * Geometry of the plate on the cover, kept apart from its drawing so that
 * its promises can be tested: every scan on one scale, a sphere whose radius
 * measures the same across the page and down it, and no line showing
 * through a line drawn in front of it.
 */
import {
  drawScans,
  samplePlaces,
  scanDepths,
} from '@/domain/math/scan-lines.ts'
import type { ScanSpec } from '@/domain/math/scan-lines.ts'

export type PlateLayout = {
  readonly width: number
  readonly height: number
  /** Where every line starts and where it ends. */
  readonly left: number
  readonly right: number
  /** Baselines of the far line and of the near one. */
  readonly far: number
  readonly near: number
  /** Length of a sphere radius, the same across the page and down it. */
  readonly radius: number
  /** How far the top of the sphere lifts the line that crosses it. */
  readonly lift: number
  readonly scans: number
  readonly samples: number
  /** Noise spread at the right end of a line, in sphere heights. */
  readonly ceiling: number
  /** The scan drawn in amber, counted from the far side. */
  readonly amber: number
}

/** One draw for every plate, chosen once for its look. */
export const PLATE_SEED = 314
/** How much of a noise sample the next one remembers. */
export const PLATE_POLE = 0.8

export const PLATE_WIDE: PlateLayout = {
  width: 720,
  height: 560,
  left: 4,
  right: 716,
  far: 47,
  near: 533,
  radius: 190,
  lift: 72,
  scans: 44,
  samples: 260,
  ceiling: 0.14,
  amber: 26,
}

/** For a plate drawn small: fewer lines, so they keep their distance. */
export const PLATE_COMPACT: PlateLayout = {
  width: 360,
  height: 334,
  left: 2,
  right: 358,
  far: 31,
  near: 313,
  radius: 104,
  lift: 40,
  scans: 30,
  samples: 150,
  ceiling: 0.17,
  amber: 16,
}

/** The field a layout shows, in sphere radii around the centre of the sphere. */
export function plateSpec(layout: PlateLayout): ScanSpec {
  return {
    seed: PLATE_SEED,
    scans: layout.scans,
    samples: layout.samples,
    halfWidth: (layout.right - layout.left) / (2 * layout.radius),
    halfDepth: (layout.near - layout.far) / (2 * layout.radius),
    ceiling: layout.ceiling,
    pole: PLATE_POLE,
  }
}

/** Where a place along a line falls on the page. */
export function plateX(layout: PlateLayout, across: number): number {
  return (layout.left + layout.right) / 2 + layout.radius * across
}

/** Baseline of the line that crosses the field at a depth. */
export function plateBaseline(layout: PlateLayout, depth: number): number {
  return (layout.far + layout.near) / 2 + layout.radius * depth
}

/** Where a height recorded at a depth falls on the page. */
export function plateY(
  layout: PlateLayout,
  depth: number,
  height: number,
): number {
  return plateBaseline(layout, depth) - layout.lift * height
}

export type PlateLines = {
  /** Where each sample falls across the page, the same for every line. */
  readonly xs: ReadonlyArray<number>
  /** Every line whole, from the far one to the near one: one y per sample. */
  readonly lines: ReadonlyArray<ReadonlyArray<number>>
}

/** Every scan of a layout as a line on the page, before any is hidden. */
export function plateLines(layout: PlateLayout): PlateLines {
  const spec = plateSpec(layout)
  const depths = scanDepths(spec)
  return {
    xs: samplePlaces(spec).map((across) => plateX(layout, across)),
    lines: drawScans(spec).map((scan, index) =>
      scan.record.map((height) =>
        plateY(layout, depths[index] ?? scan.depth, height),
      ),
    ),
  }
}

export type Point = { readonly x: number; readonly y: number }
/** A stretch of a line with nothing in front of it. */
export type Run = ReadonlyArray<Point>

/**
 * What shows of every line once the nearer lines hide what lies behind
 * them. The lines are read from the near one back, each against the highest
 * edge drawn so far: a sample shows only above that edge, and a stretch
 * starts or ends where the line crosses it.
 */
export function visibleRuns(plate: PlateLines): Array<Array<Run>> {
  const { xs, lines } = plate
  const edge = xs.map(() => Number.POSITIVE_INFINITY)
  const shown: Array<Array<Run>> = lines.map(() => [])
  for (let scan = lines.length - 1; scan >= 0; scan -= 1) {
    const line = lines[scan] ?? []
    const y = (index: number) => line[index] ?? 0
    const x = (index: number) => xs[index] ?? 0
    // How far above the edge the line stands at a sample: negative is hidden.
    const clear = (index: number) =>
      (edge[index] ?? Number.POSITIVE_INFINITY) - y(index)
    const crossing = (index: number): Point => {
      const before = clear(index - 1)
      const share = before / (before - clear(index))
      return {
        x: x(index - 1) + share * (x(index) - x(index - 1)),
        y: y(index - 1) + share * (y(index) - y(index - 1)),
      }
    }
    const runs: Array<Run> = []
    let run: Array<Point> = []
    for (let index = 0; index < xs.length; index += 1) {
      if (clear(index) > 0) {
        if (run.length === 0 && index > 0 && Number.isFinite(clear(index))) {
          run.push(crossing(index))
        }
        run.push({ x: x(index), y: y(index) })
      } else if (run.length > 0) {
        run.push(crossing(index))
        runs.push(run)
        run = []
      }
    }
    if (run.length > 0) {
      runs.push(run)
    }
    shown[scan] = runs
    // Only now does this line raise the edge for the lines behind it.
    for (let index = 0; index < xs.length; index += 1) {
      edge[index] = Math.min(edge[index] ?? Number.POSITIVE_INFINITY, y(index))
    }
  }
  return shown
}

/** The stretches of one line as an SVG path. */
export function runsPath(runs: ReadonlyArray<Run>): string {
  return runs
    .map((run) =>
      run
        .map(
          (point, index) =>
            `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`,
        )
        .join(''),
    )
    .join('')
}

/** One path per scan of a layout, from the far line to the near one. */
export function platePaths(layout: PlateLayout): Array<string> {
  return visibleRuns(plateLines(layout)).map(runsPath)
}
