import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  clamp,
  formatNumber,
  linePath,
  minusSign,
} from '@/components/figures/figure-utils.ts'
import {
  NOTCH_RANGE,
  NOTCH_STEP,
  PLANE_NARROW,
  PLANE_WIDE,
  SHOWN,
  TIME_NARROW,
  TIME_WIDE,
  amplitudeY,
  lowerX,
  notchAt,
  planePoint,
  powerY,
  sampleX,
} from '@/components/figures/predictor-layout.ts'
import type {
  PlaneLayout,
  TimeLayout,
} from '@/components/figures/predictor-layout.ts'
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
} from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import {
  filterError,
  filterZeros,
  lineGaps,
  measuredErrorPower,
  spectralLines,
  toneFactor,
  tonePredictor,
} from '@/domain/math/annihilator.ts'
import type { Complex } from '@/domain/math/annihilator.ts'
import { linspace } from '@/domain/math/distributions.ts'
import { gaussianVector, makeRng } from '@/domain/math/kernel.ts'
import { realTones } from '@/domain/math/wiener.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'one' | 'two' | 'noise'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'one', label: 'One tone' },
  { id: 'two', label: 'Two tones' },
  { id: 'noise', label: 'Add noise' },
]

/** The tones, never told to the filter, their phases and their power. */
const FREQUENCIES = [0.12, 0.31]
const PHASES = [0.7, 2.1]
const TONE_POWER = 1
/** Samples of the record, the first one drawn, and the noise draws. */
const SAMPLES = 2400
const FIRST_SHOWN = 40
const SEED = 4
const TAPS_MAX = 8
const SNR_RANGE = { min: 0, max: 40, step: 1 }
/** Powers at the top of the lower region, in the first step and after it. */
const NOTCH_POWER_FULL = 12
const BARS_FULL = 3.5
/** Zeros closer than this in frequency leave one dot on the trail. */
const TRAIL_GRID = 0.01

const TITLE = 'How many past samples pin down a tone?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  one: {
    predict:
      'A pure tone of unknown frequency. The predictor guesses each sample from the two before it, $\\hat{x}(n) = h_1\\,x(n-1) + h_2\\,x(n-2)$, and what it misses is the error $e(n)$. Seen from input to error, the filter is a polynomial with two zeros, drawn as crosses on the right. Slide them around the circle and watch the error.',
    compare:
      'The black marks are where the tone lives: a real tone of frequency $f_0$ is two points of the unit circle, at angles $\\pm 2\\pi f_0$. With the two zeros on those two points the error is exactly zero. The curve on the left is the error power for every place the zeros could stand.',
  },
  two: {
    predict:
      'A second tone is added, at another frequency. From here the predictor is designed for you, as the Wiener filter of $Q$ taps, from the autocorrelation alone. The crosses are the $Q$ zeros it chose. Change $Q$ and watch the error.',
    compare:
      'Two tones are four points of the circle. The error vanishes when every one of them has a zero on it, and each tap brings one zero. The bars are the error power that each length leaves on this record.',
  },
  noise: {
    predict:
      'One thing changes: white noise is added to the two tones, the same record with noise on top. The predictor is still the Wiener filter of $Q$ taps, now designed for tones in noise. Set the noise and the number of taps.',
    compare:
      'The dashed line is the power of the noise. The bars are the measured error of each length, with the error its design promises marked on top. The zeros have left the circle: a zero exactly on a tone would let too much noise through.',
  },
}

const ONE_PREDICTION: PredictionRecord = {
  question:
    'Two fixed taps on the last two samples. Can they predict this tone exactly, whatever its amplitude and its phase?',
  options: [
    { label: 'No: they would need amplitude and phase', correct: false },
    { label: 'Yes, with both zeros on the tone', correct: true },
    { label: 'Only with many more taps', correct: false },
  ],
  answer:
    'A cosine of frequency $f_0$ obeys $x(n) = \\allowbreak {2\\cos(2\\pi f_0)\\,x(n-1)} - x(n-2)$ at every sample, whatever its amplitude and phase. So the taps $h_1 = 2\\cos 2\\pi f_0$ and $h_2 = -1$ predict it without error. The error filter $1 - h_1z^{-1} - h_2z^{-2}$ then has its two zeros on the unit circle at $e^{\\pm j2\\pi f_0}$. Nobody has to tell the Wiener predictor that frequency: the autocorrelation of the signal holds it.',
}

