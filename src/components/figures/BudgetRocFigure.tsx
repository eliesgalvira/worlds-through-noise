import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  BUDGET_PILES_NARROW,
  BUDGET_PILES_WIDE,
  BUDGET_RANGE,
  PEAK,
  ROC_NARROW,
  ROC_WIDE,
  SAMPLES_MAX,
  STATISTIC_RANGE,
  densityY,
  rocBudget,
  rocX,
  rocY,
  statisticAt,
  statisticX,
} from '@/components/figures/budget-roc-layout.ts'
import type {
  PilesLayout,
  RocLayout,
} from '@/components/figures/budget-roc-layout.ts'
import {
  CONTEXT_OPACITY,
  clamp,
  formatNumber,
  formatPercentValue,
  linePath,
  minusSign,
  percentInMath,
} from '@/components/figures/figure-utils.ts'
import {
  around,
  dotBox,
  firm,
  padded,
  pickSpot,
  segmentBoxes,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box, Spot } from '@/components/figures/label-layout.ts'
import {
  CompareButton,
  NextStepButton,
  PredictionQuestion,
  PredictionResult,
} from '@/components/figures/scene.tsx'
import {
  FigureShell,
  Hatch,
  Plot,
  ReadoutRow,
} from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import { Button } from '@/components/ui/button.tsx'
import { linspace, normalPdf } from '@/domain/math/distributions.ts'
import { qFunc } from '@/domain/math/kernel.ts'
import {
  leastErrorThreshold,
  operatingPoint,
  rocSlope,
  separationOf,
  thresholdForBudget,
  weightedErrors,
} from '@/domain/math/roc.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'spend' | 'energy' | 'prior'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'spend', label: 'Spend the budget' },
  { id: 'energy', label: 'More samples' },
  { id: 'prior', label: 'Weigh by the prior' },
]

/** Samples the figure opens with. Each brings an ENR of 1, so ENR = N. */
const OPENING_SAMPLES = 4
const PER_SAMPLE = 1

const TITLE = 'What does a budget of false alarms buy?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  spend: {
    predict:
      'One number decides. With noise alone it is centred on 0, with the signal it is shifted right by $\\sqrt{\\mathrm{ENR}}$, and its spread is 1 either way. Above the threshold you declare a signal. The hatched red area is the noise that crosses, your false alarms. The green area is the signal that crosses, your detections. Drag the threshold and watch the point in the other plot.',
    compare:
      'Every threshold is one point, and together they draw this curve: all the exchanges of false alarms for detections that this sensor offers. The short green line is its slope where you stand, the detections one more false alarm would buy. It equals the ratio of the two heights at the threshold, the two dots on the dashed line. Under the axis the separation splits at the threshold into the two distances that set the two areas.',
  },
  energy: {
    predict:
      'The faint curve is that of the first step, with $N = 4$ samples. Each sample adds the same energy, so $\\mathrm{ENR} = N A^2/\\sigma^2$ grows with $N$. Here $A^2/\\sigma^2 = 1$, so $\\sqrt{\\mathrm{ENR}} = \\sqrt{N}$. Keep the budget where it is and double the samples.',
    compare:
      'The samples are still $N = 4$, so nothing has moved: the two curves lie on each other. The threshold stands where the budget puts it, and the noise pile alone sets it. Double the samples and compare again.',
  },
  prior: {
    predict:
      'Now count both mistakes at once. The signal is present a fraction $p$ of the time, so each pile is drawn at its own weight: $1 - p$ for the noise, $p$ for the signal. Hatched red is the false alarms and amber the misses. Under the axis the two add up to the error probability, as a share of all decisions. Move the threshold, the samples and the prior.',
    compare:
      'The green line stands where the two weighted piles cross: that threshold has the least error. In the other plot the dashed lines join points of equal error, all with slope $(1 - p)/p$, and the least error is where one of them just touches the curve. More samples shorten the amber part of the bar. The red part does not move.',
  },
}

const SPEND_PREDICTION: PredictionRecord = {
  question:
    'You may raise a false alarm 10 times in 100. Loosen the budget to 30 in 100. Do the extra false alarms buy as many detections as the first ones did?',
  options: [
    { label: 'Yes, the exchange rate is constant', correct: false },
    { label: 'No, each one buys fewer detections', correct: true },
    { label: 'More, the last ones are the cheapest', correct: false },
  ],
  answer:
    'The first false alarms are spent far to the right, where the signal pile towers over the noise pile, and each one buys many detections. Further in, the two piles are closer in height and the rate drops. That rate is the slope of the curve, and it equals the ratio of the two heights at the threshold, the likelihood ratio.',
}

