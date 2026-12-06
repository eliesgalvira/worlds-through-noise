import { useId, useMemo, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  GAIN_MAX,
  GAIN_NARROW,
  GAIN_WIDE,
  KNOB_RADIUS,
  KNOB_RIM,
  bandNames,
  gainAt,
  gainX,
  knobLine,
  powerY,
} from '@/components/figures/cancel-knob-layout.ts'
import type { GainLayout } from '@/components/figures/cancel-knob-layout.ts'
import { uprightPath } from '@/components/figures/curve-names.ts'
import {
  CONTEXT_OPACITY,
  clamp,
  formatNumber,
  linePath,
} from '@/components/figures/figure-utils.ts'
import {
  around,
  clearSpot,
  dotBox,
  firm,
  padded,
  pathBoxes,
  segmentBoxes,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box } from '@/components/figures/label-layout.ts'
import {
  CompareButton,
  PredictionQuestion,
  PredictionResult,
} from '@/components/figures/scene.tsx'
import {
  AxisTicks,
  AxisTicksY,
  FigureShell,
  Plot,
  ReadoutRow,
} from '@/components/figures/shared.tsx'
import {
  sceneTabId,
  useGlide,
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import { Button } from '@/components/ui/button.tsx'
import {
  cancellerGains,
  cancellerOutput,
  leastPowerGain,
  makeCancellerScene,
} from '@/domain/math/canceller.ts'
import type {
  CancellerOutput,
  CancellerScene,
} from '@/domain/math/canceller.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'clean' | 'leaky' | 'move'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'clean', label: 'Clean mic' },
  { id: 'leaky', label: 'Leaky mic' },
  { id: 'move', label: 'Any leak' },
]

/** Samples of the one recording every gain and every leak is tried on. */
const SAMPLES = 300
const SEED = 9
const GAIN_STEP = 0.01
/** Peak of what microphone 1 hears: the first strip is sized to hold it. */
const MIX_PEAK = 3.8
/** Gains closer than this leave one dot on the trail. */
const TRAIL_GRID = 0.02

const TITLE = 'How much of microphone 2 should you subtract?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  clean: {
    predict:
      'Microphone 2 hears only the jackhammer, and the output subtracts $h$ times microphone 2 from microphone 1. Turn the gain knob to find where the output power on the right reaches its minimum.',
    compare:
      'The stacked red band shows remaining jackhammer power $B^2$ and the grey band shows remaining music power $A^2$, summing to the output power curve. With a clean reference, the red band closes completely at $h = 1$ while leaving the music untouched.',
  },
  leaky: {
    predict:
      'Microphone 2 now picks up the music at half strength ($\\alpha = 1/2$), so subtracting microphone 2 removes some music as well. Turn the knob again to locate the lowest output power.',
    compare:
      'Both gains are marked on the same recording: the red jackhammer band still closes at $h = 1$, yet total power continues falling until the grey music band stops shrinking faster than the red band grows. Jump between the two gains and watch the jackhammer strip on the left.',
  },
  move: {
    predict:
      'The knob now tracks the minimum-power gain automatically. Slide the music leak $\\alpha$ and watch how the remaining music and jackhammer components respond.',
    compare:
      'The knob now tracks the minimum-power gain automatically. Slide the music leak $\\alpha$ and watch how the remaining music and jackhammer components respond.',
  },
}

const CLEAN_PREDICTION: PredictionRecord = {
  question: 'Which gain makes the output quietest?',
  options: [
    { label: '$h = 1$, all of microphone 2', correct: true },
    { label: 'Less than 1', correct: false },
    { label: 'More than 1', correct: false },
  ],
  answer:
    'With a clean reference, subtracting microphone 2 with gain $h = 1$ cancels the jackhammer completely while leaving the music at power 1, whereas any other gain adds leftover jackhammer power on top.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  clean: { scene: 'leaky', label: 'Next: let microphone 2 leak' },
  leaky: { scene: 'move', label: 'Next: try any leak' },
  move: null,
}

const minus = (text: string) => text.replace('-', '−')

