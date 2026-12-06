import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  clamp,
  formatNumber,
  formatPercentValue,
  percentInMath,
  signedNumber,
} from '@/components/figures/figure-utils.ts'
import {
  ESTIMATE_RANGE,
  ESTIMATE_STEP,
  FUSION_NARROW,
  FUSION_WIDE,
  HUMIDITY_RANGE,
  estimateAt,
  humidityX,
  pullArrow,
  stripRow,
} from '@/components/figures/fusion-layout.ts'
import type { FusionLayout } from '@/components/figures/fusion-layout.ts'
import {
  besideLine,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { LabelMetrics, Spot } from '@/components/figures/label-layout.ts'
import {
  PredictionQuestion,
  SceneOutcome,
} from '@/components/figures/scene.tsx'
import {
  AxisTicks,
  FigureShell,
  Plot,
  PlotArrow,
  ReadoutRow,
  SpreadBracket,
} from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import { sampleMean } from '@/domain/math/estimation.ts'
import {
  TRUE_HUMIDITY,
  balance,
  balanceVariance,
  dataShare,
  drawRepetitions,
  fusionTrial,
  measuredVariance,
  plainVariance,
  priorPull,
  pulls,
  readingsOf,
} from '@/domain/math/fusion.ts'
import type { Prior } from '@/domain/math/fusion.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'balance' | 'repeat' | 'prior'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'balance', label: 'Balance the pulls' },
  { id: 'repeat', label: 'Repeat it' },
  { id: 'prior', label: 'Add what you knew' },
]

/** Noise of the three sensors, repetitions, and the draws behind them. */
const SENSORS: readonly [number, number, number] = [2, 3.5, 5]
const RUNS = 2000
const SEED = 50
/** Repetitions drawn as dots in each strip. */
const DOTS = 300
/** The noise sensor 1 can be given in the step that repeats, and the one
 * the question asks about. */
const BROKEN_RANGE = { min: 2, max: 12, step: 0.5 }
const ASKED_SIGMA = 12
/** What old records say about the humidity. */
const PRIOR_MEAN = 46
const PRIOR_SIGMA_RANGE = { min: 2, max: 15, step: 0.5 }

const TITLE = 'Where do three unequal sensors agree?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  balance: {
    predict:
      'Three sensors measure the same humidity. Each bar spans the reading of a sensor give or take its noise $\\sigma_i$: the first sensor is the sharpest and the third the vaguest. Your estimate opens on their plain average. Drag it to where you think the truth is.',
    compare:
      'Each reading pulls your estimate toward itself with the distance between them divided by the variance of its sensor. The amber arrows are those pulls, drawn to one scale, and the ink arrow is their sum. Drag the estimate until the ink arrow vanishes.',
  },
  repeat: {
    predict:
      'One measurement cannot tell a good rule from a lucky one. So the true humidity is now held at 50 and the three sensors read it again and again. The marks are the first of those measurements, combined in three ways. Make sensor 1 worse and watch them.',
    compare:
      'Each strip holds the same repetitions combined by one rule, and its bracket is the measured spread of that rule around the true humidity. Slide the noise of sensor 1 up and down and compare the three brackets.',
  },
  prior: {
    predict:
      'The three sensors are as in the first step. One thing is added: old records say that the humidity is usually near 46, give or take a spread $\\sigma_\\theta$. That belief is drawn as a fourth bar. Your estimate opens on the balance of the three sensors.',
    compare:
      'The belief pulls like a reading: its distance to your estimate divided by its variance. The violet arrow is that pull and the ink arrow is the sum of all four. The ring marks where the three sensors alone balanced.',
  },
}

const PRIOR_PREDICTION: PredictionRecord = {
  question:
    'Old records say the humidity is usually near 46, give or take 4. Count that belief as one more pull. Where does the balance go?',
  options: [
    { label: 'Nowhere: data outvote a belief', correct: false },
    { label: 'Part of the way to 46', correct: true },
    { label: 'All the way to 46', correct: false },
  ],
  answer:
    'A Gaussian prior acts as one more reading, placed at its mean $\\mu_\\theta$ with stiffness $1/\\sigma_\\theta^2$. The new balance is the old one moved toward $\\mu_\\theta$ by the share of the total stiffness that the prior holds: $\\hat{\\theta}_{MAP} = \\alpha\\,\\hat{\\theta}_{ML} + (1 - \\alpha)\\,\\mu_\\theta$, with $\\alpha$ the share of the data. A vague prior holds a small share and a stubborn one a large share.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  balance: { scene: 'repeat', label: 'Next: repeat the measurement' },
  repeat: { scene: 'prior', label: 'Next: add what you knew' },
  prior: null,
}

