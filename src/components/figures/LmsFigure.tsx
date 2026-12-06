import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  clamp,
  formatNumber,
  linePath,
  minusSign,
  signedNumber,
} from '@/components/figures/figure-utils.ts'
import {
  around,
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
  GAIN_RANGE,
  HELD_RANGE,
  HELD_STEP,
  KICKS_SHOWN,
  MISS_MAX,
  PARABOLA_NARROW,
  PARABOLA_WIDE,
  POWER_RANGE,
  PRODUCT_FULL,
  SIGNAL_FULL,
  STEP_SIZES,
  WALK_NARROW,
  WALK_WIDE,
  bowlHeightFor,
  bowlInterior,
  chordName,
  gainAt,
  gainX,
  kickRow,
  missBase,
  missY,
  powerY,
  sampleX,
  signalRow,
  stepX,
  walkY,
} from '@/components/figures/lms-layout.ts'
import type {
  ParabolaLayout,
  WalkLayout,
} from '@/components/figures/lms-layout.ts'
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
  WALK_RUNS,
  WALK_SEED,
  WALK_STEPS,
  drawWalkRecord,
  drawWalkRecords,
  ensembleOf,
  errorPower,
  kick,
  meanKick,
  optimumAt,
  outputAt,
  settledFrom,
  steadySpread,
} from '@/domain/math/lms-walk.ts'
import type { WalkRecord } from '@/domain/math/lms-walk.ts'
import type { PredictionRecord } from '@/domain/types.ts'
import { cn } from '@/lib/utils.ts'

type Scene = 'kick' | 'walk' | 'track'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'kick', label: 'One sample' },
  { id: 'walk', label: 'Let it walk' },
  { id: 'track', label: 'A moving target' },
]

/** One recording is drawn in the figure, and 25 are measured. */
const SEED = WALK_SEED
const RUNS = WALK_RUNS
const STEPS = WALK_STEPS
/** Every walk starts with the canceller off. */
const START = 0
/** The two step sizes the prediction of the module asks about. */
const ASKED = { whole: 0.05, half: 0.025 } as const
const DEFAULT_STEP = Math.max(0, STEP_SIZES.indexOf(0.1))

const TITLE = 'Where does one sample send the gain?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  kick: {
    predict:
      'The curve is the error power that the canceller of Topic 4 leaves at each gain $h$ when its reference is clean: music and jackhammer of power 1, so the floor is the music. The rose ball is held at one gain. LMS never sees the curve. From sample $n$ it reads the reference $y(n)$ and the output $z(n)$, on the right, and adds $\\mu\\, y(n)\\, z(n)$ to the gain. Hold the ball at several gains and watch the output.',
    compare:
      'Each rose dot under the curve is where one of the first 60 samples, alone, would send the ball, and the stems on the right are the products that send it there. The dashed rose line is where the ball is held. The ink line is the mean landing of all 3000 samples, and its distance from the dashed one is the step that steepest descent would take.',
  },
  walk: {
    predict:
      'One thing changes: the ball is let go at $h = 0$, and each sample moves it from where the last one left it. The rose trace is the gain along 3000 samples, and the dots under the curve are where it stood at 60 instants of the last third. Try a few step sizes.',
    compare:
      'The trace reaches the bottom and does not stay there, because the kick of a sample is not zero at the bottom. The blue band is the spread that the exact law gives for this step, one standard deviation each way, and the ink ticks at its end are what 25 walks measure. The ink chord across the curve is the error power the walking gain leaves on average: the floor plus that variance.',
  },
  track: {
    predict:
      'One thing changes: the best gain now drifts slowly, the ink line on the right, and the walk has to follow it. The left panel keeps one mark for each step size you try: how far the gain stays from the best one, as a root mean square over the second half of 25 walks. Try several step sizes.',
    compare:
      'The blue curve joins every step size of the slider. On its left the gain lags behind the target. On its right it jitters around it. The least distance is in between, and the blue trace on the right walks the same record with that step.',
  },
}

const KICK_PREDICTION: PredictionRecord = {
  question:
    'The ball is held at the bottom of the curve, where the slope is zero. Where does one sample alone send it?',
  options: [
    { label: 'Nowhere: the slope is zero there', correct: false },
    { label: 'To either side, sample by sample', correct: true },
    { label: 'Always to the same side', correct: false },
  ],
  answer:
    'The kick of one sample is $\\mu\\, y(n)\\, z(n)$, and the output always carries the music, which no gain can remove. At the bottom the kick is $\\mu\\, w(n)\\, s(n)$: positive or negative as the two signs agree or not, and zero only on average. Away from the bottom the average is $\\mu(h_{opt} - h)$, the step of steepest descent, and each sample still lands off it.',
}

const TRACK_PREDICTION: PredictionRecord = {
  question:
    'The best gain now drifts slowly back and forth. Which step size keeps the gain closest to it, on average?',
  options: [
    { label: 'The smallest: it jitters least', correct: false },
    {
      label: 'The largest that still holds: it follows fastest',
      correct: false,
    },
    { label: 'One in between', correct: true },
  ],
  answer:
    'A small step averages over about $1/\\mu$ samples. That makes the gain steady and slow: by the time it has moved, the target is elsewhere, and the distance is mostly lag. A large step follows at once and pays in jitter, the spread of the step before. One part falls with $\\mu$ and the other rises, so the least sum is in between, and it moves up when the target drifts faster.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  kick: { scene: 'walk', label: 'Next: let the ball go' },
  walk: { scene: 'track', label: 'Next: move the target' },
  track: null,
}

const two = (value: number) => minusSign(formatNumber(value, 2))
const three = (value: number) => minusSign(formatNumber(value, 3))

