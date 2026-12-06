import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  CANDIDATE_RANGE,
  CANDIDATE_STEP,
  DROP_MAX,
  HILL_NARROW,
  HILL_WIDE,
  LEVEL_RANGE,
  SLOPE_MAX,
  candidateAt,
  dropY,
  levelX,
  slopeY,
  stripRow,
} from '@/components/figures/curvature-layout.ts'
import type { HillLayout } from '@/components/figures/curvature-layout.ts'
import {
  CONTEXT_OPACITY,
  clamp,
  formatNumber,
  linePath,
  minusSign,
} from '@/components/figures/figure-utils.ts'
import {
  besideLine,
  dotBox,
  firm,
  pickSpot,
  segmentBoxes,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'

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
import {
  TRUE_LEVEL,
  boundStd,
  drawUnitExperiments,
  hillDrop,
  information,
  peakSpread,
  readingsFrom,
  repeatedPeaks,
  score,
} from '@/domain/math/curvature.ts'
import { linspace } from '@/domain/math/distributions.ts'
import { sampleMean } from '@/domain/math/estimation.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'assumed' | 'readings' | 'repeat'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'assumed', label: 'Assume a noise' },
  { id: 'readings', label: 'Add readings' },
  { id: 'repeat', label: 'Repeat it' },
]

/** Repeated experiments, the most readings in one, and their draws. */
const RUNS = 200
const READINGS_MAX = 30
const SEED = 21
const SIGMA_RANGE = { min: 0.4, max: 2.5, step: 0.05 }
/** Hills of fewer readings kept in view when comparing lengths. */
const GHOST_COUNTS = [1, 2, 5, 10, 20]

const TITLE = 'How sharply do the readings point at one value?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  assumed: {
    predict:
      'Five readings of one level, the dots under the axis. A model that says each reading is the level plus Gaussian noise of spread $\\sigma$ rates every candidate level: the curve is the logarithm of how well each candidate explains these readings, counted down from its best. Drag a candidate along it, then change the noise the model assumes.',
    compare:
      'The faint curve is the hill of the same readings for a model that assumes twice the noise. Both peak on the mean of the readings. At your candidate the two drops are marked: the model that trusts each reading half as much sees a quarter of the drop.',
  },
  readings: {
    predict:
      'Now the readings arrive one by one. The first ones are the five you had. Add readings and watch the hill of all of them.',
    compare:
      'The faint curves are the hill after fewer readings. Each reading adds the same curvature, $1/\\sigma^2$, so the hill narrows around a peak that wanders less and less. The amber bar is its width where it has dropped half a unit, and the strip below is its slope at each candidate, a straight line through zero at the peak.',
  },
  repeat: {
    predict:
      'One experiment gave one peak. Somebody else, with the same instrument, would have drawn other readings and found another peak. The model still assumes $\\sigma$. The readings are generated with a noise $\\sigma_0$ of their own, which you now control too.',
    compare:
      'Each dot is the peak of one of 200 repeated experiments. The ink bracket is their measured spread around the true level. The amber bar is what the model promises, the width of its hill half a unit down. The dots obey the noise that made them, and the bar obeys the model.',
  },
}

const READINGS_PREDICTION: PredictionRecord = {
  question:
    'From 5 readings to 20, at the same assumed noise. What happens to the width of the hill where it has dropped half a unit?',
  options: [
    { label: 'It halves', correct: true },
    { label: 'It falls to a quarter', correct: false },
    { label: 'It stays: the noise is the same', correct: false },
  ],
  answer:
    'Each reading adds the same curvature, $1/\\sigma^2$, so twenty readings curve the hill four times as much as five. The width where it has dropped half a unit is $\\sigma/\\sqrt{N}$, and four times the readings halve it. That width is the Cramér–Rao bound, as a standard deviation: no unbiased estimate of the level can spread less under this model.',
}

