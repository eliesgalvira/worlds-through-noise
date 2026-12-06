import { describe, expect, it } from 'vitest'
import {
  NOISE_FROM,
  drawScans,
  noiseSpread,
  samplePlaces,
  scanDepths,
  sphereHeight,
} from '@/domain/math/scan-lines.ts'
import type { ScanSpec } from '@/domain/math/scan-lines.ts'

const SPEC: ScanSpec = {
  seed: 7,
  scans: 40,
  samples: 240,
  halfWidth: 2,
  halfDepth: 1.25,
  ceiling: 0.15,
  pole: 0.8,
}

const mean = (values: ReadonlyArray<number>) =>
  values.reduce((total, value) => total + value, 0) / values.length

describe('the hidden sphere', () => {
  it('reads 1 at its top and 0 on its edge and beyond', () => {
    expect(sphereHeight(0, 0)).toBe(1)
    expect(sphereHeight(1, 0)).toBe(0)
    expect(sphereHeight(0, -1)).toBe(0)
    expect(sphereHeight(0.8, 0.7)).toBe(0)
    expect(sphereHeight(-3, 2)).toBe(0)
  })

  it('is as high at the same distance from its centre, whichever way', () => {
    expect(sphereHeight(0.3, 0.4)).toBeCloseTo(Math.sqrt(0.75), 12)
    expect(sphereHeight(-0.5, 0)).toBeCloseTo(Math.sqrt(0.75), 12)
    expect(sphereHeight(0, 0.5)).toBeCloseTo(Math.sqrt(0.75), 12)
  })
})

describe('the spread of the noise along a line', () => {
  it('is nothing up to the left edge of the sphere', () => {
    expect(NOISE_FROM).toBe(-1)
    for (const across of [-SPEC.halfWidth, -1.5, NOISE_FROM]) {
      expect(noiseSpread(SPEC, across)).toBe(0)
    }
  })

  it('climbs steadily from there to its ceiling at the right end', () => {
    // Halfway between the edge of the sphere, at -1, and the end, at 2.
    expect(noiseSpread(SPEC, 0.5)).toBeCloseTo(SPEC.ceiling / 2, 12)
    expect(noiseSpread(SPEC, 1)).toBeCloseTo((SPEC.ceiling * 2) / 3, 12)
    expect(noiseSpread(SPEC, SPEC.halfWidth)).toBeCloseTo(SPEC.ceiling, 12)
    const places = samplePlaces(SPEC)
    for (let index = 1; index < places.length; index += 1) {
      expect(noiseSpread(SPEC, places[index] ?? 0)).toBeGreaterThanOrEqual(
        noiseSpread(SPEC, places[index - 1] ?? 0),
      )
    }
  })
})

describe('the field of the scans', () => {
  it('spaces the samples evenly from one end of a line to the other', () => {
    const places = samplePlaces(SPEC)
    expect(places).toHaveLength(SPEC.samples)
    expect(places[0]).toBe(-SPEC.halfWidth)
    expect(places.at(-1)).toBeCloseTo(SPEC.halfWidth, 12)
    const step = (2 * SPEC.halfWidth) / (SPEC.samples - 1)
    for (let index = 1; index < places.length; index += 1) {
      expect((places[index] ?? 0) - (places[index - 1] ?? 0)).toBeCloseTo(
        step,
        12,
      )
    }
  })

  it('spaces the lines evenly from the far side to the near one', () => {
    const depths = scanDepths(SPEC)
    expect(depths).toHaveLength(SPEC.scans)
    expect(depths[0]).toBe(-SPEC.halfDepth)
    expect(depths.at(-1)).toBeCloseTo(SPEC.halfDepth, 12)
    // Some lines cross the sphere and some pass it by on either side.
    expect(
      depths.filter((depth) => Math.abs(depth) < 1).length,
    ).toBeGreaterThan(20)
    expect(depths.filter((depth) => depth < -1).length).toBeGreaterThan(2)
    expect(depths.filter((depth) => depth > 1).length).toBeGreaterThan(2)
  })
})