/** The kicks of the samples shown and the mean kick of the whole record. */
function kicksAt(
  record: WalkRecord,
  gain: number,
  mu: number,
): { readonly shown: ReadonlyArray<number>; readonly mean: number } {
  const shown: Array<number> = []
  let total = 0
  for (let n = 0; n < STEPS; n += 1) {
    const one = kick(record, 'still', n, gain, mu)
    total += one
    if (n < KICKS_SHOWN) {
      shown.push(one)
    }
  }
  return { shown, mean: total / STEPS }
}

const outside = (gain: number) => gain < GAIN_RANGE.min || gain > GAIN_RANGE.max

type ParabolaPlotProps = {
  readonly layout: ParabolaLayout
  readonly scene: 'kick' | 'walk'
  /** Where the ball is: held there, or left there by the walk. */
  readonly gain: number
  /** The gains of the dots under the curve. */
  readonly dots: ReadonlyArray<number>
  /** One sample: the mean kick of the record and the step of the descent. */
  readonly mean: number
  readonly descent: number
  /** The walk: the variance 25 walks measure and the one the law gives. */
  readonly spread: number
  readonly exact: number | null
  readonly comparing: boolean
  readonly onHeld: (gain: number) => void
}

/** The error power over the gain, the ball on it and the dots under it. */
function ParabolaPlot({
  layout,
  scene,
  gain,
  dots,
  mean,
  descent,
  spread,
  exact,
  comparing,
  onHeld,
}: ParabolaPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(10, unit)
  const { left, right, top, axis, kicks } = layout
  const x = (value: number) => gainX(layout, value)
  const y = (power: number) => powerY(layout, power)
  const ballX = x(gain)
  const ballY = y(errorPower(gain, 1))
  const floorY = y(1)
  const row = 4.4 * unit
  const stripTop = kicks - 3 * row
  const stripBottom = kicks + 3 * row
  const curve = linePath(
    Array.from({ length: 53 }, (_, index): readonly [number, number] => {
      const value = GAIN_RANGE.min + index * 0.05
      return [x(value), y(errorPower(value, 1))]
    }),
  )
  const off = dots.filter(outside).length
  const stripName =
    scene === 'kick'
      ? off > 0
        ? `60 samples: ${String(off)} land off the plot`
        : 'where 60 samples would send it'
      : off > 0
        ? `60 instants: ${String(off)} off the plot`
        : 'the walk at 60 later instants'
  const centred = (at: number, chars: number) => {
    const half = (chars * text.charWidth) / 2
    return clamp(at, left + half + 2, right - half - 2)
  }
  const meanName = `mean ${signedNumber(mean, 3)}, descent ${signedNumber(descent, 3)}`
  const sigma = exact === null ? null : Math.sqrt(exact)
  const measured = Math.sqrt(spread)
  const lawName =
    sigma === null
      ? 'no finite spread at this step'
      : `exact law: ±${formatNumber(sigma, 3)}`
  const meanPower = formatNumber(1 + spread, 3)
  const offPlot = 1 + spread > POWER_RANGE.max ? ', off the plot' : ''
  const chordY = y(1 + spread)
  // Names go inside the curve, where nothing else is drawn: beside the
  // ball when the curve leaves room at its height, over the bottom when not.
  const sm = widestLabelMetrics(11, unit)
  const heldName = `held at ${formatNumber(gain, 2)}`
  const heldSpot: Spot = (() => {
    const width = heldName.length * sm.charWidth
    const level = ballY + 0.3 * sm.height
    const inside = bowlInterior(layout, level + 0.2 * sm.height)
    const gap = 10 * unit
    if (inside !== null) {
      if (gain < 1 && ballX + gap + width + 4 <= inside.right) {
        return { x: ballX + gap, y: level, anchor: 'start' }
      }
      if (gain > 1 && ballX - gap - width - 4 >= inside.left) {
        return { x: ballX - gap, y: level, anchor: 'end' }
      }
    }
    return {
      x: x(1),
      y: Math.min(
        bowlHeightFor(layout, width + 8) - 0.2 * sm.height,
        ballY - gap - 0.2 * sm.height,
      ),
      anchor: 'middle',
    }
  })()
  // Over the chord, inside the curve. A chord close to the top of the plot
  // leaves no room over it, and then its name stands under it. Where the
  // curve is too narrow for the whole name it takes fewer words.
  const chord = chordName(layout, unit, chordY, ballY, [
    `mean error power ${meanPower}${offPlot}`,
    `mean power ${meanPower}${offPlot}`,
    `mean ${meanPower}${offPlot}`,
    `${meanPower}${offPlot}`,
  ])
  const chordSpot: Spot = { x: x(1), y: chord.y, anchor: 'middle' }
  const floorSide = gain > 0.95 ? 'start' : 'end'
  const strip = (
    <>
      <text
        x={left + 6 * unit}
        y={stripTop - 5 * unit}
        className="fill-cursor font-mono plot-text-xs"
      >
        {stripName}
      </text>
      {dots.map((value, index) => (
        <circle
          key={index}
          cx={x(value)}
          cy={kicks + kickRow(index) * row}
          r={2}
          className={cn(
            '[r:calc(2px*var(--plot-px,1))]',
            outside(value) ? 'fill-card stroke-cursor' : 'fill-cursor',
          )}
          strokeWidth={1}
          opacity={0.8}
        />
      ))}
    </>
  )

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={
        scene === 'kick'
          ? `The error power against the gain, a curve with its bottom at gain 1. The ball is held at gain ${formatNumber(gain, 2)}.`
          : `The error power against the gain, a curve with its bottom at gain 1. After ${String(STEPS)} samples the walk has left the ball at gain ${formatNumber(gain, 2)}.${comparing ? ` The mean error power of the walk is ${meanPower}${offPlot}.` : ''}`
      }
      onUnit={setUnit}
      {...(scene === 'kick'
        ? {
            dragArea: {
              x: left,
              y: top,
              width: right - left,
              height: axis - top,
            },
            onDragPoint: (px: number) => {
              onHeld(gainAt(layout, px))
            },
            handle: {
              x: ballX,
              y: ballY,
              label: 'Gain where the ball is held. Arrow keys move it.',
              valueText: `gain ${formatNumber(gain, 2)}`,
              value: gain,
              min: HELD_RANGE.min,
              max: HELD_RANGE.max,
              onNudge: (dx: number, dy: number) => {
                onHeld(
                  clamp(
                    Math.round((gain + (dx + dy) * HELD_STEP) / HELD_STEP) *
                      HELD_STEP,
                    HELD_RANGE.min,
                    HELD_RANGE.max,
                  ),
                )
              },
            },
          }
        : {})}
    >
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        error power left on the output
      </text>
      <line
        x1={left}
        y1={floorY}
        x2={right}
        y2={floorY}
        className="stroke-detection"
        strokeWidth={1.2}
        strokeDasharray="4 3"
      />
      <text
        x={floorSide === 'start' ? left + 6 * unit : right - 2}
        y={floorY + 12 * unit}
        textAnchor={floorSide}
        className="fill-detection font-mono plot-text-xs"
      >
        floor: music, 1
      </text>
      <path d={curve} fill="none" className="stroke-truth" strokeWidth={2} />
      <line
        x1={left}
        y1={top}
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
        ticks={[1, 2].map((power) => ({ y: y(power), label: String(power) }))}
      />
      <AxisTicks
        y={axis}
        ticks={[0, 0.5, 1, 1.5, 2].map((value) => ({
          x: x(value),
          label: String(value),
        }))}
      />
      <text
        x={right}
        y={axis + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        gain h
      </text>
      {scene === 'walk' ? strip : null}
      {comparing && scene === 'kick' ? (
        <g data-layer="comparison">
          {strip}
          <line
            x1={ballX}
            y1={stripTop - 2 * unit}
            x2={ballX}
            y2={stripBottom + 2 * unit}
            className="stroke-cursor"
            strokeWidth={1.4}
            strokeDasharray="3 3"
          />
          <line
            x1={x(gain + mean)}
            y1={stripTop}
            x2={x(gain + mean)}
            y2={stripBottom}
            className="stroke-truth"
            strokeWidth={1.8}
          />
          <text
            x={centred(x(gain + mean), meanName.length)}
            y={stripBottom + 13 * unit}
            textAnchor="middle"
            className="fill-truth font-mono plot-text-xs"
          >
            {meanName}
          </text>
        </g>
      ) : null}
      {comparing && scene === 'walk' ? (
        <g data-layer="comparison">
          <line
            x1={x(1 - measured)}
            y1={chordY}
            x2={x(1 + measured)}
            y2={chordY}
            className="stroke-truth"
            strokeWidth={2.4}
          />
          {/* From the name to the chord, on whichever side of the name the
              chord is: a chord held at the top of the plot is over it. */}
          <line
            x1={x(1)}
            y1={
              chordSpot.y < chordY
                ? chordSpot.y + 0.2 * text.height + 1
                : chordSpot.y - 0.8 * text.height - 1
            }
            x2={x(1)}
            y2={chordY}
            className="stroke-truth"
            strokeWidth={1}
          />
          <text
            x={chordSpot.x}
            y={chordSpot.y}
            textAnchor={chordSpot.anchor}
            className="plot-halo fill-truth font-mono plot-text-xs"
          >
            {chord.text}
          </text>
          {sigma !== null ? (
            <SpreadBracket
              from={x(1 - sigma)}
              to={x(1 + sigma)}
              centre={x(1)}
              y={stripBottom + 5 * unit}
              className="stroke-estimate"
              tick={3 * unit}
            />
          ) : null}
          <text
            x={centred(x(1), lawName.length)}
            y={stripBottom + 19 * unit}
            textAnchor="middle"
            className="fill-estimate font-mono plot-text-xs"
          >
            {lawName}
          </text>
        </g>
      ) : null}
      <circle
        data-mark="ball"
        cx={ballX}
        cy={ballY}
        r={6}
        className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
      {scene === 'kick' ? (
        <text
          x={heldSpot.x}
          y={heldSpot.y}
          textAnchor={heldSpot.anchor}
          className="plot-halo fill-cursor font-mono plot-text-sm"
        >
          {heldName}
        </text>
      ) : null}
    </Plot>
  )
}

