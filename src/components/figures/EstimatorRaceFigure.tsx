import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  CENTRE_RANGE,
  CENTRE_STEP,
  COUNT_MAX,
  DISTANCES_NARROW,
  DISTANCES_WIDE,
  DIVISOR_STEP,
  ERROR_MAX,
  ESTIMATES_NARROW,
  ESTIMATES_WIDE,
  ESTIMATE_MAX,
  PILE_BINS,
  SUM_MAX,
  barHeight,
  centreAt,
  divisorAt,
  divisorRange,
  divisorX,
  errorY,
  estimateX,
  readingX,
  rowY,
  sumNameRow,
  sumY,
  underCurve,
} from '@/components/figures/estimator-race-layout.ts'
import type {
  DistancesLayout,
  EstimatesLayout,
} from '@/components/figures/estimator-race-layout.ts'
import {
  CONTEXT_OPACITY,
  clamp,
  formatNumber,
  linePath,
  signedNumber,
} from '@/components/figures/figure-utils.ts'
import {
  around,
  besideLine,
  dotBox,
  firm,
  padded,
  pickSpot,
  segmentBoxes,
  spotCost,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box, Spot } from '@/components/figures/label-layout.ts'
import {
  PredictionQuestion,
  SceneOutcome,
} from '@/components/figures/scene.tsx'
import {
  AxisTicks,
  AxisTicksY,
  FigureShell,
  Plot,
  ReadoutRow,
  SpreadBracket,
} from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import { linspace } from '@/domain/math/distributions.ts'
import {
  TRUE_MEAN,
  TRUE_VARIANCE,
  bestDivisorMeasured,
  bestDivisorTheory,
  centredSums,
  divisorMeasured,
  divisorTheory,
  drawExperiments,
  pileCounts,
  readingsOf,
  sumOfSquares,
} from '@/domain/math/divisor.ts'
import type { NoiseLaw } from '@/domain/math/divisor.ts'
import { sampleMean } from '@/domain/math/estimation.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'distances' | 'bias' | 'error' | 'law'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'distances', label: 'One sample' },
  { id: 'bias', label: 'Repeat it' },
  { id: 'error', label: 'Price both' },
  { id: 'law', label: 'Another noise' },
]

/** Readings per experiment, experiments, and the draws behind them all. */
const COUNT = 6
const RUNS = 2000
const SEED = 137
/** The most experiments the second step draws one by one. */
const SHOWN_MAX = 60
/** Centres and divisors closer than this leave one dot on a trail. */
const CENTRE_GRID = 0.05
const DIVISOR_GRID = 0.2

const TITLE = 'How far are the readings from their centre?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  distances: {
    predict:
      'Six readings of one level, each off by noise of variance $\\sigma^2 = 1$. To estimate that variance you measure how far the readings lie from a centre and add the squares. Drag the centre and watch the sum under it.',
    compare:
      'The amber curve is the sum at every centre you could have chosen. It is lowest at the mean of the readings, $\\bar{x}$, and from there it rises by $N$ times the squared shift. The true level $m$ is one more centre on that curve, never the lowest.',
  },
  bias: {
    predict:
      'In practice the true level is unknown, so the distances are measured from $\\bar{x}$. Call their sum of squares $S$. One experiment gives one estimate of the variance, $S$ divided by something. Draw more experiments and watch where $S/N$ and $S/(N-1)$ fall.',
    compare:
      'Each pile holds the 2000 estimates of one divisor, on the same sums. The bracket over a pile marks its centre and its spread. The distance from a centre to the dashed line is the bias of that divisor.',
  },
  error: {
    predict:
      'Now the divisor is yours. Every estimate is the same sum $S$ divided by $d$, so a larger divisor pulls the whole pile toward zero and narrows it. Drag the divisor and look for the smallest mean squared error.',
    compare:
      'The ink curve is the mean squared error of $S/d$, measured on the same 2000 sums. It is the amber band, the squared bias, plus the blue band, the variance. The amber band closes where the bias is zero, and the sum keeps falling past it.',
  },
  law: {
    predict:
      'One thing changes: the noise is now uniform, bounded between two walls, with the same variance as before. The 2000 experiments are the same draws, reshaped. Drag the divisor again.',
    compare:
      'The faint curve is the error under Gaussian noise, from the step before. The bias band has not moved: the centre of the pile depends on the variance alone. The variance band is thinner, and the lowest point of the curve has moved with it.',
  },
}

const DISTANCES_PREDICTION: PredictionRecord = {
  question:
    'Around which centre is the sum of the squared distances of these six readings smallest?',
  options: [
    { label: 'The true level $m$', correct: false },
    { label: 'Their own average $\\bar{x}$', correct: true },
    { label: 'Midway between the two', correct: false },
  ],
  answer:
    'The average of the readings is, by construction, the centre that makes the sum of squared distances smallest. Any other centre, the true level included, adds $N$ times its squared shift from $\\bar{x}$. So distances measured from $\\bar{x}$ come out too short, and their squares add up to less than the noise really spread.',
}

const BIAS_PREDICTION: PredictionRecord = {
  question:
    'The experiment is repeated many times and each sum is divided by $N$. Where does the pile of estimates centre?',
  options: [
    { label: 'On the true variance', correct: false },
    { label: 'Below the true variance', correct: true },
    { label: 'Above the true variance', correct: false },
  ],
  answer:
    'The gap of the first step, $N(\\bar{x} - m)^2$, averages one whole $\\sigma^2$, because $\\bar{x}$ has variance $\\sigma^2/N$. So the sum around $\\bar{x}$ averages $(N-1)\\sigma^2$ and not $N\\sigma^2$: fitting the centre to the data used up one of the $N$ readings. Dividing by $N$ centres on $\\frac{N-1}{N}\\sigma^2$, and dividing by $N - 1$ centres on $\\sigma^2$.',
}

