import { describe, expect, it } from 'vitest'
import {
  CUTOFF_RANGE,
  DAYS_MAX,
  DENSITY_FULL,
  PILES_NARROW,
  PILES_RANGE,
  PILES_WIDE,
  pilesCutoff,
  pilesX,
  pilesY,
} from '@/components/figures/two-worlds-layout.ts'
import { normalPdf } from '@/domain/math/distributions.ts'
import {
  SCREEN,
  drawPatients,
  patientAverage,
} from '@/domain/math/screening.ts'

describe.each([
  ['wide', PILES_WIDE],
  ['narrow', PILES_NARROW],
])('the %s two-piles plot', (_name, layout) => {
  it('keeps the two means and every cutoff inside its axis', () => {
    for (const value of [
      SCREEN.anemicMean,
      SCREEN.healthyMean,
      CUTOFF_RANGE.min,
      CUTOFF_RANGE.max,
    ]) {
      expect(pilesX(layout, value)).toBeGreaterThan(layout.left)
      expect(pilesX(layout, value)).toBeLessThan(layout.right)
    }
    expect(pilesX(layout, PILES_RANGE.min)).toBe(layout.left)
    expect(pilesX(layout, PILES_RANGE.max)).toBe(layout.right)
  })

  it('reads the cutoff back on half units and keeps it in range', () => {
    for (const value of [22, 30, 49.5, 50, 77.5]) {
      expect(pilesCutoff(layout, pilesX(layout, value))).toBe(value)
    }
    expect(pilesCutoff(layout, -999)).toBe(CUTOFF_RANGE.min)
    expect(pilesCutoff(layout, 9999)).toBe(CUTOFF_RANGE.max)
  })

  it('uses one height scale for every number of days', () => {
    const peak = (days: number) =>
      normalPdf(0, 0, SCREEN.sigma / Math.sqrt(days))
    // The narrowest pile reaches the top of the frame, and no pile is cut.
    expect(pilesY(layout, peak(DAYS_MAX))).toBeCloseTo(layout.top, 9)
    for (let days = 1; days <= DAYS_MAX; days += 1) {
      expect(peak(days)).toBeLessThanOrEqual(DENSITY_FULL + 1e-12)
    }
    // Heights are proportional to densities: a pile of four days stands
    // twice as tall as a pile of one, and it is half as wide.
    const one = layout.axis - pilesY(layout, peak(1))
    const four = layout.axis - pilesY(layout, peak(4))
    expect(four / one).toBeCloseTo(2, 9)
    expect(one).toBeGreaterThan(40)
  })

  it('draws the patients on the scale of the piles, under the axis', () => {
    const patients = drawPatients(126, 20, DAYS_MAX)
    for (const patient of patients) {
      for (const days of [1, 4, 9]) {
        const x = pilesX(layout, patientAverage(patient, days))
        expect(x).toBeGreaterThan(layout.left)
        expect(x).toBeLessThan(layout.right)
      }
    }
    expect(layout.rowAnemic).toBeGreaterThan(layout.axis + 28)
    expect(layout.rowHealthy).toBeGreaterThan(
      layout.rowAnemic + 2 * layout.mark,
    )
    expect(layout.countsSecond ?? layout.counts).toBeLessThan(layout.height - 4)
  })
})