type SignalsPlotProps = {
  readonly layout: WalkLayout
  /** y(n) and z(n) for the samples shown. */
  readonly reference: ReadonlyArray<number>
  readonly output: ReadonlyArray<number>
  readonly comparing: boolean
}

/** The two signals LMS reads, sample by sample, and their product. */
function SignalsPlot({
  layout,
  reference,
  output,
  comparing,
}: SignalsPlotProps) {
  const [unit, setUnit] = useState(1)
  const { left, right, bottom } = layout
  const x = (n: number) => sampleX(layout, n + 0.5, KICKS_SHOWN)
  const band = (row: number) => signalRow(layout, row, 3, 14 * unit)
  const rows = [band(0), band(1), band(2)] as const
  const height = (value: number, full: number, row: 0 | 1 | 2) =>
    rows[row].centre - (clamp(value, -full, full) / full) * rows[row].half
  const trace = (values: ReadonlyArray<number>, row: 0 | 1) =>
    linePath(
      values.map((value, n): readonly [number, number] => [
        x(n),
        height(value, SIGNAL_FULL, row),
      ]),
    )
  const products = reference.map((value, n) => value * (output[n] ?? 0))
  const cut = products.some((value) => Math.abs(value) > PRODUCT_FULL)
  const name = (row: 0 | 1 | 2, label: string, tone: string) => (
    <text
      x={left + 6 * unit}
      y={rows[row].name}
      className={`${tone} font-mono plot-text-xs`}
    >
      {label}
    </text>
  )

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The first ${String(KICKS_SHOWN)} samples of the reference and of the output at the gain held${comparing ? ', and the product of the two at each sample' : ''}.`}
      onUnit={setUnit}
    >
      {rows.map((row, index) => (
        <line
          key={index}
          x1={left}
          y1={row.centre}
          x2={right}
          y2={row.centre}
          className="stroke-border"
          strokeWidth={1}
        />
      ))}
      {name(0, 'reference y(n), the jackhammer', 'fill-false-alarm')}
      <path
        d={trace(reference, 0)}
        fill="none"
        className="stroke-false-alarm"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      {name(1, 'output z(n) at the gain held', 'fill-truth')}
      <path
        d={trace(output, 1)}
        fill="none"
        className="stroke-truth"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      {comparing ? (
        <g data-layer="comparison">
          {name(
            2,
            cut
              ? `product y(n) z(n), cut at ±${String(PRODUCT_FULL)}`
              : 'product y(n) z(n), the kick over μ',
            'fill-cursor',
          )}
          {products.map((value, n) => (
            <g key={n}>
              <line
                x1={x(n)}
                y1={rows[2].centre}
                x2={x(n)}
                y2={height(value, PRODUCT_FULL, 2)}
                className="stroke-cursor"
                strokeWidth={1.4}
              />
              <circle
                cx={x(n)}
                cy={height(value, PRODUCT_FULL, 2)}
                r={1.8}
                className="fill-cursor [r:calc(1.8px*var(--plot-px,1))]"
              />
            </g>
          ))}
        </g>
      ) : null}
      <line
        x1={left}
        y1={layout.top}
        x2={left}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={bottom}
        x2={right}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={bottom}
        ticks={[0, 20, 40].map((n) => ({ x: x(n), label: String(n) }))}
      />
      <text
        x={right}
        y={bottom + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        sample n
      </text>
    </Plot>
  )
}

type WalkPlotProps = {
  readonly layout: WalkLayout
  readonly scene: 'walk' | 'track'
  /** The gain along the one walk that is drawn. */
  readonly gains: ReadonlyArray<number>
  readonly divergedAt: number | null
  /** The walk: the variance the law gives and the one 25 walks measure. */
  readonly exact: number | null
  readonly spread: number
  /** A moving target: the same record walked with the best step. */
  readonly best: {
    readonly gains: ReadonlyArray<number>
    readonly mu: number
    readonly same: boolean
  } | null
  readonly comparing: boolean
}

/** The gain along one walk, beside the best gain it is after. */
function WalkPlot({
  layout,
  scene,
  gains,
  divergedAt,
  exact,
  spread,
  best,
  comparing,
}: WalkPlotProps) {
  const [unit, setUnit] = useState(1)
  const { left, right, top, bottom } = layout
  const count = gains.length
  const x = (n: number) => sampleX(layout, n, count)
  const y = (gain: number) => walkY(layout, gain)
  const trace = (values: ReadonlyArray<number>) =>
    linePath(
      values.map((gain, n): readonly [number, number] => [x(n), y(gain)]),
    )
  const target =
    scene === 'walk'
      ? null
      : linePath(
          Array.from(
            { length: Math.floor(count / 10) + 1 },
            (_, index): readonly [number, number] => [
              x(index * 10),
              y(optimumAt('drift', index * 10)),
            ],
          ),
        )
  const clipped = gains.some(outside)
  const sigma = exact === null ? null : Math.sqrt(exact)
  const measured = Math.sqrt(spread)
  const settled = x(settledFrom(count))
  const note =
    divergedAt !== null
      ? `ran away at sample ${String(divergedAt)}`
      : clipped
        ? 'clipped at the plot edge'
        : null
  // What a comparison says about the walk, on the row over the plot, in the
  // colour of the mark each part speaks of. A short row takes fewer words.
  const room = Math.floor(
    (right - left - 6 * unit) / widestLabelMetrics(10, unit).charWidth,
  )
  const said: {
    readonly first: string
    readonly second: string | null
  } | null = !comparing
    ? null
    : scene === 'walk'
      ? (() => {
          const law =
            sigma === null
              ? ['no finite spread from μ = 2/3', 'no finite spread']
              : [
                  `band: exact law, ±${formatNumber(sigma, 3)}`,
                  `exact law ±${formatNumber(sigma, 3)}`,
                ]
          const walks = [
            `ink ticks: 25 walks, ±${formatNumber(measured, 3)}`,
            `25 walks ±${formatNumber(measured, 3)}`,
          ]
          const whole =
            (law[0]?.length ?? 0) + 2 + (walks[0]?.length ?? 0) <= room
          return {
            first: (whole ? law[0] : law[1]) ?? '',
            second: (whole ? walks[0] : walks[1]) ?? '',
          }
        })()
      : scene === 'track' && best !== null
        ? {
            first: best.same
              ? 'your step is the best one'
              : `blue: same samples, μ = ${String(best.mu)}`,
            second: null,
          }
        : null

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={
        scene === 'walk'
          ? `The gain along one walk of ${String(count)} samples, from 0 toward the best gain, 1.`
          : `The gain along one walk of ${String(count)} samples, after a best gain that drifts between 0.55 and 1.45.`
      }
      onUnit={setUnit}
    >
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {scene === 'walk'
          ? 'the gain h(n), best gain dashed'
          : 'the gain h(n), best gain in ink'}
      </text>
      {comparing && scene === 'walk' && sigma !== null ? (
        <g data-layer="comparison">
          <rect
            x={settled}
            y={y(1 + sigma)}
            width={right - settled}
            height={y(1 - sigma) - y(1 + sigma)}
            className="fill-estimate"
            opacity={0.22}
          />
        </g>
      ) : null}
      <path
        d={trace(gains)}
        fill="none"
        className="stroke-cursor"
        strokeWidth={1}
        strokeLinejoin="round"
      />
      {target === null ? (
        <line
          x1={left}
          y1={y(1)}
          x2={right}
          y2={y(1)}
          className="stroke-truth"
          strokeWidth={1.4}
          strokeDasharray="5 4"
        />
      ) : (
        <path d={target} fill="none" className="stroke-truth" strokeWidth={2} />
      )}
      {comparing && scene === 'walk' ? (
        <g data-layer="comparison">
          {sigma !== null ? (
            <>
              <line
                x1={settled}
                y1={y(1 + sigma)}
                x2={right}
                y2={y(1 + sigma)}
                className="stroke-estimate"
                strokeWidth={1.2}
              />
              <line
                x1={settled}
                y1={y(1 - sigma)}
                x2={right}
                y2={y(1 - sigma)}
                className="stroke-estimate"
                strokeWidth={1.2}
              />
            </>
          ) : null}
          <path
            d={`M ${(right - 12).toFixed(1)} ${y(1 + measured).toFixed(1)} H ${right.toFixed(1)} M ${(right - 12).toFixed(1)} ${y(1 - measured).toFixed(1)} H ${right.toFixed(1)}`}
            fill="none"
            className="stroke-truth"
            strokeWidth={2.6}
          />
        </g>
      ) : null}
      {comparing && scene === 'track' && best !== null ? (
        <g data-layer="comparison">
          {best.same ? null : (
            <path
              d={trace(best.gains)}
              fill="none"
              className="stroke-estimate"
              strokeWidth={1.2}
              strokeLinejoin="round"
              opacity={0.9}
            />
          )}
        </g>
      ) : null}
      {said === null ? null : (
        <text
          data-layer="comparison"
          x={left + 6 * unit}
          y={layout.notes}
          className="fill-estimate font-mono plot-text-xs"
        >
          {said.first}
          {said.second === null ? null : (
            <tspan className="fill-truth">{`\u00a0\u00a0${said.second}`}</tspan>
          )}
        </text>
      )}
      {/* Under the axis, at the other end of the row that names it. */}
      {note !== null ? (
        <text
          x={left}
          y={bottom + 16 + 12 * unit}
          className="fill-cursor font-mono plot-text-xs"
        >
          {note}
        </text>
      ) : null}
      <line
        x1={left}
        y1={top}
        x2={left}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={bottom}
        x2={right}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={[0, 1, 2].map((gain) => ({ y: y(gain), label: String(gain) }))}
      />
      <AxisTicks
        y={bottom}
        ticks={[0, 1000, 2000, 3000].map((n) => ({
          x: x(n),
          label: String(n),
          // The last number ends at the edge of the plot, not past it.
          ...(n === 3000 ? { anchor: 'end' as const } : {}),
        }))}
      />
      <text
        x={right}
        y={bottom + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        sample n
      </text>
    </Plot>
  )
}

type MissPlotProps = {
  readonly layout: ParabolaLayout
  /** The distance from the best gain for each step size of the slider. */
  readonly curve: ReadonlyArray<number>
  /** The steps tried so far, the one in use and the best, as indices. */
  readonly tried: ReadonlyArray<number>
  readonly current: number
  readonly best: number
  readonly comparing: boolean
}

/** How far the gain stays from a drifting target, against the step size. */
function MissPlot({
  layout,
  curve,
  tried,
  current,
  best,
  comparing,
}: MissPlotProps) {
  const [unit, setUnit] = useState(1)
  const clipId = useId()
  const text = widestLabelMetrics(10, unit)
  const { left, right, top } = layout
  const base = missBase(layout)
  const sizeAt = (index: number) => STEP_SIZES[index] ?? 1
  const x = (index: number) => stepX(layout, sizeAt(index))
  const y = (index: number) => missY(layout, curve[index] ?? 0)
  // The curve itself is not held at the edge: it leaves through the top.
  const raw = (miss: number) => base - (miss / MISS_MAX) * (base - top)
  const path = linePath(
    curve.map((miss, index): readonly [number, number] => [
      x(index),
      Math.max(raw(miss), top - 40),
    ]),
  )
  const here = curve[current] ?? 0
  const gone = here > MISS_MAX
  // Long to short: a crowded plot keeps the number and drops the words.
  const hereNames = gone
    ? ['your step: off the plot', 'yours: off the plot']
    : [
        `your step: ${formatNumber(here, 2)}`,
        `yours: ${formatNumber(here, 2)}`,
        formatNumber(here, 2),
      ]
  const least = curve[best] ?? 0
  const leastName = `least: ${formatNumber(least, 2)} at μ = ${String(sizeAt(best))}`
  // The right branch of the curve: where it has climbed to two thirds, and
  // the first step size whose distance the plot cannot hold.
  const climbing = curve.findIndex(
    (miss, index) => index > best && miss > (2 * MISS_MAX) / 3,
  )
  const leaving = curve.findIndex((miss) => miss > MISS_MAX)
  const leaveName = 'above 0.6: off the plot'
  const frame: Box = {
    left: left + 2,
    top: top + 2,
    right: right - 2,
    bottom: base - 2,
  }
  const lagSpot: Spot = {
    x: x(0) + 6 * unit,
    y: y(0) - 8 * unit,
    anchor: 'start',
  }
  const jitterSpot: Spot = {
    x: x(Math.max(climbing, 0)) - 8 * unit,
    y: missY(layout, (2 * MISS_MAX) / 3),
    anchor: 'end',
  }
  // Left of the last point the plot holds, the curve is well under the top.
  const leaveSpot: Spot = {
    x: Math.max(
      x(Math.max(leaving - 1, 0)) - 4 * unit,
      left + 4 + leaveName.length * text.charWidth,
    ),
    y: top + 12 * unit,
    anchor: 'end',
  }
  const named = (spot: Spot, name: string) =>
    firm(padded(textBox(spot, name.length, text), 2))
  const taken: Array<Box> = [
    firm(dotBox(x(current), y(current), 6 * unit)),
    ...tried.map((index) => firm(dotBox(x(index), y(index), 4 * unit))),
    ...(comparing
      ? [
          firm(dotBox(x(best), y(best), 8 * unit)),
          named(lagSpot, 'lags behind'),
          ...(climbing > 0 ? [named(jitterSpot, 'jitters')] : []),
          ...(leaving > 0 && !gone ? [named(leaveSpot, leaveName)] : []),
          ...curve
            .slice(1)
            .flatMap((miss, index) =>
              segmentBoxes(
                x(index),
                Math.max(raw(curve[index] ?? miss), top),
                x(index + 1),
                Math.max(raw(miss), top),
                3 * unit,
              ),
            ),
        ]
      : []),
  ]
  const place = (candidates: ReadonlyArray<Spot>, name: string): Spot => {
    const spot = pickSpot(candidates, name.length, taken, frame, text, {
      x: (left + right) / 2,
      y: top + 26 * unit,
      anchor: 'middle',
    })
    taken.push(named(spot, name))
    return spot
  }
  const under = 0.75 * text.height
  const leastSpot = place(
    [
      { x: x(best), y: y(best) + 12 * unit + under, anchor: 'middle' },
      ...around(x(best), y(best), 12 * unit, text),
    ],
    comparing ? leastName : '',
  )
  // The name of the step in use goes outside the curve, under its branch,
  // by the first of its names that finds a clear place there.
  const hereLabel = (() => {
    const candidates: ReadonlyArray<Spot> = [
      // A step off the plot is named where the curve is well under the top:
      // beside the place it left through, or in the corner over the branch
      // that lags.
      ...(gone
        ? ([
            leaveSpot,
            { x: left + 6 * unit, y: top + 12 * unit, anchor: 'start' },
            { x: left + 6 * unit, y: top + 26 * unit, anchor: 'start' },
          ] as const)
        : []),
      ...(current > best
        ? ([
            {
              x: x(current) + 8 * unit,
              y: y(current) + 4 * unit + under,
              anchor: 'start',
            },
            {
              x: x(current) - 8 * unit,
              y: y(current) - 6 * unit,
              anchor: 'end',
            },
          ] as const)
        : current < best
          ? ([
              {
                x: x(current) - 8 * unit,
                y: y(current) + 4 * unit + under,
                anchor: 'end',
              },
              {
                x: x(current) + 8 * unit,
                y: y(current) - 6 * unit,
                anchor: 'start',
              },
            ] as const)
          : ([
              { x: x(current), y: y(current) - 14 * unit, anchor: 'middle' },
            ] as const)),
      ...around(x(current), y(current), 9 * unit, text),
    ]
    const fallback: Spot = {
      x: (left + right) / 2,
      y: top + 26 * unit,
      anchor: 'middle',
    }
    const tries = hereNames.map((name) => {
      const spot = pickSpot(
        candidates,
        name.length,
        taken,
        frame,
        text,
        fallback,
      )
      return {
        name,
        spot,
        cost: spotCost(spot, name.length, taken, frame, text),
      }
    })
    const least = [...tries].sort((a, b) => a.cost - b.cost)[0]
    const chosen = tries.find((one) => one.cost === 0) ?? least
    // Among the curve and the names of a comparison it may find no place
    // that is clear of them all, and then it goes unnamed: it is still the
    // rose point, and the readout under the figure has its number.
    if (chosen === undefined || (comparing && chosen.cost > 0)) {
      return null
    }
    taken.push(named(chosen.spot, chosen.name))
    return { name: chosen.name, spot: chosen.spot }
  })()

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`How far the gain stays from the drifting best gain, against the step size. With the step in use it is ${formatNumber(here, 2)}.`}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={left} y={top} width={right - left} height={base - top} />
        </clipPath>
      </defs>
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        distance from the best gain, RMS
      </text>
      {comparing ? (
        <g data-layer="comparison">
          <path
            d={path}
            fill="none"
            className="stroke-estimate"
            strokeWidth={2}
            strokeLinejoin="round"
            clipPath={`url(#${clipId})`}
          />
          <circle
            cx={x(best)}
            cy={y(best)}
            r={7}
            fill="none"
            className="stroke-estimate [r:calc(7px*var(--plot-px,1))]"
            strokeWidth={1.6}
          />
          <text
            x={leastSpot.x}
            y={leastSpot.y}
            textAnchor={leastSpot.anchor}
            className="plot-halo fill-estimate font-mono plot-text-xs"
          >
            {leastName}
          </text>
          <text
            x={lagSpot.x}
            y={lagSpot.y}
            className="plot-halo fill-estimate font-mono plot-text-xs"
          >
            lags behind
          </text>
          {climbing > 0 ? (
            <text
              x={jitterSpot.x}
              y={jitterSpot.y}
              textAnchor="end"
              className="plot-halo fill-estimate font-mono plot-text-xs"
            >
              jitters
            </text>
          ) : null}
          {leaving > 0 && !gone ? (
            <text
              x={leaveSpot.x}
              y={leaveSpot.y}
              textAnchor="end"
              className="plot-halo fill-estimate font-mono plot-text-xs"
            >
              {leaveName}
            </text>
          ) : null}
        </g>
      ) : null}
      {tried
        .filter((index) => index !== current)
        .map((index) => (
          <circle
            key={index}
            cx={x(index)}
            cy={y(index)}
            r={3.2}
            className="fill-card stroke-truth [r:calc(3.2px*var(--plot-px,1))]"
            strokeWidth={1.4}
          />
        ))}
      <circle
        data-mark="step"
        cx={x(current)}
        cy={y(current)}
        r={4.6}
        className="fill-cursor stroke-card [r:calc(4.6px*var(--plot-px,1))]"
        strokeWidth={1.2}
      />
      {hereLabel === null ? null : (
        <text
          x={hereLabel.spot.x}
          y={hereLabel.spot.y}
          textAnchor={hereLabel.spot.anchor}
          className="plot-halo fill-cursor font-mono plot-text-xs"
        >
          {hereLabel.name}
        </text>
      )}
      <line
        x1={left}
        y1={top}
        x2={left}
        y2={base}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={base}
        x2={right}
        y2={base}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={[0, 0.2, 0.4, 0.6].map((miss) => ({
          y: missY(layout, miss),
          label: String(miss),
        }))}
      />
      <AxisTicks
        y={base}
        ticks={[0.01, 0.1, 1].map((size) => ({
          x: stepX(layout, size),
          label: String(size),
        }))}
      />
      <text
        x={right}
        y={base + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        step size μ, logarithmic
      </text>
    </Plot>
  )
}