const NOISE_PREDICTION: PredictionRecord = {
  question:
    'White noise is added to the two tones. With enough taps, can the prediction error still vanish?',
  options: [
    { label: 'Yes: more taps, more zeros', correct: false },
    { label: 'No: it stays above the noise power', correct: true },
    { label: 'It falls to half the noise power', correct: false },
  ],
  answer:
    'White noise has no memory: no past sample says anything about the next one, so its power $\\sigma_w^2$ passes straight into the error. The predictor can only remove what repeats. More taps still help, because the filter can spread its weights and carry in less of the noise of the past samples, so the error falls toward $\\sigma_w^2$ from above and never reaches it.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  one: { scene: 'two', label: 'Next: add a second tone' },
  two: { scene: 'noise', label: 'Next: add noise' },
  noise: null,
}

const three = (value: number) => formatNumber(value, 3)
const two = (value: number) => formatNumber(value, 2)
/** A power as it is printed: a plain zero for one that vanished. */
const power = (value: number) => (value < 5e-7 ? '0.00' : two(value))

type Bar = {
  readonly taps: number
  readonly measured: number
  /** What the design of that length promises. */
  readonly promised: number
}

type TimePlotProps = {
  readonly layout: TimeLayout
  readonly scene: Scene
  readonly signal: ReadonlyArray<number>
  readonly error: ReadonlyArray<number>
  /** First step: error power against the frequency of the zeros. */
  readonly notch: number
  readonly notchPower: (frequency: number) => number
  readonly trail: ReadonlyArray<number>
  /** Later steps: the error power of each length, and the lengths tried. */
  readonly bars: ReadonlyArray<Bar>
  readonly taps: number
  readonly tried: ReadonlyArray<number>
  readonly noisePower: number
  readonly comparing: boolean
  readonly onNotch: (frequency: number) => void
}

