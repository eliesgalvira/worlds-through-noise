import { describe, expect, it } from 'vitest'
import {
  DETECTOR_REACH,
  GRIP_SPREADS,
  PLANE_NARROW,
  PLANE_WIDE,
  SCORES_NARROW,
  SCORES_WIDE,
  SCORE_BIN,
  SCORE_RANGE,
  STACK_MAX,
  TRIALS_EACH,
  TRIALS_SEED,
  gripAt,
  lawHeight,
  planePoint,
  planeVector,
  scoreX,
  shareUnder,
  stackTrials,
} from '@/components/figures/whiten-layout.ts'
import {
  LARGEST_UNIT,
  cells,
  hits,
  rowBand,
  rowOfNames,
  rowWithNote,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import { normalPdf } from '@/domain/math/distributions.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'
import {
  COLORED_NOISE,
  PULSE_SHIFT,
  bestDetector,
  drawTrials,
  gap,
  measuredGap,
  scoreInWidths,
  whiten,
} from '@/domain/math/whitening.ts'

const trials = drawTrials(TRIALS_SEED, TRIALS_EACH, COLORED_NOISE, PULSE_SHIFT)
const direction = (degrees: number): Vector2 => [
  Math.cos((degrees * Math.PI) / 180),
  Math.sin((degrees * Math.PI) / 180),
]
const scoresOf = (h: Vector2) => ({
  alone: trials.alone.map((x) =>
    scoreInWidths(COLORED_NOISE, PULSE_SHIFT, h, x),
  ),
  pulse: trials.pulse.map((x) =>
    scoreInWidths(COLORED_NOISE, PULSE_SHIFT, h, x),
  ),
})

describe.each([
  ['wide', PLANE_WIDE],
  ['narrow', PLANE_NARROW],
])('the %s plane', (_name, layout) => {
  it('has one scale on both axes and reads a vector back from a point', () => {
    const a = planePoint(layout, [0, 0])
    const b = planePoint(layout, [1, 0])
    const c = planePoint(layout, [0, 1])
    expect(b.x - a.x).toBe(layout.scale)
    expect(a.y - c.y).toBe(layout.scale)
    const back = planeVector(layout, planePoint(layout, [1.3, -2.1]))
    expect(back[0]).toBeCloseTo(1.3, 12)
    expect(back[1]).toBeCloseTo(-2.1, 12)
  })

  it('keeps every trial inside at every share of whitening, with no rescaling', () => {
    for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      for (const x of [...trials.alone, ...trials.pulse]) {
        const p = planePoint(layout, whiten(COLORED_NOISE, x, t))
        expect(p.x).toBeGreaterThan(8)
        expect(p.x).toBeLessThan(layout.width - 8)
        // Under the rows of names: the plane begins at its top.
        expect(p.y).toBeGreaterThan(layout.top + 4)
        expect(p.y).toBeLessThan(layout.height - 8)
      }
    }
  })

  it('keeps the end of the detector inside, whichever way it points', () => {
    for (let degrees = 0; degrees < 360; degrees += 5) {
      const d = direction(degrees)
      const p = planePoint(layout, [
        DETECTOR_REACH * d[0],
        DETECTOR_REACH * d[1],
      ])
      expect(p.x).toBeGreaterThan(22)
      expect(p.x).toBeLessThan(layout.width - 22)
      expect(p.y).toBeGreaterThan(layout.top + 22)
      expect(p.y).toBeLessThan(layout.height - 22)
    }
  })

  it('gives the squeeze a grip with room to travel, inside the plane', () => {
    const open = planePoint(layout, gripAt(COLORED_NOISE, 0))
    const round = planePoint(layout, gripAt(COLORED_NOISE, 1))
    expect(Math.hypot(open.x - round.x, open.y - round.y)).toBeGreaterThan(48)
    for (const p of [open, round]) {
      expect(p.x).toBeGreaterThan(22)
      expect(p.x).toBeLessThan(layout.width - 22)
      expect(p.y).toBeGreaterThan(layout.top + 22)
    }
  })
})

