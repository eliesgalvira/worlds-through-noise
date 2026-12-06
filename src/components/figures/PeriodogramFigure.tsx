import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  CONTEXT_OPACITY,
  clamp,
  formatNumber,
  linePath,
} from '@/components/figures/figure-utils.ts'
import {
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
  CHAIN_NARROW,
  CHAIN_REACH,
  CHAIN_WIDE,
  FREQUENCY_STEP,
  HEIGHT_MAX,
  SWEEP_NARROW,
  SWEEP_WIDE,
  chainPoint,
  frequencyAt,
  frequencyX,
  heightY,
  stripRow,
} from '@/components/figures/periodogram-layout.ts'
import type {
  ChainLayout,
  SweepLayout,
} from '@/components/figures/periodogram-layout.ts'
import {
  PredictionQuestion,
  SceneOutcome,
} from '@/components/figures/scene.tsx'
import {
  AxisTicks,
  AxisTicksY,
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
import { linspace } from '@/domain/math/distributions.ts'
import type { ComplexSignal } from '@/domain/math/kernel.ts'
import {
  BAND,
  TONE,
  chain,
  chainLength,
  frequencyBoundStd,
  match,
  mlFrequency,
  recordOf,
  repeatedEstimates,
  summarize,
} from '@/domain/math/tone-search.ts'
import type { Complex } from '@/domain/math/tone-search.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'align' | 'bury' | 'repeat'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'align', label: 'Line them up' },
  { id: 'bury', label: 'Bury the tone' },
  { id: 'repeat', label: 'Repeat it' },
]

/** The record of the figure, repeated records, and the first two steps. */
const SEED = 13
const RUNS = 200
const SAMPLES = 16
const CLEAR = 0.5
const BURIED = 2
const NOISE_RANGE = { min: 0.25, max: 3, step: 0.05 }
const SAMPLES_RANGE = { min: 8, max: 64, step: 8 }
/** Candidates closer than this leave one dot on the trail. */
const TRAIL_GRID = 0.004

const TITLE = 'Which turning speed lines the samples up?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  align: {
    predict:
      'Sixteen samples of a tone that turns at an unknown frequency, with a little noise. For a candidate frequency $f$, turn sample $n$ back by $n$ times that speed and lay the sixteen arrows head to tail. The rose arrow is their sum, divided by sixteen. Drag the candidate and look for the longest sum.',
    compare:
      'On the left, the squared length of the sum at every candidate near the peak, the lobe your dots were tracing. It falls to nothing one whole turn away, at $1/N$ on either side. On the right, the faint chains are the ones at the peak and one turn away from it.',
  },
  bury: {
    predict:
      'One thing changes: the noise is four times stronger, and these are the same sixteen samples with that noise. Drag the candidate across the whole band again and look for the longest sum.',
    compare:
      'The curve is the squared length of the sum at every candidate of the band. The green dot is its highest point, which is the answer of maximum likelihood. The dashed line is where the tone really is.',
  },
  repeat: {
    predict:
      'One record gave one answer. Now 200 records are drawn like this one, each with its own noise, and each is searched for its longest sum. Set the noise and the length of the record.',
    compare:
      'Each dot under the axis is the answer of one record. The amber bracket around the tone is the Cramér–Rao bound, the least spread any unbiased estimate can have. The dots far from it are peaks of noise, and the bound says nothing about them.',
  },
}

const ALIGN_PREDICTION: PredictionRecord = {
  question:
    'At the right candidate the chain is straight. Move the candidate off by $1/N$, one extra turn over the whole record. What is left of the sum?',
  options: [
    { label: 'Almost all of it', correct: false },
    { label: 'About half', correct: false },
    { label: 'Almost nothing: the chain closes', correct: true },
  ],
  answer:
    'Off by $1/N$ cycles per sample, the last sample is turned one whole turn more than the first. The $N$ arrows then point evenly around a circle and their sum closes on itself. Half that error already bends the chain to $2/\\pi$ of its length. This is why $N$ samples tell apart frequencies about $1/N$ apart, and why a longer record is so much sharper.',
}