const TICKS = [30, 40, 50, 60, 70]
const one = (value: number) => formatNumber(value, 1)
const two = (value: number) => formatNumber(value, 2)

type PullsPlotProps = {
  readonly layout: FusionLayout
  readonly readings: ReadonlyArray<number>
  readonly estimate: number
  readonly prior: Prior | null
  readonly comparing: boolean
  readonly onEstimate: (estimate: number) => void
}

/** The readings as bars, the estimate, and the pulls a comparison draws. */
function PullsPlot({
  layout,
  readings,
  estimate,
  prior,
  comparing,
  onEstimate,
}: PullsPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const small = widestLabelMetrics(10, unit)
  const { left, right, axis } = layout
  const x = (value: number) => humidityX(layout, value)
  const frame = { left: left + 2, right: right - 2 }
  const ex = x(estimate)
  const each = pulls(readings, SENSORS, estimate)
  const fromPrior = prior === null ? 0 : priorPull(prior, estimate)
  const net = each.reduce((total, pull) => total + pull, fromPrior)
  const dataBalance = balance(readings, SENSORS)
  const at = prior === null ? dataBalance : balance(readings, SENSORS, prior)
  const head = 7 * unit
  const estimateName = besideLine(
    ex,
    layout.names,
    'your estimate'.length,
    6 * unit,
    frame,
    text,
  )
  const bars = [
    ...readings.map((reading, i) => ({
      key: `sensor-${String(i)}`,
      centre: reading,
      sigma: SENSORS[i] ?? 1,
      row: layout.rows[i] ?? layout.priorRow,
      name: `sensor ${String(i + 1)}: ${one(reading)} ± ${String(SENSORS[i] ?? 1)}`,
      pull: each[i] ?? 0,
      prior: false,
    })),
    ...(prior === null
      ? []
      : [
          {
            key: 'prior',
            centre: prior.mean,
            sigma: prior.sigma,
            row: layout.priorRow,
            name: `old records: ${String(prior.mean)} ± ${one(prior.sigma)}`,
            pull: fromPrior,
            prior: true,
          },
        ]),
  ]
  /**
   * Where the number of an arrow that leaves the line of the estimate
   * stands: behind the arrow, beside the estimate. Where the plot has no
   * room there, beyond the tip of the arrow, and where it has none there
   * either, on a row over the arrow when one is given. Never on the arrow
   * itself. A row too short for the first name takes the next one.
   */
  const besideArrow = (
    names: ReadonlyArray<string>,
    tip: number,
    pointsRight: boolean,
    row: number,
    metrics: LabelMetrics,
    over?: number,
  ): { readonly name: string; readonly spot: Spot } => {
    const gap = 8 * unit
    const fitsAfter = (from: number, name: string) =>
      from + gap + name.length * metrics.charWidth <= frame.right
    const fitsBefore = (from: number, name: string) =>
      from - gap - name.length * metrics.charWidth >= frame.left
    const after = (from: number, y: number): Spot => ({
      x: from + gap,
      y,
      anchor: 'start',
    })
    const before = (from: number, y: number): Spot => ({
      x: from - gap,
      y,
      anchor: 'end',
    })
    const tries = [
      ...names.map((name) => ({
        name,
        fits: pointsRight ? fitsBefore(ex, name) : fitsAfter(ex, name),
        spot: pointsRight ? before(ex, row) : after(ex, row),
      })),
      ...names.map((name) => ({
        name,
        fits: pointsRight ? fitsAfter(tip, name) : fitsBefore(tip, name),
        spot: pointsRight ? after(tip, row) : before(tip, row),
      })),
      ...(over === undefined
        ? []
        : names.map((name) => ({
            name,
            fits: pointsRight ? fitsAfter(ex, name) : fitsBefore(ex, name),
            spot: pointsRight ? after(ex, over) : before(ex, over),
          }))),
    ]
    return (
      tries.find((one) => one.fits) ??
      tries[names.length - 1] ?? { name: names[0] ?? '', spot: after(ex, row) }
    )
  }
  const netArrow = pullArrow(layout, estimate, net)
  const netLabel = besideArrow(
    [
      `net pull ${signedNumber(net, 2)}${netArrow.cut ? ', arrow cut' : ''}`,
      `net ${signedNumber(net, 2)}${netArrow.cut ? ', cut' : ''}`,
    ],
    netArrow.tip,
    net > 0,
    layout.net + 4 * unit,
    text,
    layout.net - 9 * unit,
  )
  // The line of the estimate leaves out the rows of the names of the bars,
  // so it strikes none of them out wherever the learner stands.
  const nameRows = bars
    .map((bar) => {
      const baseline = bar.row - 11 * unit
      return [
        baseline - 0.8 * small.height - unit,
        baseline + 0.2 * small.height + unit,
      ] as const
    })
    .sort((a, b) => a[0] - b[0])
  const estimateLine = [
    [layout.names + 4 * unit, ...nameRows.map((row) => row[1])],
    [...nameRows.map((row) => row[0]), axis],
  ] as const
  const estimatePath = estimateLine[0]
    .map((from, index) => [from, estimateLine[1][index] ?? axis] as const)
    .filter(([from, to]) => to > from)
    .map(
      ([from, to]) =>
        `M ${ex.toFixed(1)} ${from.toFixed(1)} V ${to.toFixed(1)}`,
    )
    .join(' ')
  const balanceName = 'pulls cancel'
  const balanceX = clamp(
    x(at),
    left + (balanceName.length * small.charWidth) / 2,
    right - (balanceName.length * small.charWidth) / 2,
  )

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Three sensor readings of a humidity, ${readings.map(one).join(', ')}, and an estimate at ${one(estimate)}.`}
      dragArea={{ x: 0, y: 0, width: layout.width, height: axis + 24 }}
      onDragPoint={(px) => {
        onEstimate(estimateAt(layout, px))
      }}
      handle={{
        x: ex,
        y: axis,
        label: 'Your estimate of the humidity. Arrow keys move it.',
        valueText: `estimate ${one(estimate)}`,
        value: estimate,
        min: ESTIMATE_RANGE.min,
        max: ESTIMATE_RANGE.max,
        onNudge: (dx, dy) => {
          onEstimate(
            clamp(
              estimate + (dx + dy) * ESTIMATE_STEP,
              ESTIMATE_RANGE.min,
              ESTIMATE_RANGE.max,
            ),
          )
        },
      }}
      onUnit={setUnit}
    >
      {bars.map((bar) => {
        const from = x(Math.max(bar.centre - bar.sigma, HUMIDITY_RANGE.min))
        const to = x(Math.min(bar.centre + bar.sigma, HUMIDITY_RANGE.max))
        return (
          <g key={bar.key}>
            <SpreadBracket
              from={from}
              to={to}
              y={bar.row}
              className={bar.prior ? 'stroke-prior' : 'stroke-muted-foreground'}
            />
            <circle
              cx={x(bar.centre)}
              cy={bar.row}
              r={4.2}
              className={
                bar.prior
                  ? 'fill-prior [r:calc(4.2px*var(--plot-px,1))]'
                  : 'fill-truth [r:calc(4.2px*var(--plot-px,1))]'
              }
            />
            <text
              x={left + 4 * unit}
              y={bar.row - 11 * unit}
              className={
                bar.prior
                  ? 'fill-prior font-mono plot-text-xs'
                  : 'fill-truth font-mono plot-text-xs'
              }
            >
              {bar.name}
            </text>
          </g>
        )
      })}
      <path
        d={estimatePath}
        fill="none"
        className="stroke-cursor"
        strokeWidth={1.6}
      />
      <text
        x={estimateName.x}
        y={estimateName.y}
        textAnchor={estimateName.anchor}
        className="fill-cursor font-mono plot-text-sm"
      >
        your estimate
      </text>
      {comparing ? (
        <g data-layer="comparison">
          {bars.map((bar) => {
            const arrow = pullArrow(layout, estimate, bar.pull)
            const { name, spot } = besideArrow(
              [`${signedNumber(bar.pull, 2)}${arrow.cut ? ', cut' : ''}`],
              arrow.tip,
              bar.pull > 0,
              bar.row + 15 * unit,
              small,
            )
            return (
              <g key={bar.key}>
                <PlotArrow
                  x1={ex}
                  y1={bar.row + 11 * unit}
                  x2={arrow.tip}
                  y2={bar.row + 11 * unit}
                  stroke={bar.prior ? 'stroke-prior' : 'stroke-h1'}
                  fill={bar.prior ? 'fill-prior' : 'fill-h1'}
                  width={2.4}
                  head={head}
                />
                <text
                  x={spot.x}
                  y={spot.y}
                  textAnchor={spot.anchor}
                  className={
                    bar.prior
                      ? 'plot-halo fill-prior font-mono plot-text-xs'
                      : 'plot-halo fill-h1-ink font-mono plot-text-xs'
                  }
                >
                  {name}
                </text>
              </g>
            )
          })}
          <PlotArrow
            x1={ex}
            y1={layout.net}
            x2={netArrow.tip}
            y2={layout.net}
            stroke="stroke-truth"
            fill="fill-truth"
            width={3}
            head={head * 1.15}
          />
          <text
            x={netLabel.spot.x}
            y={netLabel.spot.y}
            textAnchor={netLabel.spot.anchor}
            className="plot-halo fill-truth font-mono plot-text-sm"
          >
            {netLabel.name}
          </text>
          {prior === null ? null : (
            <circle
              cx={x(dataBalance)}
              cy={axis}
              r={5.5}
              className="fill-none stroke-detection [r:calc(5.5px*var(--plot-px,1))]"
              strokeWidth={1.4}
              strokeDasharray="3 2"
            />
          )}
          <path
            d={`M ${x(at).toFixed(1)} ${String(axis + 3)} l ${(-5 * unit).toFixed(1)} ${(7 * unit).toFixed(1)} h ${(10 * unit).toFixed(1)} Z`}
            className="fill-detection"
          />
          <text
            x={balanceX}
            y={axis + 16 + 22 * unit}
            textAnchor="middle"
            className="fill-detection font-mono plot-text-xs"
          >
            {balanceName}
          </text>
        </g>
      ) : null}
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
        ticks={TICKS.map((tick, index, all) => ({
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
        humidity
      </text>
      <circle
        data-mark="estimate"
        cx={ex}
        cy={axis}
        r={7}
        className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type Rule = {
  readonly name: string
  readonly short: string
  readonly estimates: ReadonlyArray<number>
  readonly dot: string
  readonly ink: string
  readonly stroke: string
}

type RepeatPlotProps = {
  readonly layout: FusionLayout
  readonly rules: readonly [Rule, Rule, Rule]
  readonly comparing: boolean
}

/** Each rule on the same repetitions: the first one, then all of them. */
function RepeatPlot({ layout, rules, comparing }: RepeatPlotProps) {
  const [unit, setUnit] = useState(1)
  const { left, right, axis } = layout
  const x = (value: number) => humidityX(layout, value)
  const inside = (value: number) =>
    value >= HUMIDITY_RANGE.min && value <= HUMIDITY_RANGE.max
  const compact = layout.width < 400

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Three ways of combining the sensors, over ${comparing ? String(RUNS) : 'one'} ${comparing ? 'repetitions' : 'measurement'} of a humidity of ${String(TRUE_HUMIDITY)}.`}
      onUnit={setUnit}
    >
      <line
        x1={x(TRUE_HUMIDITY)}
        y1={layout.names + 4 * unit}
        x2={x(TRUE_HUMIDITY)}
        y2={axis}
        className="stroke-truth"
        strokeWidth={1.2}
        strokeDasharray="4 3"
      />
      <text
        x={x(TRUE_HUMIDITY) + 6 * unit}
        y={layout.names}
        className="fill-truth font-mono plot-text-xs"
      >
        true humidity 50
      </text>
      {rules.map((rule, i) => {
        const row = layout.strips[i] ?? axis
        const first = rule.estimates[0] ?? TRUE_HUMIDITY
        const spread = Math.sqrt(measuredVariance(rule.estimates))
        const beyond = rule.estimates
          .slice(0, DOTS)
          .filter((value) => !inside(value)).length
        const reach = x(Math.min(TRUE_HUMIDITY + spread, HUMIDITY_RANGE.max))
        return (
          <g key={rule.name}>
            {/* The rule is named at the left of its strip, short of the line
                of the true humidity, and its spread beside its bracket. */}
            <text
              x={left + 4 * unit}
              y={row - 26 * unit}
              className={`font-mono plot-text-xs ${rule.ink}`}
            >
              {compact ? rule.short : rule.name}
              {comparing ? '' : `: ${one(first)}`}
            </text>
            {comparing ? (
              <text
                data-layer="comparison"
                x={reach + 6 * unit}
                y={row - 16 * unit + 4 * unit}
                className={`font-mono plot-text-xs ${rule.ink}`}
              >
                {`±${two(spread)}${beyond > 0 ? `, ${String(beyond)} off` : ''}`}
              </text>
            ) : null}
            {comparing ? (
              <g data-layer="comparison">
                {rule.estimates
                  .slice(0, DOTS)
                  .map((value, run) =>
                    inside(value) ? (
                      <circle
                        key={run}
                        cx={x(value)}
                        cy={row + stripRow(run) * 3 * unit}
                        r={1.9}
                        className={`${rule.dot} [r:calc(1.9px*var(--plot-px,1))]`}
                        opacity={0.4}
                      />
                    ) : null,
                  )}
                <SpreadBracket
                  from={x(Math.max(TRUE_HUMIDITY - spread, HUMIDITY_RANGE.min))}
                  to={x(Math.min(TRUE_HUMIDITY + spread, HUMIDITY_RANGE.max))}
                  y={row - 16 * unit}
                  className={rule.stroke}
                />
              </g>
            ) : null}
            {inside(first) ? (
              <circle
                cx={x(first)}
                cy={row}
                r={4.4}
                className={`${rule.dot} stroke-card [r:calc(4.4px*var(--plot-px,1))]`}
                strokeWidth={1.2}
              />
            ) : null}
          </g>
        )
      })}
      <line
        x1={left}
        y1={axis}
        x2={right}
        y2={axis}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={axis}
        ticks={TICKS.map((tick, index) => ({
          x: x(tick),
          label: String(tick),
          // The last number ends at the edge of the plot, not past it.
          ...(index === TICKS.length - 1 && x(tick) > right - 12 * unit
            ? { anchor: 'end' as const }
            : {}),
        }))}
      />
      <text
        x={right}
        y={axis + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        estimate of the humidity
      </text>
    </Plot>
  )
}