describe('the grip of the squeeze', () => {
  it('stands on the loud axis, as many spreads out at every share', () => {
    for (const t of [0, 0.5, 1]) {
      const grip = gripAt(COLORED_NOISE, t)
      expect(Math.atan2(grip[1], grip[0])).toBeCloseTo(COLORED_NOISE.angle, 12)
      expect(Math.hypot(grip[0], grip[1])).toBeCloseTo(
        GRIP_SPREADS * COLORED_NOISE.loud ** (1 - t),
        12,
      )
    }
  })

  it('reads the share of whitening back from where it is dropped', () => {
    for (const t of [0, 0.25, 0.6, 1]) {
      expect(shareUnder(COLORED_NOISE, gripAt(COLORED_NOISE, t))).toBeCloseTo(
        t,
        12,
      )
    }
    expect(shareUnder(COLORED_NOISE, [40, 20])).toBe(0)
    expect(shareUnder(COLORED_NOISE, [0, 0])).toBe(1)
    expect(shareUnder(COLORED_NOISE, [-3, -2])).toBe(1)
  })
})

describe.each([
  ['wide', SCORES_WIDE],
  ['narrow', SCORES_NARROW],
])('the %s strip of scores', (_name, layout) => {
  it('holds both piles at the widest gap, three widths to each side', () => {
    const widest = gap(
      COLORED_NOISE,
      PULSE_SHIFT,
      bestDetector(COLORED_NOISE, PULSE_SHIFT),
    )
    expect(SCORE_RANGE.min).toBeLessThanOrEqual(-3)
    expect(SCORE_RANGE.max).toBeGreaterThanOrEqual(widest + 3)
    expect(scoreX(layout, SCORE_RANGE.min)).toBe(layout.left)
    expect(scoreX(layout, SCORE_RANGE.max)).toBe(layout.right)
  })

  it('gives a full stack its room under the row above', () => {
    const tall = STACK_MAX * layout.pitch
    expect(layout.rowPulse - tall).toBeGreaterThan(40)
    expect(layout.rowNoise - tall).toBeGreaterThan(layout.rowPulse + 12)
    expect(layout.axis).toBeGreaterThan(layout.rowNoise)
    expect(layout.measure).toBeLessThan(layout.height - 20)
  })

  it('keeps neighbouring stacks apart', () => {
    const step = scoreX(layout, SCORE_BIN) - scoreX(layout, 0)
    expect(step).toBeGreaterThan(2 * layout.dot + 1)
    expect(layout.pitch).toBeGreaterThan(2 * layout.dot)
  })

  it('draws the law on the scale of the stacks', () => {
    // Where the law expects four trials in a stack, it stands four places high.
    const density = 4 / (TRIALS_EACH * SCORE_BIN)
    expect(lawHeight(layout, TRIALS_EACH, density)).toBeCloseTo(
      4 * layout.pitch,
      9,
    )
    const peak = lawHeight(layout, TRIALS_EACH, normalPdf(0, 0, 1))
    expect(peak).toBeLessThan(STACK_MAX * layout.pitch)
  })
})

