/**
 * The drawing on the cover: one hidden sphere read along parallel scan
 * lines. A scan is the height of the sphere under its line plus noise of
 * its own. The noise is an AR(1) process whose spread is zero up to the
 * left edge of the sphere and climbs steadily from there to the right end
 * of the line, so the same sphere is plain to see on one side and hard to
 * make out on the other.
 *
 * Lengths are counted in sphere radii and heights in sphere heights: the
 * top of the sphere reads 1.
 */
import { ar1, makeRng } from '@/domain/math/kernel.ts'

export type ScanSpec = {
  readonly seed: number
  /** Lines across the field, from the far side of the sphere to the near one. */
  readonly scans: number
  /** Samples along each line. */
  readonly samples: number
  /** The field reaches this far to each side of the centre of the sphere. */
  readonly halfWidth: number
  /** And this far behind the centre and in front of it. */
  readonly halfDepth: number
  /** Noise spread at the right end of a line. */
  readonly ceiling: number
  /** Pole of the noise: how much of a sample the next one remembers. */
  readonly pole: number
}

/** Where along a line the noise begins: at the left edge of the sphere. */
export const NOISE_FROM = -1

/** Height of the sphere over the plane it rests on, 0 outside its disc. */
export function sphereHeight(across: number, depth: number): number {
  return Math.sqrt(Math.max(0, 1 - across * across - depth * depth))
}

/**
 * Spread of the noise at a place along a line: none up to the left edge of
 * the sphere, then a steady climb to `ceiling` at the right end.
 */
export function noiseSpread(spec: ScanSpec, across: number): number {
  const climbed = (across - NOISE_FROM) / (spec.halfWidth - NOISE_FROM)
  return spec.ceiling * Math.min(1, Math.max(0, climbed))
}

/** Evenly spaced places from `-half` to `half`, both ends included. */
function spaced(half: number, count: number): Array<number> {
  return Array.from({ length: count }, (_, index) =>
    count === 1 ? 0 : -half + (2 * half * index) / (count - 1),
  )
}

/** Where each sample of a line stands, from its left end to its right one. */
export function samplePlaces(spec: ScanSpec): Array<number> {
  return spaced(spec.halfWidth, spec.samples)
}

/** Where each line crosses the field, from the far side to the near one. */
export function scanDepths(spec: ScanSpec): Array<number> {
  return spaced(spec.halfDepth, spec.scans)
}

export type Scan = {
  readonly depth: number
  /** The sphere under the line, sample by sample. */
  readonly sphere: ReadonlyArray<number>
  /** What the line recorded: the sphere plus the noise of this line alone. */
  readonly record: ReadonlyArray<number>
}

/** Every scan of a field. The same seed always gives the same scans. */
export function drawScans(spec: ScanSpec): Array<Scan> {
  const rng = makeRng(spec.seed)
  const places = samplePlaces(spec)
  const spreads = places.map((across) => noiseSpread(spec, across))
  return scanDepths(spec).map((depth) => {
    const noise = ar1(rng, spec.samples, spec.pole)
    const sphere = places.map((across) => sphereHeight(across, depth))
    return {
      depth,
      sphere,
      record: sphere.map(
        (height, index) => height + (spreads[index] ?? 0) * (noise[index] ?? 0),
      ),
    }
  })
}