const BURY_PREDICTION: PredictionRecord = {
  question:
    'With the tone buried in noise four times stronger, is the candidate with the longest sum still the one of the tone?',
  options: [
    { label: 'Yes: noise only blurs the peak', correct: false },
    { label: 'Not always: a ripple of noise can stand higher', correct: true },
  ],
  answer:
    'At a wrong candidate the sum is not zero: the noise alone adds up to a chain of random length. When the tone is weak, one of those chains can outgrow the chain of the tone. Maximum likelihood keeps the longest sum whatever made it, and then answers with a frequency far from the tone.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  align: { scene: 'bury', label: 'Next: bury the tone in noise' },
  bury: { scene: 'repeat', label: 'Next: repeat the search' },
  repeat: null,
}

const three = (value: number) => formatNumber(value, 3)
const two = (value: number) => formatNumber(value, 2)
const decibels = (sigma: number) =>
  `${formatNumber(-20 * Math.log10(sigma / TONE.amplitude), 1).replace('-', '−')} dB`

type ChainPlotProps = {
  readonly layout: ChainLayout
  readonly record: ComplexSignal
  readonly candidate: number
  /** Candidates whose chains a comparison keeps in view, each with a name. */
  readonly ghosts: ReadonlyArray<{
    readonly frequency: number
    readonly name: string
  }>
  readonly comparing: boolean
}

/** The turned-back samples, head to tail, and their sum. */
function ChainPlot({
  layout,
  record,
  candidate,
  ghosts,
  comparing,
}: ChainPlotProps) {
  const [unit, setUnit] = useState(1)
  const clipId = useId()
  const points = chain(record, candidate)
  const at = (z: Complex) => chainPoint(layout, z)
  const origin = at({ re: 0, im: 0 })
  const end = points[points.length - 1] ?? { re: 0, im: 0 }
  const tip = at(end)
  const length = Math.hypot(end.re, end.im)
  const scale = layout.radius / CHAIN_REACH
  const pathOf = (frequency: number) =>
    linePath(
      chain(record, frequency).map((z): readonly [number, number] => {
        const point = at(z)
        return [point.x, point.y]
      }),
    )

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The ${String(record.re.length)} samples, each turned back at the candidate frequency ${three(candidate)}, laid head to tail. Their sum has length ${two(length)}.`}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={1}
            y={layout.names + 6}
            width={layout.width - 2}
            height={layout.foot - layout.names - 22}
          />
        </clipPath>
      </defs>
      <line
        x1={origin.x - layout.radius}
        y1={origin.y}
        x2={origin.x + layout.radius}
        y2={origin.y}
        className="stroke-border"
        strokeWidth={1}
      />
      <line
        x1={origin.x}
        y1={origin.y - Math.min(layout.radius, origin.y - layout.names - 8)}
        x2={origin.x}
        y2={origin.y + Math.min(layout.radius, layout.foot - 18 - origin.y)}
        className="stroke-border"
        strokeWidth={1}
      />
      <g clipPath={`url(#${clipId})`}>
        {comparing ? (
          <g data-layer="comparison">
            <circle
              cx={origin.x}
              cy={origin.y}
              r={scale * TONE.amplitude}
              fill="none"
              className="stroke-truth"
              strokeWidth={1}
              strokeDasharray="3 4"
              opacity={0.6}
            />
            {ghosts.map((ghost) => (
              <path
                key={ghost.name}
                d={pathOf(ghost.frequency)}
                fill="none"
                className="stroke-estimate"
                strokeWidth={1.4}
                opacity={CONTEXT_OPACITY + 0.14}
              />
            ))}
          </g>
        ) : null}
        {points.slice(1).map((z, n) => {
          const from = at(points[n] ?? z)
          const to = at(z)
          return (
            <PlotArrow
              key={n}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke="stroke-estimate"
              fill="fill-estimate"
              width={1.5}
              head={4 * unit}
            />
          )
        })}
        <PlotArrow
          x1={origin.x}
          y1={origin.y}
          x2={tip.x}
          y2={tip.y}
          stroke="stroke-cursor"
          fill="fill-cursor"
          width={2.4}
          head={8 * unit}
        />
      </g>
      <circle
        cx={origin.x}
        cy={origin.y}
        r={2.6}
        className="fill-truth [r:calc(2.6px*var(--plot-px,1))]"
      />
      {comparing ? (
        <g data-layer="comparison">
          <text
            x={origin.x + scale * TONE.amplitude * 0.72 + 3 * unit}
            y={origin.y - scale * TONE.amplitude * 0.72 - 4 * unit}
            className="fill-truth font-mono plot-text-xs"
          >
            amplitude 1
          </text>
        </g>
      ) : null}
      <text
        x={6 * unit}
        y={layout.names}
        className="fill-estimate font-mono plot-text-xs"
      >
        {`${String(record.re.length)} samples turned back, head to tail`}
      </text>
      <text
        x={6 * unit}
        y={layout.foot}
        className="fill-cursor font-mono plot-text-sm"
      >
        {`their sum over N: length ${two(length)}`}
      </text>
    </Plot>
  )
}