describe('stacking the trials of the figure', () => {
  it('places every trial: none off the axis, none above a full stack', () => {
    for (let degrees = 0; degrees < 360; degrees += 1) {
      const scores = scoresOf(direction(degrees))
      for (const set of [scores.alone, scores.pulse]) {
        const stacks = stackTrials(set)
        expect(stacks.offAxis).toBe(0)
        expect(stacks.overflow).toBe(0)
        expect(stacks.placed).toHaveLength(TRIALS_EACH)
        expect(stacks.tallest).toBeLessThanOrEqual(STACK_MAX)
      }
    }
  })

  it('counts what it cannot draw instead of dropping it silently', () => {
    const crowded = stackTrials([
      ...Array.from({ length: STACK_MAX + 3 }, () => 0.01),
      SCORE_RANGE.max + 1,
      SCORE_RANGE.min - 0.2,
    ])
    expect(crowded.placed).toHaveLength(STACK_MAX)
    expect(crowded.overflow).toBe(3)
    expect(crowded.offAxis).toBe(2)
    expect(crowded.tallest).toBe(STACK_MAX + 3)
  })

  it('stacks in the order given, from the row up', () => {
    const stacks = stackTrials([0.1, 0.12, 0.6, 0.11])
    expect(stacks.placed.map((trial) => trial.level)).toEqual([0, 1, 0, 2])
    expect(stacks.placed.map((trial) => trial.at)).toEqual([0, 0, 0.5, 0])
  })

  it('shows a gap close to the model along the pulse and at the best aim', () => {
    const along = scoresOf(direction(75))
    expect(
      Math.abs(
        measuredGap(along.alone, along.pulse) -
          gap(COLORED_NOISE, PULSE_SHIFT, direction(75)),
      ),
    ).toBeLessThan(0.05)
    const best = bestDetector(COLORED_NOISE, PULSE_SHIFT)
    const atBest = scoresOf(best)
    expect(
      Math.abs(
        measuredGap(atBest.alone, atBest.pulse) -
          gap(COLORED_NOISE, PULSE_SHIFT, best),
      ),
    ).toBeLessThan(0.05)
  })
})

describe.each([
  ['wide', PLANE_WIDE, 1.1],
  ['narrow', PLANE_NARROW, LARGEST_UNIT],
  ['narrow, on a phone 390 px wide', PLANE_NARROW, 1.06],
] as const)('the rows over the %s plane', (_name, layout, unit) => {
  const small = widestLabelMetrics(10, unit)
  const gap = 2 * small.charWidth

  it('stand over the plane, one under the other', () => {
    const names = rowBand(layout.names, small)
    const readings = rowBand(layout.readings, small)
    expect(names[0]).toBeGreaterThanOrEqual(0)
    expect(names[1]).toBeLessThanOrEqual(readings[0])
    expect(readings[1]).toBeLessThanOrEqual(layout.top)
  })

  it('hold the names of what is drawn in the plane, and of its two samples', () => {
    for (const { names, notes } of [
      {
        names: [['noise', '→ pulse', 'widest gap']],
        notes: ['x[0] →  x[1] ↑', 'x[0] → x[1] ↑'],
      },
      {
        names: [
          ['noise, now round', '→ whitened pulse', 'widest gap'],
          ['round noise', '→ whitened pulse', 'widest gap'],
          ['noise', '→ pulse', 'widest gap'],
        ],
        notes: [],
      },
    ]) {
      const row = rowWithNote(
        names,
        notes,
        6,
        layout.width - 6,
        layout.names,
        gap,
        small,
      )
      const boxes = [
        ...row.names.map((name) => textBox(name.spot, cells(name.text), small)),
        ...(row.note === null
          ? []
          : [textBox(row.note.spot, cells(row.note.text), small)]),
      ]
      expect(row.names).toHaveLength(3)
      expect(row.note === null).toBe(notes.length === 0)
      for (const [index, box] of boxes.entries()) {
        expect(box.left).toBeGreaterThanOrEqual(6 - 1e-9)
        expect(box.right).toBeLessThanOrEqual(layout.width - 6 + 1e-9)
        for (const other of boxes.slice(index + 1)) {
          expect(hits(box, other)).toBe(false)
        }
      }
    }
  })

  it('hold what the learner reads off the plane', () => {
    const row = rowOfNames(
      [
        ['shadow 12.96 widths', 'angle 179.9°'],
        ['12.96 widths', '179.9°'],
      ],
      6,
      layout.width - 6,
      layout.readings,
      gap,
      small,
    )
    expect(row.map((name) => name.text)).toEqual([
      'shadow 12.96 widths',
      'angle 179.9°',
    ])
    const last = row.at(-1)
    expect(
      last === undefined
        ? 0
        : textBox(last.spot, cells(last.text), small).right,
    ).toBeLessThanOrEqual(layout.width - 6)
  })
})