function formatSnr(music: number, hammer: number): string {
  if (Math.abs(music) < 1e-6 && Math.abs(hammer) < 1e-6) {
    return 'silence'
  }
  if (Math.abs(hammer) < 1e-6) {
    return '∞, no jackhammer'
  }
  return `${formatNumber(10 * Math.log10((music * music) / (hammer * hammer)), 1)} dB`
}

type WaveLayout = {
  readonly width: number
  readonly height: number
  readonly left: number
  readonly right: number
  /** viewBox units per unit of amplitude, the same in the three strips. */
  readonly amp: number
  /** Baseline of each strip's name and the centre line of the strip. */
  readonly rows: readonly [Row, Row, Row]
  readonly axisY: number
}
type Row = { readonly label: number; readonly centre: number }

const WAVES_WIDE: WaveLayout = {
  width: 400,
  height: 330,
  left: 30,
  right: 392,
  amp: 13.7,
  rows: [
    { label: 16, centre: 74 },
    { label: 142, centre: 180 },
    { label: 227, centre: 265 },
  ],
  axisY: 300,
}

const WAVES_NARROW: WaveLayout = {
  width: 340,
  height: 270,
  left: 28,
  right: 334,
  amp: 10.4,
  rows: [
    { label: 14, centre: 59 },
    { label: 112, centre: 141 },
    { label: 179, centre: 208 },
  ],
  axisY: 236,
}

type WavePlotProps = {
  readonly layout: WaveLayout
  readonly scene: CancellerScene
  readonly output: CancellerOutput
}

/**
 * The recording, in three strips at one amplitude scale: the output over
 * what microphone 1 hears, and what the output keeps of each source over
 * that source at full size.
 */