/** The record, what the predictor misses of it, and the error power. */
function TimePlot({
  layout,
  scene,
  signal,
  error,
  notch,
  notchPower,
  trail,
  bars,
  taps,
  tried,
  noisePower,
  comparing,
  onNotch,
}: TimePlotProps) {
  const [unit, setUnit] = useState(1)
  const { left, right, lowerTop, lowerBottom } = layout
  const shown = Array.from({ length: SHOWN }, (_, i) => FIRST_SHOWN + i)
  const trace = (values: ReadonlyArray<number>, row: number) =>
    linePath(
      shown.map((n, i) => [
        sampleX(layout, i),
        amplitudeY(layout, row, values[n] ?? 0),
      ]),
    )
  const prediction = signal.map((value, n) => value - (error[n] ?? 0))
  const hunting = scene === 'one'
  const full = hunting ? NOTCH_POWER_FULL : BARS_FULL
  const py = (value: number) => powerY(layout, value, full)
  const nx = (frequency: number) => lowerX(layout, frequency, 0, 0.5)
  const bx = (count: number) => lowerX(layout, count, 0.4, TAPS_MAX + 0.6)
  const barWidth = 16 * unit
  const here = notchPower(notch)

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The signal and its one-step prediction over ${String(SHOWN)} samples, and under them the error the prediction leaves.`}
      {...(hunting
        ? {
            dragArea: {
              x: left,
              y: lowerTop - 8,
              width: right - left,
              height: lowerBottom - lowerTop + 16,
            },
            onDragPoint: (px: number) => {
              onNotch(
                clamp(
                  Math.round(
                    (((px - left) / (right - left)) * 0.5) / NOTCH_STEP,
                  ) * NOTCH_STEP,
                  NOTCH_RANGE.min,
                  NOTCH_RANGE.max,
                ),
              )
            },
          }
        : {})}
      onUnit={setUnit}
    >
      {[layout.rowSignal, layout.rowError].map((row) => (
        <line
          key={row}
          x1={left}
          y1={row}
          x2={right}
          y2={row}
          className="stroke-border"
          strokeWidth={1}
        />
      ))}
      <path
        d={trace(signal, layout.rowSignal)}
        fill="none"
        className="stroke-truth"
        strokeWidth={1.4}
      />
      <path
        d={trace(prediction, layout.rowSignal)}
        fill="none"
        className="stroke-estimate"
        strokeWidth={1.4}
        strokeDasharray="4 2"
      />
      <path
        d={trace(error, layout.rowError)}
        fill="none"
        className="stroke-h1"
        strokeWidth={1.6}
      />
      <text
        x={left + 4 * unit}
        y={layout.rowSignal - layout.half - 6 * unit}
        className="fill-truth font-mono plot-text-xs"
      >
        signal x(n), prediction dashed
      </text>
      {/* Between the two rows, over the edge an error held at it reaches. */}
      <text
        x={left + 4 * unit}
        y={layout.rowError - layout.half - 3 * unit}
        className="fill-h1-ink font-mono plot-text-xs"
      >
        error e(n), what it misses
      </text>

      <text
        x={left + 4 * unit}
        y={layout.lowerName}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {hunting
          ? 'error power at each zero frequency'
          : 'error power left by each length Q'}
      </text>
      <line
        x1={left}
        y1={lowerTop}
        x2={left}
        y2={lowerBottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={lowerBottom}
        x2={right}
        y2={lowerBottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={(hunting ? [0, 6, 12] : [0, 1, 2, 3]).map((value) => ({
          y: py(value),
          label: String(value),
        }))}
      />
      {hunting ? (
        <>
          {/* The numbers sit a little lower than usual: where the error
              vanishes the point of the zeros rests on the axis. */}
          <AxisTicks
            y={lowerBottom}
            labelY={12 + 9 * unit}
            ticks={[0.1, 0.2, 0.3, 0.4].map((f) => ({
              x: nx(f),
              label: String(f),
            }))}
          />
          {comparing ? (
            <g data-layer="comparison">
              <path
                d={linePath(
                  linspace(NOTCH_RANGE.min, NOTCH_RANGE.max, 121)
                    .filter((f) => notchPower(f) <= full)
                    .map((f) => [nx(f), py(notchPower(f))]),
                )}
                fill="none"
                className="stroke-h1"
                strokeWidth={1.8}
              />
              <circle
                cx={nx(FREQUENCIES[0] ?? 0)}
                cy={py(0)}
                r={4}
                className="fill-detection [r:calc(4px*var(--plot-px,1))]"
              />
              {/* Over the dot and clear of the curve, which climbs beside it. */}
              <text
                x={nx(FREQUENCIES[0] ?? 0)}
                y={py(0) - 20 * unit}
                textAnchor="middle"
                className="plot-halo fill-detection font-mono plot-text-sm"
              >
                no error here
              </text>
            </g>
          ) : (
            trail.map((f) => (
              <circle
                key={f}
                cx={nx(f)}
                cy={py(notchPower(f))}
                r={1.6}
                className="fill-cursor [r:calc(1.6px*var(--plot-px,1))]"
                opacity={notchPower(f) > full ? 0 : 0.7}
              />
            ))
          )}
          <circle
            data-mark="notch-power"
            cx={nx(notch)}
            cy={py(here)}
            r={5}
            className="fill-cursor stroke-card [r:calc(5px*var(--plot-px,1))]"
            strokeWidth={1.4}
          />
        </>
      ) : (
        <>
          {bars.map((bar) => {
            const current = bar.taps === taps
            const seen = comparing || current || tried.includes(bar.taps)
            return (
              <g
                key={bar.taps}
                {...(seen && !current && !tried.includes(bar.taps)
                  ? { 'data-layer': 'comparison' }
                  : {})}
              >
                {seen ? (
                  <>
                    <rect
                      x={bx(bar.taps) - barWidth / 2}
                      y={py(bar.measured)}
                      width={barWidth}
                      height={lowerBottom - py(bar.measured)}
                      className={current ? 'fill-cursor' : 'fill-h1'}
                      opacity={current ? 1 : 0.55}
                    />
                    <text
                      x={bx(bar.taps)}
                      y={py(bar.measured) - 5 * unit}
                      textAnchor="middle"
                      className={
                        current
                          ? 'fill-cursor font-mono plot-text-xs'
                          : 'fill-h1-ink font-mono plot-text-xs'
                      }
                    >
                      {bar.measured > full
                        ? `${power(bar.measured)}↑`
                        : power(bar.measured)}
                    </text>
                  </>
                ) : null}
                <text
                  x={bx(bar.taps)}
                  y={lowerBottom + 13 * unit}
                  textAnchor="middle"
                  className="fill-muted-foreground font-mono plot-text-xs"
                >
                  {String(bar.taps)}
                </text>
              </g>
            )
          })}
          {comparing && scene === 'noise' ? (
            <g data-layer="comparison">
              <line
                x1={left}
                y1={py(noisePower)}
                x2={right}
                y2={py(noisePower)}
                className="stroke-truth"
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
              {bars.map((bar) => (
                <line
                  key={bar.taps}
                  x1={bx(bar.taps) - barWidth * 0.7}
                  y1={py(bar.promised)}
                  x2={bx(bar.taps) + barWidth * 0.7}
                  y2={py(bar.promised)}
                  className="stroke-estimate"
                  strokeWidth={2}
                />
              ))}
            </g>
          ) : null}
        </>
      )}
    </Plot>
  )
}

type PlanePlotProps = {
  readonly layout: PlaneLayout
  readonly scene: Scene
  readonly zeros: ReadonlyArray<Complex>
  /** The tones whose lines a comparison marks. */
  readonly tones: ReadonlyArray<number>
  readonly notch: number
  readonly comparing: boolean
  readonly onNotch: (frequency: number) => void
}

/** The zeros of the error filter in the z plane, and the lines of the tones. */
function PlanePlot({
  layout,
  scene,
  zeros,
  tones,
  notch,
  comparing,
  onNotch,
}: PlanePlotProps) {
  const [unit, setUnit] = useState(1)
  const { cx, cy, radius } = layout
  const at = (z: Complex) => planePoint(layout, z)
  const hunting = scene === 'one'
  const angle = 2 * Math.PI * notch
  const handleAt = at({ re: Math.cos(angle), im: Math.sin(angle) })
  const cross = 5 * unit
  const lines = spectralLines(tones)

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The z plane with its unit circle and the ${String(zeros.length)} zeros of the error filter.`}
      {...(hunting
        ? {
            dragArea: {
              x: 0,
              y: layout.names + 6,
              width: layout.width,
              height: layout.foot - layout.names - 22,
            },
            onDragPoint: (px: number, py: number) => {
              onNotch(notchAt(layout, px, py))
            },
            handle: {
              x: handleAt.x,
              y: handleAt.y,
              label:
                'The pair of zeros of the error filter, on the unit circle. Arrow keys turn them.',
              valueText: `zeros at frequency ${three(notch)} cycles per sample`,
              value: notch,
              min: NOTCH_RANGE.min,
              max: NOTCH_RANGE.max,
              onNudge: (dx: number, dy: number) => {
                onNotch(
                  clamp(
                    notch + (dx + dy) * NOTCH_STEP,
                    NOTCH_RANGE.min,
                    NOTCH_RANGE.max,
                  ),
                )
              },
            },
          }
        : {})}
      onUnit={setUnit}
    >
      <line
        x1={cx - radius * 1.22}
        y1={cy}
        x2={cx + radius * 1.22}
        y2={cy}
        className="stroke-border"
        strokeWidth={1}
      />
      <line
        x1={cx}
        y1={cy - radius * 1.22}
        x2={cx}
        y2={cy + radius * 1.22}
        className="stroke-border"
        strokeWidth={1}
      />
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth={1.2}
      />
      <text
        x={cx + radius + 5 * unit}
        y={cy + 13 * unit}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        f = 0
      </text>
      {comparing ? (
        <g data-layer="comparison">
          {lines.map((line, i) => {
            const inner = at({ re: line.re * 0.9, im: line.im * 0.9 })
            const outer = at({ re: line.re * 1.1, im: line.im * 1.1 })
            const name = at({ re: line.re * 1.18, im: line.im * 1.18 })
            const frequency = tones[Math.floor(i / 2)] ?? 0
            return (
              <g key={i}>
                <line
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  className="stroke-truth"
                  strokeWidth={2.4}
                />
                {line.im > 0 ? (
                  <text
                    x={name.x}
                    y={name.y}
                    textAnchor={
                      line.re > 0.2
                        ? 'start'
                        : line.re < -0.2
                          ? 'end'
                          : 'middle'
                    }
                    className="fill-truth font-mono plot-text-xs"
                  >
                    {`tone ${String(frequency)}`}
                  </text>
                ) : null}
              </g>
            )
          })}
        </g>
      ) : null}
      {zeros.map((zero, i) => {
        const point = at(zero)
        return (
          <path
            key={i}
            d={`M ${(point.x - cross).toFixed(1)} ${(point.y - cross).toFixed(1)} L ${(point.x + cross).toFixed(1)} ${(point.y + cross).toFixed(1)} M ${(point.x - cross).toFixed(1)} ${(point.y + cross).toFixed(1)} L ${(point.x + cross).toFixed(1)} ${(point.y - cross).toFixed(1)}`}
            fill="none"
            className="stroke-cursor"
            strokeWidth={2.2}
          />
        )
      })}
      <text
        x={6 * unit}
        y={layout.names}
        className="fill-cursor font-mono plot-text-sm"
      >
        {`× the ${String(zeros.length)} ${zeros.length === 1 ? 'zero' : 'zeros'} of the error filter`}
      </text>
      {comparing ? (
        <text
          data-layer="comparison"
          x={6 * unit}
          y={layout.foot}
          className="fill-truth font-mono plot-text-sm"
        >
          {`| where the ${tones.length === 1 ? 'tone lives' : 'tones live'}`}
        </text>
      ) : null}
    </Plot>
  )
}