const LAW_PREDICTION: PredictionRecord = {
  question:
    'With uniform noise of the same variance, is $N + 1$ still the divisor that leaves the smallest error?',
  options: [
    { label: 'Yes, the best divisor belongs to the formula', correct: false },
    { label: 'No, it moves with the law of the noise', correct: true },
  ],
  answer:
    'Bounded noise has no far tails, so its sums of squares vary less from one experiment to the next. With less variance to buy off, shrinking the estimates pays less, and the best divisor comes down to about $N$. The bias did not change, since it depends on the variance alone. The best estimator is a property of the formula and the law together.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  distances: { scene: 'bias', label: 'Next: repeat the experiment' },
  bias: { scene: 'error', label: 'Next: choose the divisor' },
  error: { scene: 'law', label: 'Next: change the law of the noise' },
  law: null,
}

/** x̄ in a plot label: an x with a combining macron. */
const X_BAR = 'x̄'

type DistancesPlotProps = {
  readonly layout: DistancesLayout
  readonly readings: ReadonlyArray<number>
  readonly centre: number
  /** Centres the learner has stood on, each with its sum. */
  readonly trail: ReadonlyArray<number>
  readonly comparing: boolean
  readonly onCentre: (centre: number) => void
}

/**
 * The readings, their distances to a centre, and under them the sum of the
 * squared distances at that centre, on the same reading scale.
 */