const REPEAT_PREDICTION: PredictionRecord = {
  question:
    'Suppose the readings are generated with twice the noise the model assumes. Does the cloud of peaks keep to the width the hill promises?',
  options: [
    { label: 'Yes, the hill sets the spread', correct: false },
    { label: 'No, the cloud is twice as wide', correct: true },
  ],
  answer:
    'A peak is the mean of the readings of its experiment, and means spread by the noise that generated them, $\\sigma_0/\\sqrt{N}$. The hill is drawn by the model and knows only the $\\sigma$ it was told. The two agree when the model assumes the true noise. Then the mean of the readings spreads exactly as the bound allows, which makes it the efficient estimator of this model.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  assumed: { scene: 'readings', label: 'Next: add readings' },
  readings: { scene: 'repeat', label: 'Next: repeat the experiment' },
  repeat: null,
}

const TICKS = [-1, 0, 1, 2, 3]

type HillPlotProps = {
  readonly layout: HillLayout
  readonly scene: Scene
  readonly readings: ReadonlyArray<number>
  /** The same experiment at fewer readings, for the ghosts of a comparison. */
  readonly fewer: ReadonlyArray<ReadonlyArray<number>>
  readonly assumed: number
  readonly candidate: number
  /** Where each repeated experiment put its peak. */
  readonly peaks: ReadonlyArray<number>
  readonly comparing: boolean
  readonly onCandidate: (candidate: number) => void
}