type LmsFigureProps = {
  /** The module's prediction, staged in the step of the walk. */
  readonly prediction: PredictionRecord
}

function LmsFigure({ prediction }: LmsFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('kick')
  const [held, setHeld] = useState(1)
  const [step, setStep] = useState(DEFAULT_STEP)
  const [tried, setTried] = useState<ReadonlyArray<number>>([])
  const comparing = stage === 'compare'
  const mu = STEP_SIZES[step] ?? 0.1
  const walking = scene !== 'kick'

  // One recording for the drawing, and 25 for what is measured: the first
  // of the 25 is that same one.
  const record = useMemo(() => drawWalkRecord(SEED, STEPS), [])
  const records = useMemo(
    () => (walking ? drawWalkRecords(SEED, RUNS, STEPS) : null),
    [walking],
  )
  const kicks = useMemo(() => kicksAt(record, held, mu), [record, held, mu])
  const atBottom = useMemo(() => kicksAt(record, 1, mu), [record, mu])
  const still = useMemo(
    () =>
      records === null || scene !== 'walk'
        ? null
        : ensembleOf(records, 'still', mu, START),
    [records, scene, mu],
  )
  const asked = useMemo(
    () =>
      records === null || scene !== 'walk' || !comparing
        ? null
        : {
            whole: ensembleOf(records, 'still', ASKED.whole, START).spread,
            half: ensembleOf(records, 'still', ASKED.half, START).spread,
          },
    [records, scene, comparing],
  )
  const drift = useMemo(
    () =>
      records === null || scene !== 'track'
        ? null
        : STEP_SIZES.map((size) => ensembleOf(records, 'drift', size, START)),
    [records, scene],
  )

  const descent = meanKick('still', 0, held, mu)
  const law = steadySpread(mu)
  const spread = still?.spread ?? 0
  const walked = still?.first.gains ?? []
  const settled = settledFrom(STEPS)
  const instants = Array.from(
    { length: KICKS_SHOWN },
    (_, index) =>
      walked[settled + Math.floor((index * (STEPS - settled)) / KICKS_SHOWN)] ??
      1,
  )
  const curve = (drift ?? []).map((ensemble) => ensemble.trackingRms)
  const best = curve.reduce(
    (least, miss, index) => (miss < (curve[least] ?? miss) ? index : least),
    0,
  )
  const following = drift?.[step]
  const reach = (values: ReadonlyArray<number>, from: number) =>
    `from $${two(from + Math.min(...values))}$ to $${two(from + Math.max(...values))}$`

  const gate =
    scene === 'kick'
      ? KICK_PREDICTION
      : scene === 'walk'
        ? prediction
        : TRACK_PREDICTION
  const options = gate.options ?? []
  const measured =
    scene === 'kick'
      ? `Held at $h = ${two(held)}$ with $\\mu = ${String(mu)}$, the 60 samples shown would send the ball anywhere ${reach(kicks.shown, held)}. The mean of all ${String(STEPS)} kicks is $${signedNumber(kicks.mean, 3)}$, and steepest descent would move the ball by $\\mu(1 - h) = ${signedNumber(descent, 3)}$.${held === 1 ? '' : ` Held at the bottom, $h = 1$, the same samples would send it ${reach(atBottom.shown, 1)}, with a mean of $${signedNumber(atBottom.mean, 3)}$.`}`
      : scene === 'walk'
        ? `With $\\mu = ${String(mu)}$, ${String(RUNS)} walks measure a variance of $${three(spread)}$ around the best gain over their last third.${
            law.exact === null
              ? ' From $\\mu = 2/3$ on the exact law has no finite value: the mean of the gain still heads for the bottom and its spread does not settle, so another 25 walks would measure something else.'
              : ` The exact law gives $${three(law.exact)}$ and the small-step rule $${three(law.smallStep)}$.`
          }${(still?.divergedRuns ?? 0) > 0 ? ` ${String(still?.divergedRuns ?? 0)} of the ${String(RUNS)} walks ran away.` : ''}${
            asked === null
              ? ''
              : ` At $\\mu = ${String(ASKED.whole)}$ the same records measure $${formatNumber(asked.whole, 4)}$, and at $${String(ASKED.half)}$ they measure $${formatNumber(asked.half, 4)}$, a ratio of $${two(asked.whole / asked.half)}$.`
          }`
        : `With $\\mu = ${String(mu)}$ the gain stays $${three(curve[step] ?? 0)}$ away from the best one, as a root mean square over the second half of ${String(RUNS)} walks. The least on the slider is $${three(curve[best] ?? 0)}$, at $\\mu = ${String(STEP_SIZES[best] ?? 0)}$. At the smallest step, $${String(STEP_SIZES[0] ?? 0)}$, it is $${three(curve[0] ?? 0)}$, and at the largest, $${String(STEP_SIZES[STEP_SIZES.length - 1] ?? 0)}$, it is $${three(curve[curve.length - 1] ?? 0)}$.`

  const changeStep = (next: number) => {
    if (scene === 'track') {
      setTried((before) =>
        [step, next].reduce<ReadonlyArray<number>>(
          (kept, index) => (kept.includes(index) ? kept : [...kept, index]),
          before,
        ),
      )
    }
    setStep(next)
  }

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
          <SliderControl
            label="Step size"
            variable="μ"
            value={step}
            min={0}
            max={STEP_SIZES.length - 1}
            step={1}
            meaning={
              scene === 'kick'
                ? 'A kick is this many times the product of the two signals.'
                : 'How far one sample moves the gain. The same records are walked again.'
            }
            onValueChange={changeStep}
            format={(index) => `μ = ${String(STEP_SIZES[index] ?? 0)}`}
          />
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
        scene === 'kick' ? (
          <>
            <ReadoutRow
              label="Gain held, $h$"
              value={two(held)}
              tone="cursor"
            />
            <ReadoutRow label="Step size, $\mu$" value={String(mu)} />
            {comparing ? (
              <>
                <ReadoutRow
                  label="Mean of 3000 kicks, measured"
                  value={signedNumber(kicks.mean, 3)}
                />
                <ReadoutRow
                  label="Step of steepest descent, $\mu(1-h)$"
                  value={signedNumber(descent, 3)}
                  tone="estimate"
                />
              </>
            ) : null}
          </>
        ) : scene === 'walk' ? (
          <>
            <ReadoutRow label="Step size, $\mu$" value={String(mu)} />
            <ReadoutRow
              label="Gain after 3000 samples"
              value={two(walked[walked.length - 1] ?? START)}
              tone="cursor"
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="Variance of the gain, 25 walks"
                  value={three(spread)}
                />
                <ReadoutRow
                  label="Exact law, $\mu/(2-3\mu)$"
                  value={law.exact === null ? 'not finite' : three(law.exact)}
                  tone="estimate"
                />
                <ReadoutRow
                  label="Small-step rule, $\mu/2$"
                  value={three(law.smallStep)}
                  tone="estimate"
                />
              </>
            ) : null}
          </>
        ) : (
          <>
            <ReadoutRow label="Step size, $\mu$" value={String(mu)} />
            <ReadoutRow
              label="Distance from the best gain, RMS of 25 walks"
              value={three(curve[step] ?? 0)}
              tone="cursor"
            />
            {comparing ? (
              <ReadoutRow
                label="Least distance on the slider"
                value={`${three(curve[best] ?? 0)} at μ = ${String(STEP_SIZES[best] ?? 0)}`}
                tone="estimate"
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
      {/* In a short window the plots keep the size the compact layouts are drawn for. */}
      <div
        className={cn(
          'grid gap-2 [--plot-max-h:max(55svh,16rem)] sm:gap-3',
          compact ? 'sm:grid-cols-2' : 'sm:grid-cols-[3fr_4fr]',
        )}
      >
        {scene === 'track' ? (
          <MissPlot
            layout={compact ? PARABOLA_NARROW : PARABOLA_WIDE}
            curve={curve}
            tried={tried}
            current={step}
            best={best}
            comparing={comparing}
          />
        ) : (
          <ParabolaPlot
            layout={compact ? PARABOLA_NARROW : PARABOLA_WIDE}
            scene={scene}
            gain={
              scene === 'kick' ? held : (walked[walked.length - 1] ?? START)
            }
            dots={
              scene === 'kick' ? kicks.shown.map((one) => held + one) : instants
            }
            mean={kicks.mean}
            descent={descent}
            spread={spread}
            exact={law.exact}
            comparing={comparing}
            onHeld={setHeld}
          />
        )}
        {scene === 'kick' ? (
          <SignalsPlot
            layout={compact ? WALK_NARROW : WALK_WIDE}
            reference={record.hammer.slice(0, KICKS_SHOWN)}
            output={Array.from({ length: KICKS_SHOWN }, (_, n) =>
              outputAt(record, 'still', n, held),
            )}
            comparing={comparing}
          />
        ) : (
          <WalkPlot
            layout={compact ? WALK_NARROW : WALK_WIDE}
            scene={scene}
            gains={scene === 'walk' ? walked : (following?.first.gains ?? [])}
            divergedAt={
              (scene === 'walk' ? still?.first : following?.first)
                ?.divergedAt ?? null
            }
            exact={law.exact}
            spread={spread}
            best={
              scene === 'track' && drift !== null
                ? {
                    gains: drift[best]?.first.gains ?? [],
                    mu: STEP_SIZES[best] ?? 0,
                    same: best === step,
                  }
                : null
            }
            comparing={comparing}
          />
        )}
      </div>
    </FigureShell>
  )
}

export { LmsFigure }
