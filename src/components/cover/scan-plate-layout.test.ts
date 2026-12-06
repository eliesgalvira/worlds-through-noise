import { describe, expect, it } from 'vitest'
import {
  PLATE_COMPACT,
  PLATE_WIDE,
  plateBaseline,
  plateLines,
  platePaths,
  plateSpec,
  plateX,
  plateY,
  runsPath,
  visibleRuns,
} from '@/components/cover/scan-plate-layout.ts'
import {
  NOISE_FROM,
  drawScans,
  samplePlaces,
} from '@/domain/math/scan-lines.ts'

/** Room left between the drawing and the edges of its plate. */
const MARGIN = 4

describe.each([
  ['wide', PLATE_WIDE],
  ['compact', PLATE_COMPACT],
])('the %s plate', (_name, layout) => {
  const spec = plateSpec(layout)
  const scans = drawScans(spec)
  const plate = plateLines(layout)
  const runs = visibleRuns(plate)
  const step = (layout.right - layout.left) / (layout.samples - 1)
  const baseline = (scan: number) =>
    layout.far + ((layout.near - layout.far) * scan) / (layout.scans - 1)

  /** Where a line stands at any place across the page. */
  const heightAt = (line: ReadonlyArray<number>, x: number) => {
    const at = (x - layout.left) / step
    const before = Math.min(Math.max(Math.floor(at), 0), layout.samples - 2)
    const from = line[before] ?? 0
    return from + (at - before) * ((line[before + 1] ?? 0) - from)
  }

  it('measures a sphere radius the same across the page and down it', () => {
    expect(plateX(layout, 1) - plateX(layout, 0)).toBeCloseTo(layout.radius, 9)
    expect(plateBaseline(layout, 1) - plateBaseline(layout, 0)).toBeCloseTo(
      layout.radius,
      9,
    )
    // The field of the scans ends where the lines do.
    expect(plateX(layout, -spec.halfWidth)).toBeCloseTo(layout.left, 9)
    expect(plateX(layout, spec.halfWidth)).toBeCloseTo(layout.right, 9)
    expect(plateBaseline(layout, -spec.halfDepth)).toBeCloseTo(layout.far, 9)
    expect(plateBaseline(layout, spec.halfDepth)).toBeCloseTo(layout.near, 9)
  })

  it('keeps the whole sphere inside the field, with lines to spare around it', () => {
    expect(plateX(layout, -1)).toBeGreaterThan(layout.left + layout.radius / 2)
    expect(plateX(layout, 1)).toBeLessThan(layout.right - layout.radius / 2)
    const spacing = baseline(1) - baseline(0)
    expect(plateBaseline(layout, -1)).toBeGreaterThan(layout.far + 2 * spacing)
    expect(plateBaseline(layout, 1)).toBeLessThan(layout.near - 2 * spacing)
  })

  it('draws every scan on one scale: its baseline less the lift of its record', () => {
    expect(plate.lines).toHaveLength(layout.scans)
    expect(plate.xs).toHaveLength(layout.samples)
    samplePlaces(spec).forEach((across, sample) => {
      expect(plate.xs[sample]).toBeCloseTo(plateX(layout, across), 9)
    })
    plate.lines.forEach((line, scan) => {
      const record = scans[scan]?.record ?? []
      expect(line).toHaveLength(layout.samples)
      line.forEach((y, sample) => {
        expect(y).toBeCloseTo(
          baseline(scan) - layout.lift * (record[sample] ?? Number.NaN),
          9,
        )
      })
    })
    // The top of the sphere lifts a line by the whole lift, and no more.
    expect(plateY(layout, 0, 1)).toBeCloseTo(
      plateBaseline(layout, 0) - layout.lift,
      9,
    )
  })

  it('runs every line flat and whole up to the left edge of the sphere', () => {
    const edge = plateX(layout, NOISE_FROM)
    plate.lines.forEach((line, scan) => {
      plate.xs.forEach((x, sample) => {
        if (x <= edge) {
          expect(line[sample]).toBeCloseTo(baseline(scan), 9)
        }
      })
      // Nothing hides a flat line: its first stretch starts at the left end
      // and reaches the sphere.
      const first = runs[scan]?.[0] ?? []
      expect(first[0]?.x).toBeCloseTo(layout.left, 9)
      expect(Math.max(...first.map((point) => point.x))).toBeGreaterThan(
        edge - step,
      )
    })
  })

  it('shows every sample that no nearer line covers', () => {
    plate.lines.forEach((line, scan) => {
      const nearer = plate.lines.slice(scan + 1)
      const shown = new Set(
        (runs[scan] ?? []).flat().map((point) => `${point.x} ${point.y}`),
      )
      plate.xs.forEach((x, sample) => {
        const y = line[sample] ?? 0
        if (nearer.every((other) => y < (other[sample] ?? 0))) {
          expect(shown.has(`${x} ${y}`)).toBe(true)
        }
      })
    })
  })

  it('shows nothing through a nearer line, along the whole of each stretch', () => {
    plate.lines.forEach((_line, scan) => {
      const nearer = plate.lines.slice(scan + 1)
      for (const run of runs[scan] ?? []) {
        expect(run.length).toBeGreaterThan(1)
        run.forEach((point, index) => {
          const next = run[index + 1] ?? point
          // A stretch never jumps over a sample it would have to hide.
          expect(next.x - point.x).toBeLessThanOrEqual(step + 1e-9)
          for (const share of [0, 0.5]) {
            const x = point.x + share * (next.x - point.x)
            const y = point.y + share * (next.y - point.y)
            for (const other of nearer) {
              expect(y).toBeLessThanOrEqual(heightAt(other, x) + 1e-9)
            }
          }
        })
      }
    })
  })

  it('draws the nearest line whole and every other line at least in part', () => {
    const nearest = runs.at(-1) ?? []
    expect(nearest).toHaveLength(1)
    expect(nearest[0]).toHaveLength(layout.samples)
    for (const line of runs) {
      expect(line.length).toBeGreaterThan(0)
    }
  })

  it('keeps everything it draws inside the plate', () => {
    const points = runs.flat(2)
    expect(points.length).toBeGreaterThan(layout.scans * layout.samples * 0.8)
    for (const point of points) {
      expect(point.x).toBeGreaterThanOrEqual(layout.left - 1e-9)
      expect(point.x).toBeLessThanOrEqual(layout.right + 1e-9)
      expect(point.y).toBeGreaterThan(MARGIN)
      expect(point.y).toBeLessThan(layout.height - MARGIN)
    }
    expect(layout.left).toBeGreaterThanOrEqual(0)
    expect(layout.right).toBeLessThanOrEqual(layout.width)
  })

  it('colours a scan through the middle of the sphere, no cleaner than the rest', () => {
    const amber = scans[layout.amber]
    expect(amber).toBeDefined()
    expect(Math.abs(amber?.depth ?? 1)).toBeLessThan(0.5)
    // How loud the noise of each scan is over the right half of its line.
    const places = samplePlaces(spec)
    const loudness = scans.map((scan) => {
      const noise = scan.record.flatMap((value, sample) =>
        (places[sample] ?? 0) > 0 ? [value - (scan.sphere[sample] ?? 0)] : [],
      )
      return Math.sqrt(
        noise.reduce((total, value) => total + value * value, 0) / noise.length,
      )
    })
    const sorted = [...loudness].sort((a, b) => a - b)
    const upper = Math.floor(sorted.length / 2)
    const lower = sorted.length % 2 === 0 ? upper - 1 : upper
    const median = ((sorted[lower] ?? 0) + (sorted[upper] ?? 0)) / 2
    expect(loudness[layout.amber]).toBeGreaterThanOrEqual(median)
  })

  it('writes one path for each scan', () => {
    const paths = platePaths(layout)
    expect(paths).toHaveLength(layout.scans)
    paths.forEach((path, scan) => {
      expect(path).toBe(runsPath(runs[scan] ?? []))
      expect(path).toMatch(/^M[\d.]+ [\d.]+L/)
      expect(path).not.toMatch(/NaN|Infinity|-/)
    })
    expect(paths[layout.amber]).not.toBe('')
  })
})

describe('the compact plate', () => {
  it('keeps its lines apart on a phone 320 px wide', () => {
    // The page leaves the plate 288 px there.
    const unit = 288 / PLATE_COMPACT.width
    const spacing =
      (PLATE_COMPACT.near - PLATE_COMPACT.far) / (PLATE_COMPACT.scans - 1)
    expect(spacing * unit).toBeGreaterThan(7)
  })

  it('draws the same sphere as the wide one: as high for its radius', () => {
    expect(PLATE_COMPACT.lift / PLATE_COMPACT.radius).toBeCloseTo(
      PLATE_WIDE.lift / PLATE_WIDE.radius,
      1,
    )
  })
})