function WavePlot({ layout, scene, output }: WavePlotProps) {
  const { left, right, amp, rows, axisY } = layout
  const xOf = (n: number) => left + (n / (SAMPLES - 1)) * (right - left)
  const trace = (values: ReadonlyArray<number>, centre: number) =>
    linePath(values.map((value, n) => [xOf(n), centre - value * amp]))
  const mix = scene.music.map((s, n) => s + (scene.hammer[n] ?? 0))
  const [outRow, musicRow, hammerRow] = rows

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The recording. The output keeps the music at gain ${formatNumber(output.music, 3)} and the jackhammer at gain ${formatNumber(output.hammer, 3)}.`}
    >
      {rows.map((row) => (
        <line
          key={row.centre}
          x1={left}
          y1={row.centre}
          x2={right}
          y2={row.centre}
          className="stroke-border"
          strokeWidth={1}
        />
      ))}
      <line
        x1={left}
        y1={outRow.centre - MIX_PEAK * amp}
        x2={left}
        y2={axisY}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={[
          { y: outRow.centre - 2 * amp, label: '2' },
          { y: outRow.centre, label: '0' },
          { y: outRow.centre + 2 * amp, label: '−2' },
        ]}
      />
      <AxisTicksY x={left} ticks={[{ y: musicRow.centre, label: '0' }]} />
      <AxisTicksY x={left} ticks={[{ y: hammerRow.centre, label: '0' }]} />

      {/* The output, over what microphone 1 hears. */}
      <path
        d={trace(mix, outRow.centre)}
        fill="none"
        className="stroke-h0"
        strokeWidth={1.1}
        opacity={CONTEXT_OPACITY + 0.1}
      />
      <path
        d={trace(output.z, outRow.centre)}
        fill="none"
        className="stroke-h1"
        strokeWidth={1.4}
      />
      <text
        x={left + 4}
        y={outRow.label}
        className="fill-h1-ink font-mono plot-text-sm"
      >
        output z(n)
      </text>
      <text
        x={right}
        y={outRow.label}
        textAnchor="end"
        className="fill-h0 font-mono plot-text-xs"
      >
        faint: microphone 1
      </text>

      {/* What the output keeps of the music, over the music at full size. */}
      <path
        d={trace(scene.music, musicRow.centre)}
        fill="none"
        className="stroke-truth"
        strokeWidth={1.1}
        opacity={CONTEXT_OPACITY}
      />
      <path
        d={trace(
          scene.music.map((value) => output.music * value),
          musicRow.centre,
        )}
        fill="none"
        className="stroke-truth"
        strokeWidth={1.3}
      />
      <text
        x={left + 4}
        y={musicRow.label}
        className="fill-truth font-mono plot-text-sm"
      >
        music kept, A = {minus(formatNumber(output.music, 3))}
      </text>

      {/* And of the jackhammer, sign included. */}
      <path
        d={trace(scene.hammer, hammerRow.centre)}
        fill="none"
        className="stroke-false-alarm"
        strokeWidth={1.1}
        opacity={CONTEXT_OPACITY}
      />
      <path
        d={trace(
          scene.hammer.map((value) => output.hammer * value),
          hammerRow.centre,
        )}
        fill="none"
        className="stroke-false-alarm"
        strokeWidth={1.3}
      />
      <text
        x={left + 4}
        y={hammerRow.label}
        className="fill-false-alarm font-mono plot-text-sm"
      >
        jackhammer left, B = {minus(formatNumber(output.hammer, 3))}
      </text>

      <line
        x1={left}
        y1={axisY}
        x2={right}
        y2={axisY}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={axisY}
        ticks={[0, 100, 200].map((n) => ({ x: xOf(n), label: String(n) }))}
      />
      <text
        x={right}
        y={axisY + 14}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        sample n
      </text>
    </Plot>
  )
}

type GainPlotProps = {
  readonly layout: GainLayout
  readonly gain: number
  readonly leak: number
  /** Output power measured on the recording at the knob's gain. */
  readonly power: number
  /** Measured powers at the gains the knob has visited. */
  readonly trail: ReadonlyArray<{
    readonly gain: number
    readonly power: number
  }>
  readonly comparing: boolean
  /** The knob follows the least-power rule: nothing to drag. */
  readonly locked: boolean
  readonly onGain: (gain: number) => void
}

/**
 * Output power against the gain. Before comparing it holds only what the
 * learner measured. Comparing stacks the two contributions under the curve
 * and marks the gain with no jackhammer and the gain of least power.
 */
function GainPlot({
  layout,
  gain,
  leak,
  power,
  trail,
  comparing,
  locked,
  onGain,
}: GainPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const { left, right, top, bottom, rowA, rowB } = layout
  const xOf = (h: number) => gainX(layout, h)
  const yOf = (p: number) => powerY(layout, p)
  const grid = Array.from({ length: 101 }, (_, i) => (i / 100) * GAIN_MAX)
  const hammerOf = (h: number) => cancellerGains(h, leak).hammer ** 2
  const totalOf = (h: number) => cancellerGains(h, leak).power
  const best = leastPowerGain(leak)
  const apart = xOf(best) - xOf(1) > 2

  const cursor = { x: xOf(gain), y: yOf(power) }
  // Each band is named inside itself, where the knob cannot reach, and the
  // line that drops from the knob leaves out the name it would cross.
  const bands = bandNames(layout, unit)
  const whole: ReadonlyArray<readonly [number, number]> = [[cursor.y, bottom]]
  const drop = comparing
    ? knobLine(layout, unit, cursor, [bands.hammer, bands.music])
    : whole
  // The knob is named only where its name touches nothing: no guide, no
  // curve, no name of a band and no dot of its own trail. Once a comparison
  // is drawn around it the name may find no such place, and its mark still
  // says what it is.
  const frame: Box = {
    left: left + 2,
    top,
    right: right - 2,
    bottom: bottom - 2,
  }
  const taken: Array<Box> = [
    dotBox(cursor.x, cursor.y, 9 * unit),
    ...segmentBoxes(cursor.x, cursor.y, cursor.x, bottom, 4 * unit),
    ...(comparing
      ? [
          ...segmentBoxes(xOf(1), top, xOf(1), bottom, 4 * unit),
          ...segmentBoxes(xOf(best), top, xOf(best), bottom, 4 * unit),
          ...pathBoxes(
            grid.map((h) => [xOf(h), yOf(totalOf(h))]),
            4 * unit,
          ),
          ...pathBoxes(
            grid.map((h) => [xOf(h), yOf(hammerOf(h))]),
            4 * unit,
          ),
          padded(bands.hammer.box, 3 * unit),
          padded(bands.music.box, 3 * unit),
        ]
      : trail.map((point) =>
          dotBox(xOf(point.gain), yOf(point.power), 3 * unit),
        )),
  ].map(firm)
  const knobLabel = clearSpot(
    [1, 2.2, 3.4].flatMap((reach) =>
      around(cursor.x, cursor.y, reach * 13 * unit, text),
    ),
    'your knob'.length,
    taken,
    frame,
    text,
  )

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Output power against the gain. At gain ${formatNumber(gain, 2)} the measured output power is ${formatNumber(power, 2)}.`}
      {...(locked
        ? {}
        : {
            dragArea: {
              x: left,
              y: top,
              width: right - left,
              height: bottom - top,
            },
            onDragPoint: (x: number) => {
              onGain(gainAt(layout, x))
            },
            handle: {
              x: cursor.x,
              y: cursor.y,
              label: 'Cancellation gain h. Arrow keys turn the knob.',
              valueText: `gain ${formatNumber(gain, 2)}, output power ${formatNumber(power, 2)}`,
              value: gain,
              min: 0,
              max: GAIN_MAX,
              onNudge: (dx: number, dy: number) => {
                onGain(gain + (dx + dy) * GAIN_STEP)
              },
            },
          })}
      onUnit={setUnit}
    >
      <text
        x={4}
        y={rowA}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        output power
      </text>
      {comparing ? (
        <g data-layer="comparison">
          {/* Two bands under the curve: jackhammer left, then music left. */}
          <path
            d={`${linePath(grid.map((h) => [xOf(h), yOf(hammerOf(h))]))} L ${xOf(GAIN_MAX).toFixed(1)} ${bottom} L ${left} ${bottom} Z`}
            className="fill-false-alarm"
            opacity={0.22}
          />
          <path
            d={`${linePath(grid.map((h) => [xOf(h), yOf(totalOf(h))]))} ${linePath(
              [...grid].reverse().map((h) => [xOf(h), yOf(hammerOf(h))]),
            ).replace('M', 'L')} Z`}
            className="fill-truth"
            opacity={0.1}
          />
          <path
            d={linePath(grid.map((h) => [xOf(h), yOf(hammerOf(h))]))}
            fill="none"
            className="stroke-false-alarm"
            strokeWidth={1.2}
          />
          <path
            d={linePath(grid.map((h) => [xOf(h), yOf(totalOf(h))]))}
            fill="none"
            className="stroke-h1"
            strokeWidth={2}
          />
          <text
            x={bands.hammer.spot.x}
            y={bands.hammer.spot.y}
            className="fill-false-alarm font-mono plot-text-xs"
          >
            {bands.hammer.text}
          </text>
          <text
            x={bands.music.spot.x}
            y={bands.music.spot.y}
            className="fill-truth font-mono plot-text-xs"
          >
            {bands.music.text}
          </text>
          <line
            x1={xOf(1)}
            y1={rowA + 4 * unit}
            x2={xOf(1)}
            y2={bottom}
            className="stroke-false-alarm"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
          <text
            x={xOf(1) + 5 * unit}
            y={rowA}
            className="fill-false-alarm font-mono plot-text-sm"
          >
            no jackhammer
          </text>
          <line
            x1={xOf(best)}
            y1={rowB + 4 * unit}
            x2={xOf(best)}
            y2={bottom}
            className="stroke-detection"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
          <text
            x={xOf(best) + 5 * unit}
            y={rowB}
            className="fill-detection font-mono plot-text-sm"
          >
            least power
          </text>
          {apart ? (
            <circle
              cx={xOf(1)}
              cy={yOf(totalOf(1))}
              r={3.6}
              className="fill-card stroke-false-alarm [r:calc(3.6px*var(--plot-px,1))]"
              strokeWidth={1.6}
            />
          ) : null}
          <circle
            cx={xOf(best)}
            cy={yOf(totalOf(best))}
            r={3.8}
            className="fill-detection [r:calc(3.8px*var(--plot-px,1))]"
          />
        </g>
      ) : (
        trail.map((point) => (
          <circle
            key={point.gain}
            cx={xOf(point.gain)}
            cy={yOf(point.power)}
            r={1.5}
            className="fill-h1 [r:calc(1.5px*var(--plot-px,1))]"
          />
        ))
      )}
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
        gap={layout.numbers}
        ticks={[0, 1, 2].map((p) => ({ y: yOf(p), label: String(p) }))}
      />
      {/* The numbers sit a little lower than usual: the knob can rest on
          the axis itself, at zero power. */}
      <g className="fill-muted-foreground stroke-muted-foreground">
        {[0, 0.5, 1, 1.5, 2].map((h) => (
          <g key={h}>
            <line
              x1={xOf(h)}
              y1={bottom}
              x2={xOf(h)}
              y2={bottom + 4}
              strokeWidth={1}
            />
            <text
              x={xOf(h)}
              y={bottom + 20}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {String(h)}
            </text>
          </g>
        ))}
      </g>
      <text
        x={right}
        y={bottom + 38}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        gain h, the share of mic 2 subtracted
      </text>
      <path
        d={uprightPath(cursor.x, drop)}
        fill="none"
        className="stroke-cursor"
        strokeWidth={1}
        opacity={0.5}
      />
      <circle
        data-mark="knob"
        cx={cursor.x}
        cy={cursor.y}
        r={KNOB_RADIUS}
        className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
        strokeWidth={KNOB_RIM}
      />
      {locked || knobLabel === null ? null : (
        <text
          x={knobLabel.x}
          y={knobLabel.y}
          textAnchor={knobLabel.anchor}
          className="fill-cursor font-mono plot-text-sm"
        >
          your knob
        </text>
      )}
    </Plot>
  )
}

