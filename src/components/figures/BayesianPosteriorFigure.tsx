import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  clamp,
  formatNumber,
  formatPercentValue,
  linePath,
  minusSign,
  percentInMath,
} from '@/components/figures/figure-utils.ts'
import {
  besideLine,
  hits,
  padded,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Spot } from '@/components/figures/label-layout.ts'
import {
  POSTERIOR_NARROW,
  POSTERIOR_WIDE,
  densityY,
  stripY,
  valueAt,
  valueX,
} from '@/components/figures/posterior-layout.ts'
import type {
  Axis,
  PosteriorLayout,
} from '@/components/figures/posterior-layout.ts'
import {
  ChoiceButtons,
  PredictionQuestion,
  SceneOutcome,
} from '@/components/figures/scene.tsx'
import {
  AxisTicks,
  AxisTicksY,
  FigureShell,
  Plot,
  ReadoutRow,
} from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import {
  bernoulliPosterior,
  betaPdf,
  boundedLevelPosterior,
  posteriorSquaredError,
} from '@/domain/math/bayesian.ts'
import type { PosteriorSummary } from '@/domain/math/bayesian.ts'
import { linspace, normalPdf } from '@/domain/math/distributions.ts'
import {
  bestHit,
  cumulativeOf,
  hitProbability,
} from '@/domain/math/posterior.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'multiply' | 'square' | 'hit' | 'wall'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'multiply', label: 'Prior times data' },
  { id: 'square', label: 'Pay the square' },
  { id: 'hit', label: 'Pay for a miss' },
  { id: 'wall', label: 'A wall' },
]

/** Vaccinated people observed, and how many of them fell ill at first. */
const TRIALS = 6
const ONES = 5

type PriorId = 'flat' | 'decreasing' | 'skeptical'
const PRIORS: ReadonlyArray<{
  readonly id: PriorId
  readonly label: string
  readonly name: string
  readonly alpha: number
  readonly beta: number
}> = [
  { id: 'flat', label: 'Flat', name: 'flat', alpha: 1, beta: 1 },
  {
    id: 'decreasing',
    label: 'Decreasing',
    name: 'decreasing',
    alpha: 1,
    beta: 2,
  },
  { id: 'skeptical', label: 'Skeptical', name: 'skeptical', alpha: 2, beta: 6 },
]

/** The supply of the circuit, the noise of one reading and their number. */
const SUPPLY = 5
const READING_SIGMA = 2
const READINGS = 4
const MEAN_SIGMA = READING_SIGMA / Math.sqrt(READINGS)

const UNIT: Axis = { min: 0, max: 1 }
const VOLTS: Axis = { min: -2, max: 7 }
const MEASURED_RANGE: Axis = { min: -1.5, max: 6.5 }
const REPORT_STEP = 0.005
const MEASURED_STEP = 0.05
const WINDOW_RANGE = { min: 0.02, max: 0.3, step: 0.01 }
/** Densities and prices at the top of their plots. */
const TRIALS_FULL = 4
const VOLTS_FULL = 2.1
const SQUARE_FULL = 0.15
/** Reports closer than this leave one dot on the trail. */
const TRAIL_GRID = 0.02