/** The hill of one set of readings, and what a comparison lays over it. */
function HillPlot({
  layout,
  scene,
  readings,
  fewer,
  assumed,
  candidate,
  peaks,
  comparing,
  onCandidate,
}: HillPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const { left, right, top, axis } = layout
  const x = (level: number) => levelX(layout, level)
  const y = (drop: number) => dropY(layout, drop)
  const frame = { left: left + 2, right: right - 2 }
  const peak = sampleMean(readings)
  const count = readings.length
  const grid = useMemo(
    () => linspace(LEVEL_RANGE.min, LEVEL_RANGE.max, 201),
    [],
  )
  // A hill is drawn only where it has not dropped past the axis.
  const hillPoints = (some: ReadonlyArray<number>, sigma: number) => {
    const at = sampleMean(some)
    const reach = sigma * Math.sqrt((2 * DROP_MAX) / some.length)
    const from = Math.max(at - reach, LEVEL_RANGE.min)
    const to = Math.min(at + reach, LEVEL_RANGE.max)
    return [
      from,
      ...grid.filter((level) => level > from && level < to),
      to,
    ].map((level): readonly [number, number] => [
      x(level),
      y(hillDrop(some, level, sigma)),
    ])
  }
  const hill = hillPoints(readings, assumed)
  const drop = hillDrop(readings, candidate, assumed)
  const below = drop > DROP_MAX
  const cx = x(candidate)
  const half = boundStd(count, assumed)
  const tall = scene !== 'assumed'
  const height = tall ? layout.height : layout.shortHeight
  // The drops at the candidate are named on a row of their own over the
  // hill, where no curve runs, at the head of the line that comes down
  // through their dots. A row too short for the whole name keeps the number.
  const doubleDrop = hillDrop(readings, candidate, 2 * assumed)
  const doubleName =
    comparing && scene === 'assumed' && doubleDrop <= DROP_MAX
      ? `twice the noise ${formatNumber(doubleDrop, 2)}`
      : null
  const room = Math.floor((frame.right - frame.left) / text.charWidth)
  const rest = doubleName === null ? 0 : doubleName.length + 2
  const dropLong = `drop ${formatNumber(drop, 1)}, below the plot`
  const dropName = !below
    ? `drop ${formatNumber(drop, 2)}`
    : dropLong.length + rest <= room
      ? dropLong
      : `drop ${formatNumber(drop, 1)}`
  const dropSpot = besideLine(
    cx,
    layout.moved,
    dropName.length + rest,
    7 * unit,
    frame,
    text,
  )
  // The width of the hill is named beside an end of its bar, just over it,
  // where the hill has already fallen under the bar. It gives way to the
  // line and the dot of the candidate, and then goes under the bar.
  const barName = `±${formatNumber(half, 2)}`
  const barY = y(0.5)
  const aside = (barName.length * text.charWidth) / 2 + 14 * unit
  const barSpot = pickSpot(
    [
      { x: x(peak + half) + 6 * unit, y: barY - 5 * unit, anchor: 'start' },
      { x: x(peak - half) - 6 * unit, y: barY - 5 * unit, anchor: 'end' },
      { x: x(peak), y: barY + 15 * unit, anchor: 'middle' },
      { x: x(peak) - aside, y: barY + 15 * unit, anchor: 'middle' },
      { x: x(peak) + aside, y: barY + 15 * unit, anchor: 'middle' },
    ],
    barName.length,
    [
      firm({
        left: cx - 3 * unit,
        top: layout.moved,
        right: cx + 3 * unit,
        bottom: axis,
      }),
      ...(below ? [] : [firm(dotBox(cx, y(drop), 7 * unit))]),
      {
        left: x(TRUE_LEVEL) - 2 * unit,
        top: top - 4,
        right: x(TRUE_LEVEL) + 2 * unit,
        bottom: axis,
      },
      ...hill
        .slice(1)
        .flatMap(([toX, toY], index) =>
          segmentBoxes(
            hill[index]?.[0] ?? toX,
            hill[index]?.[1] ?? toY,
            toX,
            toY,
            3 * unit,
          ),
        ),
    ],
    {
      left: frame.left,
      top: layout.moved + 4 * unit,
      right: frame.right,
      bottom: axis - 2,
    },
    text,
    { x: x(peak), y: barY + 15 * unit, anchor: 'middle' },
  )
  // The strip under the readings is named at its left end. A name that
  // would reach the line of the true level gives way to a shorter one.
  const stripName = (long: string, short: string) =>
    left + 10 * unit + long.length * widestLabelMetrics(10, unit).charWidth <
    x(TRUE_LEVEL)
      ? long
      : short
  const info = information(count, assumed)
  const slopeReach = SLOPE_MAX / info
  const spread = peakSpread(peaks)

  return (
    <Plot
      viewW={layout.width}
      viewH={height}
      ariaLabel={`The log-likelihood of ${String(count)} readings as a hill over the candidate levels, for an assumed noise of ${formatNumber(assumed, 2)}. It peaks at ${formatNumber(peak, 2)} and has dropped ${formatNumber(drop, 2)} at the candidate ${formatNumber(candidate, 2)}.`}
      dragArea={{ x: 0, y: 0, width: layout.width, height: axis + 24 }}
      onDragPoint={(px) => {
        onCandidate(candidateAt(layout, px))
      }}
      handle={{
        x: cx,
        y: axis,
        label: 'The candidate level. Arrow keys move it.',
        valueText: `candidate ${formatNumber(candidate, 2)}, drop ${formatNumber(drop, 2)}`,
        value: candidate,
        min: CANDIDATE_RANGE.min,
        max: CANDIDATE_RANGE.max,
        onNudge: (dx, dy) => {
          onCandidate(
            clamp(
              candidate + (dx + dy) * CANDIDATE_STEP,
              CANDIDATE_RANGE.min,
              CANDIDATE_RANGE.max,
            ),
          )
        },
      }}
      onUnit={setUnit}
    >
      <line
        x1={left}
        y1={top - 6}
        x2={left}
        y2={axis}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={[0, 2, 4, 6].map((value) => ({
          y: y(value),
          label: value === 0 ? '0' : `−${String(value)}`,
        }))}
      />
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        log-likelihood, from its peak
      </text>
      {/* Over the hill and over the readings, not across the numbers between. */}
      <path
        d={`M ${x(TRUE_LEVEL).toFixed(1)} ${(top - 4).toFixed(1)} V ${axis.toFixed(1)} M ${x(TRUE_LEVEL).toFixed(1)} ${(axis + 12 + 30 * unit).toFixed(1)} V ${(tall ? layout.strip + layout.stripHalf : layout.readings + 10).toFixed(1)}`}
        fill="none"
        className="stroke-truth"
        strokeWidth={1.2}
        strokeDasharray="4 3"
        opacity={0.7}
      />
      {comparing && scene === 'assumed' ? (
        <g data-layer="comparison">
          <path
            d={linePath(hillPoints(readings, 2 * assumed))}
            fill="none"
            className="stroke-estimate"
            strokeWidth={1.6}
            opacity={CONTEXT_OPACITY + 0.2}
          />
        </g>
      ) : null}
      {comparing && scene === 'readings' ? (
        <g data-layer="comparison">
          {fewer.map((some) => (
            <path
              key={some.length}
              d={linePath(hillPoints(some, assumed))}
              fill="none"
              className="stroke-estimate"
              strokeWidth={1.2}
              opacity={CONTEXT_OPACITY + 0.1}
            />
          ))}
        </g>
      ) : null}
      <path
        d={linePath(hill)}
        fill="none"
        className="stroke-estimate"
        strokeWidth={2.2}
      />
      {comparing && scene !== 'assumed' ? (
        <g data-layer="comparison">
          <line
            x1={x(peak - half)}
            y1={y(0.5)}
            x2={x(peak + half)}
            y2={y(0.5)}
            className="stroke-h1"
            strokeWidth={3}
          />
          <text
            x={barSpot.x}
            y={barSpot.y}
            textAnchor={barSpot.anchor}
            className="plot-halo fill-h1-ink font-mono plot-text-sm"
          >
            {barName}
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
          label: minusSign(String(tick)),
          // The last number ends at the edge of the plot, not past it.
          ...(index === all.length - 1 && x(tick) > right - 12 * unit
            ? { anchor: 'end' as const }
            : {}),
        }))}
      />
      {readings.map((reading, n) =>
        reading >= LEVEL_RANGE.min && reading <= LEVEL_RANGE.max ? (
          <circle
            key={n}
            cx={x(reading)}
            cy={layout.readings}
            r={3}
            className="fill-muted-foreground [r:calc(3px*var(--plot-px,1))]"
            opacity={0.85}
          />
        ) : null,
      )}
      <text
        x={right}
        y={axis + 12 + 24 * unit}
        textAnchor="end"
        className="plot-halo fill-muted-foreground font-mono plot-text-xs"
      >
        {`${String(count)} ${count === 1 ? 'reading' : 'readings'}, true level dashed`}
      </text>

      {comparing && scene === 'readings' ? (
        <g data-layer="comparison">
          <line
            x1={left}
            y1={layout.strip}
            x2={right}
            y2={layout.strip}
            className="stroke-border"
            strokeWidth={1}
          />
          <path
            d={linePath(
              [
                Math.max(peak - slopeReach, LEVEL_RANGE.min),
                Math.min(peak + slopeReach, LEVEL_RANGE.max),
              ].map((level) => [
                x(level),
                slopeY(layout, score(readings, level, assumed)),
              ]),
            )}
            fill="none"
            className="stroke-estimate"
            strokeWidth={1.8}
          />
          <circle
            cx={x(peak)}
            cy={layout.strip}
            r={3.4}
            className="fill-estimate [r:calc(3.4px*var(--plot-px,1))]"
          />
          <text
            x={left + 6 * unit}
            y={layout.strip - layout.stripHalf - 2 * unit}
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            {stripName('slope of the hill', 'slope')}
          </text>
          <text
            x={right}
            y={layout.strip + layout.stripHalf + 8 * unit}
            textAnchor="end"
            className="fill-estimate font-mono plot-text-xs"
          >
            {`falls ${formatNumber(info, 1)} per unit`}
          </text>
        </g>
      ) : null}
      {comparing && scene === 'repeat' ? (
        <g data-layer="comparison">
          {peaks.map((value, run) =>
            value >= LEVEL_RANGE.min && value <= LEVEL_RANGE.max ? (
              <circle
                key={run}
                cx={x(value)}
                cy={layout.strip + stripRow(run) * 4 * unit}
                r={2.1}
                className="fill-estimate [r:calc(2.1px*var(--plot-px,1))]"
                opacity={0.45}
              />
            ) : null,
          )}
          <SpreadBracket
            from={x(Math.max(TRUE_LEVEL - spread, LEVEL_RANGE.min))}
            to={x(Math.min(TRUE_LEVEL + spread, LEVEL_RANGE.max))}
            y={layout.strip + layout.stripHalf}
            className="stroke-truth"
          />
          <text
            x={left + 6 * unit}
            y={layout.strip - layout.stripHalf - 2 * unit}
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            {stripName(
              `peaks of ${String(peaks.length)} experiments`,
              `${String(peaks.length)} peaks`,
            )}
          </text>
          <text
            x={right}
            y={layout.strip + layout.stripHalf + 16 * unit}
            textAnchor="end"
            className="fill-truth font-mono plot-text-xs"
          >
            {`measured spread ±${formatNumber(spread, 2)}`}
          </text>
        </g>
      ) : null}

      {/* From the row of its name down through the hill to the axis. */}
      <line
        x1={cx}
        y1={layout.moved + 4 * unit}
        x2={cx}
        y2={axis}
        className="stroke-cursor"
        strokeWidth={1.4}
      />
      {doubleName === null ? null : (
        <circle
          data-layer="comparison"
          cx={cx}
          cy={y(doubleDrop)}
          r={3.4}
          className="fill-card stroke-estimate [r:calc(3.4px*var(--plot-px,1))]"
          strokeWidth={1.6}
        />
      )}
      {below ? null : (
        <circle
          data-mark="drop"
          cx={cx}
          cy={y(drop)}
          r={4.2}
          className="fill-cursor stroke-card [r:calc(4.2px*var(--plot-px,1))]"
          strokeWidth={1.4}
        />
      )}
      <text
        x={dropSpot.x}
        y={dropSpot.y}
        textAnchor={dropSpot.anchor}
        className="fill-cursor font-mono plot-text-sm"
      >
        {dropName}
        {doubleName === null ? null : (
          <tspan data-layer="comparison" className="fill-estimate">
            {`\u00a0\u00a0${doubleName}`}
          </tspan>
        )}
      </text>
      <circle
        data-mark="candidate"
        cx={cx}
        cy={axis}
        r={7}
        className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type CurvatureFigureProps = {
  /** The module's prediction, staged in the step of the assumed noise. */
  readonly prediction: PredictionRecord
}