type SweepPlotProps = {
  readonly layout: SweepLayout
  readonly scene: Scene
  readonly record: ComplexSignal
  readonly candidate: number
  readonly trail: ReadonlyArray<number>
  /** The estimates of the repeated records, once they are asked for. */
  readonly estimates: ReadonlyArray<number> | null
  /** Half width of the bound around the tone, as a frequency. */
  readonly bound: number
  readonly comparing: boolean
  readonly onCandidate: (frequency: number) => void
}

/** The squared length of the sum against the candidate frequency. */
function SweepPlot({
  layout,
  scene,
  record,
  candidate,
  trail,
  estimates,
  bound,
  comparing,
  onCandidate,
}: SweepPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const { left, right, top, axis } = layout
  const count = record.re.length
  const x = (frequency: number) => frequencyX(layout, frequency)
  const y = (squared: number) => heightY(layout, squared)
  const squared = (frequency: number) => match(record, frequency) / count
  const frame = { left: left + 2, right: right - 2 }
  const here = squared(candidate)
  const cx = x(candidate)
  const found = useMemo(() => mlFrequency(record), [record])
  const peak = { frequency: found.frequency, height: found.height / count }
  const lobe = 1 / count
  // The first step shows only the lobe the learner was tracing.
  const from =
    scene === 'align' ? Math.max(BAND.from, peak.frequency - lobe) : BAND.from
  const to =
    scene === 'align' ? Math.min(BAND.to, peak.frequency + lobe) : BAND.to
  const grid = linspace(from, to, scene === 'align' ? 81 : 401)
  const tall = scene === 'repeat'
  const curve = grid.map((f): readonly [number, number] => [
    x(f),
    y(squared(f)),
  ])
  const within: Box = {
    left: frame.left,
    top: top - 2 - 12 * unit,
    right: frame.right,
    bottom: axis - 2,
  }
  const toneX = x(TONE.frequency)
  const peakX = x(peak.frequency)
  const peakY = y(peak.height)
  // The name of the highest point stands above its level, where the curve
  // cannot be: beside the point, or over it when a side would put the name
  // across the line of the tone or out of the plot.
  // A plot too small to hold the name clear of that line keeps less of it.
  const peakRow = Math.max(peakY - 7 * unit, top - 2)
  const after: Spot = { x: peakX + 9 * unit, y: peakRow, anchor: 'start' }
  const before: Spot = { x: peakX - 9 * unit, y: peakRow, anchor: 'end' }
  const peakMarks: ReadonlyArray<Box> = [
    firm(dotBox(peakX, peakY, 5 * unit)),
    ...(scene === 'align'
      ? []
      : [
          firm({
            left: toneX - 2 * unit,
            top: top - 6,
            right: toneX + 2 * unit,
            bottom: axis,
          }),
        ]),
  ]
  const peakTries = [
    `longest sum, ${three(peak.frequency)}`,
    `longest, ${three(peak.frequency)}`,
    three(peak.frequency),
  ].map((name) => {
    const half = (name.length * text.charWidth) / 2
    const spot = pickSpot(
      [
        ...(peak.frequency > 0.3 ? [before, after] : [after, before]),
        {
          x: clamp(peakX, within.left + half, within.right - half),
          y: Math.max(peakY - 11 * unit, top - 2),
          anchor: 'middle',
        },
      ],
      name.length,
      peakMarks,
      within,
      text,
      after,
    )
    return {
      name,
      spot,
      cost: spotCost(spot, name.length, peakMarks, within, text),
    }
  })
  const peakLabel = peakTries.find((one) => one.cost === 0) ??
    peakTries[peakTries.length - 1] ?? {
      name: three(peak.frequency),
      spot: after,
    }
  const peakName = peakLabel.name
  const peakSpot = peakLabel.spot
  // The tone is named beside its line on the highest row the curve leaves
  // free, with room for the dot of the candidate to pass under the name.
  const toneRows = Array.from(
    {
      length: Math.floor((axis - top - 15 * unit) / (14 * unit)) + 1,
    },
    (_, row) => top + 9 * unit + row * 14 * unit,
  )
  const toneSpot = pickSpot(
    toneRows.flatMap(
      (row): ReadonlyArray<Spot> => [
        { x: toneX + 5 * unit, y: row, anchor: 'start' },
        { x: toneX - 5 * unit, y: row, anchor: 'end' },
      ],
    ),
    'the tone'.length,
    [
      firm(padded(textBox(peakSpot, peakName.length, text), 3 * unit)),
      firm(dotBox(peakX, peakY, 6 * unit)),
      ...curve
        .slice(1)
        .flatMap(([toX, toY], index) =>
          segmentBoxes(
            curve[index]?.[0] ?? toX,
            curve[index]?.[1] ?? toY,
            toX,
            toY,
            7 * unit,
          ),
        ),
    ],
    within,
    text,
    { x: toneX + 5 * unit, y: top + 9 * unit, anchor: 'start' },
  )
  const off = here > HEIGHT_MAX
  // What passes the top of the plot is held there, and the plot says so.
  const cut = off || (comparing && grid.some((f) => squared(f) > HEIGHT_MAX))

  return (
    <Plot
      viewW={layout.width}
      viewH={tall ? layout.height : layout.shortHeight}
      ariaLabel={`The squared length of the sum against the candidate frequency. At ${three(candidate)} it is ${two(here)}.`}
      dragArea={{
        x: left,
        y: top - 20,
        width: right - left,
        height: axis - top + 40,
      }}
      onDragPoint={(px) => {
        onCandidate(frequencyAt(layout, px))
      }}
      handle={{
        x: cx,
        y: y(here),
        label: 'The candidate frequency. Arrow keys move it.',
        valueText: `candidate ${three(candidate)} cycles per sample, squared length of the sum ${two(here)}`,
        value: candidate,
        min: BAND.from,
        max: BAND.to,
        onNudge: (dx, dy) => {
          onCandidate(
            clamp(candidate + (dx + dy) * FREQUENCY_STEP, BAND.from, BAND.to),
          )
        },
      }}
      onUnit={setUnit}
    >
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {cut ? 'squared length of the sum, cut' : 'squared length of the sum'}
      </text>
      {comparing ? (
        <g data-layer="comparison">
          <path
            d={linePath(curve)}
            fill="none"
            className="stroke-estimate"
            strokeWidth={1.8}
          />
          {scene === 'align' ? (
            [from, to].map((f) => (
              <line
                key={f}
                x1={x(f)}
                y1={axis - 9 * unit}
                x2={x(f)}
                y2={axis}
                className="stroke-estimate"
                strokeWidth={1.6}
              />
            ))
          ) : (
            <>
              {/* Over the plot and over the strip, not across the numbers between. */}
              <path
                d={`M ${x(TONE.frequency).toFixed(1)} ${(top - 6).toFixed(1)} V ${axis.toFixed(1)}${tall ? ` M ${x(TONE.frequency).toFixed(1)} ${(axis + 12 + 30 * unit).toFixed(1)} V ${(layout.strip + 12 * unit).toFixed(1)}` : ''}`}
                fill="none"
                className="stroke-truth"
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
              <text
                x={toneSpot.x}
                y={toneSpot.y}
                textAnchor={toneSpot.anchor}
                className="plot-halo fill-truth font-mono plot-text-sm"
              >
                the tone
              </text>
            </>
          )}
          <circle
            cx={x(peak.frequency)}
            cy={y(peak.height)}
            r={4}
            className="fill-detection [r:calc(4px*var(--plot-px,1))]"
          />
          <text
            x={peakSpot.x}
            y={peakSpot.y}
            textAnchor={peakSpot.anchor}
            className="plot-halo fill-detection font-mono plot-text-sm"
          >
            {peakName}
          </text>
        </g>
      ) : (
        trail.map((f) => (
          <circle
            key={f}
            cx={x(f)}
            cy={y(squared(f))}
            r={1.6}
            className="fill-cursor [r:calc(1.6px*var(--plot-px,1))]"
            opacity={0.7}
          />
        ))
      )}
      <line
        x1={left}
        y1={top - 8}
        x2={left}
        y2={axis}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={axis}
        x2={right}
        y2={axis}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={[0, 0.5, 1, 1.5].map((value) => ({
          y: y(value),
          label: String(value),
        }))}
      />
      <AxisTicks
        y={axis}
        labelY={12 + 9 * unit}
        ticks={[0, 0.1, 0.2, 0.3, 0.4, 0.5].map((f) => ({
          x: x(f),
          label: String(f),
          // The last number ends at the edge of the plot, not past it.
          ...(f === 0.5 ? { anchor: 'end' as const } : {}),
        }))}
      />
      <text
        x={right}
        y={axis + 12 + 24 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        candidate f, cycles per sample
      </text>
      {comparing && tall && estimates !== null ? (
        <g data-layer="comparison">
          {estimates.map((f, run) => (
            <circle
              key={run}
              cx={x(f)}
              cy={layout.strip + stripRow(run) * 3.4 * unit}
              r={2}
              className="fill-estimate [r:calc(2px*var(--plot-px,1))]"
              opacity={0.45}
            />
          ))}
          <SpreadBracket
            from={x(Math.max(TONE.frequency - bound, BAND.from))}
            to={x(Math.min(TONE.frequency + bound, BAND.to))}
            y={layout.strip - 14 * unit}
            className="stroke-h1"
          />
          <text
            x={left + 6 * unit}
            y={layout.strip - 10 * unit}
            className="fill-estimate font-mono plot-text-xs"
          >
            {`${String(estimates.length)} answers`}
          </text>
        </g>
      ) : null}
      <line
        x1={cx}
        y1={y(here)}
        x2={cx}
        y2={axis}
        className="stroke-cursor"
        strokeWidth={1}
        opacity={0.5}
      />
      <circle
        data-mark="candidate"
        cx={cx}
        cy={y(here)}
        r={6}
        className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
      {off ? (
        // The sum is longer than the plot is tall: an arrow over its dot.
        <path
          d={`M ${cx.toFixed(1)} ${(y(here) - 13 * unit).toFixed(1)} l ${(-3.5 * unit).toFixed(1)} ${(5 * unit).toFixed(1)} h ${(7 * unit).toFixed(1)} Z`}
          className="fill-cursor"
        />
      ) : null}
    </Plot>
  )
}

type PeriodogramFigureProps = {
  /** The module's prediction, staged in the step that repeats the search. */
  readonly prediction: PredictionRecord
}

function PeriodogramFigure({ prediction }: PeriodogramFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('align')
  const [candidate, setCandidate] = useState(0.12)
  const [visited, setVisited] = useState<ReadonlyArray<number>>([0.12])
  const [noiseSet, setNoiseSet] = useState(BURIED)
  const [samplesSet, setSamplesSet] = useState(SAMPLES)
  const comparing = stage === 'compare'

  // Each step changes one condition: the candidate, the noise, the record.
  const noise = scene === 'align' ? CLEAR : scene === 'bury' ? BURIED : noiseSet
  const samples = scene === 'repeat' ? samplesSet : SAMPLES
  const record = useMemo(() => recordOf(SEED, samples, noise), [samples, noise])
  const found = useMemo(() => mlFrequency(record), [record])
  const repeating = scene === 'repeat' && comparing
  // Searched only once it is asked for: 200 records take a moment.
  const estimates = useMemo(
    () => (repeating ? repeatedEstimates(SEED, RUNS, samples, noise) : null),
    [repeating, samples, noise],
  )
  // The comparison the question names: the clear tone, at 16 and 32 samples.
  const asked = useMemo(
    () =>
      repeating
        ? {
            short: summarize(
              repeatedEstimates(SEED, RUNS, SAMPLES, CLEAR),
              SAMPLES,
            ).rmse,
            long: summarize(
              repeatedEstimates(SEED, RUNS, 2 * SAMPLES, CLEAR),
              2 * SAMPLES,
            ).rmse,
          }
        : null,
    [repeating],
  )

  const moveCandidate = (next: number) => {
    // On the grid of the slider, so the candidate reads to three decimals.
    const value = Math.round(next / FREQUENCY_STEP) / (1 / FREQUENCY_STEP)
    setCandidate(value)
    const mark = Math.round(value / TRAIL_GRID) * TRAIL_GRID
    setVisited((current) =>
      current.some((f) => Math.abs(f - mark) < TRAIL_GRID / 2)
        ? current
        : [...current, mark],
    )
  }
  const goTo = (next: Scene) => {
    // Another noise gives the visited candidates other heights.
    setVisited([Math.round(candidate / TRAIL_GRID) * TRAIL_GRID])
    setScene(next)
  }

  const length = chainLength(record, candidate)
  const peakLength = Math.sqrt(found.height / samples)
  const lobe = 1 / samples
  const miss = Math.abs(found.frequency - TONE.frequency)
  const bound = frequencyBoundStd(samples, noise)
  const summary = estimates === null ? null : summarize(estimates, samples)
  const toneLength = chainLength(record, TONE.frequency)

  const gate =
    scene === 'align'
      ? ALIGN_PREDICTION
      : scene === 'bury'
        ? BURY_PREDICTION
        : prediction
  const options = gate.options ?? []
  const yours = `At your candidate, $${three(candidate)}$, the sum has length $${two(length)}$.`
  const measured =
    scene === 'align'
      ? `${yours} It is longest at $${three(found.frequency)}$, where its length is $${two(peakLength)}$. One whole turn away, at $${three(found.frequency + lobe)}$, it is $${two(chainLength(record, found.frequency + lobe))}$, and half a turn away, at $${three(found.frequency + lobe / 2)}$, it is $${two(chainLength(record, found.frequency + lobe / 2))}$.`
      : scene === 'bury'
        ? `${yours} In this record the longest sum is at $${three(found.frequency)}$, with length $${two(peakLength)}$. At the tone, $${two(TONE.frequency)}$, the sum has length $${two(toneLength)}$. ${miss > lobe ? `Maximum likelihood answers $${three(found.frequency)}$, off by $${three(miss)}$: a ripple of noise won.` : `Here the tone still wins, and the answer is off by $${three(miss)}$.`}`
        : `${
            asked === null
              ? ''
              : `For the clear tone of the question, the error of ${String(RUNS)} records falls from $${formatNumber(asked.short, 4)}$ at 16 samples to $${formatNumber(asked.long, 4)}$ at 32, a factor of $${two(asked.short / asked.long)}$, where the bound gives $${two(frequencyBoundStd(SAMPLES, CLEAR) / frequencyBoundStd(2 * SAMPLES, CLEAR))}$. `
          }${
            summary === null
              ? ''
              : `At your settings, $N = ${String(samples)}$ and a tone ${decibels(noise)} against the noise, $${String(summary.falsePeaks)}$ of the ${String(RUNS)} answers are further than $1/N$ from the tone. Their root mean square error is $${formatNumber(summary.rmse, 4)}$ and the bound is $${formatNumber(bound, 4)}$.${summary.falsePeaks > 0 && summary.falsePeaks < RUNS ? ` Without those ${String(summary.falsePeaks)}, the error of the rest is $${formatNumber(summary.rmseNear, 4)}$.` : ''}`
          }`

  const ghosts =
    scene === 'align'
      ? [
          { frequency: found.frequency, name: 'at the peak' },
          { frequency: found.frequency + lobe, name: 'one turn off' },
        ]
      : [{ frequency: found.frequency, name: 'at the peak' }]

  return (
    <FigureShell
      title={TITLE}
      instruction={PROMPTS[scene][stage]}
      scenes={{ id: figureId, steps: SCENES, current: scene, onChange: goTo }}
      controls={
        <>
          <SliderControl
            label="Candidate frequency"
            variable="f"
            value={candidate}
            min={BAND.from}
            max={BAND.to}
            step={FREQUENCY_STEP}
            meaning="The turning speed you are testing. Or drag the point."
            onValueChange={moveCandidate}
            format={(value) => value.toFixed(3)}
          />
          {scene === 'repeat' ? (
            <>
              <SliderControl
                label="Noise"
                variable="σ"
                value={noise}
                min={NOISE_RANGE.min}
                max={NOISE_RANGE.max}
                step={NOISE_RANGE.step}
                meaning="Its spread, against a tone of amplitude 1."
                onValueChange={setNoiseSet}
                format={(value) => `${value.toFixed(2)}, ${decibels(value)}`}
              />
              <SliderControl
                label="Samples"
                variable="N"
                value={samples}
                min={SAMPLES_RANGE.min}
                max={SAMPLES_RANGE.max}
                step={SAMPLES_RANGE.step}
                meaning="The length of every record."
                onValueChange={setSamplesSet}
                format={(value) => `N = ${value.toFixed(0)}`}
              />
            </>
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
            onGo={goTo}
          />
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Length of your sum, $|X(f)|/N$"
            value={two(length)}
            tone="cursor"
          />
          <ReadoutRow label="Tone against the noise" value={decibels(noise)} />
          {comparing ? (
            <>
              <ReadoutRow
                label="Longest sum at, $\hat{f}_{ML}$"
                value={three(found.frequency)}
                tone="good"
              />
              {summary === null ? (
                <ReadoutRow
                  label="Its distance to the tone"
                  value={three(miss)}
                />
              ) : (
                <ReadoutRow
                  label="Error of 200 answers, and the bound (theory)"
                  value={`${formatNumber(summary.rmse, 4)}, ${formatNumber(bound, 4)}`}
                  tone="h1"
                />
              )}
            </>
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
      <div className="grid gap-2 [--plot-max-h:max(55svh,16rem)] sm:grid-cols-2 sm:gap-3 md:grid-cols-[400fr_300fr]">
        <SweepPlot
          layout={compact ? SWEEP_NARROW : SWEEP_WIDE}
          scene={scene}
          record={record}
          candidate={candidate}
          trail={visited}
          estimates={estimates}
          bound={bound}
          comparing={comparing}
          onCandidate={moveCandidate}
        />
        <ChainPlot
          layout={compact ? CHAIN_NARROW : CHAIN_WIDE}
          record={record}
          candidate={candidate}
          ghosts={ghosts}
          comparing={comparing}
        />
      </div>
    </FigureShell>
  )
}

export { PeriodogramFigure }