const TITLE = 'One curve of belief, one number to report'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  multiply: {
    predict:
      'Six vaccinated people are followed, and $\\theta$ is the probability that one falls ill. Before the trial, the dashed curve says how plausible each $\\theta$ was: the prior. After it, the amber curve says how well each $\\theta$ explains what was seen: the likelihood. Belief after the data is their product, value by value. Move the pointer and read the two heights.',
    compare:
      'The blue curve is the product of the two heights at every $\\theta$, rescaled to unit area: the posterior. Its peak lies between the peak of the data and the region the prior favoured. Try the other priors and other counts.',
  },
  square: {
    predict:
      'The posterior is all that is known about $\\theta$ now. But somebody wants one number. Suppose that reporting $c$ when the truth is $\\theta$ costs $(\\theta - c)^2$. Drag your report along the axis and watch what it costs on average over the posterior.',
    compare:
      'The ink curve is the average cost of every report. It is a parabola whose lowest point stands under the balance point of the posterior, its mean. The peak of the posterior is another point of the same parabola, a little higher up.',
  },
  hit: {
    predict:
      'One thing changes: the price. A report now counts only if it lands within $\\varepsilon$ of the truth, and misses all cost the same. The shaded slice of the posterior around your report is its chance of counting. Drag the report and look for the largest slice.',
    compare:
      'The ink curve is the chance of a hit at every report. For a narrow window it is highest where the posterior itself is highest. Widen the window and watch the best report leave the peak.',
  },
  wall: {
    predict:
      'Another experiment. A voltage is known to lie between 0 and the 5 V of the supply, and nothing more: the prior is the dashed box. Four noisy readings average $\\bar{x}$, and the amber curve is the likelihood of that average. Drag $\\bar{x}$ past a wall.',
    compare:
      'The posterior is the likelihood cut at the walls and rescaled. Where the average of the readings lies outside, the highest point left is on the wall itself, while the mean must stay inside, with the area.',
  },
}

const MULTIPLY_PREDICTION: PredictionRecord = {
  question:
    'Five of the six fell ill, so the data peak at 5/6. The prior falls steadily from 0 to 1. Where does the product of the two curves peak?',
  options: [
    { label: 'Under the peak of the data, 0.83', correct: false },
    { label: 'Below it, toward where the prior is high', correct: true },
    { label: 'Where the prior is highest, at 0', correct: false },
  ],
  answer:
    'The product is high only where both curves are. The prior is lower at 0.83 than a little to its left, so it tips the peak toward smaller values, but the likelihood is close to zero where the prior is highest, and that end of the axis stays empty. With the decreasing prior the product is $\\theta^5(1-\\theta)^2$, which peaks at $5/7$.',
}

const HIT_PREDICTION: PredictionRecord = {
  question:
    'A report counts only if it lands within 0.05 of the truth. Which report is the most likely to count?',
  options: [
    { label: 'The mean, as before', correct: false },
    { label: 'The peak of the posterior, nearly', correct: true },
    { label: 'The value the data alone give, 5/6', correct: false },
  ],
  answer:
    'The chance of a hit is the area of the posterior inside the window around the report. A narrow window holds the most area where the curve is highest, so the best report tends to the peak as $\\varepsilon$ shrinks. That is what the name maximum a posteriori means. It also explains why this estimate is cheap: the peak can be found without rescaling the product to unit area.',
}

const WALL_PREDICTION: PredictionRecord = {
  question:
    'The voltage cannot exceed 5 V, yet the four readings average 6 V. What do the two reports become?',
  options: [
    { label: 'Both 6 V: the data decide', correct: false },
    { label: 'Both 5 V, on the wall', correct: false },
    { label: 'The peak on the wall, the mean inside', correct: true },
  ],
  answer:
    'Outside the walls the prior is zero, so the posterior is the likelihood cut at the walls and rescaled. With the average beyond the wall, the highest point left is the wall itself. The mean must lie strictly inside, because all of the area does. The value the data alone give is not a possible voltage at all.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  multiply: { scene: 'square', label: 'Next: report one number' },
  square: { scene: 'hit', label: 'Next: change the price' },
  hit: { scene: 'wall', label: 'Next: a prior with walls' },
  wall: null,
}

const three = (value: number) => formatNumber(value, 3)
const two = (value: number) => formatNumber(value, 2)

type Strip = {
  readonly name: string
  /** A name for a plot too small to hold the full one beside the best report. */
  readonly short: string
  readonly full: number
  readonly price: (report: number) => number
  /** The best report, with its name beside it. */
  readonly best: { readonly at: number; readonly name: string }
}

type View = {
  readonly axis: Axis
  readonly ticks: ReadonlyArray<number>
  readonly axisTitle: string
  readonly full: number
  readonly prior: (value: number) => number
  readonly likelihood: (value: number) => number
  readonly posterior: (value: number) => number
  /** Where the posterior is not zero. */
  readonly support: Axis
  readonly summary: PosteriorSummary
}