type PredictorFigureProps = {
  /** The module's prediction, staged in the step with two tones. */
  readonly prediction: PredictionRecord
}

function PredictorFigure({ prediction }: PredictorFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('one')
  const [notch, setNotch] = useState(0.3)
  const [notches, setNotches] = useState<ReadonlyArray<number>>([0.3])
  const [taps, setTaps] = useState(2)
  const [tried, setTried] = useState<ReadonlyArray<number>>([2])
  const [snrDb, setSnrDb] = useState(10)
  const comparing = stage === 'compare'

  // Each step changes one condition: the zeros, a second tone, the noise.
  const count = scene === 'one' ? 1 : 2
  const noisePower = scene === 'noise' ? TONE_POWER / 10 ** (snrDb / 10) : 0
  const tones = useMemo(
    () =>
      FREQUENCIES.slice(0, count).map((frequency) => ({
        frequency,
        power: TONE_POWER,
      })),
    [count],
  )
  const unitNoise = useMemo(() => gaussianVector(makeRng(SEED), SAMPLES), [])
  const signal = useMemo(() => {
    const clean = realTones(tones, PHASES, SAMPLES)
    const sigma = Math.sqrt(noisePower)
    return clean.map((value, n) => value + sigma * (unitNoise[n] ?? 0))
  }, [tones, noisePower, unitNoise])
  const bars = useMemo(
    () =>
      Array.from({ length: TAPS_MAX }, (_, i): Bar => {
        const design = tonePredictor(tones, noisePower, i + 1)
        return {
          taps: i + 1,
          measured: measuredErrorPower(design.errorFilter, signal),
          promised: design.errorPower,
        }
      }),
    [tones, noisePower, signal],
  )
  const notchFilter = toneFactor(notch)
  const design = useMemo(
    () => tonePredictor(tones, noisePower, taps),
    [tones, noisePower, taps],
  )
  const errorFilter = scene === 'one' ? notchFilter : design.errorFilter
  const error = useMemo(
    () => filterError(errorFilter, signal),
    [errorFilter, signal],
  )
  const zeros = useMemo(() => filterZeros(errorFilter), [errorFilter])
  const notchPower = (frequency: number) =>
    measuredErrorPower(toneFactor(frequency), signal)

  const moveNotch = (next: number) => {
    const value = Math.round(next / NOTCH_STEP) / (1 / NOTCH_STEP)
    setNotch(value)
    const mark = Math.round(value / TRAIL_GRID) * TRAIL_GRID
    setNotches((current) =>
      current.some((f) => Math.abs(f - mark) < TRAIL_GRID / 2)
        ? current
        : [...current, mark],
    )
  }
  const chooseTaps = (next: number) => {
    setTaps(next)
    setTried((current) =>
      current.includes(next) ? current : [...current, next],
    )
  }
  const goTo = (next: Scene) => {
    // Another signal gives every length another error: the trail restarts.
    setTried([taps])
    setScene(next)
  }

  const measured = bars[taps - 1]?.measured ?? 0
  const frequencies = tones.map((tone) => tone.frequency)
  const widest = Math.max(...lineGaps(frequencies, zeros))
  const wiener = tonePredictor(tones, 0, 2).taps
  const gate =
    scene === 'one'
      ? ONE_PREDICTION
      : scene === 'two'
        ? prediction
        : NOISE_PREDICTION
  const options = gate.options ?? []
  const barOf = (length: number) => power(bars[length - 1]?.measured ?? 0)
  const outcome =
    scene === 'one'
      ? `With the zeros at $f = ${three(notch)}$ the taps are $h_1 = ${minusSign(three(-(notchFilter[1] ?? 0)))}$ and $h_2 = -1$, and the error power on this record is $${power(notchPower(notch))}$. It vanishes with the zeros at $${String(FREQUENCIES[0] ?? 0)}$, the frequency of the tone. The Wiener predictor of two taps, designed from the autocorrelation alone, has $h_1 = ${three(wiener[0] ?? 0)}$ and $h_2 = ${minusSign(three(wiener[1] ?? 0))}$: the same two zeros.`
      : scene === 'two'
        ? `With $Q = ${String(taps)}$ the error power measured on this record is $${power(measured)}$. With one, two and three taps it is $${barOf(1)}$, $${barOf(2)}$ and $${barOf(3)}$, and from four taps on it is $${barOf(4)}$. ${taps > 4 ? 'The spare zeros lie inside the circle: with more taps than the tones need, many filters remove them, and this is the one of least norm.' : `The line furthest from a zero is $${two(widest)}$ away from it.`}`
        : `With $Q = ${String(taps)}$, and each tone ${String(snrDb)} dB above the noise, the error power on this record is $${three(measured)}$, where the design promises $${three(design.errorPower)}$. The noise power is $${three(noisePower)}$. With ${String(TAPS_MAX)} taps the design promises $${three(bars[TAPS_MAX - 1]?.promised ?? 0)}$, still above it. The line furthest from a zero is $${three(widest)}$ away from it.`

  return (
    <FigureShell
      title={TITLE}
      instruction={PROMPTS[scene][stage]}
      scenes={{ id: figureId, steps: SCENES, current: scene, onChange: goTo }}
      controls={
        <>
          {scene === 'one' ? (
            <SliderControl
              label="Frequency of the zeros"
              variable="f"
              value={notch}
              min={NOTCH_RANGE.min}
              max={NOTCH_RANGE.max}
              step={NOTCH_STEP}
              meaning="Where the two zeros sit on the circle. Or drag one of them."
              onValueChange={moveNotch}
              format={(value) => value.toFixed(3)}
            />
          ) : (
            <SliderControl
              label="Predictor length"
              variable="Q"
              value={taps}
              min={1}
              max={TAPS_MAX}
              step={1}
              meaning="Taps of the predictor, and zeros of its error filter."
              onValueChange={chooseTaps}
              format={(value) => `Q = ${value.toFixed(0)}`}
            />
          )}
          {scene === 'noise' ? (
            <SliderControl
              label="Tone over noise"
              variable="SNR"
              value={snrDb}
              min={SNR_RANGE.min}
              max={SNR_RANGE.max}
              step={SNR_RANGE.step}
              meaning="The power of one tone over the power of the noise."
              onValueChange={setSnrDb}
              format={(value) => `${value.toFixed(0)} dB`}
            />
          ) : null}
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
        <>
          <ReadoutRow
            label="Error power, measured on the record"
            value={
              scene === 'one'
                ? power(notchPower(notch))
                : scene === 'two'
                  ? power(measured)
                  : three(measured)
            }
            tone="h1"
          />
          <ReadoutRow
            label="Taps $h_1 \dots h_Q$"
            value={(scene === 'one'
              ? [-(notchFilter[1] ?? 0), -(notchFilter[2] ?? 0)]
              : design.taps
            )
              .slice(0, 4)
              .map((tap) => minusSign(two(tap)))
              .join(', ')
              .concat(scene !== 'one' && taps > 4 ? ', …' : '')}
          />
          {comparing ? (
            <>
              <ReadoutRow
                label="Lines of the tones against zeros"
                value={`${String(2 * count)} lines, ${String(zeros.length)} zeros`}
                tone={zeros.length >= 2 * count ? 'good' : 'bad'}
              />
              {scene === 'noise' ? (
                <ReadoutRow
                  label="Noise power $\sigma_w^2$, the floor"
                  value={three(noisePower)}
                />
              ) : null}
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
        <TimePlot
          layout={compact ? TIME_NARROW : TIME_WIDE}
          scene={scene}
          signal={signal}
          error={error}
          notch={notch}
          notchPower={notchPower}
          trail={notches}
          bars={bars}
          taps={taps}
          tried={tried}
          noisePower={noisePower}
          comparing={comparing}
          onNotch={moveNotch}
        />
        <PlanePlot
          layout={compact ? PLANE_NARROW : PLANE_WIDE}
          scene={scene}
          zeros={zeros}
          tones={frequencies}
          notch={notch}
          comparing={comparing}
          onNotch={moveNotch}
        />
      </div>
    </FigureShell>
  )
}

export { PredictorFigure }