type FusionSpringsFigureProps = {
  /** The module's prediction, staged in the step that repeats the measurement. */
  readonly prediction: PredictionRecord
}

function FusionSpringsFigure({ prediction }: FusionSpringsFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('balance')
  const repetitions = useMemo(() => drawRepetitions(SEED, RUNS, 3), [])
  const readings = useMemo(
    () => readingsOf(repetitions[0] ?? [], SENSORS),
    [repetitions],
  )
  const plain = sampleMean(readings)
  const dataBalance = balance(readings, SENSORS)
  // Each estimate opens where the step before left the story: on the plain
  // average first, on the balance of the sensors once a prior is added.
  const [first, setFirst] = useState(Math.round(plain * 10) / 10)
  const [withPrior, setWithPrior] = useState(Math.round(dataBalance * 10) / 10)
  const [broken, setBroken] = useState(BROKEN_RANGE.min)
  const [priorSigma, setPriorSigma] = useState(4)
  const comparing = stage === 'compare'

  const estimate = scene === 'prior' ? withPrior : first
  const setEstimate = scene === 'prior' ? setWithPrior : setFirst
  const prior: Prior | null =
    scene === 'prior' ? { mean: PRIOR_MEAN, sigma: priorSigma } : null
  const sigmas = useMemo(() => [broken, SENSORS[1], SENSORS[2]], [broken])
  const trial = useMemo(
    () => fusionTrial(repetitions, sigmas),
    [repetitions, sigmas],
  )
  const asked = useMemo(
    () => fusionTrial(repetitions, [ASKED_SIGMA, SENSORS[1], SENSORS[2]]),
    [repetitions],
  )

  const each = pulls(readings, SENSORS, estimate)
  const fromPrior = prior === null ? 0 : priorPull(prior, estimate)
  const net = each.reduce((total, pull) => total + pull, fromPrior)
  const at = prior === null ? dataBalance : balance(readings, SENSORS, prior)
  const share = prior === null ? 1 : dataShare(SENSORS, prior)
  const variances = {
    plain: measuredVariance(trial.plain),
    weighted: measuredVariance(trial.weighted),
    without: measuredVariance(trial.withoutFirst),
  }
  const rules: readonly [Rule, Rule, Rule] = [
    {
      name: 'plain average',
      short: 'plain',
      estimates: trial.plain,
      dot: 'fill-muted-foreground',
      ink: 'fill-muted-foreground',
      stroke: 'stroke-muted-foreground',
    },
    {
      name: 'weighted average',
      short: 'weighted',
      estimates: trial.weighted,
      dot: 'fill-estimate',
      ink: 'fill-estimate',
      stroke: 'stroke-estimate',
    },
    {
      name: 'weighted, without sensor 1',
      short: 'no sensor 1',
      estimates: trial.withoutFirst,
      dot: 'fill-h1',
      ink: 'fill-h1-ink',
      stroke: 'stroke-h1',
    },
  ]

  const balancePrediction: PredictionRecord = {
    question: `Three sensors read ${one(readings[0] ?? 0)}, ${one(readings[1] ?? 0)} and ${one(readings[2] ?? 0)}, and the first is the sharpest. Where is the best estimate of the humidity?`,
    options: [
      { label: `At their plain average, ${one(plain)}`, correct: false },
      { label: 'Closer to the sharpest sensor', correct: true },
      {
        label: `At the middle reading, ${one(readings[1] ?? 0)}`,
        correct: false,
      },
    ],
    answer:
      'Each reading pulls with a stiffness of one over the variance of its sensor, so for the same distance the sharpest sensor pulls hardest. The pulls cancel where $\\sum_i (x_i - \\hat{\\theta})/\\sigma_i^2 = 0$, which solves to the average of the readings weighted by $1/\\sigma_i^2$. That is the maximum-likelihood estimate, and it lies nearer the sharp sensor than the plain average does.',
  }
  const gate =
    scene === 'balance'
      ? balancePrediction
      : scene === 'repeat'
        ? prediction
        : PRIOR_PREDICTION
  const options = gate.options ?? []
  const pullList = each.map((pull) => `$${signedNumber(pull, 2)}$`)
  const netSentence =
    Math.abs(net) < 0.005
      ? 'They cancel: your estimate stands on the balance.'
      : `Their sum, $${signedNumber(net, 2)}$, pulls toward ${net < 0 ? 'lower' : 'higher'} humidity.`
  const measured =
    scene === 'balance'
      ? `At your estimate, $${one(estimate)}$, the three pulls are ${pullList.slice(0, 2).join(', ')} and ${pullList[2] ?? ''}. ${netSentence} The balance is at $${two(dataBalance)}$, and the plain average of the readings at $${two(plain)}$.`
      : scene === 'repeat'
        ? `With $\\sigma_1 = ${one(broken)}$, over ${String(RUNS)} repetitions the plain average has a variance of $${two(variances.plain)}$, where the law gives $${two(plainVariance(sigmas))}$. The weighted average has $${two(variances.weighted)}$ against $${two(balanceVariance(sigmas))}$, and without sensor 1 it has $${two(variances.without)}$ against $${two(balanceVariance(sigmas.slice(1)))}$. At $\\sigma_1 = ${String(ASKED_SIGMA)}$ the same repetitions measure $${two(measuredVariance(asked.weighted))}$ with sensor 1 and $${two(measuredVariance(asked.withoutFirst))}$ without it.`
        : `With the belief at $${String(PRIOR_MEAN)} \\pm ${one(priorSigma)}$, the three sensors pull your estimate, $${one(estimate)}$, by $${signedNumber(net - fromPrior, 2)}$ and the belief by $${signedNumber(fromPrior, 2)}$. ${netSentence} The balance is at $${two(at)}$, against $${two(dataBalance)}$ for the sensors alone: the readings hold $${percentInMath(share)}$ of the stiffness, so the balance moved $${percentInMath(1 - share)}$ of the way to $${String(PRIOR_MEAN)}$.`

  return (
    <FigureShell
      title={TITLE}
      instruction={PROMPTS[scene][stage]}
      scenes={{
        id: figureId,
        steps: SCENES,
        current: scene,
        onChange: setScene,
      }}
      controls={
        <>
          {scene === 'repeat' ? (
            <SliderControl
              label="Noise of sensor 1"
              variable="σ₁"
              value={broken}
              min={BROKEN_RANGE.min}
              max={BROKEN_RANGE.max}
              step={BROKEN_RANGE.step}
              meaning="At 2 it is the sharpest sensor. At 12 it is nearly useless."
              onValueChange={setBroken}
              format={(value) => value.toFixed(1)}
            />
          ) : (
            <SliderControl
              label="Your estimate"
              variable="θ̂"
              value={estimate}
              min={ESTIMATE_RANGE.min}
              max={ESTIMATE_RANGE.max}
              step={ESTIMATE_STEP}
              meaning="Where you place the humidity. Or drag it on the plot."
              onValueChange={setEstimate}
              format={(value) => value.toFixed(1)}
            />
          )}
          {scene === 'prior' ? (
            <SliderControl
              label="Spread of the belief"
              variable="σθ"
              value={priorSigma}
              min={PRIOR_SIGMA_RANGE.min}
              max={PRIOR_SIGMA_RANGE.max}
              step={PRIOR_SIGMA_RANGE.step}
              meaning="Small: the records are trusted. Large: they say little."
              onValueChange={setPriorSigma}
              format={(value) => value.toFixed(1)}
            />
          ) : null}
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
            onGo={setScene}
          />
        </>
      }
      readout={
        scene === 'repeat' ? (
          <>
            <ReadoutRow
              label="First measurement: plain, weighted"
              value={`${one(trial.plain[0] ?? 0)}, ${one(trial.weighted[0] ?? 0)}`}
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="Variance of the plain average, measured"
                  value={two(variances.plain)}
                />
                <ReadoutRow
                  label="Variance of the weighted average, measured"
                  value={two(variances.weighted)}
                  tone="estimate"
                />
                <ReadoutRow
                  label="Weighted without sensor 1, measured"
                  value={two(variances.without)}
                  tone="h1"
                />
              </>
            ) : null}
          </>
        ) : (
          <>
            <ReadoutRow
              label="Your estimate"
              value={one(estimate)}
              tone="cursor"
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="Net pull on it"
                  value={signedNumber(net, 2)}
                />
                <ReadoutRow
                  label={
                    prior === null
                      ? 'Where the pulls cancel, $\\hat{\\theta}_{ML}$'
                      : 'Where the pulls cancel, $\\hat{\\theta}_{MAP}$'
                  }
                  value={two(at)}
                  tone="good"
                />
                {prior === null ? (
                  <ReadoutRow
                    label="Variance of that balance, by the law"
                    value={two(balanceVariance(SENSORS))}
                  />
                ) : (
                  <ReadoutRow
                    label="Share of the readings, $\alpha$"
                    value={formatPercentValue(share)}
                  />
                )}
              </>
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
      <div className="[--plot-max-h:max(55svh,18rem)]">
        {scene === 'repeat' ? (
          <RepeatPlot
            layout={compact ? FUSION_NARROW : FUSION_WIDE}
            rules={rules}
            comparing={comparing}
          />
        ) : (
          <PullsPlot
            layout={compact ? FUSION_NARROW : FUSION_WIDE}
            readings={readings}
            estimate={estimate}
            prior={prior}
            comparing={comparing}
            onEstimate={setEstimate}
          />
        )}
      </div>
    </FigureShell>
  )
}

export { FusionSpringsFigure }
