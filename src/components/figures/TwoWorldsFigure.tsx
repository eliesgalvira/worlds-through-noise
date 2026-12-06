import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  CONTEXT_OPACITY,
  formatNumber,
  formatPercentValue,
  linePath,
  percentInMath,
} from '@/components/figures/figure-utils.ts'
import {
  flankingNames,
  flankingPair,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Spot } from '@/components/figures/label-layout.ts'
import { PatientMark } from '@/components/figures/patient-marks.tsx'
import {
  CompareButton,
  NextStepButton,
  PredictionQuestion,
  PredictionResult,
} from '@/components/figures/scene.tsx'
import { FigureShell, Plot, ReadoutRow } from '@/components/figures/shared.tsx'
import {
  CUTOFF_RANGE,
  DAYS_MAX,
  PILES_NARROW,
  PILES_RANGE,
  PILES_WIDE,
  cutoffStretches,
  headRows,
  pileNameY,
  pilesCutoff,
  pilesX,
  pilesY,
  rowOffset,
} from '@/components/figures/two-worlds-layout.ts'
import type { PilesLayout } from '@/components/figures/two-worlds-layout.ts'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import { linspace, normalPdf } from '@/domain/math/distributions.ts'
import {
  SCREEN,
  countMistakes,
  drawPatients,
  patientAverage,
  screeningLikelihoodRatio,
  screeningRates,
} from '@/domain/math/screening.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'one' | 'average' | 'outside'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'one', label: 'One reading' },
  { id: 'average', label: 'Average N days' },
  { id: 'outside', label: 'A cutoff out of place' },
]

/** Forty fixed patients, twenty of each group, with nine days of readings. */
const PATIENT_SEED = 126
const EACH = 20
/** Where the cutoff of the last step opens: below both means. */
const OUT_OF_PLACE = 30

const TITLE = 'Two piles of readings and one cutoff'

/** What each step says as it opens, before the learner compares. */
const OPENING: Readonly<Record<Scene, string>> = {
  one: 'Blood ferritin, one reading per patient. Anemic patients read around 42 and healthy ones around 58, with the same spread, so the two piles overlap. The test calls anemia below the cutoff. The dots under the axis are 40 patients whose diagnosis you are not told. Drag the cutoff.',
  average:
    'Now each decision uses the average of $N$ daily readings of the same patient. Raise $N$ and watch the two piles, and the 40 patients under them.',
  outside:
    'One thing changes: the cutoff of this step opens at 30, below both means. Averaging is as good as before. Raise $N$ again.',
}

const ONE_COMPARED =
  'The red area is the share of healthy patients that fall below the cutoff and are alarmed. The amber area is the share of anemic patients that fall above it and are missed. Drag the cutoff and watch one area grow as the other shrinks. The dots now show who was who.'

/** What the piles of an average look like, with one day and with more. */
const PILES_OF_ONE =
  'With $N = 1$ these are still the piles of a single reading. Raise $N$: the average of $N$ readings has a spread of $11/\\sqrt{N}$, so each pile narrows around its own mean and grows taller, its area still 1.'
const PILES_OF_MANY =
  'The faint curves are the piles of a single reading. The average of $N$ readings has a spread of $11/\\sqrt{N}$, so each pile narrows around its own mean and grows taller, its area still 1.'

/** Where a cutoff stands with respect to the two means. */
type Place = 'below' | 'on-anemic' | 'between' | 'on-healthy' | 'above'

function placeOf(cutoff: number): Place {
  return cutoff < SCREEN.anemicMean
    ? 'below'
    : cutoff === SCREEN.anemicMean
      ? 'on-anemic'
      : cutoff < SCREEN.healthyMean
        ? 'between'
        : cutoff === SCREEN.healthyMean
          ? 'on-healthy'
          : 'above'
}

/**
 * What narrower piles do to the mistakes of a cutoff in each place. Only a
 * cutoff between the two means gains on both sides.
 */
const NARROWED: Readonly<Record<Place, string>> = {
  below:
    'The anemic mean, 42, lies on the healthy side of this cutoff, so the narrower the anemic pile, the more of it is missed. Drag the cutoff back between the two means and the misses collapse.',
  'on-anemic':
    'This cutoff stands on the anemic mean, so half of the anemic pile is missed however much it narrows.',
  between:
    'This cutoff stands between the two means, so less of each pile is left on the wrong side of it.',
  'on-healthy':
    'This cutoff stands on the healthy mean, so half of the healthy pile is alarmed however much it narrows.',
  above:
    'The healthy mean, 58, lies on the anemic side of this cutoff, so the narrower the healthy pile, the more of it is alarmed. Drag the cutoff back between the two means and the false alarms collapse.',
}