describe('the scans', () => {
  const places = samplePlaces(SPEC)
  const scans = drawScans(SPEC)

  it('are the same for the same seed and others for another', () => {
    expect(drawScans(SPEC)).toEqual(scans)
    const others = drawScans({ ...SPEC, seed: SPEC.seed + 1 })
    expect(others.map((scan) => scan.sphere)).toEqual(
      scans.map((scan) => scan.sphere),
    )
    expect(others[0]?.record).not.toEqual(scans[0]?.record)
  })

  it('carry the sphere that lies under each line', () => {
    expect(scans).toHaveLength(SPEC.scans)
    const depths = scanDepths(SPEC)
    scans.forEach((scan, index) => {
      expect(scan.depth).toBe(depths[index])
      expect(scan.sphere).toHaveLength(SPEC.samples)
      expect(scan.record).toHaveLength(SPEC.samples)
      scan.sphere.forEach((height, sample) => {
        expect(height).toBe(sphereHeight(places[sample] ?? 0, scan.depth))
      })
    })
    // The line through the centre reaches the top of the sphere.
    const through = scans.reduce((best, scan) =>
      Math.abs(scan.depth) < Math.abs(best.depth) ? scan : best,
    )
    expect(Math.max(...through.sphere)).toBeGreaterThan(0.99)
  })

  it('are flat and clean left of the sphere', () => {
    for (const scan of scans) {
      places.forEach((across, sample) => {
        if (across <= NOISE_FROM) {
          expect(scan.record[sample]).toBe(0)
        }
      })
    }
  })

  // The noise of a scan with the spread taken out, right of the sphere's
  // left edge: what the generator dealt, sample by sample.
  const dealt = scans.map((scan) =>
    scan.record.flatMap((value, sample) => {
      const spread = noiseSpread(SPEC, places[sample] ?? 0)
      return spread > 0 ? [(value - (scan.sphere[sample] ?? 0)) / spread] : []
    }),
  )

  it('remember the sample before as much as the pole says', () => {
    const memory = dealt.map((noise) => {
      let cross = 0
      let power = 0
      for (let sample = 1; sample < noise.length; sample += 1) {
        cross += (noise[sample] ?? 0) * (noise[sample - 1] ?? 0)
        power += (noise[sample] ?? 0) ** 2
      }
      return cross / power
    })
    expect(mean(memory)).toBeGreaterThan(SPEC.pole - 0.05)
    expect(mean(memory)).toBeLessThan(SPEC.pole + 0.05)
  })

  it('give each line noise of its own', () => {
    const shared: Array<number> = []
    for (let index = 1; index < dealt.length; index += 1) {
      const line = dealt[index] ?? []
      const before = dealt[index - 1] ?? []
      shared.push(
        mean(line.map((value, sample) => value * (before[sample] ?? 0))),
      )
    }
    // Neighbouring lines share nothing on average.
    expect(Math.abs(mean(shared))).toBeLessThan(0.1)
  })

  it('spread their noise as the law says, at every place along the line', () => {
    // Many short scans, to measure the spread across them at each sample.
    const many: ScanSpec = { ...SPEC, scans: 600, samples: 31 }
    const columns = samplePlaces(many)
    const drawn = drawScans(many)
    columns.forEach((across, sample) => {
      const law = noiseSpread(many, across)
      const noise = drawn.map(
        (scan) => (scan.record[sample] ?? 0) - (scan.sphere[sample] ?? 0),
      )
      const measured = Math.sqrt(mean(noise.map((value) => value * value)))
      if (law === 0) {
        expect(measured).toBe(0)
      } else {
        expect(measured).toBeGreaterThan(law * 0.85)
        expect(measured).toBeLessThan(law * 1.15)
      }
    })
  })
})
