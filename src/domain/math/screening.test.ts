import { describe, expect, it } from 'vitest'
import {
  SCREEN,
  countMistakes,
  cutoffStops,
  drawPatients,
  homeReadings,
  patientAverage,
  screeningLikelihoodRatio,
  screeningRates,
} from '@/domain/math/screening.ts'

describe('the fixed patients of the home page', () => {
  const readings = homeReadings()
  const stops = cutoffStops(
    readings.map((reading) => reading.value),
    6,
  )

  it('are six of each group, always the same', () => {
    const sorted = (anemic: boolean) =>
      readings
        .filter((reading) => reading.anemic === anemic)
        .map((reading) => reading.value)
        .sort((a, b) => a - b)
    expect(sorted(true)).toEqual([32, 35, 43, 46, 52, 58])
    expect(sorted(false)).toEqual([45, 48, 51, 56, 60, 77])
  })

  it('leave no cutoff without a mistake', () => {
    const totals = stops.map((cutoff) => {
      const counts = countMistakes(readings, cutoff)
      return counts.alarms + counts.misses
    })
    expect(Math.min(...totals)).toBe(3)
    expect(totals.every((total) => total > 0)).toBe(true)
  })

  it('change one classification at every step of the cutoff', () => {
    expect(stops).toHaveLength(readings.length + 1)
    for (let index = 1; index < stops.length; index += 1) {
      const before = countMistakes(readings, stops[index - 1] ?? 0)
      const after = countMistakes(readings, stops[index] ?? 0)
      // One patient changed side: one count moved by one.
      expect(
        Math.abs(after.alarms - before.alarms) +
          Math.abs(after.misses - before.misses),
      ).toBe(1)
    }
  })

  it('count what the marks show at the opening cutoff', () => {
    expect(stops).toContain(49.5)
    expect(countMistakes(readings, 49.5)).toEqual({
      alarms: 2,
      misses: 2,
      anemic: 6,
      healthy: 6,
    })
  })
})

describe('cutoffStops', () => {
  it('stands outside the readings and between each pair of neighbours', () => {
    expect(cutoffStops([40, 30, 33], 5)).toEqual([25, 31.5, 36.5, 45])
  })

  it('gives readings that coincide one gap', () => {
    expect(cutoffStops([30, 30, 40], 5)).toEqual([25, 35, 45])
  })

  it('has no stop without readings', () => {
    expect(cutoffStops([], 5)).toEqual([])
  })
})

describe('patients with several days of readings', () => {
  const patients = drawPatients(40, 20, 16)

  it('alternate between the two groups', () => {
    expect(patients).toHaveLength(40)
    expect(patients.filter((patient) => patient.anemic)).toHaveLength(20)
    expect(patients[0]?.anemic).toBe(true)
    expect(patients[1]?.anemic).toBe(false)
  })

  it('average the first days only, so more days keep the earlier readings', () => {
    const patient = patients[0]
    if (patient === undefined) {
      throw new Error('no patient')
    }
    expect(patientAverage(patient, 1)).toBe(patient.days[0])
    expect(patientAverage(patient, 2)).toBeCloseTo(
      ((patient.days[0] ?? 0) + (patient.days[1] ?? 0)) / 2,
      12,
    )
  })

  it('bring every average closer to its group as the days add up', () => {
    const distance = (days: number) =>
      patients.reduce(
        (total, patient) =>
          total +
          Math.abs(
            patientAverage(patient, days) -
              (patient.anemic ? SCREEN.anemicMean : SCREEN.healthyMean),
          ),
        0,
      ) / patients.length
    // The mean distance of a Gaussian is σ√(2/π): 8.8 for one day.
    expect(distance(1)).toBeGreaterThan(6)
    expect(distance(16)).toBeLessThan(distance(1) / 2.5)
  })
})

describe('screeningRates', () => {
  it('makes both mistakes equally likely halfway between the means', () => {
    const { falseAlarm, miss } = screeningRates(50, 1)
    expect(falseAlarm).toBeCloseTo(miss, 12)
    expect(falseAlarm).toBeCloseTo(0.2335, 3)
  })

  it('lowers both mistakes with more days when the cutoff sits between the means', () => {
    for (const cutoff of [44, 50, 56]) {
      const one = screeningRates(cutoff, 1)
      const nine = screeningRates(cutoff, 9)
      expect(nine.falseAlarm).toBeLessThan(one.falseAlarm)
      expect(nine.miss).toBeLessThan(one.miss)
    }
  })

  it('raises the misses with more days when the cutoff sits below both means', () => {
    const misses = [1, 4, 9, 16].map((days) => screeningRates(30, days).miss)
    expect(misses[0]).toBeCloseTo(0.862, 2)
    for (let index = 1; index < misses.length; index += 1) {
      expect(misses[index]).toBeGreaterThan(misses[index - 1] ?? 1)
    }
    expect(misses.at(-1)).toBeGreaterThan(0.9999)
  })

  it('raises the false alarms with more days when the cutoff sits above both means', () => {
    const alarms = [1, 4, 9, 16].map(
      (days) => screeningRates(70, days).falseAlarm,
    )
    for (let index = 1; index < alarms.length; index += 1) {
      expect(alarms[index]).toBeGreaterThan(alarms[index - 1] ?? 1)
    }
  })

  it('trades one mistake for the other as the cutoff moves', () => {
    const low = screeningRates(46, 1)
    const high = screeningRates(54, 1)
    expect(high.miss).toBeLessThan(low.miss)
    expect(high.falseAlarm).toBeGreaterThan(low.falseAlarm)
  })
})

describe('screeningLikelihoodRatio', () => {
  it('is 1 where the two densities cross, halfway between the means', () => {
    expect(screeningLikelihoodRatio(50, 1)).toBeCloseTo(1, 12)
    expect(screeningLikelihoodRatio(50, 9)).toBeCloseTo(1, 12)
  })

  it('favours anemia below the crossing, more so with more days', () => {
    expect(screeningLikelihoodRatio(46, 1)).toBeCloseTo(1.697, 2)
    expect(screeningLikelihoodRatio(46, 4)).toBeCloseTo(8.3, 1)
    expect(screeningLikelihoodRatio(54, 1)).toBeLessThan(1)
  })
})