const PRIOR_PREDICTION: PredictionRecord = {
  question:
    'The signal is present only 1 time in 5, and the budget stays at 10 false alarms in 100. Does more energy still lower the total error?',
  options: [
    { label: 'Only if the prior is known exactly', correct: false },
    {
      label: 'Yes, for any prior: fewer misses, same false alarms',
      correct: true,
    },
    { label: 'No, with a rare signal the false alarms decide', correct: false },
  ],
  answer:
    'With the budget fixed, energy appears in the misses only. The error is $P_e = (1-p)\\,\\alpha + p\\,(1 - P_D)$, and the misses, $1 - P_D = Q(d_M - Q^{-1}(\\alpha))$, fall as the distance $d_M$ grows. So more energy lowers the error for every prior between 0 and 1, whether it is known or not. What it cannot remove is the first term, the false alarms the budget allowed.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  spend: { scene: 'energy', label: 'Next: collect more samples' },
  energy: { scene: 'prior', label: 'Next: weigh the two mistakes' },
  prior: null,
}

const signed = (value: number, digits: number) =>
  minusSign(formatNumber(value, digits))

type Segment = {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

type PilesPlotProps = {
  readonly layout: PilesLayout
  readonly scene: Scene
  readonly threshold: number
  readonly samples: number
  readonly separation: number
  /** Separation before the samples changed, kept dimmed. */
  readonly before: number | null
  readonly prior: number
  readonly comparing: boolean
  readonly onThreshold: (threshold: number) => void
}

/** The two piles of the statistic, the threshold and what crosses it. */
function PilesPlot({
  layout,
  scene,
  threshold,
  samples,
  separation,
  before,
  prior,
  comparing,
  onThreshold,
}: PilesPlotProps) {
  const hatchId = `hatch-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const small = widestLabelMetrics(10, unit)
  const { left, right, axis } = layout
  const x = (value: number) => statisticX(layout, value)
  const y = (density: number) => densityY(layout, density)
  const weighted = scene === 'prior'
  const w0 = weighted ? 1 - prior : 1
  const w1 = weighted ? prior : 1
  const ghost =
    before !== null && Math.abs(before - separation) > 1e-9 ? before : null
  const grid = useMemo(
    () => linspace(STATISTIC_RANGE.min, STATISTIC_RANGE.max, 241),
    [],
  )
  const columnsAt = useMemo(
    () => linspace(STATISTIC_RANGE.min, STATISTIC_RANGE.max, 75),
    [],
  )
  const pile = (mean: number, weight: number) =>
    linePath(grid.map((v) => [x(v), y(weight * normalPdf(v, mean, 1))]))
  const area = (mean: number, weight: number, from: number, to: number) => {
    const inner = linspace(from, to, 90)
    return `${linePath(inner.map((v) => [x(v), y(weight * normalPdf(v, mean, 1))]))} L ${x(to).toFixed(1)} ${String(axis)} L ${x(from).toFixed(1)} ${String(axis)} Z`
  }
  const { pfa, pd } = operatingPoint(threshold, separation)
  const errors = weightedErrors(threshold, separation, prior)
  const tx = x(threshold)
  const lineTop = 22 + 4 * unit

  // What crosses the threshold is named over the dashed line.
  const summary = weighted
    ? [
        {
          text: `false alarms ${formatPercentValue(errors.falseAlarms)}`,
          ink: 'fill-false-alarm',
        },
        {
          text: `, misses ${formatPercentValue(errors.misses)}`,
          ink: 'fill-h1-ink',
        },
      ]
    : [
        { text: `spent ${formatPercentValue(pfa)}`, ink: 'fill-false-alarm' },
        { text: `, caught ${formatPercentValue(pd)}`, ink: 'fill-detection' },
      ]
  const summaryChars = summary.reduce((n, part) => n + part.text.length, 0)
  const summaryHalf = ((summaryChars + 1) * text.charWidth) / 2
  const summarySpot: Spot = {
    x: clamp(tx, 2 + summaryHalf, layout.width - 2 - summaryHalf),
    y: 16,
    anchor: 'middle',
  }

  // Each pile is named above everything drawn, as near its top as it fits.
  const envelope = (v: number) =>
    Math.max(
      w0 * normalPdf(v, 0, 1),
      w1 * normalPdf(v, separation, 1),
      ghost === null ? 0 : w1 * normalPdf(v, ghost, 1),
    )
  const taken: Array<Box> = [
    ...segmentBoxes(tx, lineTop, tx, axis, 4 * unit).map(firm),
    firm(padded(textBox(summarySpot, summaryChars, text), 2 * unit)),
    ...columnsAt.map((v) => ({
      left: x(v) - 2.5 * unit,
      top: y(envelope(v)) - 3 * unit,
      right: x(v) + 2.5 * unit,
      bottom: axis,
    })),
  ]
  const frame: Box = {
    left: 2,
    top: 4,
    right: layout.width - 2,
    bottom: axis - 2,
  }
  const nameSpots = (mean: number, weight: number, outward: 1 | -1) => {
    const spots: Array<{ readonly spot: Spot; readonly far: number }> = []
    for (let row = 0; row < 5; row += 1) {
      for (let k = -8; k <= 18; k += 1) {
        spots.push({
          spot: {
            x: x(mean) + outward * (k * 8 - 12) * unit,
            y: y(weight * PEAK) - (7 + 13 * row) * unit,
            anchor: outward === 1 ? 'start' : 'end',
          },
          far: Math.abs(k) * 8 + row * 13 + (k < 0 ? 4 : 0),
        })
      }
    }
    return spots.sort((a, b) => a.far - b.far).map((entry) => entry.spot)
  }
  const place = (candidates: ReadonlyArray<Spot>, chars: number): Spot => {
    const spot = pickSpot(candidates, chars, taken, frame, text, {
      x: frame.left,
      y: 40,
      anchor: 'start',
    })
    taken.push(firm(padded(textBox(spot, chars, text), 3 * unit)))
    return spot
  }
  const noiseName = 'noise only'
  const signalName = 'signal present'
  const noiseSpot = place(nameSpots(0, w0, -1), noiseName.length)
  const signalSpot = place(nameSpots(separation, w1, 1), signalName.length)

  // A measured distance under the axis: a bar with two ends and its value.
  const measure = (from: number, to: number, row: number, ink: string) => {
    const a = x(Math.min(from, to))
    const b = x(Math.max(from, to))
    return (
      <path
        d={`M ${a.toFixed(1)} ${String(row - 16)} v 8 M ${a.toFixed(1)} ${String(row - 12)} H ${b.toFixed(1)} M ${b.toFixed(1)} ${String(row - 16)} v 8`}
        fill="none"
        className={ink}
        strokeWidth={1.4}
      />
    )
  }
  const centred = (from: number, to: number, chars: number) => {
    const half = ((chars + 1) * small.charWidth) / 2
    return clamp((x(from) + x(to)) / 2, 2 + half, layout.width - 2 - half)
  }
  const apart =
    scene === 'spend'
      ? `√ENR = ${formatNumber(separation, 2)}`
      : `√ENR = √${String(samples)} = ${formatNumber(separation, 2)}`
  const first = `Q⁻¹(α) = ${formatNumber(threshold, 2)}`
  const second = `√ENR − Q⁻¹(α) = ${signed(separation - threshold, 2)}`

  // The error bar: its whole length is every decision made.
  const track = right - left
  const barRed = errors.falseAlarms * track
  const barAmber = errors.misses * track
  const bestThreshold = leastErrorThreshold(separation, prior)
  const best = weightedErrors(bestThreshold, separation, prior)
  const barTop = layout.rowTwo - 17

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The statistic with noise alone and with the signal, ${formatNumber(separation, 2)} spreads apart. The threshold at ${formatNumber(threshold, 2)} spends ${formatPercentValue(pfa)} of false alarms and catches ${formatPercentValue(pd)}.`}
      dragArea={{
        x: 0,
        y: layout.top - 24,
        width: layout.width,
        height: axis + 24 - (layout.top - 24),
      }}
      onDragPoint={(px) => {
        onThreshold(statisticAt(layout, px))
      }}
      handle={{
        x: tx,
        y: axis,
        label:
          'The threshold. Arrow keys move it by five hundredths of a spread.',
        valueText: `threshold ${formatNumber(threshold, 2)}, false alarms ${formatPercentValue(pfa)}, detections ${formatPercentValue(pd)}`,
        value: threshold,
        min: thresholdForBudget(BUDGET_RANGE.max),
        max: thresholdForBudget(BUDGET_RANGE.min),
        onNudge: (dx, dy) => {
          onThreshold(threshold + (dx + dy) * 0.05)
        },
      }}
      onUnit={setUnit}
    >
      <Hatch id={hatchId} className="stroke-false-alarm" />
      {weighted ? (
        <>
          <path
            d={area(separation, w1, STATISTIC_RANGE.min, threshold)}
            className="fill-h1"
            opacity={0.3}
          />
          <path
            d={area(0, w0, threshold, STATISTIC_RANGE.max)}
            fill={`url(#${hatchId})`}
          />
        </>
      ) : (
        <>
          <path
            d={area(separation, 1, threshold, STATISTIC_RANGE.max)}
            className="fill-detection"
            opacity={0.22}
          />
          <path
            d={area(0, 1, threshold, STATISTIC_RANGE.max)}
            fill={`url(#${hatchId})`}
          />
        </>
      )}
      {ghost === null ? null : (
        <path
          d={pile(ghost, w1)}
          fill="none"
          className="stroke-h1"
          strokeWidth={1.4}
          opacity={CONTEXT_OPACITY + 0.12}
        />
      )}
      <path
        d={pile(0, w0)}
        fill="none"
        className="stroke-h0"
        strokeWidth={1.9}
      />
      <path
        d={pile(separation, w1)}
        fill="none"
        className="stroke-h1"
        strokeWidth={1.9}
      />
      <line
        x1={left}
        y1={axis}
        x2={right}
        y2={axis}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      {/* The numbers sit a little lower than usual: the knob rests on the axis. */}
      <g className="fill-muted-foreground stroke-muted-foreground">
        {[-2, 0, 2, 4, 6].map((tick) => (
          <g key={tick}>
            <line
              x1={x(tick)}
              y1={axis}
              x2={x(tick)}
              y2={axis + 4}
              strokeWidth={1}
            />
            <text
              x={x(tick)}
              y={axis + 12 + 9 * unit}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {minusSign(String(tick))}
            </text>
          </g>
        ))}
      </g>
      <text
        x={noiseSpot.x}
        y={noiseSpot.y}
        textAnchor={noiseSpot.anchor}
        className="plot-halo fill-h0 font-mono plot-text-sm"
      >
        {noiseName}
      </text>
      <text
        x={signalSpot.x}
        y={signalSpot.y}
        textAnchor={signalSpot.anchor}
        className="plot-halo fill-h1-ink font-mono plot-text-sm"
      >
        {signalName}
      </text>
      <line
        x1={tx}
        y1={lineTop}
        x2={tx}
        y2={axis}
        className="stroke-threshold"
        strokeWidth={2}
        strokeDasharray="5 3"
      />
      <text
        x={summarySpot.x}
        y={summarySpot.y}
        textAnchor="middle"
        className="font-mono plot-text-sm"
      >
        {summary.map((part) => (
          <tspan key={part.ink} className={part.ink}>
            {part.text}
          </tspan>
        ))}
      </text>

      {/* How far apart the piles stand, in spreads of the noise. */}
      {measure(0, separation, layout.rowOne, 'stroke-h1')}
      <text
        x={centred(0, separation, apart.length)}
        y={layout.rowOne + 2 * unit}
        textAnchor="middle"
        className="fill-h1-ink font-mono plot-text-xs"
      >
        {apart}
      </text>

      {weighted ? (
        <>
          <rect
            x={left}
            y={barTop}
            width={track}
            height={10}
            fill="none"
            className="stroke-border"
            strokeWidth={1}
          />
          <rect
            x={left}
            y={barTop}
            width={barRed}
            height={10}
            className="fill-false-alarm"
          />
          <rect
            x={left + barRed}
            y={barTop}
            width={barAmber}
            height={10}
            className="fill-h1"
          />
          {comparing ? (
            <line
              data-layer="comparison"
              x1={left + best.total * track}
              y1={barTop - 5}
              x2={left + best.total * track}
              y2={barTop + 15}
              className="stroke-detection"
              strokeWidth={2}
            />
          ) : null}
          <text
            x={left}
            y={layout.rowThree - 6}
            className="font-mono plot-text-sm"
          >
            <tspan className="fill-foreground">
              error {formatPercentValue(errors.total)} ={' '}
            </tspan>
            <tspan className="fill-false-alarm">
              {formatPercentValue(errors.falseAlarms)}
            </tspan>
            <tspan className="fill-foreground"> + </tspan>
            <tspan className="fill-h1-ink">
              {formatPercentValue(errors.misses)}
            </tspan>
          </text>
          <text
            x={right}
            y={layout.rowThree - 6}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            100%
          </text>
          {comparing ? (
            <g data-layer="comparison">
              <line
                x1={x(bestThreshold)}
                y1={y(w0 * normalPdf(bestThreshold, 0, 1))}
                x2={x(bestThreshold)}
                y2={axis + 6}
                className="stroke-detection"
                strokeWidth={2}
              />
              <circle
                cx={x(bestThreshold)}
                cy={y(w0 * normalPdf(bestThreshold, 0, 1))}
                r={3.4}
                className="fill-detection stroke-card [r:calc(3.4px*var(--plot-px,1))]"
                strokeWidth={1}
              />
            </g>
          ) : null}
        </>
      ) : comparing ? (
        <g data-layer="comparison">
          {/* How well each case explains a value at the threshold. */}
          <circle
            cx={tx}
            cy={y(normalPdf(threshold, 0, 1))}
            r={3.4}
            className="fill-h0 stroke-card [r:calc(3.4px*var(--plot-px,1))]"
            strokeWidth={1}
          />
          <circle
            cx={tx}
            cy={y(normalPdf(threshold, separation, 1))}
            r={3.4}
            className="fill-h1 stroke-card [r:calc(3.4px*var(--plot-px,1))]"
            strokeWidth={1}
          />
          {measure(0, threshold, layout.rowTwo, 'stroke-false-alarm')}
          <text
            x={centred(0, threshold, first.length)}
            y={layout.rowTwo + 2 * unit}
            textAnchor="middle"
            className="fill-false-alarm font-mono plot-text-xs"
          >
            {first}
          </text>
          {measure(threshold, separation, layout.rowThree, 'stroke-detection')}
          <text
            x={centred(threshold, separation, second.length)}
            y={layout.rowThree + 2 * unit}
            textAnchor="middle"
            className="fill-detection font-mono plot-text-xs"
          >
            {second}
          </text>
        </g>
      ) : null}
      <circle
        data-mark="threshold"
        cx={tx}
        cy={axis}
        r={7}
        className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type RocPlotProps = {
  readonly layout: RocLayout
  readonly scene: Scene
  readonly threshold: number
  readonly separation: number
  readonly before: number | null
  readonly prior: number
  /** False-alarm budgets already tried at this separation. */
  readonly trail: ReadonlyArray<number>
  /** The whole curve is drawn: once compared, or once it is old news. */
  readonly showCurve: boolean
  readonly comparing: boolean
  readonly onBudget: (alpha: number) => void
}

/** Detections against false alarms: one point per threshold. */
function RocPlot({
  layout,
  scene,
  threshold,
  separation,
  before,
  prior,
  trail,
  showCurve,
  comparing,
  onBudget,
}: RocPlotProps) {
  const clipId = `clip-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const x = (pfa: number) => rocX(layout, pfa)
  const y = (pd: number) => rocY(layout, pd)
  const { left, bottom, size } = layout
  const point = operatingPoint(threshold, separation)
  const cursor = { x: x(point.pfa), y: y(point.pd) }
  const sweep = useMemo(() => linspace(-4.5, 8.5, 200), [])
  const curve = (d: number) =>
    linePath(sweep.map((t) => [x(qFunc(t)), y(qFunc(t - d))]))
  const ghost =
    before !== null && Math.abs(before - separation) > 1e-9 ? before : null
  // Where the same budget stood before the samples changed.
  const old =
    ghost === null
      ? null
      : (() => {
          const was = operatingPoint(threshold, ghost)
          return Math.abs(was.pd - point.pd) > 1e-6 ? was : null
        })()

  // The slope where you stand, as a short line through the point.
  const slope = rocSlope(threshold, separation)
  const run = 0.11 / Math.hypot(1, slope)
  const showTangent = comparing && scene === 'spend'
  const tangent: Segment = {
    x1: x(point.pfa - run),
    y1: y(point.pd - run * slope),
    x2: x(point.pfa + run),
    y2: y(point.pd + run * slope),
  }
  // Points of equal error lie on lines of slope (1 − p)/p. Each is drawn
  // where it crosses the square.
  const iso = (1 - prior) / prior
  const isoSegment = (pfa0: number, pd0: number): Segment | null => {
    const offset = pd0 - iso * pfa0
    const from = Math.max(0, -offset / iso)
    const to = Math.min(1, (1 - offset) / iso)
    return to > from
      ? {
          x1: x(from),
          y1: y(offset + iso * from),
          x2: x(to),
          y2: y(offset + iso * to),
        }
      : null
  }
  const weighing = comparing && scene === 'prior'
  const bestThreshold = leastErrorThreshold(separation, prior)
  const best = operatingPoint(bestThreshold, separation)
  const isoHere = weighing ? isoSegment(point.pfa, point.pd) : null
  const isoBest = weighing ? isoSegment(best.pfa, best.pd) : null

  const frame: Box = {
    left: left + 2,
    top: bottom - size + 2,
    right: left + size - 2,
    bottom: bottom - 2,
  }
  const lineBoxes = (segment: Segment | null) =>
    segment === null
      ? []
      : segmentBoxes(segment.x1, segment.y1, segment.x2, segment.y2, 4 * unit)
  const taken: Array<Box> = [
    firm(dotBox(cursor.x, cursor.y, 9 * unit)),
    ...segmentBoxes(cursor.x, cursor.y, cursor.x, bottom, 4 * unit),
    ...segmentBoxes(left, cursor.y, cursor.x, cursor.y, 4 * unit),
    ...(showCurve
      ? sweep.map((t) =>
          dotBox(x(qFunc(t)), y(qFunc(t - separation)), 4 * unit),
        )
      : trail.map((alpha) =>
          dotBox(
            x(alpha),
            y(qFunc(thresholdForBudget(alpha) - separation)),
            4 * unit,
          ),
        )),
    ...(ghost === null
      ? []
      : sweep.map((t) => dotBox(x(qFunc(t)), y(qFunc(t - ghost)), 3 * unit))),
    ...(old === null
      ? []
      : [
          firm(dotBox(x(old.pfa), y(old.pd), 7 * unit)),
          ...segmentBoxes(
            x(old.pfa),
            y(old.pd),
            cursor.x,
            cursor.y,
            4 * unit,
          ).map(firm),
        ]),
    ...(showTangent ? lineBoxes(tangent).map(firm) : []),
    ...lineBoxes(isoHere),
    ...lineBoxes(isoBest),
    ...(weighing ? [firm(dotBox(x(best.pfa), y(best.pd), 7 * unit))] : []),
  ]
  const place = (candidates: ReadonlyArray<Spot>, chars: number): Spot => {
    const spot = pickSpot(candidates, chars, taken, frame, text, {
      x: frame.right - 4 * unit,
      y: frame.bottom - 6 * unit,
      anchor: 'end',
    })
    taken.push(firm(padded(textBox(spot, chars, text), 3 * unit)))
    return spot
  }
  const beside = (px: number, py: number, gap: number) =>
    [1, 2.2, 3.4, 4.8, 6.4, 8.2].flatMap((r) =>
      around(px, py, r * gap * unit, text),
    )
  const hereName = `you: ${formatPercentValue(point.pfa)}, ${formatPercentValue(point.pd)}`
  const hereSpot = place(beside(cursor.x, cursor.y, 12), hereName.length)
  const slopeName = `slope ${formatNumber(slope, 2)}`
  const slopeSpot = showTangent
    ? place(beside(tangent.x2, tangent.y2, 10), slopeName.length)
    : null
  const gainName =
    old === null
      ? ''
      : `+${formatNumber((point.pd - old.pd) * 100, 1)} points caught`
  const gainSpot =
    comparing && old !== null
      ? place(beside(cursor.x, (cursor.y + y(old.pd)) / 2, 14), gainName.length)
      : null
  const bestName = `least error ${formatPercentValue(weightedErrors(bestThreshold, separation, prior).total)}`
  const bestSpot = weighing
    ? place(beside(x(best.pfa), y(best.pd), 12), bestName.length)
    : null

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Detections against false alarms. You are at ${formatPercentValue(point.pfa)} of false alarms and ${formatPercentValue(point.pd)} of detections.`}
      dragArea={{ x: left, y: bottom - size, width: size, height: size }}
      onDragPoint={(px) => {
        onBudget(rocBudget(layout, px))
      }}
      handle={{
        x: cursor.x,
        y: cursor.y,
        label:
          'Your operating point. Arrow keys spend or save half a point of false alarms.',
        valueText: `false alarms ${formatPercentValue(point.pfa)}, detections ${formatPercentValue(point.pd)}`,
        value: point.pfa,
        min: BUDGET_RANGE.min,
        max: BUDGET_RANGE.max,
        onNudge: (dx, dy) => {
          onBudget(point.pfa + (dx + dy) * 0.005)
        },
      }}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={left} y={bottom - size} width={size} height={size} />
        </clipPath>
      </defs>
      <line
        x1={left}
        y1={bottom}
        x2={left + size}
        y2={bottom - size}
        className="stroke-border"
        strokeWidth={1}
        strokeDasharray="3 4"
      />
      <g clipPath={`url(#${clipId})`}>
        {ghost === null ? null : (
          <path
            d={curve(ghost)}
            fill="none"
            className="stroke-foreground"
            strokeWidth={1.4}
            opacity={CONTEXT_OPACITY + 0.1}
          />
        )}
        {showCurve ? (
          <path
            data-layer={
              comparing && scene !== 'prior' ? 'comparison' : undefined
            }
            d={curve(separation)}
            fill="none"
            className="stroke-foreground"
            strokeWidth={2}
          />
        ) : (
          trail.map((alpha) => (
            <circle
              key={alpha}
              cx={x(alpha)}
              cy={y(qFunc(thresholdForBudget(alpha) - separation))}
              r={1.7}
              className="fill-foreground [r:calc(1.7px*var(--plot-px,1))]"
            />
          ))
        )}
        {showTangent ? (
          <line
            data-layer="comparison"
            {...tangent}
            className="stroke-detection"
            strokeWidth={2.4}
          />
        ) : null}
        {isoHere === null ? null : (
          <line
            data-layer="comparison"
            {...isoHere}
            className="stroke-cursor"
            strokeWidth={1.2}
            strokeDasharray="5 3"
          />
        )}
        {isoBest === null ? null : (
          <line
            data-layer="comparison"
            {...isoBest}
            className="stroke-detection"
            strokeWidth={1.2}
            strokeDasharray="5 3"
          />
        )}
      </g>
      <line
        x1={left}
        y1={bottom}
        x2={left + size}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={bottom}
        x2={left}
        y2={bottom - size}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <g className="fill-muted-foreground stroke-muted-foreground">
        {[0, 0.5, 1].map((tick) => (
          <g key={tick}>
            <line
              x1={x(tick)}
              y1={bottom}
              x2={x(tick)}
              y2={bottom + 4}
              strokeWidth={1}
            />
            <text
              x={x(tick)}
              y={bottom + 5 + 9 * unit}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {String(tick)}
            </text>
            {tick === 0 ? null : (
              <>
                <line
                  x1={left - 4}
                  y1={y(tick)}
                  x2={left}
                  y2={y(tick)}
                  strokeWidth={1}
                />
                <text
                  x={left - 6}
                  y={y(tick) + 3 * unit}
                  textAnchor="end"
                  stroke="none"
                  className="font-mono plot-text-xs"
                >
                  {String(tick)}
                </text>
              </>
            )}
          </g>
        ))}
      </g>
      <text
        x={left + size}
        y={bottom + 7 + 21 * unit}
        textAnchor="end"
        className="fill-false-alarm font-mono plot-text-xs"
      >
        false alarms spent →
      </text>
      <text
        x={left}
        y={bottom - size - 8}
        className="fill-detection font-mono plot-text-xs"
      >
        ↑ detections caught
      </text>
      {/* The two areas of the other plot, carried to the two axes. */}
      <line
        x1={cursor.x}
        y1={cursor.y}
        x2={cursor.x}
        y2={bottom}
        className="stroke-false-alarm"
        strokeWidth={1.1}
        strokeDasharray="3 3"
      />
      <line
        x1={left}
        y1={cursor.y}
        x2={cursor.x}
        y2={cursor.y}
        className="stroke-detection"
        strokeWidth={1.1}
        strokeDasharray="3 3"
      />
      {old === null ? null : (
        <>
          {comparing ? (
            <line
              data-layer="comparison"
              x1={x(old.pfa)}
              y1={y(old.pd)}
              x2={cursor.x}
              y2={cursor.y}
              className="stroke-detection"
              strokeWidth={3}
            />
          ) : null}
          <circle
            cx={x(old.pfa)}
            cy={y(old.pd)}
            r={4}
            className="fill-card stroke-foreground [r:calc(4px*var(--plot-px,1))]"
            strokeWidth={1.4}
          />
        </>
      )}
      {weighing ? (
        <circle
          data-layer="comparison"
          cx={x(best.pfa)}
          cy={y(best.pd)}
          r={4.4}
          className="fill-detection stroke-card [r:calc(4.4px*var(--plot-px,1))]"
          strokeWidth={1.2}
        />
      ) : null}
      <circle
        data-mark="point"
        cx={cursor.x}
        cy={cursor.y}
        r={6}
        className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
      {slopeSpot === null ? null : (
        <text
          data-layer="comparison"
          x={slopeSpot.x}
          y={slopeSpot.y}
          textAnchor={slopeSpot.anchor}
          className="plot-halo fill-detection font-mono plot-text-sm"
        >
          {slopeName}
        </text>
      )}
      {gainSpot === null ? null : (
        <text
          data-layer="comparison"
          x={gainSpot.x}
          y={gainSpot.y}
          textAnchor={gainSpot.anchor}
          className="plot-halo fill-detection font-mono plot-text-sm"
        >
          {gainName}
        </text>
      )}
      {bestSpot === null ? null : (
        <text
          data-layer="comparison"
          x={bestSpot.x}
          y={bestSpot.y}
          textAnchor={bestSpot.anchor}
          className="plot-halo fill-detection font-mono plot-text-sm"
        >
          {bestName}
        </text>
      )}
      <text
        x={hereSpot.x}
        y={hereSpot.y}
        textAnchor={hereSpot.anchor}
        className="plot-halo fill-cursor font-mono plot-text-sm"
      >
        {hereName}
      </text>
    </Plot>
  )
}