/** What a comparison shows, said for the settings it is read at. */
function comparedPrompt(scene: Scene, days: number, cutoff: number): string {
  return scene === 'one'
    ? ONE_COMPARED
    : `${days === 1 ? PILES_OF_ONE : PILES_OF_MANY} ${NARROWED[placeOf(cutoff)]}`
}

const AVERAGE_PREDICTION: PredictionRecord = {
  question:
    'Each patient is judged on the average of several days, with the cutoff between the two means. What happens to the two mistakes as the days add up?',
  options: [
    { label: 'Both shrink', correct: true },
    { label: 'Misses shrink and false alarms grow', correct: false },
    { label: 'Neither changes, a reading is as noisy as ever', correct: false },
  ],
  answer:
    'No single reading got cleaner: each one still has a spread of 11. But the average of $N$ readings has a spread of $11/\\sqrt{N}$, so both piles narrow around their own means, and less of each one crosses a cutoff that stands between them.',
}

const OUTSIDE_PREDICTION: PredictionRecord = {
  question:
    'The cutoff now stands at 30, below both means. You average more days. What happens to the misses?',
  options: [
    { label: 'They shrink, as before', correct: false },
    { label: 'They grow toward 100%', correct: true },
    { label: 'They stay where they were', correct: false },
  ],
  answer:
    'Averaging narrows each pile around its own mean, and the anemic mean, 42, is on the healthy side of a cutoff at 30. The narrower the pile, the more of it lies there. More data only helps a rule that cuts between the two means. A rule that cuts outside them only grows more certain of the wrong call.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  one: { scene: 'average', label: 'Next: average several days' },
  average: { scene: 'outside', label: 'Next: move the cutoff out of place' },
  outside: null,
}

/** A ratio as a readout: plain near 1, with a power of ten far from it. */
function ratioText(ratio: number): string {
  return ratio >= 1000 || ratio < 0.01
    ? ratio.toExponential(1).replace('e+', 'e').replace('-', '−')
    : formatNumber(ratio, 2)
}

/** The two sides of the cutoff, and a short form for a small plot. */
const SIDE_ANEMIC = ['← call it anemia', '← anemia'] as const
const SIDE_HEALTHY = ['call it healthy →', 'healthy →'] as const
const TICKS = [20, 30, 42, 50, 58, 70, 80]

type PilesPlotProps = {
  readonly layout: PilesLayout
  readonly days: number
  readonly cutoff: number
  /** The patients' averages over `days` days. */
  readonly readings: ReadonlyArray<{
    readonly anemic: boolean
    readonly value: number
  }>
  readonly comparing: boolean
  /** Keep the piles of one reading in view, dimmed. */
  readonly ghost: boolean
  readonly onCutoff: (cutoff: number) => void
}