function DistancesPlot({
  layout,
  readings,
  centre,
  trail,
  comparing,
  onCentre,
}: DistancesPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const { left, right, axis, stripTop, stripBottom } = layout
  const x = (value: number) => readingX(layout, value)
  const y = (sum: number) => sumY(layout, sum)
  const sum = (at: number) => sumOfSquares(readings, at)
  const mean = sampleMean(readings)
  const least = sum(mean)
  const here = sum(centre)
  const cx = x(centre)
  const frame = { left: left + 2, right: right - 2 }
  const off = here > SUM_MAX

  // The curve leaves the strip where the sum passes its top.
  const reach = Math.sqrt(Math.max(SUM_MAX - least, 0) / readings.length)
  const curve = linspace(mean - reach, mean + reach, 81).map(
    (at): readonly [number, number] => [x(at), y(sum(at))],
  )
  // An upright line runs over the rows, then over a stretch of the strip,
  // and leaves out the band of the axis numbers between the two.
  const upright = (at: number, from: number, top: number, bottom: number) =>
    `M ${at.toFixed(1)} ${from.toFixed(1)} V ${axis.toFixed(1)} M ${at.toFixed(1)} ${top.toFixed(1)} V ${bottom.toFixed(1)}`
  const centreName = besideLine(
    cx,
    layout.centreName,
    'your centre'.length,
    6 * unit,
    frame,
    text,
  )
  // The sum of the centre is named on the first row of the strip, which no
  // other mark enters: the scale of the sums and the line of the true level
  // start under it, and the two names of the comparison stand under the
  // curve. So the name meets nothing, wherever the centre is.
  const sumName = `sum ${formatNumber(here, 2)}${off ? ', off the strip' : ''}`
  const sumSpot = besideLine(
    cx,
    sumNameRow(layout, unit),
    sumName.length,
    8 * unit,
    frame,
    text,
  )
  const meanSpot = besideLine(
    x(mean),
    underCurve(y(least), unit),
    `least at ${X_BAR}`.length,
    6 * unit,
    frame,
    text,
    mean < TRUE_MEAN ? 'end' : 'start',
  )
  const gapSpot = besideLine(
    x(TRUE_MEAN),
    underCurve(y(sum(TRUE_MEAN)), unit),
    'more at m'.length,
    7 * unit,
    frame,
    text,
    mean < TRUE_MEAN ? 'start' : 'end',
  )

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Six readings and their distances to a centre at ${formatNumber(centre, 2)}. The sum of the squared distances is ${formatNumber(here, 2)}.`}
      dragArea={{ x: 0, y: 0, width: layout.width, height: layout.height }}
      onDragPoint={(px) => {
        onCentre(centreAt(layout, px))
      }}
      handle={{
        x: cx,
        y: axis,
        label:
          'The centre the distances are measured from. Arrow keys move it.',
        valueText: `centre ${formatNumber(centre, 2)}, sum of squared distances ${formatNumber(here, 2)}`,
        value: centre,
        min: CENTRE_RANGE.min,
        max: CENTRE_RANGE.max,
        onNudge: (dx, dy) => {
          onCentre(
            clamp(
              centre + (dx + dy) * CENTRE_STEP,
              CENTRE_RANGE.min,
              CENTRE_RANGE.max,
            ),
          )
        },
      }}
      onUnit={setUnit}
    >
      {/* One row per reading: its distance to the centre. */}
      {readings.map((reading, row) => (
        <g key={row}>
          <line
            x1={cx}
            y1={rowY(layout, row)}
            x2={x(reading)}
            y2={rowY(layout, row)}
            className="stroke-cursor"
            strokeWidth={2}
            opacity={0.7}
          />
          <circle
            cx={x(reading)}
            cy={rowY(layout, row)}
            r={3.6}
            className="fill-truth [r:calc(3.6px*var(--plot-px,1))]"
          />
        </g>
      ))}
      {/* Over the rows and over the strip, not across the numbers between. */}
      <path
        d={upright(
          x(TRUE_MEAN),
          layout.rowsTop - 2,
          layout.sumTop,
          stripBottom,
        )}
        fill="none"
        className="stroke-truth"
        strokeWidth={1.2}
        strokeDasharray="4 3"
      />
      <text
        x={x(TRUE_MEAN) + (centre >= TRUE_MEAN ? -6 : 6) * unit}
        y={layout.names}
        textAnchor={centre >= TRUE_MEAN ? 'end' : 'start'}
        className="fill-truth font-mono plot-text-sm"
      >
        true level m
      </text>
      {/* In the strip the line of the centre comes down to its sum and stops. */}
      <path
        d={upright(cx, layout.centreName + 4 * unit, stripTop - 4, y(here))}
        fill="none"
        className="stroke-cursor"
        strokeWidth={1.6}
      />
      <text
        x={centreName.x}
        y={centreName.y}
        textAnchor={centreName.anchor}
        className="fill-cursor font-mono plot-text-sm"
      >
        your centre
      </text>
      <line
        x1={left}
        y1={axis}
        x2={right}
        y2={axis}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      {/* The numbers sit a little lower than usual: the handle rests on the axis. */}
      <AxisTicks
        y={axis}
        labelY={12 + 9 * unit}
        ticks={[3, 4, 5, 6].map((tick, index, all) => ({
          x: x(tick),
          label: String(tick),
          // The last number ends at the edge of the plot, not past it.
          ...(index === all.length - 1 && x(tick) > right - 12 * unit
            ? { anchor: 'end' as const }
            : {}),
        }))}
      />
      <text
        x={right}
        y={axis + 12 + 24 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        reading
      </text>

      {/* The strip: the sum of squared distances at each centre. */}
      <line
        x1={left}
        y1={layout.sumTop}
        x2={left}
        y2={stripBottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={stripBottom}
        x2={right}
        y2={stripBottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={[0, 4, 8, 12, 16].map((value) => ({
          y: y(value),
          label: String(value),
        }))}
      />
      <text
        x={left + 6 * unit}
        y={stripTop - 6 * unit}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        sum of squared distances
      </text>
      {comparing ? (
        <g data-layer="comparison">
          <path
            d={linePath(curve)}
            fill="none"
            className="stroke-h1"
            strokeWidth={2}
          />
          <line
            x1={x(TRUE_MEAN)}
            y1={y(sum(TRUE_MEAN))}
            x2={x(TRUE_MEAN)}
            y2={y(least)}
            className="stroke-truth"
            strokeWidth={2.4}
          />
          <line
            x1={Math.min(x(mean), x(TRUE_MEAN)) - 4 * unit}
            y1={y(least)}
            x2={Math.max(x(mean), x(TRUE_MEAN)) + 4 * unit}
            y2={y(least)}
            className="stroke-detection"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          <circle
            cx={x(TRUE_MEAN)}
            cy={y(sum(TRUE_MEAN))}
            r={3.4}
            className="fill-card stroke-truth [r:calc(3.4px*var(--plot-px,1))]"
            strokeWidth={1.6}
          />
          <circle
            cx={x(mean)}
            cy={y(least)}
            r={4}
            className="fill-detection [r:calc(4px*var(--plot-px,1))]"
          />
          <text
            x={meanSpot.x}
            y={meanSpot.y}
            textAnchor={meanSpot.anchor}
            className="plot-halo fill-detection font-mono plot-text-sm"
          >
            least at {X_BAR}
          </text>
          <text
            x={gapSpot.x}
            y={gapSpot.y}
            textAnchor={gapSpot.anchor}
            className="plot-halo fill-truth font-mono plot-text-sm"
          >
            more at m
          </text>
        </g>
      ) : (
        trail.map((at) => (
          <circle
            key={at}
            cx={x(at)}
            cy={y(sum(at))}
            r={1.6}
            className="fill-cursor [r:calc(1.6px*var(--plot-px,1))]"
            opacity={sum(at) > SUM_MAX ? 0 : 0.7}
          />
        ))
      )}
      <circle
        data-mark="sum"
        cx={cx}
        cy={y(here)}
        r={4.4}
        className="fill-cursor stroke-card [r:calc(4.4px*var(--plot-px,1))]"
        strokeWidth={1.4}
      />
      <text
        x={sumSpot.x}
        y={sumSpot.y}
        textAnchor={sumSpot.anchor}
        className="plot-halo fill-cursor font-mono plot-text-sm"
      >
        {sumName}
      </text>
      <circle
        data-mark="centre"
        cx={cx}
        cy={axis}
        r={7}
        className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type Moments = { readonly bias: number; readonly variance: number }

type EstimatesPlotProps = {
  readonly layout: EstimatesLayout
  readonly scene: Exclude<Scene, 'distances'>
  /** The sums of squares of every experiment, under the law of the step. */
  readonly sums: ReadonlyArray<number>
  /** The same experiments under Gaussian noise: the ghost of the last step. */
  readonly gaussianSums: ReadonlyArray<number>
  /** Experiments drawn so far in the step that repeats the experiment. */
  readonly shown: number
  readonly divisor: number
  readonly trail: ReadonlyArray<number>
  readonly comparing: boolean
  readonly onDivisor: (divisor: number) => void
}

/** Outline of a pile: the top of each bar, joined. */
function pileOutline(
  layout: EstimatesLayout,
  counts: ReadonlyArray<number>,
): string {
  const slot = (layout.right - layout.left) / PILE_BINS
  return counts
    .map((count, i) => {
      const top = (layout.base - 1 - barHeight(layout, count)).toFixed(1)
      return `${i === 0 ? 'M' : 'L'} ${(layout.left + i * slot).toFixed(1)} ${top} H ${(layout.left + (i + 1) * slot).toFixed(1)}`
    })
    .join(' ')
}

/**
 * The estimates of the variance over repeated experiments, and under them
 * the mean squared error of each divisor. Every pile and every point of the
 * strip is counted on the same sums.
 */
function EstimatesPlot({
  layout,
  scene,
  sums,
  gaussianSums,
  shown,
  divisor,
  trail,
  comparing,
  onDivisor,
}: EstimatesPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const small = widestLabelMetrics(10, unit)
  const { left, right, base } = layout
  const x = (value: number) => estimateX(layout, value)
  const frame = { left: left + 2, right: right - 2 }
  const repeating = scene === 'bias'
  const slot = (right - left) / PILE_BINS
  const range = divisorRange(COUNT)
  const dx = (d: number) => divisorX(layout, COUNT, d)
  const ey = (error: number) => errorY(layout, error)

  const pile = (d: number) =>
    pileCounts(
      sums.map((sum) => sum / d),
      PILE_BINS,
      ESTIMATE_MAX,
    )
  const main = pile(repeating ? COUNT : divisor)
  const other = repeating ? pile(COUNT - 1) : null
  const cut = Math.max(...main.counts, ...(other?.counts ?? [0])) > COUNT_MAX
  const bracket = (d: number): Moments & { readonly centre: number } => {
    const moments = divisorMeasured(sums, d)
    return { ...moments, centre: TRUE_VARIANCE + moments.bias }
  }
  const mainBracket = bracket(repeating ? COUNT : divisor)
  const otherBracket = bracket(COUNT - 1)
  const truthX = x(TRUE_VARIANCE)
  const showPile = !repeating || comparing

  // A bracket is named after its right end, by a shorter name where the
  // plot has no room there for the whole one.
  const bracketLabel = (
    names: ReadonlyArray<string>,
    centre: number,
    sd: number,
    row: number,
  ) => {
    // After its right end, before its left one, or beyond the line of the
    // true variance: the first place that holds the name clear of that line.
    const line: Box = firm({
      left: truthX - 3 * unit,
      top: 0,
      right: truthX + 3 * unit,
      bottom: base,
    })
    const rows: Box = {
      left: frame.left,
      top: 0,
      right: frame.right,
      bottom: base,
    }
    const y = row + 4 * unit
    const spots: ReadonlyArray<Spot> = [
      { x: x(centre + sd) + 6 * unit, y, anchor: 'start' },
      { x: x(centre - sd) - 6 * unit, y, anchor: 'end' },
      { x: Math.max(truthX, x(centre + sd)) + 6 * unit, y, anchor: 'start' },
    ]
    const tries = names.map((name) => {
      const spot = pickSpot(spots, name.length, [line], rows, text, {
        x: x(centre + sd) + 6 * unit,
        y,
        anchor: 'start',
      })
      return {
        name,
        spot,
        cost: spotCost(spot, name.length, [line], rows, text),
      }
    })
    const chosen = tries.find((one) => one.cost === 0) ??
      tries[tries.length - 1] ?? {
        name: '',
        spot: { x: x(centre + sd) + 6 * unit, y, anchor: 'start' as const },
      }
    return { name: chosen.name, spot: chosen.spot }
  }
  // The true variance is named at the head of its line, on the side the
  // brackets do not name themselves.
  const truthLong = 'true variance'
  const truthLabel =
    truthX - 6 * unit - truthLong.length * small.charWidth >= 4
      ? truthLong
      : 'true σ²'

  // The error strip of the last two steps.
  const grid = linspace(range.min, range.max, 91)
  const error = (d: number) => divisorMeasured(sums, d)
  const here = error(divisor)
  const best = bestDivisorMeasured(sums)
  const ghostBest = bestDivisorMeasured(gaussianSums)
  const unbiased = COUNT - 1
  const handleY = ey(here.mse)
  // A name of the axis that the plot cannot hold gives way to a shorter one.
  const fitting = (long: string, short: string) =>
    long.length * small.charWidth <= right - left ? long : short
  const strip: Box = {
    left: left + 2,
    top: layout.errorTop,
    right: right - 2,
    bottom: layout.errorBottom - 2,
  }
  // What stands upright in the strip: the line under the point of the
  // divisor and, once compared, the dashed lines of the two divisors named
  // over it. No name of the strip may lie on any of them.
  const upright = (at: number, from: number): Box =>
    firm({
      left: at - 2.5 * unit,
      top: from,
      right: at + 2.5 * unit,
      bottom: layout.errorBottom,
    })
  const uprights: ReadonlyArray<Box> = [
    upright(dx(divisor), handleY),
    firm(dotBox(dx(divisor), handleY, 8 * unit)),
    ...(comparing && !repeating
      ? [
          upright(dx(unbiased), layout.errorTop - 2),
          upright(dx(best), layout.errorTop - 2),
          ...(scene === 'law'
            ? [upright(dx(ghostBest), layout.errorTop - 2)]
            : []),
        ]
      : []),
  ]
  // The band of the variance is named toward its thick end, at the first
  // place along it that is tall enough for the name and clear of those.
  const perDivisor = dx(range.min + 1) - dx(range.min)
  const halfName = (4 * text.charWidth) / perDivisor
  const atThickEnd = range.min + halfName + (6 * unit) / perDivisor
  const varianceSpotAt = (d: number): Spot => ({
    x: dx(d) - 4 * text.charWidth,
    y: ey(error(d).bias ** 2 + error(d).variance * 0.3),
    anchor: 'start',
  })
  const varianceSpots = Array.from(
    { length: 25 },
    (_, step) => atThickEnd + step * 0.2,
  )
    .filter(
      (d) =>
        d + halfName <= range.max &&
        ey(error(d).bias ** 2) - ey(error(d).mse) >= text.height + 2 * unit,
    )
    .map(varianceSpotAt)
  const varianceSpot = pickSpot(
    varianceSpots,
    'variance'.length,
    uprights,
    strip,
    text,
    varianceSpotAt(atThickEnd),
  )
  // Where the upright lines leave the band no room for its name, the title
  // of the strip says which band it is.
  const varianceNamed =
    varianceSpots.length > 0 &&
    spotCost(varianceSpot, 'variance'.length, uprights, strip, text) === 0
  const ghostSpot: Spot = {
    x: dx(range.max) - 6 * unit,
    y: ey(divisorMeasured(gaussianSums, range.max).mse) - 6 * unit,
    anchor: 'end',
  }
  // The band of the bias is named toward its own thick end, on the right,
  // at the first place tall enough for the name and clear of the same lines.
  const biasWidth = ('bias²'.length * text.charWidth + 6 * unit) / perDivisor
  const biasSpotAt = (d: number): Spot => ({
    x: dx(d) - 6 * unit,
    y: ey(error(d).bias ** 2 * 0.35),
    anchor: 'end',
  })
  const biasSpots = Array.from(
    { length: 16 },
    (_, step) => range.max - step * 0.2,
  )
    .filter(
      (d) =>
        d - biasWidth >= range.min &&
        ey(0) - ey(error(d - biasWidth).bias ** 2) >=
          0.35 * (ey(0) - ey(error(d).bias ** 2)) + 11 * unit,
    )
    .map(biasSpotAt)
  const biasSpot = pickSpot(
    biasSpots,
    'bias²'.length,
    uprights,
    strip,
    text,
    biasSpotAt(range.max),
  )
  const biasNamed =
    biasSpots.length > 0 &&
    spotCost(biasSpot, 'bias²'.length, uprights, strip, text) === 0
  // A band that has no room for its name is named in the title of the strip.
  const key = [
    ...(varianceNamed ? [] : ['variance in blue']),
    ...(biasNamed ? [] : ['bias² in amber']),
  ].join(', ')
  const stripTitle = fitting(`mean squared error, ${key}`, key)
  // What already stands in the strip once it is compared: the names of the
  // two bands and of the faint curve, the least error, and the curve.
  const along = (value: (d: number) => number) =>
    grid.slice(1).flatMap((d, index) => {
      const before = grid[index] ?? d
      return segmentBoxes(
        dx(before),
        ey(value(before)),
        dx(d),
        ey(value(d)),
        3 * unit,
      )
    })
  const standing: ReadonlyArray<Box> =
    comparing && !repeating
      ? [
          ...uprights.slice(2),
          ...along((d) => error(d).bias ** 2),
          ...(biasNamed
            ? [firm(padded(textBox(biasSpot, 'bias²'.length, text), 2))]
            : []),
          ...(varianceNamed
            ? [firm(padded(textBox(varianceSpot, 'variance'.length, text), 2))]
            : []),
          ...(scene === 'law'
            ? [
                firm(
                  padded(textBox(ghostSpot, 'Gaussian noise'.length, small), 2),
                ),
              ]
            : []),
          firm(dotBox(dx(best), ey(error(best).mse), 5 * unit)),
        ]
      : []
  // The name of the divisor never lies on the line under its own point, and
  // keeps off the curve, where the points already tried lie.
  const obstacles = [
    upright(dx(divisor), handleY + 7 * unit),
    ...along((d) => error(d).mse),
    ...standing,
  ]
  const beside = (name: string) => {
    const preferred = besideLine(
      dx(divisor),
      Math.max(handleY - 9 * unit, layout.errorTop + 10 * unit),
      name.length,
      9 * unit,
      frame,
      text,
      divisor > best ? 'start' : 'end',
    )
    const spot = pickSpot(
      [
        preferred,
        ...[11, 24].flatMap((gap) =>
          around(dx(divisor), handleY, gap * unit, text),
        ),
      ],
      name.length,
      obstacles,
      strip,
      text,
      preferred,
    )
    return {
      name,
      spot,
      cost: spotCost(spot, name.length, obstacles, strip, text),
    }
  }
  // The point of the divisor is named by the first of its names with a
  // clear place. Among the lines of a comparison it may find none, and then
  // it goes unnamed: it is still the rose point.
  const long = beside('your divisor')
  const short = beside('yours')
  const yours =
    long.cost === 0
      ? long
      : short.cost === 0
        ? short
        : comparing
          ? null
          : ([long, short].sort((a, b) => a.cost - b.cost)[0] ?? long)

  return (
    <Plot
      viewW={layout.width}
      viewH={repeating ? layout.base + 44 : layout.height}
      ariaLabel={
        repeating
          ? `The variance estimates of ${String(comparing ? RUNS : shown)} repeated experiments, divided by ${String(COUNT)} and by ${String(COUNT - 1)}.`
          : `The pile of ${String(RUNS)} variance estimates divided by ${formatNumber(divisor, 1)}, and their mean squared error, ${formatNumber(here.mse, 3)}.`
      }
      {...(repeating
        ? {}
        : {
            dragArea: {
              x: left,
              y: layout.errorTop - 20,
              width: right - left,
              height: layout.errorBottom - layout.errorTop + 30,
            },
            onDragPoint: (px: number) => {
              onDivisor(divisorAt(layout, COUNT, px))
            },
            handle: {
              x: dx(divisor),
              y: handleY,
              label: 'The divisor of the sum of squares. Arrow keys move it.',
              valueText: `divisor ${formatNumber(divisor, 1)}, mean squared error ${formatNumber(here.mse, 3)}`,
              value: divisor,
              min: range.min,
              max: range.max,
              onNudge: (stepX: number, stepY: number) => {
                onDivisor(
                  clamp(
                    divisor + (stepX + stepY) * DIVISOR_STEP,
                    range.min,
                    range.max,
                  ),
                )
              },
            },
          })}
      onUnit={setUnit}
    >
      {showPile ? (
        <g {...(repeating ? { 'data-layer': 'comparison' } : {})}>
          {main.counts.map((count, i) => (
            <rect
              key={i}
              x={left + i * slot}
              y={base - barHeight(layout, count)}
              width={slot * 0.9}
              height={barHeight(layout, count)}
              className="fill-estimate"
              opacity={0.55}
            />
          ))}
          {other !== null ? (
            <path
              d={pileOutline(layout, other.counts)}
              fill="none"
              className="stroke-threshold"
              strokeWidth={1.8}
            />
          ) : null}
          <SpreadBracket
            from={x(mainBracket.centre - Math.sqrt(mainBracket.variance))}
            to={x(mainBracket.centre + Math.sqrt(mainBracket.variance))}
            centre={x(mainBracket.centre)}
            y={repeating ? layout.bracketA : layout.bracketB}
            className="stroke-estimate"
          />
          {(() => {
            const at = formatNumber(mainBracket.centre, 2)
            const { name, spot } = bracketLabel(
              repeating
                ? [`S/N centres on ${at}`, `S/N: ${at}`]
                : [`centre ${at}`],
              mainBracket.centre,
              Math.sqrt(mainBracket.variance),
              repeating ? layout.bracketA : layout.bracketB,
            )
            return (
              <text
                x={spot.x}
                y={spot.y}
                textAnchor={spot.anchor}
                className="plot-halo fill-estimate font-mono plot-text-sm"
              >
                {name}
              </text>
            )
          })()}
          {repeating ? (
            <>
              <SpreadBracket
                from={x(otherBracket.centre - Math.sqrt(otherBracket.variance))}
                to={x(otherBracket.centre + Math.sqrt(otherBracket.variance))}
                centre={x(otherBracket.centre)}
                y={layout.bracketB}
                className="stroke-threshold"
              />
              {(() => {
                const at = formatNumber(otherBracket.centre, 2)
                const { name, spot } = bracketLabel(
                  [`S/(N−1) centres on ${at}`, `S/(N−1): ${at}`],
                  otherBracket.centre,
                  Math.sqrt(otherBracket.variance),
                  layout.bracketB,
                )
                return (
                  <text
                    x={spot.x}
                    y={spot.y}
                    textAnchor={spot.anchor}
                    className="plot-halo fill-threshold font-mono plot-text-sm"
                  >
                    {name}
                  </text>
                )
              })()}
            </>
          ) : null}
        </g>
      ) : (
        <>
          {/* The experiments drawn so far, one dot per estimate. */}
          {sums.slice(0, shown).map((sum, run) => (
            <g key={run} opacity={run === 0 ? 1 : 0.6}>
              <circle
                cx={x(sum / COUNT)}
                cy={layout.dotsA + ((run % 5) - 2) * 4 * unit}
                r={run === 0 ? 4 : 2.6}
                className="fill-estimate"
              />
              <circle
                cx={x(sum / (COUNT - 1))}
                cy={layout.dotsB + ((run % 5) - 2) * 4 * unit}
                r={run === 0 ? 4 : 2.6}
                className="fill-threshold"
              />
            </g>
          ))}
          {/* At the right end of their rows, clear of the true variance. */}
          <text
            x={right - 4 * unit}
            y={layout.dotsA - 16 * unit}
            textAnchor="end"
            className="fill-estimate font-mono plot-text-sm"
          >
            each sum divided by N
          </text>
          <text
            x={right - 4 * unit}
            y={layout.dotsB - 16 * unit}
            textAnchor="end"
            className="fill-threshold font-mono plot-text-sm"
          >
            divided by N − 1
          </text>
        </>
      )}
      <line
        x1={truthX}
        y1={layout.truthName - 7 * unit}
        x2={truthX}
        y2={base}
        className="stroke-truth"
        strokeWidth={1.4}
        strokeDasharray="4 4"
      />
      <text
        x={truthX - 6 * unit}
        y={layout.truthName}
        textAnchor="end"
        className="fill-truth font-mono plot-text-xs"
      >
        {truthLabel}
      </text>
      <line
        x1={left}
        y1={base}
        x2={right}
        y2={base}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={base}
        ticks={[0, 0.5, 1, 1.5, 2, 2.5, 3].map((value) => ({
          x: x(value),
          label: String(value),
        }))}
      />
      <text
        x={right}
        y={base + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {showPile
          ? fitting(
              `estimate of σ², ${String(main.beyond)} beyond the axis${cut ? ', bars cut' : ''}`,
              `σ² estimates, ${String(main.beyond)} off axis${cut ? ', cut' : ''}`,
            )
          : 'estimate of σ²'}
      </text>

      {repeating ? null : (
        <>
          <text
            x={left + 6 * unit}
            y={layout.errorTitle}
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            {comparing && key !== '' ? (
              <tspan data-layer="comparison">{stripTitle}</tspan>
            ) : (
              'mean squared error'
            )}
          </text>
          {comparing ? (
            <g data-layer="comparison">
              <path
                d={`${linePath(grid.map((d) => [dx(d), ey(error(d).bias ** 2)]))} L ${dx(range.max).toFixed(1)} ${String(layout.errorBottom)} L ${dx(range.min).toFixed(1)} ${String(layout.errorBottom)} Z`}
                className="fill-h1"
                opacity={0.3}
              />
              <path
                d={`${linePath(grid.map((d) => [dx(d), ey(error(d).mse)]))} ${linePath(
                  [...grid]
                    .reverse()
                    .map((d) => [dx(d), ey(error(d).bias ** 2)]),
                ).replace('M', 'L')} Z`}
                className="fill-estimate"
                opacity={0.16}
              />
              {scene === 'law' ? (
                <path
                  d={linePath(
                    grid.map((d) => [
                      dx(d),
                      ey(divisorMeasured(gaussianSums, d).mse),
                    ]),
                  )}
                  fill="none"
                  className="stroke-truth"
                  strokeWidth={1.4}
                  opacity={CONTEXT_OPACITY + 0.12}
                />
              ) : null}
              <path
                d={linePath(grid.map((d) => [dx(d), ey(error(d).bias ** 2)]))}
                fill="none"
                className="stroke-h1"
                strokeWidth={1.2}
              />
              <path
                d={linePath(grid.map((d) => [dx(d), ey(error(d).mse)]))}
                fill="none"
                className="stroke-truth"
                strokeWidth={2}
              />
              {biasNamed ? (
                <text
                  x={biasSpot.x}
                  y={biasSpot.y}
                  textAnchor="end"
                  className="fill-h1-ink font-mono plot-text-sm"
                >
                  bias²
                </text>
              ) : null}
              {varianceNamed ? (
                <text
                  x={varianceSpot.x}
                  y={varianceSpot.y}
                  className="plot-halo fill-estimate font-mono plot-text-sm"
                >
                  variance
                </text>
              ) : null}
              <line
                x1={dx(unbiased)}
                y1={layout.errorNames[0] + 4 * unit}
                x2={dx(unbiased)}
                y2={layout.errorBottom}
                className="stroke-h1"
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
              <text
                x={dx(unbiased) + 5 * unit}
                y={layout.errorNames[0]}
                className="fill-h1-ink font-mono plot-text-sm"
              >
                no bias
              </text>
              {scene === 'law' ? (
                <text
                  x={dx(range.max) - 6 * unit}
                  y={
                    ey(divisorMeasured(gaussianSums, range.max).mse) - 6 * unit
                  }
                  textAnchor="end"
                  className="fill-muted-foreground font-mono plot-text-xs"
                >
                  Gaussian noise
                </text>
              ) : null}
              {scene === 'law' ? (
                <line
                  x1={dx(ghostBest)}
                  y1={layout.errorTop}
                  x2={dx(ghostBest)}
                  y2={layout.errorBottom}
                  className="stroke-truth"
                  strokeWidth={1}
                  strokeDasharray="2 4"
                  opacity={0.5}
                />
              ) : null}
              <line
                x1={dx(best)}
                y1={layout.errorNames[1] + 4 * unit}
                x2={dx(best)}
                y2={layout.errorBottom}
                className="stroke-detection"
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
              <text
                x={dx(best) + 5 * unit}
                y={layout.errorNames[1]}
                className="fill-detection font-mono plot-text-sm"
              >
                least error
              </text>
              <circle
                cx={dx(best)}
                cy={ey(error(best).mse)}
                r={3.8}
                className="fill-detection [r:calc(3.8px*var(--plot-px,1))]"
              />
            </g>
          ) : (
            trail.map((d) => (
              <circle
                key={d}
                cx={dx(d)}
                cy={ey(error(d).mse)}
                r={1.6}
                className="fill-cursor [r:calc(1.6px*var(--plot-px,1))]"
                opacity={0.7}
              />
            ))
          )}
          <line
            x1={left}
            y1={layout.errorTop}
            x2={left}
            y2={layout.errorBottom}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <line
            x1={left}
            y1={layout.errorBottom}
            x2={right}
            y2={layout.errorBottom}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <AxisTicksY
            x={left}
            ticks={[0, 0.25, 0.5, ERROR_MAX].map((value) => ({
              y: ey(value),
              label: String(value),
            }))}
          />
          {/* The numbers sit a little lower than usual: the handle can rest
              close to the axis. */}
          <AxisTicks
            y={layout.errorBottom}
            labelY={8 + 9 * unit}
            ticks={Array.from(
              { length: range.max - range.min + 1 },
              (_, i) => range.min + i,
            ).map((d) => ({
              x: dx(d),
              label: d === COUNT ? `N = ${String(d)}` : String(d),
              // The last number ends at the edge of the plot, not past it.
              ...(d === range.max ? { anchor: 'end' as const } : {}),
            }))}
          />
          <text
            x={right}
            y={layout.errorBottom + 8 + 24 * unit}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            divisor d
          </text>
          <line
            x1={dx(divisor)}
            y1={handleY}
            x2={dx(divisor)}
            y2={layout.errorBottom}
            className="stroke-cursor"
            strokeWidth={1}
            opacity={0.5}
          />
          <circle
            data-mark="divisor"
            cx={dx(divisor)}
            cy={handleY}
            r={6}
            className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
            strokeWidth={1.5}
          />
          {yours === null ? null : (
            <text
              x={yours.spot.x}
              y={yours.spot.y}
              textAnchor={yours.spot.anchor}
              className="plot-halo fill-cursor font-mono plot-text-sm"
            >
              {yours.name}
            </text>
          )}
        </>
      )}
    </Plot>
  )
}

type EstimatorRaceFigureProps = {
  /** The module's prediction, staged in the step that prices the divisor. */
  readonly prediction: PredictionRecord
}

function EstimatorRaceFigure({ prediction }: EstimatorRaceFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('distances')
  const [centre, setCentre] = useState(5.5)
  const [centres, setCentres] = useState<ReadonlyArray<number>>([5.5])
  const [shown, setShown] = useState(1)
  const [divisor, setDivisor] = useState(COUNT - 1)
  const [divisors, setDivisors] = useState<ReadonlyArray<number>>([COUNT - 1])
  const comparing = stage === 'compare'

  // Each step changes one condition: one sample, many, a divisor, the law.
  const law: NoiseLaw = scene === 'law' ? 'uniform' : 'gaussian'
  const experiments = useMemo(() => drawExperiments(SEED, RUNS, COUNT), [])
  const gaussianSums = useMemo(
    () => centredSums(experiments, COUNT, 'gaussian'),
    [experiments],
  )
  const uniformSums = useMemo(
    () => centredSums(experiments, COUNT, 'uniform'),
    [experiments],
  )
  const sums = law === 'uniform' ? uniformSums : gaussianSums
  const readings = useMemo(
    () => readingsOf(experiments[0] ?? [], COUNT, 'gaussian'),
    [experiments],
  )

  const moveCentre = (next: number) => {
    setCentre(next)
    const mark = Math.round(next / CENTRE_GRID) * CENTRE_GRID
    setCentres((current) =>
      current.some((at) => Math.abs(at - mark) < CENTRE_GRID / 2)
        ? current
        : [...current, mark],
    )
  }
  const moveDivisor = (next: number) => {
    // On the grid of the slider, so ten presses change it by one exactly.
    const value = Math.round(next / DIVISOR_STEP) / (1 / DIVISOR_STEP)
    setDivisor(value)
    const mark = Math.round(value / DIVISOR_GRID) * DIVISOR_GRID
    setDivisors((current) =>
      current.some((at) => Math.abs(at - mark) < DIVISOR_GRID / 2)
        ? current
        : [...current, mark],
    )
  }
  const goTo = (next: Scene) => {
    // A new law gives the visited divisors new errors: the trail restarts.
    setDivisors([Math.round(divisor / DIVISOR_GRID) * DIVISOR_GRID])
    setScene(next)
  }

  const mean = sampleMean(readings)
  const sum = (at: number) => sumOfSquares(readings, at)
  const first = sum(mean)
  const byN = divisorMeasured(sums, COUNT)
  const unbiased = divisorMeasured(sums, COUNT - 1)
  const yours = divisorMeasured(sums, divisor)
  const best = bestDivisorMeasured(sums)
  const leastError = divisorMeasured(sums, best).mse
  const range = divisorRange(COUNT)

  const gate =
    scene === 'distances'
      ? DISTANCES_PREDICTION
      : scene === 'bias'
        ? BIAS_PREDICTION
        : scene === 'error'
          ? prediction
          : LAW_PREDICTION
  const options = gate.options ?? []
  const two = (value: number) => formatNumber(value, 2)
  const three = (value: number) => formatNumber(value, 3)
  const pricing = `Dividing by $${formatNumber(divisor, 1)}$, the ${String(RUNS)} estimates centre on $${two(TRUE_VARIANCE + yours.bias)}$ and spread by $${two(Math.sqrt(yours.variance))}$: a squared bias of $${three(yours.bias ** 2)}$ plus a variance of $${three(yours.variance)}$, a mean squared error of $${three(yours.mse)}$.`
  const measured =
    scene === 'distances'
      ? `Around your centre, $${two(centre)}$, the sum is $${two(sum(centre))}$. It is least around the mean of the readings, $${two(mean)}$, where it is $${two(first)}$. Around the true level, $${String(TRUE_MEAN)}$, it is $${two(sum(TRUE_MEAN))}$, more by $${two(sum(TRUE_MEAN) - first)}$, which is $${String(COUNT)}$ times the squared distance from $${two(mean)}$ to $${String(TRUE_MEAN)}$.`
      : scene === 'bias'
        ? `Over ${String(RUNS)} experiments, the sums divided by $N = ${String(COUNT)}$ centre on $${two(TRUE_VARIANCE + byN.bias)}$, where the law gives $${String(COUNT - 1)}/${String(COUNT)} = ${two((COUNT - 1) / COUNT)}$. Divided by $N - 1 = ${String(COUNT - 1)}$ they centre on $${two(TRUE_VARIANCE + unbiased.bias)}$. Your first experiment alone gave $${two(first / COUNT)}$ and $${two(first / (COUNT - 1))}$, which settles nothing.`
        : scene === 'error'
          ? `${pricing} The error is least at a divisor of $${two(best)}$, where it is $${three(leastError)}$. With no bias, at $N - 1 = ${String(COUNT - 1)}$, it is $${three(unbiased.mse)}$. For Gaussian readings the law puts the least at $N + 1 = ${String(COUNT + 1)}$.`
          : `With uniform noise the error is least at a divisor of $${two(best)}$, where the law gives $${two(bestDivisorTheory(COUNT, 'uniform'))}$. With Gaussian noise, on the same draws, it was least at $${two(bestDivisorMeasured(gaussianSums))}$. ${pricing}`

  return (
    <FigureShell
      title={TITLE}
      instruction={PROMPTS[scene][stage]}
      scenes={{ id: figureId, steps: SCENES, current: scene, onChange: goTo }}
      controls={
        <>
          {scene === 'distances' ? (
            <SliderControl
              label="Centre"
              variable="c"
              value={centre}
              min={CENTRE_RANGE.min}
              max={CENTRE_RANGE.max}
              step={CENTRE_STEP}
              meaning="Where the distances are measured from. Or drag it on the plot."
              onValueChange={moveCentre}
              format={(value) => value.toFixed(2)}
            />
          ) : scene === 'bias' ? (
            <SliderControl
              label="Experiments drawn"
              variable="runs"
              value={shown}
              min={1}
              max={SHOWN_MAX}
              step={1}
              meaning="Each one is six new readings and one sum of squares."
              onValueChange={setShown}
              format={(value) => value.toFixed(0)}
            />
          ) : (
            <SliderControl
              label="Divisor"
              variable="d"
              value={divisor}
              min={range.min}
              max={range.max}
              step={DIVISOR_STEP}
              meaning="Every sum of squares is divided by it. Or drag the point."
              onValueChange={moveDivisor}
              format={(value) => value.toFixed(1)}
            />
          )}
          <SceneOutcome
            stage={stage}
            options={options}
            choice={choice}
            measured={measured}
            answer={gate.answer}
            onCompare={compare}
            onRetry={retry}
            figureId={figureId}
            next={NEXT[scene]}
            onGo={goTo}
          />
        </>
      }
      readout={
        scene === 'distances' ? (
          <>
            <ReadoutRow
              label="Sum around your centre"
              value={two(sum(centre))}
              tone="cursor"
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="Sum around the mean of the readings"
                  value={two(first)}
                  tone="good"
                />
                <ReadoutRow
                  label="Sum around the true level"
                  value={two(sum(TRUE_MEAN))}
                />
                <ReadoutRow
                  label="Their gap, $N(\bar{x} - m)^2$"
                  value={two(sum(TRUE_MEAN) - first)}
                />
              </>
            ) : null}
          </>
        ) : scene === 'bias' ? (
          <>
            <ReadoutRow
              label="First experiment, $S/N$ and $S/(N-1)$"
              value={`${two(first / COUNT)}, ${two(first / (COUNT - 1))}`}
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="Bias of $S/N$, measured and by the law"
                  value={`${signedNumber(byN.bias, 3)}, ${signedNumber(divisorTheory(COUNT, COUNT, 'gaussian').bias, 3)}`}
                  tone="estimate"
                />
                <ReadoutRow
                  label="Bias of $S/(N-1)$, measured and by the law"
                  value={`${signedNumber(unbiased.bias, 3)}, ${signedNumber(0, 3)}`}
                />
              </>
            ) : null}
          </>
        ) : (
          <>
            <ReadoutRow
              label="Bias of $S/d$, measured"
              value={signedNumber(yours.bias, 3)}
              tone="h1"
            />
            <ReadoutRow
              label="Spread of $S/d$, measured"
              value={three(Math.sqrt(yours.variance))}
              tone="estimate"
            />
            <ReadoutRow
              label="Mean squared error, measured"
              value={three(yours.mse)}
              tone="cursor"
            />
            {comparing ? (
              <ReadoutRow
                label="Divisor of least error, measured and by the law"
                value={`${two(best)}, ${two(bestDivisorTheory(COUNT, law))}`}
                tone="good"
              />
            ) : null}
          </>
        )
      }
    >
      <PredictionQuestion
        question={gate.question}
        options={options}
        choice={choice}
        settled={comparing}
        onChoose={choose}
      />
      {/* A short window never shrinks the plot under the size its compact
          layout is drawn for. */}
      <div className="[--plot-max-h:max(55svh,23rem)]">
        {scene === 'distances' ? (
          <DistancesPlot
            layout={compact ? DISTANCES_NARROW : DISTANCES_WIDE}
            readings={readings}
            centre={centre}
            trail={centres}
            comparing={comparing}
            onCentre={moveCentre}
          />
        ) : (
          <EstimatesPlot
            layout={compact ? ESTIMATES_NARROW : ESTIMATES_WIDE}
            scene={scene}
            sums={sums}
            gaussianSums={gaussianSums}
            shown={shown}
            divisor={divisor}
            trail={divisors}
            comparing={comparing}
            onDivisor={moveDivisor}
          />
        )}
      </div>
    </FigureShell>
  )
}

export { EstimatorRaceFigure }
