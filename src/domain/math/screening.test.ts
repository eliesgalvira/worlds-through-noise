import { describe, expect, it } from 'vitest'
import {
  SCREEN,
  countMistakes,
  drawPatients,
  patientAverage,
  screeningLikelihoodRatio,
  screeningRates,
} from '@/domain/math/screening.ts'

describe('countMistakes', () => {
  // Two groups that overlap: the highest anemic reading is above the
  // lowest healthy one.
  const readings = [
    { anemic: true, value: 32 },
    { anemic: true, value: 46 },
    { anemic: true, value: 58 },
    { anemic: false, value: 45 },
    { anemic: false, value: 51 },
    { anemic: false, value: 77 },
  ]

  it('calls anemia below the cutoff and counts both kinds of mistake', () => {
    expect(countMistakes(readings, 49.5)).toEqual({
      alarms: 1,
      misses: 1,
      anemic: 3,
      healthy: 3,
    })
  })

  it('misses everyone below every reading and alarms everyone above them all', () => {
    expect(countMistakes(readings, 20)).toMatchObject({ alarms: 0, misses: 3 })
    expect(countMistakes(readings, 90)).toMatchObject({ alarms: 3, misses: 0 })
  })

  it('only trades one mistake for the other as the cutoff rises', () => {
    const cutoffs = [20, 40, 45.5, 48, 54, 60, 90]
    const counts = cutoffs.map((cutoff) => countMistakes(readings, cutoff))
    for (let index = 1; index < counts.length; index += 1) {
      expect(counts[index]?.misses).toBeLessThanOrEqual(
        counts[index - 1]?.misses ?? 0,
      )
      expect(counts[index]?.alarms).toBeGreaterThanOrEqual(
        counts[index - 1]?.alarms ?? 0,
      )
    }
    // Where the two groups overlap no cutoff is free of mistakes.
    expect(
      Math.min(...counts.map((count) => count.alarms + count.misses)),
    ).toBeGreaterThan(0)
  })

  it('counts the groups whatever the cutoff', () => {
    const patients = drawPatients(40, 20, 1).map((patient) => ({
      anemic: patient.anemic,
      value: patientAverage(patient, 1),
    }))
    for (const cutoff of [30, 50, 70]) {
      const counts = countMistakes(patients, cutoff)
      expect(counts.anemic).toBe(20)
      expect(counts.healthy).toBe(20)
      expect(counts.misses).toBeLessThanOrEqual(counts.anemic)
      expect(counts.alarms).toBeLessThanOrEqual(counts.healthy)
    }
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