/** The two piles, the cutoff, and the patients it sorts. */
function PilesPlot({
  layout,
  days,
  cutoff,
  readings,
  comparing,
  ghost,
  onCutoff,
}: PilesPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const { left, right, axis } = layout
  const x = (value: number) => pilesX(layout, value)
  const y = (density: number) => pilesY(layout, density)
  const sd = SCREEN.sigma / Math.sqrt(days)
  const grid = useMemo(
    () => linspace(PILES_RANGE.min, PILES_RANGE.max, 241),
    [],
  )
  const pile = (mean: number, spread: number) =>
    linePath(grid.map((v) => [x(v), y(normalPdf(v, mean, spread))]))
  const area = (mean: number, from: number, to: number) => {
    const inner = linspace(from, to, 90)
    return `${linePath(inner.map((v) => [x(v), y(normalPdf(v, mean, sd))]))} L ${x(to).toFixed(1)} ${String(axis)} L ${x(from).toFixed(1)} ${String(axis)} Z`
  }
  const rates = screeningRates(cutoff, days)
  const counts = countMistakes(readings, cutoff)
  const cx = x(cutoff)

  // The names of the two sides flank the cutoff on the first row over the
  // piles. Near an end of the axis the one without room drops to the third
  // row, on the other side.
  const sideGap = 8 * unit
  const rows = headRows(layout, text)
  const frame = { left: 2, right: layout.width - 2 }
  const sides = flankingNames(
    cx,
    rows.names,
    sideGap,
    frame,
    text,
    SIDE_ANEMIC,
    SIDE_HEALTHY,
  )

  // Each pile is named over its own top, on the side away from the other.
  const peak = y(normalPdf(0, 0, sd))
  const nameY = pileNameY(layout, peak, unit, text)
  const anemicName = `anemic, mean ${String(SCREEN.anemicMean)}`
  const healthyName = `healthy, mean ${String(SCREEN.healthyMean)}`
  const anemicSpot: Spot = {
    x: x(SCREEN.anemicMean) + 12 * unit,
    y: nameY,
    anchor: 'end',
  }
  const healthySpot: Spot = {
    x: x(SCREEN.healthyMean) - 12 * unit,
    y: nameY,
    anchor: 'start',
  }

  // The two shares stand between those rows, each on the side of the cutoff
  // its mistake is made on, where no pile reaches. Near an end of the axis
  // a share with no room gives its number alone.
  const alarmedShare = formatPercentValue(rates.falseAlarm)
  const missedShare = formatPercentValue(rates.miss)
  const shares = flankingPair(
    cx,
    rows.shares,
    sideGap,
    frame,
    text,
    [`alarmed ${alarmedShare}`, alarmedShare],
    [`missed ${missedShare}`, missedShare],
  )
  // The line of the cutoff leaves out the names it would cross, so it
  // strikes none of them out wherever the learner stands.
  const cutoffLine = cutoffStretches(
    layout,
    cx,
    [
      textBox(anemicSpot, anemicName.length, text),
      textBox(healthySpot, healthyName.length, text),
      ...(comparing
        ? [shares.before, shares.after].map((share) =>
            textBox(share.spot, share.text.length, text),
          )
        : []),
    ],
    unit,
  )
    .map(
      ([from, to]) =>
        `M ${cx.toFixed(1)} ${from.toFixed(1)} V ${to.toFixed(1)}`,
    )
    .join(' ')

  const anemicHeight = y(normalPdf(cutoff, SCREEN.anemicMean, sd))
  const healthyHeight = y(normalPdf(cutoff, SCREEN.healthyMean, sd))

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The piles of readings of anemic and of healthy patients, averaged over ${String(days)} ${days === 1 ? 'day' : 'days'}, with a cutoff at ${formatNumber(cutoff, 1)}. Readings below the cutoff are called anemia.${comparing ? ` ${alarmedShare} of healthy patients are alarmed and ${missedShare} of anemic patients are missed.` : ''}`}
      dragArea={{
        x: 0,
        y: layout.top - 20,
        width: layout.width,
        height: axis + 24 - (layout.top - 20),
      }}
      onDragPoint={(px) => {
        onCutoff(pilesCutoff(layout, px))
      }}
      handle={{
        x: cx,
        y: axis,
        label: 'The cutoff on the ferritin level. Arrow keys move it.',
        valueText: `cutoff ${formatNumber(cutoff, 1)}`,
        value: cutoff,
        min: CUTOFF_RANGE.min,
        max: CUTOFF_RANGE.max,
        onNudge: (dx, dy) => {
          onCutoff(
            Math.min(
              CUTOFF_RANGE.max,
              Math.max(CUTOFF_RANGE.min, cutoff + (dx + dy) * 0.5),
            ),
          )
        },
      }}
      onUnit={setUnit}
    >
      {comparing ? (
        <g data-layer="comparison">
          <path
            d={area(SCREEN.healthyMean, PILES_RANGE.min, cutoff)}
            className="fill-false-alarm"
            opacity={0.3}
          />
          <path
            d={area(SCREEN.anemicMean, cutoff, PILES_RANGE.max)}
            className="fill-h1"
            opacity={0.26}
          />
        </g>
      ) : null}
      {ghost && days > 1 ? (
        <g opacity={CONTEXT_OPACITY + 0.08}>
          <path
            d={pile(SCREEN.anemicMean, SCREEN.sigma)}
            fill="none"
            className="stroke-h1"
            strokeWidth={1.4}
          />
          <path
            d={pile(SCREEN.healthyMean, SCREEN.sigma)}
            fill="none"
            className="stroke-h0"
            strokeWidth={1.4}
          />
        </g>
      ) : null}
      <path
        d={pile(SCREEN.anemicMean, sd)}
        fill="none"
        className="stroke-h1"
        strokeWidth={2}
      />
      <path
        d={pile(SCREEN.healthyMean, sd)}
        fill="none"
        className="stroke-h0"
        strokeWidth={2}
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
        {TICKS.map((tick) => (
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
              {String(tick)}
            </text>
          </g>
        ))}
      </g>
      <text
        x={anemicSpot.x}
        y={anemicSpot.y}
        textAnchor={anemicSpot.anchor}
        className="fill-h1-ink font-mono plot-text-sm"
      >
        {anemicName}
      </text>
      <text
        x={healthySpot.x}
        y={healthySpot.y}
        textAnchor={healthySpot.anchor}
        className="fill-h0 font-mono plot-text-sm"
      >
        {healthyName}
      </text>

      <path
        d={cutoffLine}
        fill="none"
        className="stroke-threshold"
        strokeWidth={2}
        strokeDasharray="5 3"
      />
      {[sides.before, sides.after].map((side) => (
        <text
          key={side.text}
          x={side.spot.x}
          y={side.spot.y}
          textAnchor={side.spot.anchor}
          className="fill-foreground font-mono plot-text-sm"
        >
          {side.text}
        </text>
      ))}

      {comparing ? (
        <g data-layer="comparison">
          {/* How well each group explains a reading at the cutoff. */}
          <circle
            cx={cx}
            cy={anemicHeight}
            r={3.4}
            className="fill-h1 stroke-card [r:calc(3.4px*var(--plot-px,1))]"
            strokeWidth={1}
          />
          <circle
            cx={cx}
            cy={healthyHeight}
            r={3.4}
            className="fill-h0 stroke-card [r:calc(3.4px*var(--plot-px,1))]"
            strokeWidth={1}
          />
          <text
            x={shares.before.spot.x}
            y={shares.before.spot.y}
            textAnchor={shares.before.spot.anchor}
            className="fill-false-alarm font-mono plot-text-sm"
          >
            {shares.before.text}
          </text>
          <text
            x={shares.after.spot.x}
            y={shares.after.spot.y}
            textAnchor={shares.after.spot.anchor}
            className="fill-h1-ink font-mono plot-text-sm"
          >
            {shares.after.text}
          </text>
        </g>
      ) : null}

      {/* The patients: unnamed dots, then sorted into their two groups. */}
      {comparing ? (
        <g data-layer="comparison">
          {readings.map((reading, index) => (
            <PatientMark
              key={index}
              x={x(reading.value)}
              y={reading.anemic ? layout.rowAnemic : layout.rowHealthy}
              size={layout.mark}
              anemic={reading.anemic}
              mistaken={
                reading.anemic ? reading.value > cutoff : reading.value < cutoff
              }
            />
          ))}
          <text
            x={left}
            y={layout.counts}
            className="fill-h1-ink font-mono plot-text-sm"
          >
            anemic: {String(counts.misses)} of {String(counts.anemic)} missed
          </text>
          <text
            x={layout.countsSecond === null ? right : left}
            y={layout.countsSecond ?? layout.counts}
            textAnchor={layout.countsSecond === null ? 'end' : 'start'}
            className="fill-false-alarm font-mono plot-text-sm"
          >
            healthy: {String(counts.alarms)} of {String(counts.healthy)} alarmed
          </text>
        </g>
      ) : (
        <>
          {readings.map((reading, index) => (
            <circle
              key={index}
              cx={x(reading.value)}
              cy={layout.rowTogether + rowOffset(index) * 7}
              r={layout.mark * 0.72}
              className="fill-muted-foreground"
              opacity={0.6}
            />
          ))}
          <text
            x={left}
            y={layout.counts}
            className="fill-muted-foreground font-mono plot-text-sm"
          >
            {String(readings.length)} patients,{' '}
            {days === 1
              ? 'one reading each'
              : `each the average of ${String(days)} days`}
          </text>
        </>
      )}
      <circle
        data-mark="cutoff"
        cx={cx}
        cy={axis}
        r={7}
        className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type TwoWorldsFigureProps = {
  /** The module's prediction, staged in the first step. */
  readonly prediction: PredictionRecord
}

function TwoWorldsFigure({ prediction }: TwoWorldsFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('one')
  const [between, setBetween] = useState(50)
  const [outside, setOutside] = useState(OUT_OF_PLACE)
  const [daysSet, setDaysSet] = useState(1)
  const comparing = stage === 'compare'

  // Each step changes one condition: the days averaged, then the cutoff.
  const days = scene === 'one' ? 1 : daysSet
  const cutoff = scene === 'outside' ? outside : between
  const setCutoff = scene === 'outside' ? setOutside : setBetween
  const patients = useMemo(() => drawPatients(PATIENT_SEED, EACH, DAYS_MAX), [])
  const readings = patients.map((patient) => ({
    anemic: patient.anemic,
    value: patientAverage(patient, days),
  }))
  const rates = screeningRates(cutoff, days)
  const single = screeningRates(cutoff, 1)
  const counts = countMistakes(readings, cutoff)
  // Five units up, or down where the cutoff has no room left above it.
  const up = cutoff + 5 <= CUTOFF_RANGE.max
  const afterMove = screeningRates(cutoff + (up ? 5 : -5), days)
  const pct = percentInMath

  const gate =
    scene === 'one'
      ? prediction
      : scene === 'average'
        ? AVERAGE_PREDICTION
        : OUTSIDE_PREDICTION
  const options = gate.options ?? []
  const tally = `Of the ${String(readings.length)} patients drawn here, this cutoff alarms $${String(counts.alarms)}$ of the ${String(counts.healthy)} healthy and misses $${String(counts.misses)}$ of the ${String(counts.anemic)} anemic.`
  // With one day there is nothing yet to set a single reading against.
  const againstOne =
    days === 1
      ? 'Raise $N$ and compare again.'
      : scene === 'average'
        ? `With one day it gives $${pct(single.falseAlarm)}$ and $${pct(single.miss)}$.`
        : `With one day it is $${pct(single.miss)}$ and $${pct(single.falseAlarm)}$.`
  const measured =
    scene === 'one'
      ? `At a cutoff of $${formatNumber(cutoff, 1)}$, $${pct(rates.falseAlarm)}$ of healthy patients fall below it and $${pct(rates.miss)}$ of anemic patients above it. ${tally} Five units ${up ? 'higher' : 'lower'}, the misses would be $${pct(afterMove.miss)}$ and the false alarms $${pct(afterMove.falseAlarm)}$.`
      : scene === 'average'
        ? `With $N = ${String(days)}$ and the cutoff at $${formatNumber(cutoff, 1)}$, the law gives $${pct(rates.falseAlarm)}$ alarmed and $${pct(rates.miss)}$ missed. ${againstOne} ${tally}`
        : `With the cutoff at $${formatNumber(cutoff, 1)}$ and $N = ${String(days)}$, $${pct(rates.miss)}$ of anemic patients are missed and $${pct(rates.falseAlarm)}$ of healthy ones alarmed. ${againstOne} ${tally}`
  const next = NEXT[scene]

  return (
    <FigureShell
      title={TITLE}
      instruction={
        comparing ? comparedPrompt(scene, days, cutoff) : OPENING[scene]
      }
      scenes={{
        id: figureId,
        steps: SCENES,
        current: scene,
        onChange: setScene,
      }}
      controls={
        <>
          <SliderControl
            label="Cutoff"
            variable="γ"
            value={cutoff}
            min={CUTOFF_RANGE.min}
            max={CUTOFF_RANGE.max}
            step={0.5}
            meaning="Readings below it are called anemia. Or drag it on the plot."
            onValueChange={setCutoff}
            format={(value) => value.toFixed(1)}
          />
          <SliderControl
            label="Days averaged"
            variable="N"
            value={days}
            min={1}
            max={DAYS_MAX}
            step={1}
            disabled={scene === 'one'}
            meaning={
              scene === 'one'
                ? 'In this step every decision uses one reading.'
                : 'Daily readings of the same patient, averaged before deciding.'
            }
            onValueChange={setDaysSet}
            format={(value) => `N = ${value.toFixed(0)}`}
          />
          <div className="flex w-full flex-wrap items-center gap-2 lg:justify-end">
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
            label="Spread of what is judged, $\sigma/\sqrt{N}$"
            value={formatNumber(SCREEN.sigma / Math.sqrt(days), 2)}
          />
          {comparing ? (
            <>
              <ReadoutRow
                label="Healthy called anemic, $P_{FA}$"
                value={formatPercentValue(rates.falseAlarm)}
                tone="bad"
              />
              <ReadoutRow
                label="Anemic missed, $P_M = 1 - P_D$"
                value={formatPercentValue(rates.miss)}
                tone="h1"
              />
              <ReadoutRow
                label="Likelihood ratio at the cutoff"
                value={ratioText(screeningLikelihoodRatio(cutoff, days))}
              />
            </>
          ) : (
            <ReadoutRow
              label="Cutoff on the reading"
              value={formatNumber(cutoff, 1)}
              tone="cursor"
            />
          )}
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
      <div className="[--plot-max-h:max(55svh,18rem)]">
        <PilesPlot
          layout={compact ? PILES_NARROW : PILES_WIDE}
          days={days}
          cutoff={cutoff}
          readings={readings}
          comparing={comparing}
          ghost={comparing && scene !== 'one'}
          onCutoff={setCutoff}
        />
      </div>
    </FigureShell>
  )
}

export { TwoWorldsFigure }