type CancelKnobFigureProps = {
  /** The module's prediction, staged in the step where the reference leaks. */
  readonly prediction: PredictionRecord
}

function CancelKnobFigure({ prediction }: CancelKnobFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('clean')
  const [knob, setKnob] = useState(0)
  const [freeLeak, setFreeLeak] = useState(0.5)
  const [visited, setVisited] = useState<ReadonlyArray<number>>([0])
  const { glide, stop } = useGlide()

  const recording = useMemo(() => makeCancellerScene(SEED, SAMPLES), [])

  // Each step sets one condition: the leak, then who turns the knob.
  const leak = scene === 'clean' ? 0 : scene === 'leaky' ? 0.5 : freeLeak
  const best = leastPowerGain(leak)
  const locked = scene === 'move'
  const gain = locked ? best : knob
  // Everything shown is measured on the same recording.
  const output = cancellerOutput(recording, gain, leak)
  const atOne = cancellerOutput(recording, 1, leak)
  const atBest = cancellerOutput(recording, best, leak)
  const comparing = locked || stage === 'compare'
  const trail = visited.map((h) => ({
    gain: h,
    power: cancellerOutput(recording, h, leak).power,
  }))

  const gate = scene === 'clean' ? CLEAN_PREDICTION : prediction
  const options = gate.options ?? []
  const yours = `Your knob at $${formatNumber(gain, 2)}$ gives $${formatNumber(output.power, 2)}$.`
  const measured =
    scene === 'clean'
      ? `The quietest gain is $${formatNumber(best, 2)}$, where the output power is $${formatNumber(atBest.power, 2)}$ and no jackhammer is left. ${yours}`
      : `At $h = 1$ the jackhammer is gone and the output power is $${formatNumber(atOne.power, 2)}$. The quietest gain is $${formatNumber(best, 2)}$, with power $${formatNumber(atBest.power, 2)}$, and $${formatNumber(atBest.hammer ** 2, 2)}$ of that power is jackhammer again. ${yours}`

  const turnTo = (next: number) => {
    stop()
    // On the grid of the slider, so twenty presses land on 1.20 exactly.
    const value =
      Math.round(clamp(next, 0, GAIN_MAX) / GAIN_STEP) / (1 / GAIN_STEP)
    setKnob(value)
    const mark = Math.round(value / TRAIL_GRID) * TRAIL_GRID
    setVisited((current) =>
      current.some((h) => Math.abs(h - mark) < TRAIL_GRID / 2)
        ? current
        : [...current, mark],
    )
  }
  const jumpTo = (target: number) => {
    glide([knob], [target], (point) => {
      setKnob(point[0] ?? target)
    })
  }
  const goTo = (next: Scene) => {
    stop()
    setVisited([Math.round(knob / TRAIL_GRID) * TRAIL_GRID])
    setScene(next)
  }
  const next = NEXT[scene]

  return (
    <FigureShell
      title={TITLE}
      instruction={PROMPTS[scene][stage]}
      scenes={{ id: figureId, steps: SCENES, current: scene, onChange: goTo }}
      controls={
        <>
          <SliderControl
            label="Cancellation gain"
            variable="h"
            value={gain}
            min={0}
            max={GAIN_MAX}
            step={GAIN_STEP}
            disabled={locked}
            meaning={
              locked
                ? 'In this step the least-power rule sets the knob.'
                : 'How much of microphone 2 you subtract. Or drag the point.'
            }
            onValueChange={turnTo}
            format={(value) => value.toFixed(2)}
          />
          {locked ? (
            <SliderControl
              label="Music leak into mic 2"
              variable="α"
              value={freeLeak}
              min={0}
              max={1}
              step={0.01}
              meaning="0: it hears only the jackhammer. 1: both microphones hear the same."
              onValueChange={setFreeLeak}
              format={(value) => value.toFixed(2)}
            />
          ) : (
            <div className="flex w-full flex-wrap items-center gap-2 sm:justify-end lg:col-span-2">
              {stage === 'compare' ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      jumpTo(1)
                    }}
                  >
                    Go to gain 1
                  </Button>
                  {scene === 'leaky' ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        jumpTo(best)
                      }}
                    >
                      Go to least power
                    </Button>
                  ) : null}
                </>
              ) : null}
              <CompareButton
                stage={stage}
                onCompare={compare}
                onRetry={retry}
              />
            </div>
          )}
          {locked ? null : (
            <PredictionResult
              stage={stage}
              options={options}
              choice={choice}
              measured={measured}
              answer={gate.answer}
            />
          )}
          {stage === 'compare' && next !== null ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="col-span-full"
              onClick={() => {
                goTo(next.scene)
                document
                  .getElementById(sceneTabId(figureId, next.scene))
                  ?.focus()
              }}
            >
              {next.label}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          ) : null}
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Output power, measured"
            value={formatNumber(output.power, 3)}
            tone="h1"
          />
          <ReadoutRow
            label="Music kept, $A$"
            value={minus(formatNumber(output.music, 3))}
          />
          <ReadoutRow
            label="Jackhammer left, $B$"
            value={minus(formatNumber(output.hammer, 3))}
            tone="bad"
          />
          <ReadoutRow
            label="Output SNR, measured"
            value={formatSnr(output.music, output.hammer)}
          />
        </>
      }
    >
      {locked ? null : (
        <PredictionQuestion
          question={gate.question}
          options={options}
          choice={choice}
          settled={stage === 'compare'}
          onChoose={choose}
        />
      )}
      {/* In a short window the plots keep the size the compact layouts are drawn for. */}
      <div className="grid gap-2 [--plot-max-h:max(55svh,16rem)] sm:grid-cols-2 sm:gap-3 md:grid-cols-[400fr_300fr]">
        <WavePlot
          layout={compact ? WAVES_NARROW : WAVES_WIDE}
          scene={recording}
          output={output}
        />
        <GainPlot
          layout={compact ? GAIN_NARROW : GAIN_WIDE}
          gain={gain}
          leak={leak}
          power={output.power}
          trail={trail}
          comparing={comparing}
          locked={locked}
          onGain={turnTo}
        />
      </div>
    </FigureShell>
  )
}

export { CancelKnobFigure }
