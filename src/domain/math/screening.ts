/**
 * The anemia screen of the detection lesson. Blood ferritin reads
 * N(42, 11²) in an anemic patient and N(58, 11²) in a healthy one, so the
 * test calls anemia BELOW a cutoff. A decision may average the readings of
 * several days.
 */
import { normalCdf, normalPdf } from '@/domain/math/distributions.ts'
import { gaussian, makeRng } from '@/domain/math/kernel.ts'

export const SCREEN = {
  anemicMean: 42,
  healthyMean: 58,
  /** Spread of one daily reading, the same in both groups. */
  sigma: 11,
} as const

export type Patient = {
  readonly anemic: boolean
  /** One reading per day, in the order they were taken. */
  readonly days: ReadonlyArray<number>
}

/**
 * `each` anemic and `each` healthy patients with `days` daily readings,
 * drawn from the model in a fixed order: an anemic patient, then a healthy
 * one. The same seed always gives the same patients.
 */
export function drawPatients(
  seed: number,
  each: number,
  days: number,
): Array<Patient> {
  const rng = makeRng(seed)
  const patients: Array<Patient> = []
  for (let index = 0; index < each; index += 1) {
    for (const anemic of [true, false]) {
      const mean = anemic ? SCREEN.anemicMean : SCREEN.healthyMean
      patients.push({
        anemic,
        days: Array.from(
          { length: days },
          () => mean + SCREEN.sigma * gaussian(rng),
        ),
      })
    }
  }
  return patients
}

/** The average of a patient's first `days` readings. */
export function patientAverage(patient: Patient, days: number): number {
  const used = patient.days.slice(0, Math.max(1, days))
  return used.reduce((total, value) => total + value, 0) / used.length
}

export type ScreeningCounts = {
  /** Healthy patients below the cutoff: called anemic. */
  readonly alarms: number
  /** Anemic patients above the cutoff: called healthy. */
  readonly misses: number
  readonly healthy: number
  readonly anemic: number
}

/** What a cutoff does to a list of readings, one per patient. */
export function countMistakes(
  readings: ReadonlyArray<{
    readonly anemic: boolean
    readonly value: number
  }>,
  cutoff: number,
): ScreeningCounts {
  let alarms = 0
  let misses = 0
  let anemic = 0
  for (const reading of readings) {
    if (reading.anemic) {
      anemic += 1
      if (reading.value > cutoff) {
        misses += 1
      }
    } else if (reading.value < cutoff) {
      alarms += 1
    }
  }
  return { alarms, misses, anemic, healthy: readings.length - anemic }
}

export type ScreeningRates = {
  /** Pr{average below the cutoff | healthy}. */
  readonly falseAlarm: number
  /** Pr{average above the cutoff | anemic}. */
  readonly miss: number
}

/** The two error probabilities of a cutoff on the average of `days` readings. */
export function screeningRates(cutoff: number, days: number): ScreeningRates {
  const sd = SCREEN.sigma / Math.sqrt(days)
  return {
    falseAlarm: normalCdf(cutoff, SCREEN.healthyMean, sd),
    miss: 1 - normalCdf(cutoff, SCREEN.anemicMean, sd),
  }
}

/**
 * Likelihood ratio f(x | anemic) / f(x | healthy) of an average of `days`
 * readings: above 1 where anemia explains the value better.
 */
export function screeningLikelihoodRatio(value: number, days: number): number {
  const sd = SCREEN.sigma / Math.sqrt(days)
  return (
    normalPdf(value, SCREEN.anemicMean, sd) /
    normalPdf(value, SCREEN.healthyMean, sd)
  )
}