type PosteriorPlotProps = {
  readonly layout: PosteriorLayout
  readonly scene: Scene
  readonly view: View
  /** What the learner moves: a pointer, a report, or the measured average. */
  readonly moved: number
  readonly range: Axis
  readonly step: number
  readonly handleName: string
  readonly handleLabel: string
  readonly strip: Strip | null
  readonly trail: ReadonlyArray<number>
  /** Half width of the window of a hit, when the step has one. */
  readonly hitWindow: number | null
  readonly comparing: boolean
  readonly onMove: (value: number) => void
}

/** Prior, likelihood and posterior, and the price of each report under them. */
function PosteriorPlot({
  layout,
  scene,
  view,
  moved,
  range,
  step,
  handleName,
  handleLabel,
  strip,
  trail,
  hitWindow,
  comparing,
  onMove,
}: PosteriorPlotProps) {
  const [unit, setUnit] = useState(1)
  const clipId = useId()
  const text = widestLabelMetrics(11, unit)
  const { left, right, top, axis } = layout
  const x = (value: number) => valueX(layout, view.axis, value)
  const y = (density: number) => densityY(layout, density, view.full)
  const frame = { left: left + 2, right: right - 2 }
  const grid = useMemo(
    () => linspace(view.axis.min, view.axis.max, 241),
    [view.axis],
  )
  const inside = useMemo(
    () => linspace(view.support.min, view.support.max, 201),
    [view.support],
  )
  const curve = (
    values: ReadonlyArray<number>,
    density: (value: number) => number,
  ) => linePath(values.map((value) => [x(value), y(density(value))]))
  const closed = (
    values: ReadonlyArray<number>,
    density: (value: number) => number,
  ) =>
    `${curve(values, density)} L ${x(values[values.length - 1] ?? 0).toFixed(1)} ${String(axis)} L ${x(values[0] ?? 0).toFixed(1)} ${String(axis)} Z`
  const mx = x(moved)
  const posteriorShown = scene === 'square' || scene === 'hit' || comparing
  const { map, mmse } = view.summary
  const cut =
    Math.max(
      ...grid.map((value) =>
        Math.max(view.likelihood(value), view.posterior(value)),
      ),
    ) > view.full
  const handleSpot = besideLine(
    mx,
    layout.moved,
    handleName.length,
    6 * unit,
    frame,
    text,
  )
  const slice =
    hitWindow === null
      ? null
      : linspace(
          Math.max(moved - hitWindow, view.support.min),
          Math.min(moved + hitWindow, view.support.max),
          41,
        )
  const tall = strip !== null
  const sy = (price: number) =>
    strip === null ? layout.stripBottom : stripY(layout, price, strip.full)
  // Names of the two marks under the axis, each on the side away from the other.
  const peakSpot = besideLine(
    x(map),
    layout.marks,
    'peak'.length,
    6 * unit,
    frame,
    text,
    map >= mmse ? 'start' : 'end',
  )
  const meanAlone = besideLine(
    x(mmse),
    layout.marks,
    'mean'.length,
    6 * unit,
    frame,
    text,
    map >= mmse ? 'end' : 'start',
  )
  const peakBox = textBox(peakSpot, 'peak'.length, text)
  // Near an edge of the plot both names go to the same side: the mean then
  // stands beyond the peak, in the order of the two marks.
  const meanSpot: Spot = hits(
    padded(peakBox, 2),
    textBox(meanAlone, 'mean'.length, text),
  )
    ? peakSpot.anchor === 'end'
      ? { x: peakBox.left - text.charWidth, y: layout.marks, anchor: 'end' }
      : { x: peakBox.right + text.charWidth, y: layout.marks, anchor: 'start' }
    : meanAlone
  // The strip is named on the half of the plot its best report is not in,
  // and that report on the side of its line away from the name.
  const small = widestLabelMetrics(10, unit)
  const bestSpot =
    strip === null
      ? null
      : besideLine(
          x(strip.best.at),
          layout.stripName,
          strip.best.name.length,
          6 * unit,
          frame,
          small,
          x(strip.best.at) < (left + right) / 2 ? 'end' : 'start',
        )
  const stripName = (() => {
    if (strip === null || bestSpot === null) {
      return null
    }
    const bestBox = padded(textBox(bestSpot, strip.best.name.length, small), 3)
    const atLeft: Spot = {
      x: left + 6 * unit,
      y: layout.stripName,
      anchor: 'start',
    }
    const atRight: Spot = { x: right - 2, y: layout.stripName, anchor: 'end' }
    const tries = [
      { spot: atLeft, name: strip.name },
      { spot: atRight, name: strip.name },
      { spot: atLeft, name: strip.short },
      { spot: atRight, name: strip.short },
    ]
    return (
      tries.find(
        ({ spot, name }) => !hits(textBox(spot, name.length, small), bestBox),
      ) ?? { spot: atLeft, name: strip.short }
    )
  })()

  return (
    <Plot
      viewW={layout.width}
      viewH={tall ? layout.height : layout.shortHeight}
      ariaLabel={`Prior, likelihood and posterior over ${view.axisTitle}. ${handleLabel} stands at ${two(moved)}.`}
      dragArea={{ x: 0, y: 0, width: layout.width, height: axis + 24 }}
      onDragPoint={(px) => {
        onMove(valueAt(layout, view.axis, px, step, range))
      }}
      handle={{
        x: mx,
        y: axis,
        label: `${handleLabel}. Arrow keys move it.`,
        valueText: `${handleName} ${two(moved)}`,
        value: moved,
        min: range.min,
        max: range.max,
        onNudge: (dx, dy) => {
          onMove(clamp(moved + (dx + dy) * step, range.min, range.max))
        },
      }}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={left}
            y={top - 2}
            width={right - left}
            height={axis - top + 2}
          />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {posteriorShown ? (
          <g {...(comparing && !tall ? { 'data-layer': 'comparison' } : {})}>
            <path
              d={closed(inside, view.posterior)}
              className="fill-estimate"
              opacity={0.13}
            />
            {slice !== null ? (
              <path
                d={closed(slice, view.posterior)}
                className="fill-cursor"
                opacity={0.3}
              />
            ) : null}
            <path
              d={curve(inside, view.posterior)}
              fill="none"
              className="stroke-estimate"
              strokeWidth={2.2}
            />
          </g>
        ) : null}
        <path
          d={curve(grid, view.prior)}
          fill="none"
          className="stroke-prior"
          strokeWidth={1.6}
          strokeDasharray="5 3"
        />
        <path
          d={curve(grid, view.likelihood)}
          fill="none"
          className="stroke-h1"
          strokeWidth={1.6}
        />
      </g>
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {`${posteriorShown ? 'prior, data, posterior in blue' : 'prior dashed, data amber'}${cut ? ', cut' : ''}`}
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
        ticks={view.ticks.map((tick, index) => ({
          x: x(tick),
          label: minusSign(String(tick)),
          // The last number ends at the edge of the plot, not past it.
          ...(index === view.ticks.length - 1 && x(tick) > right - 12 * unit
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
        {view.axisTitle}
      </text>
      {comparing ? (
        <g data-layer="comparison">
          {/* The peak, a pointer from above, and the mean, a fulcrum from below. */}
          <path
            d={`M ${x(map).toFixed(1)} ${String(axis - 2)} l ${(-5 * unit).toFixed(1)} ${(-9 * unit).toFixed(1)} h ${(10 * unit).toFixed(1)} Z`}
            className="fill-estimate"
          />
          <text
            x={peakSpot.x}
            y={peakSpot.y}
            textAnchor={peakSpot.anchor}
            className="fill-estimate font-mono plot-text-sm"
          >
            peak
          </text>
          {scene === 'multiply' ? null : (
            <>
              <path
                d={`M ${x(mmse).toFixed(1)} ${String(axis + 2)} l ${(-6 * unit).toFixed(1)} ${(10 * unit).toFixed(1)} h ${(12 * unit).toFixed(1)} Z`}
                className="fill-detection"
              />
              <text
                x={meanSpot.x}
                y={meanSpot.y}
                textAnchor={meanSpot.anchor}
                className="fill-detection font-mono plot-text-sm"
              >
                mean
              </text>
            </>
          )}
        </g>
      ) : null}

      {strip !== null ? (
        <>
          <text
            x={stripName?.spot.x ?? left}
            y={layout.stripName}
            textAnchor={stripName?.spot.anchor ?? 'start'}
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            {stripName?.name ?? strip.name}
          </text>
          <line
            x1={left}
            y1={layout.stripTop}
            x2={left}
            y2={layout.stripBottom}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <line
            x1={left}
            y1={layout.stripBottom}
            x2={right}
            y2={layout.stripBottom}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <AxisTicksY
            x={left}
            ticks={[0, strip.full].map((value) => ({
              y: sy(value),
              label: String(Math.round(value * 1000) / 1000),
            }))}
          />
          {comparing ? (
            <g data-layer="comparison">
              <path
                d={linePath(
                  linspace(range.min, range.max, 161)
                    .filter((value) => strip.price(value) <= strip.full)
                    .map((value) => [x(value), sy(strip.price(value))]),
                )}
                fill="none"
                className="stroke-truth"
                strokeWidth={2}
              />
              <line
                x1={x(strip.best.at)}
                y1={layout.stripName + 4 * unit}
                x2={x(strip.best.at)}
                y2={layout.stripBottom}
                className="stroke-detection"
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
              <circle
                cx={x(strip.best.at)}
                cy={sy(strip.price(strip.best.at))}
                r={4}
                className="fill-detection [r:calc(4px*var(--plot-px,1))]"
              />
              <circle
                cx={x(map)}
                cy={sy(strip.price(map))}
                r={3.4}
                className="fill-card stroke-estimate [r:calc(3.4px*var(--plot-px,1))]"
                strokeWidth={1.6}
              />
              {bestSpot !== null ? (
                <text
                  x={bestSpot.x}
                  y={bestSpot.y}
                  textAnchor={bestSpot.anchor}
                  className="plot-halo fill-detection font-mono plot-text-xs"
                >
                  {strip.best.name}
                </text>
              ) : null}
            </g>
          ) : (
            trail.map((value) => (
              <circle
                key={value}
                cx={x(value)}
                cy={sy(strip.price(value))}
                r={1.6}
                className="fill-cursor [r:calc(1.6px*var(--plot-px,1))]"
                opacity={strip.price(value) > strip.full ? 0 : 0.7}
              />
            ))
          )}
          <circle
            data-mark="price"
            cx={mx}
            cy={sy(strip.price(moved))}
            r={4.4}
            className="fill-cursor stroke-card [r:calc(4.4px*var(--plot-px,1))]"
            strokeWidth={1.4}
          />
        </>
      ) : null}
      {/* Over the curves and over the strip. Between the two it leaves out
          the numbers of the axis and the rows of names, so it strikes none
          of them out wherever the learner stands. */}
      <path
        d={`M ${mx.toFixed(1)} ${(layout.moved + 4 * unit).toFixed(1)} V ${axis.toFixed(1)}${tall ? ` M ${mx.toFixed(1)} ${(layout.stripTop - 4).toFixed(1)} V ${layout.stripBottom.toFixed(1)}` : ''}`}
        fill="none"
        className="stroke-cursor"
        strokeWidth={1.4}
      />
      <text
        x={handleSpot.x}
        y={handleSpot.y}
        textAnchor={handleSpot.anchor}
        className="plot-halo fill-cursor font-mono plot-text-sm"
      >
        {handleName}
      </text>
      <circle
        data-mark="moved"
        cx={mx}
        cy={axis}
        r={7}
        className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type BayesianPosteriorFigureProps = {
  /** The module's prediction, staged in the step that pays the square. */
  readonly prediction: PredictionRecord
}

function BayesianPosteriorFigure({ prediction }: BayesianPosteriorFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('multiply')
  const [ones, setOnes] = useState(ONES)
  const [priorId, setPriorId] = useState<PriorId>('decreasing')
  const [pointer, setPointer] = useState(0.5)
  const [report, setReport] = useState(0.85)
  const [reports, setReports] = useState<ReadonlyArray<number>>([0.86])
  const [halfWidth, setHalfWidth] = useState(0.05)
  const [measured, setMeasured] = useState(4.2)
  const comparing = stage === 'compare'

  const chosen = PRIORS.find((prior) => prior.id === priorId) ?? PRIORS[1]
  const alpha = chosen?.alpha ?? 1
  const beta = chosen?.beta ?? 2
  const trial = useMemo(
    () => bernoulliPosterior({ trials: TRIALS, ones, alpha, beta }),
    [ones, alpha, beta],
  )
  const trialView: View = useMemo(
    () => ({
      axis: UNIT,
      ticks: [0, 0.25, 0.5, 0.75, 1],
      axisTitle: 'probability θ of falling ill',
      full: TRIALS_FULL,
      prior: (value) => betaPdf(value, alpha, beta),
      // θᵏ(1−θ)ᴺ⁻ᵏ rescaled to unit area is a Beta density itself.
      likelihood: (value) => betaPdf(value, ones + 1, TRIALS - ones + 1),
      posterior: (value) => betaPdf(value, trial.a, trial.b),
      support: UNIT,
      summary: trial,
    }),
    [alpha, beta, ones, trial],
  )
  const wall = useMemo(
    () =>
      boundedLevelPosterior({
        measured,
        sd: MEAN_SIGMA,
        low: 0,
        high: SUPPLY,
      }),
    [measured],
  )
  const wallView: View = useMemo(
    () => ({
      axis: VOLTS,
      ticks: [-1, 0, 1, 2, 3, 4, 5, 6],
      axisTitle: 'voltage θ, in volts',
      full: VOLTS_FULL,
      prior: (value) => (value >= 0 && value <= SUPPLY ? 1 / SUPPLY : 0),
      likelihood: (value) => normalPdf(value, measured, MEAN_SIGMA),
      posterior: wall.density,
      support: { min: 0, max: SUPPLY },
      summary: wall,
    }),
    [measured, wall],
  )
  const view = scene === 'wall' ? wallView : trialView
  const cumulative = useMemo(
    () => cumulativeOf((value) => betaPdf(value, trial.a, trial.b), UNIT),
    [trial],
  )
  const best = useMemo(
    () => bestHit(cumulative, UNIT, halfWidth),
    [cumulative, halfWidth],
  )

  const moveReport = (next: number) => {
    const value = Math.round(next / REPORT_STEP) / (1 / REPORT_STEP)
    setReport(value)
    const mark = Math.round(value / TRAIL_GRID) * TRAIL_GRID
    setReports((current) =>
      current.some((at) => Math.abs(at - mark) < TRAIL_GRID / 2)
        ? current
        : [...current, mark],
    )
  }
  const goTo = (next: Scene) => {
    // Another price gives the visited reports other heights.
    setReports([Math.round(report / TRAIL_GRID) * TRAIL_GRID])
    setScene(next)
  }

  const { ml, map, mmse, variance } = trial
  const cost = (value: number) => posteriorSquaredError(trial, value)
  const hit = (value: number) => hitProbability(cumulative, value, halfWidth)
  const strip: Strip | null =
    scene === 'square'
      ? {
          name: 'average squared error',
          short: 'average cost',
          full: SQUARE_FULL,
          price: cost,
          best: { at: mmse, name: 'cheapest' },
        }
      : scene === 'hit'
        ? {
            name: 'chance of a hit',
            short: 'chance',
            full: 1,
            price: hit,
            best: { at: best.guess, name: 'likeliest' },
          }
        : null
  const moved =
    scene === 'multiply' ? pointer : scene === 'wall' ? measured : report
  const onMove =
    scene === 'multiply'
      ? setPointer
      : scene === 'wall'
        ? setMeasured
        : moveReport

  const gate =
    scene === 'multiply'
      ? MULTIPLY_PREDICTION
      : scene === 'square'
        ? prediction
        : scene === 'hit'
          ? HIT_PREDICTION
          : WALL_PREDICTION
  const options = gate.options ?? []
  const same = Math.abs(map - mmse) < 0.0005
  const outside = measured < 0 || measured > SUPPLY
  const onWall = wall.map === 0 || wall.map === SUPPLY
  const outcome =
    scene === 'multiply'
      ? `With ${String(ones)} of ${String(TRIALS)} ill, the data alone peak at $${three(ml)}$. Times the ${chosen?.name ?? ''} prior, the product peaks at $${three(map)}$${Math.abs(map - ml) < 0.0005 ? ', the same place, because a flat prior changes no ratio between two values' : ''}. At your pointer, $${two(pointer)}$, the prior stands at $${two(trialView.prior(pointer))}$ and the likelihood at $${two(trialView.likelihood(pointer))}$, and the posterior at $${two(trialView.posterior(pointer))}$.`
      : scene === 'square'
        ? `Reporting $${three(report)}$ costs $${formatNumber(cost(report), 4)}$ on average. The cheapest report is the mean, $${three(mmse)}$, which costs the variance of the posterior, $${formatNumber(variance, 4)}$. ${same ? 'Here the peak is at the same place: this posterior is symmetric, and a symmetric hill balances under its own peak.' : `The peak, $${three(map)}$, costs $${formatNumber(cost(map), 4)}$: more by $${formatNumber(cost(map) - variance, 4)}$, the square of the gap between peak and mean.`}`
        : scene === 'hit'
          ? `With a window of $\\pm ${two(halfWidth)}$, your report $${three(report)}$ is a hit with probability $${percentInMath(hit(report))}$. The likeliest report is $${three(best.guess)}$, a hit with $${percentInMath(best.probability)}$. The peak, $${three(map)}$, is a hit with $${percentInMath(hit(map))}$ and the mean, $${three(mmse)}$, with $${percentInMath(hit(mmse))}$.`
          : `With readings that average $${two(measured)}$ V, the posterior peaks at $${two(wall.map)}$ V${onWall ? ', on the wall,' : ''} and its mean is $${two(wall.mmse)}$ V. ${outside ? `The data alone point at $${two(measured)}$ V, a voltage the circuit cannot have.` : `The average lies between the walls, so the peak follows it${Math.abs(wall.map - wall.mmse) < 0.005 ? ' and the mean with it' : ', while the mean is pulled toward the middle by the wall that cut the nearer tail'}.`}`

  return (
    <FigureShell
      title={TITLE}
      instruction={PROMPTS[scene][stage]}
      scenes={{ id: figureId, steps: SCENES, current: scene, onChange: goTo }}
      controls={
        <>
          {scene === 'multiply' ? (
            <>
              <SliderControl
                label="People who fell ill"
                variable="k"
                value={ones}
                min={0}
                max={TRIALS}
                step={1}
                meaning="Out of the six people followed."
                onValueChange={setOnes}
                format={(value) => `${value.toFixed(0)} of ${String(TRIALS)}`}
              />
              <div className="w-full space-y-2.5">
                <p className="text-sm font-medium leading-none">
                  Belief before the trial
                </p>
                <ChoiceButtons
                  label="Prior"
                  options={PRIORS}
                  current={priorId}
                  onChange={setPriorId}
                />
              </div>
            </>
          ) : scene === 'wall' ? (
            <SliderControl
              label="Average of the readings"
              variable="x̄"
              value={measured}
              min={MEASURED_RANGE.min}
              max={MEASURED_RANGE.max}
              step={MEASURED_STEP}
              meaning="Four readings with 2 V of noise each. Or drag it on the plot."
              onValueChange={setMeasured}
              format={(value) => `${minusSign(value.toFixed(2))} V`}
            />
          ) : (
            <>
              <SliderControl
                label="Your report"
                variable="c"
                value={report}
                min={0}
                max={1}
                step={REPORT_STEP}
                meaning="The one number you would hand over. Or drag it on the plot."
                onValueChange={moveReport}
                format={(value) => value.toFixed(3)}
              />
              {scene === 'hit' ? (
                <SliderControl
                  label="Window of a hit"
                  variable="ε"
                  value={halfWidth}
                  min={WINDOW_RANGE.min}
                  max={WINDOW_RANGE.max}
                  step={WINDOW_RANGE.step}
                  meaning="How close to the truth a report must land to count."
                  onValueChange={setHalfWidth}
                  format={(value) => `±${value.toFixed(2)}`}
                />
              ) : null}
            </>
          )}
          <SceneOutcome
            stage={stage}
            options={options}
            choice={choice}
            measured={outcome}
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
        scene === 'wall' ? (
          <>
            <ReadoutRow
              label="Average of the readings"
              value={`${minusSign(two(measured))} V`}
              tone="cursor"
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="Peak of the posterior, $\hat{\theta}_{MAP}$"
                  value={`${two(wall.map)} V`}
                  tone="estimate"
                />
                <ReadoutRow
                  label="Mean of the posterior, $\hat{\theta}_{MMSE}$"
                  value={`${two(wall.mmse)} V`}
                  tone="good"
                />
              </>
            ) : null}
          </>
        ) : scene === 'multiply' ? (
          <>
            <ReadoutRow
              label="Prior at your pointer"
              value={two(trialView.prior(pointer))}
            />
            <ReadoutRow
              label="Likelihood at your pointer"
              value={two(trialView.likelihood(pointer))}
              tone="h1"
            />
            {comparing ? (
              <ReadoutRow
                label="Peak of the product, $\hat{\theta}_{MAP}$"
                value={three(map)}
                tone="estimate"
              />
            ) : null}
          </>
        ) : (
          <>
            <ReadoutRow
              label={
                scene === 'square'
                  ? 'Average squared error of your report'
                  : 'Chance that your report is a hit'
              }
              value={
                scene === 'square'
                  ? formatNumber(cost(report), 4)
                  : formatPercentValue(hit(report))
              }
              tone="cursor"
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="Mean of the posterior, $\hat{\theta}_{MMSE}$"
                  value={three(mmse)}
                  tone="good"
                />
                <ReadoutRow
                  label="Peak of the posterior, $\hat{\theta}_{MAP}$"
                  value={three(map)}
                  tone="estimate"
                />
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
      <div className="[--plot-max-h:max(55svh,22rem)]">
        <PosteriorPlot
          layout={compact ? POSTERIOR_NARROW : POSTERIOR_WIDE}
          scene={scene}
          view={view}
          moved={moved}
          range={
            scene === 'wall'
              ? MEASURED_RANGE
              : scene === 'multiply'
                ? { min: 0.02, max: 0.98 }
                : UNIT
          }
          step={
            scene === 'wall'
              ? MEASURED_STEP
              : scene === 'multiply'
                ? 0.01
                : REPORT_STEP
          }
          handleName={
            scene === 'multiply'
              ? 'your pointer'
              : scene === 'wall'
                ? 'average of the readings'
                : 'your report'
          }
          handleLabel={
            scene === 'multiply'
              ? 'A value of the probability to read the curves at'
              : scene === 'wall'
                ? 'The average of the four readings'
                : 'The one number you report'
          }
          strip={strip}
          trail={reports}
          hitWindow={scene === 'hit' ? halfWidth : null}
          comparing={comparing}
          onMove={onMove}
        />
      </div>
    </FigureShell>
  )
}

export { BayesianPosteriorFigure }