function CurvatureFigure({ prediction }: CurvatureFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('assumed')
  const [candidate, setCandidate] = useState(2)
  const [assumed, setAssumed] = useState(1)
  const [countSet, setCountSet] = useState(5)
  const [generatingSet, setGeneratingSet] = useState(1)
  const comparing = stage === 'compare'

  // Each step changes one condition: the model, the readings, the world.
  const count = scene === 'assumed' ? 5 : countSet
  const generating = scene === 'repeat' ? generatingSet : 1
  const experiments = useMemo(
    () => drawUnitExperiments(SEED, RUNS, READINGS_MAX),
    [],
  )
  const first = experiments[0] ?? []
  const readings = readingsFrom(first, count, generating)
  const fewer = GHOST_COUNTS.filter((some) => some < count).map((some) =>
    readingsFrom(first, some, generating),
  )
  const peaks = useMemo(
    () => repeatedPeaks(experiments, count, generating),
    [experiments, count, generating],
  )

  const peak = sampleMean(readings)
  const drop = hillDrop(readings, candidate, assumed)
  const half = boundStd(count, assumed)
  const spread = peakSpread(peaks)
  const two = (value: number) => formatNumber(value, 2)
  const agree = Math.abs(assumed - generating) < 0.005

  const gate =
    scene === 'assumed'
      ? prediction
      : scene === 'readings'
        ? READINGS_PREDICTION
        : REPEAT_PREDICTION
  const options = gate.options ?? []
  const measured =
    scene === 'assumed'
      ? drop < 0.005
        ? `Your candidate stands on the peak, $${two(peak)}$, where every hill has dropped nothing. Move it aside to compare the two drops. Whatever noise the model assumes, the peak stays on the mean of these readings.`
        : `Assuming $\\sigma = ${two(assumed)}$, the hill has dropped $${two(drop)}$ at your candidate, $${two(candidate)}$. Assuming $\\sigma = ${two(2 * assumed)}$ on the same readings it has dropped $${two(hillDrop(readings, candidate, 2 * assumed))}$ there, a quarter as much. Both hills peak at $${two(peak)}$, the mean of the readings.`
      : scene === 'readings'
        ? `With $N = ${String(count)}$ and $\\sigma = ${two(assumed)}$ the hill is $\\pm ${two(half)}$ wide where it has dropped half a unit, which is $\\sigma/\\sqrt{N}$. Four times the readings would make it $\\pm ${two(half / 2)}$. Its slope falls by $N/\\sigma^2 = ${formatNumber(information(count, assumed), 1)}$ per unit of candidate, the same at every candidate.`
        : `Generated with $\\sigma_0 = ${two(generating)}$, the ${String(RUNS)} peaks spread by $${two(spread)}$ around the true level, where $\\sigma_0/\\sqrt{N}$ gives $${two(boundStd(count, generating))}$. The model assumes $\\sigma = ${two(assumed)}$ and its hill promises $\\pm ${two(half)}$. ${agree ? 'The two agree, because the model assumes the noise that made the readings.' : `The cloud is $${two(spread / half)}$ times as wide as the promise, where the ratio of the two noises is $${two(generating / assumed)}$.`}`

  const assumedSlider = (
    <SliderControl
      label="Assumed noise"
      variable="σ"
      value={assumed}
      min={SIGMA_RANGE.min}
      max={SIGMA_RANGE.max}
      step={SIGMA_RANGE.step}
      meaning="The spread the model gives to one reading. The readings do not change."
      onValueChange={setAssumed}
      format={(value) => value.toFixed(2)}
    />
  )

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
          {scene === 'assumed' ? (
            <SliderControl
              label="Candidate level"
              variable="θ"
              value={candidate}
              min={CANDIDATE_RANGE.min}
              max={CANDIDATE_RANGE.max}
              step={CANDIDATE_STEP}
              meaning="A value the level might have. Or drag it on the plot."
              onValueChange={setCandidate}
              format={(value) => minusSign(value.toFixed(2))}
            />
          ) : scene === 'readings' ? (
            <SliderControl
              label="Readings"
              variable="N"
              value={count}
              min={1}
              max={READINGS_MAX}
              step={1}
              meaning="How many readings of the same experiment the hill uses."
              onValueChange={setCountSet}
              format={(value) => `N = ${value.toFixed(0)}`}
            />
          ) : (
            <SliderControl
              label="Noise of the readings"
              variable="σ₀"
              value={generating}
              min={SIGMA_RANGE.min}
              max={SIGMA_RANGE.max}
              step={SIGMA_RANGE.step}
              meaning="The spread the readings are really generated with."
              onValueChange={setGeneratingSet}
              format={(value) => value.toFixed(2)}
            />
          )}
          {assumedSlider}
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
        <>
          <ReadoutRow
            label="Peak of the hill, $\bar{x}$"
            value={minusSign(two(peak))}
            tone="estimate"
          />
          <ReadoutRow
            label="Drop at your candidate"
            value={two(drop)}
            tone="cursor"
          />
          {comparing ? (
            <>
              <ReadoutRow
                label="Width half a unit down, $\sigma/\sqrt{N}$"
                value={`±${two(half)}`}
                tone="h1"
              />
              {scene === 'repeat' ? (
                <ReadoutRow
                  label="Spread of the 200 peaks, measured"
                  value={`±${two(spread)}`}
                />
              ) : (
                <ReadoutRow
                  label="Curvature of the hill, $N/\sigma^2$"
                  value={formatNumber(information(count, assumed), 2)}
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
      {/* A short window never shrinks the plot under the size its compact
          layout is drawn for. */}
      <div className="[--plot-max-h:max(55svh,21rem)]">
        <HillPlot
          layout={compact ? HILL_NARROW : HILL_WIDE}
          scene={scene}
          readings={readings}
          fewer={fewer}
          assumed={assumed}
          candidate={candidate}
          peaks={peaks}
          comparing={comparing}
          onCandidate={setCandidate}
        />
      </div>
    </FigureShell>
  )
}

export { CurvatureFigure }