type BudgetRocFigureProps = {
  /** The module's prediction, staged in the step of the samples. */
  readonly prediction: PredictionRecord
}

function BudgetRocFigure({ prediction }: BudgetRocFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('spend')
  const [alpha, setAlpha] = useState(0.1)
  const [samplesSet, setSamplesSet] = useState(OPENING_SAMPLES)
  const [prior, setPrior] = useState(0.2)
  const [trails, setTrails] = useState<
    Readonly<Record<string, ReadonlyArray<number>>>
  >({})
  const comparing = stage === 'compare'

  // Each step changes one condition: the samples, then the weights.
  const samples = scene === 'spend' ? OPENING_SAMPLES : samplesSet
  const opening = separationOf(OPENING_SAMPLES, PER_SAMPLE)
  const separation = separationOf(samples, PER_SAMPLE)
  const before = scene === 'energy' ? opening : null
  const threshold = thresholdForBudget(alpha)
  const point = operatingPoint(threshold, separation)
  const errors = weightedErrors(threshold, separation, prior)
  const enr = samples * PER_SAMPLE

  // Every budget tried leaves its point behind, until the curve is shown.
  const trailKey = String(samples)
  const spend = (next: number) => {
    const visited = Math.round(alpha * 100) / 100
    setTrails((current) => {
      const list = current[trailKey] ?? []
      return list.includes(visited)
        ? current
        : { ...current, [trailKey]: [...list, visited] }
    })
    setAlpha(clamp(next, BUDGET_RANGE.min, BUDGET_RANGE.max))
  }
  const pct = percentInMath

  const gate =
    scene === 'spend'
      ? SPEND_PREDICTION
      : scene === 'energy'
        ? prediction
        : PRIOR_PREDICTION
  const options = gate.options ?? []
  const old = operatingPoint(threshold, opening)
  const doubled = weightedErrors(
    threshold,
    separationOf(2 * samples, PER_SAMPLE),
    prior,
  )
  const bestThreshold = leastErrorThreshold(separation, prior)
  const best = weightedErrors(bestThreshold, separation, prior)
  const measured =
    scene === 'spend'
      ? `At a budget of $${pct(point.pfa)}$ the threshold stands at $${formatNumber(threshold, 2)}$ spreads and catches $${pct(point.pd)}$. Around a budget of $10\\%$ one more point of false alarm buys $${formatNumber(rocSlope(thresholdForBudget(0.1), separation), 2)}$ points of detection. Around $30\\%$ it buys $${formatNumber(rocSlope(thresholdForBudget(0.3), separation), 2)}$.`
      : scene === 'energy'
        ? samples === OPENING_SAMPLES
          ? `The samples are still $N = ${String(samples)}$, so the point has not moved: $${pct(point.pfa)}$ spent, $${pct(point.pd)}$ caught. Double the samples and compare again.`
          : `With $N = ${String(samples)}$ the separation is $${formatNumber(separation, 2)}$ spreads. It was $${formatNumber(opening, 2)}$ with $N = ${String(OPENING_SAMPLES)}$. The false alarms stay at $${pct(point.pfa)}$ and the detections go from $${pct(old.pd)}$ to $${pct(point.pd)}$.`
        : `With $p = ${formatNumber(prior, 2)}$ the error is $${pct(errors.total)}$: $${pct(errors.falseAlarms)}$ of false alarms and $${pct(errors.misses)}$ of misses. With twice the samples and the same budget it would be $${pct(doubled.total)}$. No amount of energy removes the $${pct(errors.falseAlarms)}$ of false alarms. For this prior and these samples the least error is $${pct(best.total)}$, with the threshold at $${signed(bestThreshold, 2)}$.`
  const next = NEXT[scene]
  // What the comparison of the second step shows depends on which way the
  // samples went: the signal pile moves, the threshold does not.
  const factor = formatNumber(separation / opening, 2)
  const instruction =
    scene !== 'energy' || !comparing || samples === OPENING_SAMPLES
      ? PROMPTS[scene][stage]
      : samples > OPENING_SAMPLES
        ? `The signal pile moved away by a factor $${factor}$, the square root of $${String(samples)}/${String(OPENING_SAMPLES)}$, and the threshold stayed put, because the noise pile alone sets it. The point rose straight up, onto a new curve that bows further toward the corner. Under the axis the separation grew, and only its green part took the gain.`
        : `The signal pile moved closer by a factor $${factor}$, the square root of $${String(samples)}/${String(OPENING_SAMPLES)}$, and the threshold stayed put, because the noise pile alone sets it. The point sank straight down, onto a curve that bows less toward the corner. Under the axis the separation shrank, and only its green part took the loss.`

  return (
    <FigureShell
      title={TITLE}
      instruction={instruction}
      scenes={{
        id: figureId,
        steps: SCENES,
        current: scene,
        onChange: setScene,
      }}
      controls={
        <>
          <SliderControl
            label="False-alarm budget"
            variable="α"
            value={Math.round(alpha * 1000) / 10}
            min={BUDGET_RANGE.min * 100}
            max={BUDGET_RANGE.max * 100}
            step={0.5}
            meaning="The share of noise you let across. Or drag the threshold."
            onValueChange={(value) => {
              spend(value / 100)
            }}
            format={(value) => `${value.toFixed(1)}%`}
          />
          {scene === 'spend' ? null : (
            <SliderControl
              label="Samples"
              variable="N"
              value={samples}
              min={1}
              max={SAMPLES_MAX}
              step={1}
              meaning="Each sample adds the same energy: $\mathrm{ENR} = N A^2/\sigma^2$."
              onValueChange={setSamplesSet}
              format={(value) => `N = ${value.toFixed(0)}`}
            />
          )}
          {scene === 'prior' ? (
            <SliderControl
              label="Prior of the signal"
              variable="p"
              value={prior}
              min={0.05}
              max={0.95}
              step={0.05}
              meaning="How often the signal is really there."
              onValueChange={setPrior}
              format={(value) => value.toFixed(2)}
            />
          ) : null}
          <div className="flex w-full flex-wrap items-center gap-2 lg:justify-end">
            {scene === 'energy' ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={2 * samples > SAMPLES_MAX}
                onClick={() => {
                  setSamplesSet(2 * samples)
                }}
              >
                Double N
              </Button>
            ) : null}
            <CompareButton stage={stage} onCompare={compare} onRetry={retry} />
          </div>
          <PredictionResult
            stage={stage}
            options={options}
            choice={choice}
            measured={measured}
            answer={gate.answer}
          />
          {comparing && next !== null ? (
            <NextStepButton
              figureId={figureId}
              scene={next.scene}
              label={next.label}
              onGo={setScene}
            />
          ) : null}
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Threshold, in spreads of the noise"
            value={formatNumber(threshold, 2)}
            tone="cursor"
          />
          <ReadoutRow
            label="Separation $\sqrt{\mathrm{ENR}}$, and ENR in dB"
            value={`${formatNumber(separation, 2)}, ${formatNumber(10 * Math.log10(enr), 1)} dB`}
            tone="h1"
          />
          <ReadoutRow
            label="Detections $P_D$"
            value={formatPercentValue(point.pd)}
            tone="good"
          />
          {scene === 'prior' ? (
            <ReadoutRow
              label="Error probability $P_e$"
              value={formatPercentValue(errors.total)}
              tone="bad"
            />
          ) : null}
        </>
      }
    >
      <PredictionQuestion
        question={gate.question}
        options={options}
        choice={choice}
        settled={comparing}
        onChoose={choose}
      />
      {/* In a short window the plots keep the size the compact layouts are drawn for. */}
      <div className="grid gap-2 [--plot-max-h:max(55svh,16rem)] sm:grid-cols-2 sm:gap-3 md:grid-cols-[360fr_320fr]">
        <PilesPlot
          layout={compact ? BUDGET_PILES_NARROW : BUDGET_PILES_WIDE}
          scene={scene}
          threshold={threshold}
          samples={samples}
          separation={separation}
          before={before}
          prior={prior}
          comparing={comparing}
          onThreshold={(value) => {
            spend(qFunc(value))
          }}
        />
        <RocPlot
          layout={compact ? ROC_NARROW : ROC_WIDE}
          scene={scene}
          threshold={threshold}
          separation={separation}
          before={before}
          prior={prior}
          trail={trails[trailKey] ?? []}
          showCurve={comparing || scene === 'prior'}
          comparing={comparing}
          onBudget={spend}
        />
      </div>
    </FigureShell>
  )
}

export { BudgetRocFigure }
