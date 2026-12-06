import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  formatNumber,
  linePath,
  minusSign,
} from '@/components/figures/figure-utils.ts'
import { widestLabelMetrics } from '@/components/figures/label-layout.ts'
import {
  PredictionQuestion,
  SceneOutcome,
} from '@/components/figures/scene.tsx'
import {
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
  FIR_NARROW,
  FIR_WIDE,
  panelY,
  slotAt,
  slotX,
  stripX,
  stripY,
} from '@/components/figures/wiener-fir-layout.ts'
import type {
  FirLayout,
  Panel,
} from '@/components/figures/wiener-fir-layout.ts'
import {
  EQUALIZER_DELAY,
  EXERCISE_POLE,
  MAX_DENOISER_TAPS,
  NOISE_POWER,
  SIGNAL_POWER,
  denoiserDesign,
  drawDenoiserRecord,
  drawEqualizerRecord,
  equalizerDesign,
  memoryAt,
  runDenoiser,
  runEqualizer,
} from '@/domain/math/fir.ts'
import type {
  DenoiserDesign,
  DenoiserRun,
  EqualizerDesign,
  EqualizerRun,
} from '@/domain/math/fir.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'tap' | 'memory' | 'undo' | 'price'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'tap', label: 'One more tap' },
  { id: 'memory', label: 'No memory' },
  { id: 'undo', label: 'Undo a channel' },
  { id: 'price', label: 'Count both' },
]

/** Samples of each record, those skipped as a transient and those drawn. */
const SAMPLES = 2400
const SKIP = 40
const DENOISER_SHOWN = 60
const SYMBOLS_SHOWN = 30
const DENOISER_SEED = 3
const EQUALIZER_SEED = 7
/** The channel smears each symbol into the next by this much. */
const ECHO = 0.6
const EQUALIZER_TAPS = { min: 2, max: 8 }
const SNR_RANGE = { min: -10, max: 30, step: 1 }
/**
 * The SNR at which the last prediction compares the two equalizers, and the
 * one the step before starts from: 20 dB less noise.
 */
const ASKED_SNR = 0
const QUIET_SNR = 20
const POLE_RANGE = { min: 0, max: 0.95, step: 0.05 }
/** Amplitudes and errors at the edge of their plots. */
const DENOISER_AMPLITUDE = 4.5
const SYMBOL_AMPLITUDE = 2.6
const TAP_FULL = 0.65
const ERROR_FULL = 0.65
const BAR_FULL = 2

const TITLE = 'What is one more tap worth?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  tap: {
    predict:
      'A signal with memory, $s(n) = 0.8\\,s(n-1) + v(n)$, is heard through white noise: $x(n) = s(n) + w(n)$. The filter rebuilds $s(n)$ from the latest $M$ samples heard, $\\hat{s}(n) = \\sum_k h_k\\,x(n-k)$. These are the numbers of Exercise 4.1, and it opens on a single tap. Add taps and watch the error of the best filter of each length.',
    compare:
      'Every dot is the error of the best filter of that length, and the dashed line is the floor that no length gets under. The faint stems beside the taps are what each sample would be given if it were the only one heard: its own share of the signal, which fades as $0.8^k$.',
  },
  memory: {
    predict:
      'One thing changes: how long the signal remembers. Its power stays the same and the pole $a$ of $s(n) = a\\,s(n-1) + v(n)$ is yours. Slide it down to zero with all ten taps in place, and watch them.',
    compare:
      'The faint stems are what each sample shares with the signal now, $a^k$ of the first one. Without memory they vanish beyond the first, and the taps with them. The dots are the error of the best filter of every length at this memory.',
  },
  undo: {
    predict:
      'Another job for the same equations. A channel smears each symbol into the next, $x(n) = s(n) + 0.6\\,s(n-1) + w(n)$, and the filter must give the symbol back one sample late. Start with the filter that undoes the channel as well as its taps allow and ignores the noise, the zero-forcer. Lower the SNR and watch its output.',
    compare:
      'The bar is the error of the zero-forcer, split in two. The amber part is the interference between symbols it leaves, and the red part is the noise it lets through. On the left, a lone symbol after channel and filter comes out as nearly one clean spike.',
  },
  price: {
    predict:
      'The same channel, the same noise, the same number of taps. Beside the zero-forcer now stands the Wiener filter, designed for the channel and for the noise. Its bar is drawn whole. Move the SNR and compare the two heights.',
    compare:
      'Both bars are split the same way. The Wiener filter lets a little interference stand, the amber part, and in exchange passes far less noise. On the left its spike is lower and less clean than the one of the zero-forcer, in grey.',
  },
}

const MEMORY_PREDICTION: PredictionRecord = {
  question:
    'The signal loses its memory: each sample is independent of the one before. With ten taps available, what does the best filter do with the nine old samples?',
  options: [
    { label: 'Averages them in to dilute the noise', correct: false },
    { label: 'Ignores them: nine taps of zero', correct: true },
    { label: 'Weighs all ten alike', correct: false },
  ],
  answer:
    'An old sample helps only through what it shares with the signal now, and a signal without memory shares nothing with its past. Averaging would dilute the noise and put something unrelated in place of the signal. So every old tap is zero and the first is $P_s/(P_s + \\sigma_w^2)$, the share of the signal in what is heard. A Wiener filter spends its taps where the correlation is.',
}

const UNDO_PREDICTION: PredictionRecord = {
  question:
    'The zero-forcer leaves almost no interference between symbols. The noise at its input rises by 20 dB. What happens to its error?',
  options: [
    { label: 'Almost nothing: the interference is gone', correct: false },
    { label: 'It rises by about 20 dB, with the noise', correct: true },
  ],
  answer:
    'The zero-forcer is designed as if there were no noise, so its taps stay the same when the noise changes. Whatever noise comes in is filtered by those taps and leaves with power $\\sigma_w^2\\|\\mathbf{h}\\|^2$. Undoing a channel means amplifying what the channel weakened, so $\\|\\mathbf{h}\\|^2$ exceeds one and the noise leaves louder than it came.',
}

const PRICE_PREDICTION: PredictionRecord = {
  question:
    'The Wiener equalizer is designed for the same channel and the same noise. Compared with the zero-forcer at 0 dB, what does it leave?',
  options: [
    { label: 'Less interference and less noise', correct: false },
    { label: 'More interference, and less error in all', correct: true },
    { label: 'The same error, split another way', correct: false },
  ],
  answer:
    'The error of any equalizer is the interference it leaves plus the noise it lets through, $\\|\\mathbf{c} * \\mathbf{h} - \\boldsymbol{\\delta}\\|^2 + \\sigma_w^2\\|\\mathbf{h}\\|^2$. The zero-forcer minimizes the first term alone. The Wiener filter minimizes the sum, so it gives up part of the inversion to keep its taps small. As the noise grows it ends as the channel reversed, a matched filter that only gathers the energy of each symbol.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  tap: { scene: 'memory', label: 'Next: take the memory away' },
  memory: { scene: 'undo', label: 'Next: undo a channel' },
  undo: { scene: 'price', label: 'Next: count the noise too' },
  price: null,
}

const three = (value: number) => formatNumber(value, 3)
const two = (value: number) => formatNumber(value, 2)

function PanelFrame({ panel }: { readonly panel: Panel }) {
  return (
    <g className="stroke-muted-foreground">
      <line
        x1={panel.left}
        y1={panel.top - 6}
        x2={panel.left}
        y2={panel.bottom}
      />
      <line
        x1={panel.left}
        y1={panel.bottom}
        x2={panel.right}
        y2={panel.bottom}
      />
    </g>
  )
}

type DenoiserPlotProps = {
  readonly layout: FirLayout
  readonly design: DenoiserDesign
  readonly run: DenoiserRun
  readonly pole: number
  readonly taps: number
  /** Lengths whose error the learner has seen. */
  readonly tried: ReadonlyArray<number>
  readonly comparing: boolean
  /** The length is set by the step: nothing to drag. */
  readonly locked: boolean
  readonly onTaps: (taps: number) => void
}

/** The record, the taps of the denoiser and the error of each length. */
function DenoiserPlot({
  layout,
  design,
  run,
  pole,
  taps,
  tried,
  comparing,
  locked,
  onTaps,
}: DenoiserPlotProps) {
  const [unit, setUnit] = useState(1)
  const { stems, errors } = layout
  const trace = (values: ReadonlyArray<number>) =>
    linePath(
      Array.from({ length: DENOISER_SHOWN }, (_, i) => [
        stripX(layout, i, DENOISER_SHOWN),
        stripY(layout, values[SKIP + i] ?? 0, DENOISER_AMPLITUDE),
      ]),
    )
  const tapY = (value: number) => panelY(stems, value, 0, TAP_FULL)
  const errorY = (value: number) => panelY(errors, value, 0, ERROR_FULL)
  const lengthX = (length: number) =>
    slotX(errors, length - 1, MAX_DENOISER_TAPS)
  // What a sample would be given if it were the only one heard.
  const alone = (k: number) =>
    (SIGNAL_POWER / (SIGNAL_POWER + NOISE_POWER)) * memoryAt(pole, k)
  const handleY = errorY(design.error)
  const nameAfter = taps <= MAX_DENOISER_TAPS / 2

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The signal, what is heard and the estimate of a denoiser of ${String(taps)} taps, whose error power is ${three(design.error)}.`}
      {...(locked
        ? {}
        : {
            dragArea: {
              x: errors.left,
              y: errors.top - 10,
              width: errors.right - errors.left,
              height: errors.bottom - errors.top + 20,
            },
            onDragPoint: (px: number) => {
              onTaps(slotAt(errors, px, MAX_DENOISER_TAPS) + 1)
            },
            handle: {
              x: lengthX(taps),
              y: handleY,
              label:
                'The length of the filter. Arrow keys add and remove taps.',
              valueText: `${String(taps)} ${taps === 1 ? 'tap' : 'taps'}, error power ${three(design.error)}`,
              value: taps,
              min: 1,
              max: MAX_DENOISER_TAPS,
              onNudge: (dx: number, dy: number) => {
                onTaps(
                  Math.min(
                    MAX_DENOISER_TAPS,
                    Math.max(1, taps + Math.sign(dx + dy)),
                  ),
                )
              },
            },
          })}
      onUnit={setUnit}
    >
      <line
        x1={layout.left}
        y1={layout.strip}
        x2={layout.right}
        y2={layout.strip}
        className="stroke-border"
        strokeWidth={1}
      />
      <path
        d={trace(run.observed)}
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth={1}
        opacity={0.55}
      />
      <path
        d={trace(run.signal)}
        fill="none"
        className="stroke-truth"
        strokeWidth={1.6}
      />
      <path
        d={trace(run.estimate)}
        fill="none"
        className="stroke-estimate"
        strokeWidth={1.8}
      />
      <text
        x={layout.left + 4 * unit}
        y={layout.stripName}
        className="fill-truth font-mono plot-text-xs"
      >
        signal s(n), estimate in blue
      </text>
      <text
        x={layout.right}
        y={layout.strip + layout.stripHalf + 10 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        grey: what is heard
      </text>

      <PanelFrame panel={stems} />
      <text
        x={stems.left + 4 * unit}
        y={stems.name}
        className="fill-estimate font-mono plot-text-xs"
      >
        {`the ${String(taps)} ${taps === 1 ? 'tap' : 'taps'}: h(k) weighs x(n − k)`}
      </text>
      <AxisTicksY
        x={stems.left}
        ticks={[0, 0.3, 0.6].map((value) => ({
          y: tapY(value),
          label: String(value),
        }))}
      />
      {comparing ? (
        <g data-layer="comparison">
          {Array.from({ length: MAX_DENOISER_TAPS }, (_, k) => (
            <line
              key={k}
              x1={slotX(stems, k, MAX_DENOISER_TAPS) + 5 * unit}
              y1={stems.bottom}
              x2={slotX(stems, k, MAX_DENOISER_TAPS) + 5 * unit}
              y2={tapY(alone(k))}
              className="stroke-truth"
              strokeWidth={2}
              opacity={0.3}
            />
          ))}
        </g>
      ) : null}
      {Array.from({ length: MAX_DENOISER_TAPS }, (_, k) => {
        const tap = design.taps[k]
        const x = slotX(stems, k, MAX_DENOISER_TAPS)
        return (
          <g key={k}>
            {tap !== undefined ? (
              <>
                <line
                  x1={x}
                  y1={stems.bottom}
                  x2={x}
                  y2={tapY(tap)}
                  className="stroke-estimate"
                  strokeWidth={3}
                />
                <circle
                  cx={x}
                  cy={tapY(tap)}
                  r={3.4}
                  className="fill-estimate [r:calc(3.4px*var(--plot-px,1))]"
                />
              </>
            ) : null}
            <text
              x={x}
              y={stems.bottom + 13 * unit}
              textAnchor="middle"
              className="fill-muted-foreground font-mono plot-text-xs"
            >
              {String(k)}
            </text>
          </g>
        )
      })}

      <PanelFrame panel={errors} />
      <text
        x={errors.left + 4 * unit}
        y={errors.name}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        error power of the best M taps
      </text>
      <AxisTicksY
        x={errors.left}
        ticks={[0, 0.3, 0.6].map((value) => ({
          y: errorY(value),
          label: String(value),
        }))}
      />
      {comparing ? (
        <g data-layer="comparison">
          <line
            x1={errors.left}
            y1={errorY(design.floor)}
            x2={errors.right}
            y2={errorY(design.floor)}
            className="stroke-detection"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
          {/* Under the line, further down than the point of the length
              reaches when it rests on the line. */}
          <text
            x={errors.left + 6 * unit}
            y={Math.min(
              errorY(design.floor) + 20 * unit,
              errors.bottom - 3 * unit,
            )}
            className="fill-detection font-mono plot-text-xs"
          >
            {`floor ${three(design.floor)}`}
          </text>
          {design.curve.map((error, i) =>
            tried.includes(i + 1) ? null : (
              <circle
                key={i}
                cx={lengthX(i + 1)}
                cy={errorY(error)}
                r={3}
                className="fill-truth [r:calc(3px*var(--plot-px,1))]"
              />
            ),
          )}
        </g>
      ) : null}
      {design.curve.map((error, i) => (
        <g key={i}>
          {tried.includes(i + 1) ? (
            <circle
              cx={lengthX(i + 1)}
              cy={errorY(error)}
              r={3}
              className="fill-truth [r:calc(3px*var(--plot-px,1))]"
            />
          ) : null}
          <text
            x={lengthX(i + 1)}
            y={errors.bottom + 13 * unit}
            textAnchor="middle"
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            {String(i + 1)}
          </text>
        </g>
      ))}
      <circle
        data-mark="length"
        cx={lengthX(taps)}
        cy={handleY}
        r={6}
        className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
      <text
        x={lengthX(taps) + (nameAfter ? 9 : -9) * unit}
        y={handleY - 9 * unit}
        textAnchor={nameAfter ? 'start' : 'end'}
        className="plot-halo fill-cursor font-mono plot-text-sm"
      >
        {three(design.error)}
      </text>
    </Plot>
  )
}

type Rival = {
  readonly name: string
  readonly design: EqualizerDesign
  readonly run: EqualizerRun
  readonly stroke: string
  /** Whether its bar is drawn in its two parts yet. */
  readonly split: boolean
}

type EqualizerPlotProps = {
  readonly layout: FirLayout
  /** The equalizer whose output the strip shows, last. */
  readonly rivals: ReadonlyArray<Rival>
  readonly comparing: boolean
}

/** The symbols, what a lone one becomes, and the error of each equalizer. */
function EqualizerPlot({ layout, rivals, comparing }: EqualizerPlotProps) {
  const [unit, setUnit] = useState(1)
  const { stems, errors } = layout
  const shown = rivals[rivals.length - 1]
  // The row over the strip holds the whole names of its marks where it is
  // long enough for them, and fewer words where it is not.
  const roomyNames =
    layout.left +
      4 * unit +
      `■ symbol sent  ○ ${shown?.name ?? ''} output  • received`.length *
        widestLabelMetrics(10, unit).charWidth <=
    layout.right
  const slots = shown?.design.endToEnd.length ?? 9
  const sx = (i: number) => stripX(layout, i, SYMBOLS_SHOWN)
  const sy = (value: number) => stripY(layout, value, SYMBOL_AMPLITUDE)
  const responseY = (value: number) => panelY(stems, value, -0.3, 1.15)
  const barY = (value: number) => panelY(errors, value, 0, BAR_FULL)
  const barWidth = 46 * unit
  const offset = rivals.length > 1 ? 4 * unit : 0

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Symbols through a channel and ${rivals.map((rival) => rival.name).join(' and ')}, with the error power of each. The grey dots are what is received.`}
      onUnit={setUnit}
    >
      {[-1, 1].map((level) => (
        <line
          key={level}
          x1={layout.left}
          y1={sy(level)}
          x2={layout.right}
          y2={sy(level)}
          className="stroke-border"
          strokeWidth={1}
        />
      ))}
      {shown === undefined
        ? null
        : Array.from({ length: SYMBOLS_SHOWN }, (_, i) => {
            const n = SKIP + i
            return (
              <g key={i}>
                <line
                  x1={sx(i)}
                  y1={sy(shown.run.wanted[n] ?? 0)}
                  x2={sx(i)}
                  y2={sy(shown.run.output[n] ?? 0)}
                  className={shown.stroke}
                  strokeWidth={1}
                  opacity={0.5}
                />
                <circle
                  cx={sx(i)}
                  cy={sy(shown.run.received[n] ?? 0)}
                  r={1.8}
                  className="fill-muted-foreground [r:calc(1.8px*var(--plot-px,1))]"
                  opacity={0.6}
                />
                <rect
                  x={sx(i) - 2.4 * unit}
                  y={sy(shown.run.wanted[n] ?? 0) - 2.4 * unit}
                  width={4.8 * unit}
                  height={4.8 * unit}
                  className="fill-truth"
                />
                <circle
                  cx={sx(i)}
                  cy={sy(shown.run.output[n] ?? 0)}
                  r={3}
                  className={`fill-card ${shown.stroke} [r:calc(3px*var(--plot-px,1))]`}
                  strokeWidth={1.6}
                />
              </g>
            )
          })}
      {/* The three marks of the strip are named on the row over it. The
          symbols scatter all over the strip when the noise is strong, so
          no name stands inside it. */}
      <text
        x={layout.left + 4 * unit}
        y={layout.stripName}
        className="fill-truth font-mono plot-text-xs"
      >
        {roomyNames
          ? `■ symbol sent  ○ ${shown?.name ?? ''} output`
          : `■ sent  ○ ${shown?.name ?? ''}`}
        <tspan className="fill-muted-foreground">
          {'\u00a0\u00a0• received'}
        </tspan>
      </text>

      <PanelFrame panel={stems} />
      <text
        x={stems.left + 4 * unit}
        y={stems.name}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        one symbol after channel and filter
      </text>
      <AxisTicksY
        x={stems.left}
        ticks={[0, 1].map((value) => ({
          y: responseY(value),
          label: String(value),
        }))}
      />
      <line
        x1={stems.left}
        y1={responseY(0)}
        x2={stems.right}
        y2={responseY(0)}
        className="stroke-border"
        strokeWidth={1}
      />
      {rivals.map((rival, r) =>
        rival.design.endToEnd.map((value, k) => {
          const x = slotX(stems, k, slots) + (r === 0 ? -offset : offset)
          return (
            <line
              key={`${rival.name}-${String(k)}`}
              x1={x}
              y1={responseY(0)}
              x2={x}
              y2={responseY(value)}
              className={rival.stroke}
              strokeWidth={3}
              opacity={r === rivals.length - 1 ? 1 : 0.55}
            />
          )
        }),
      )}
      {Array.from({ length: slots }, (_, k) => (
        <text
          key={k}
          x={slotX(stems, k, slots)}
          y={stems.bottom + 13 * unit}
          textAnchor="middle"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          {String(k)}
        </text>
      ))}
      {comparing ? (
        <g data-layer="comparison">
          <circle
            cx={slotX(stems, EQUALIZER_DELAY, slots)}
            cy={responseY(1)}
            r={4.4}
            className="fill-none stroke-truth [r:calc(4.4px*var(--plot-px,1))]"
            strokeWidth={1.6}
          />
          <text
            x={slotX(stems, EQUALIZER_DELAY, slots) + 9 * unit}
            y={responseY(1) + 4 * unit}
            className="fill-truth font-mono plot-text-xs"
          >
            wanted: one spike
          </text>
        </g>
      ) : null}

      <PanelFrame panel={errors} />
      <text
        x={errors.left + 4 * unit}
        y={errors.name}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        error power of the output
      </text>
      <AxisTicksY
        x={errors.left}
        ticks={[0, 1, 2].map((value) => ({
          y: barY(value),
          label: String(value),
        }))}
      />
      {rivals.map((rival, r) => {
        const x = slotX(errors, r, rivals.length)
        const { interference, noise, error } = rival.design
        const cut = error > BAR_FULL
        // The value of a bar stands over it. A bar that reaches the top of
        // the plot, or leaves it, carries its value inside, under the name
        // of the panel and not on it.
        const inside = cut || barY(error) - 17 * unit < errors.name + 4 * unit
        // The two parts are named beside the bar where the plot has room
        // for the names, and by their numbers alone where it has not.
        const beside = x + barWidth / 2 + 5 * unit
        const roomy =
          slotX(errors, rivals.length - 1, rivals.length) +
            barWidth / 2 +
            5 * unit +
            11 * widestLabelMetrics(10, unit).charWidth <=
          errors.right - 2
        const parts = roomy
          ? [`noise ${three(noise)}`, `ISI ${three(interference)}`]
          : [three(noise), three(interference)]
        return (
          <g key={rival.name}>
            {rival.split ? (
              <g {...(comparing ? { 'data-layer': 'comparison' } : {})}>
                <rect
                  x={x - barWidth / 2}
                  y={barY(interference)}
                  width={barWidth}
                  height={errors.bottom - barY(interference)}
                  className="fill-h1"
                  opacity={0.75}
                />
                <rect
                  x={x - barWidth / 2}
                  y={barY(error)}
                  width={barWidth}
                  height={barY(interference) - barY(error)}
                  className="fill-false-alarm"
                  opacity={0.6}
                />
                <text
                  x={beside}
                  y={Math.min(
                    (barY(interference) + barY(error)) / 2 + 4 * unit,
                    errors.bottom - 16 * unit,
                  )}
                  className="fill-false-alarm font-mono plot-text-xs"
                >
                  {parts[0]}
                </text>
                <text
                  x={beside}
                  y={errors.bottom - 3 * unit}
                  className="fill-h1-ink font-mono plot-text-xs"
                >
                  {parts[1]}
                </text>
              </g>
            ) : (
              <rect
                x={x - barWidth / 2}
                y={barY(error)}
                width={barWidth}
                height={errors.bottom - barY(error)}
                className="fill-muted-foreground"
                opacity={0.5}
              />
            )}
            <text
              x={x}
              y={
                inside
                  ? Math.max(barY(error), errors.top) + 13 * unit
                  : barY(error) - 6 * unit
              }
              textAnchor="middle"
              className="plot-halo fill-truth font-mono plot-text-sm"
            >
              {`${three(error)}${cut ? ' ↑' : ''}`}
            </text>
            <text
              x={x}
              y={errors.bottom + 14 * unit}
              textAnchor="middle"
              className="fill-truth font-mono plot-text-xs"
            >
              {rival.name}
            </text>
          </g>
        )
      })}
    </Plot>
  )
}

type WienerFirFigureProps = {
  /** The module's prediction, staged in the step that adds taps. */
  readonly prediction: PredictionRecord
}

function WienerFirFigure({ prediction }: WienerFirFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('tap')
  const [taps, setTaps] = useState(1)
  const [tried, setTried] = useState<ReadonlyArray<number>>([1])
  const [poleSet, setPoleSet] = useState(EXERCISE_POLE)
  const [snrDb, setSnrDb] = useState(QUIET_SNR)
  const [equalizerTaps, setEqualizerTaps] = useState(EQUALIZER_TAPS.max)
  const comparing = stage === 'compare'

  // Each step changes one condition: the taps, the memory, the job, the design.
  const pole = scene === 'memory' ? poleSet : EXERCISE_POLE
  const length = scene === 'memory' ? MAX_DENOISER_TAPS : taps
  const denoiserRecord = useMemo(
    () => drawDenoiserRecord(DENOISER_SEED, SAMPLES),
    [],
  )
  const equalizerRecord = useMemo(
    () => drawEqualizerRecord(EQUALIZER_SEED, SAMPLES),
    [],
  )
  const design = useMemo(() => denoiserDesign(pole, length), [pole, length])
  const run = useMemo(
    () => runDenoiser(denoiserRecord, pole, design.taps, SKIP),
    [denoiserRecord, pole, design],
  )
  const forcer = useMemo(
    () => equalizerDesign('zeroForcer', ECHO, equalizerTaps, snrDb),
    [equalizerTaps, snrDb],
  )
  const wiener = useMemo(
    () => equalizerDesign('wiener', ECHO, equalizerTaps, snrDb),
    [equalizerTaps, snrDb],
  )
  const forcerRun = useMemo(
    () => runEqualizer(equalizerRecord, ECHO, snrDb, forcer.taps, SKIP),
    [equalizerRecord, snrDb, forcer],
  )
  const wienerRun = useMemo(
    () => runEqualizer(equalizerRecord, ECHO, snrDb, wiener.taps, SKIP),
    [equalizerRecord, snrDb, wiener],
  )

  // The two filters at the SNR the last prediction names.
  const askedForcer = equalizerDesign(
    'zeroForcer',
    ECHO,
    equalizerTaps,
    ASKED_SNR,
  )
  const askedWiener = equalizerDesign('wiener', ECHO, equalizerTaps, ASKED_SNR)
  const quietForcer = equalizerDesign(
    'zeroForcer',
    ECHO,
    equalizerTaps,
    QUIET_SNR,
  )

  const chooseTaps = (next: number) => {
    setTaps(next)
    setTried((current) =>
      current.includes(next) ? current : [...current, next],
    )
  }

  const gate =
    scene === 'tap'
      ? prediction
      : scene === 'memory'
        ? MEMORY_PREDICTION
        : scene === 'undo'
          ? UNDO_PREDICTION
          : PRICE_PREDICTION
  const options = gate.options ?? []
  const count = (n: number) => `${String(n)} ${n === 1 ? 'tap' : 'taps'}`
  const norm = forcer.taps.reduce((total, tap) => total + tap * tap, 0)
  const denoising = scene === 'tap' || scene === 'memory'
  const measured =
    scene === 'tap'
      ? `One tap leaves $${three(design.curve[0] ?? 0)}$, two leave $${three(design.curve[1] ?? 0)}$ and ten leave $${three(design.curve[9] ?? 0)}$, against a floor of $${three(design.floor)}$ for a filter of any length. With your ${count(taps)} the error is $${three(design.error)}$, and on this record the filter measures $${three(run.measuredError)}$.`
      : scene === 'memory'
        ? `With a memory of $a = ${two(pole)}$ the ten taps are $${design.taps
            .slice(0, 3)
            .map((tap) => minusSign(three(tap)))
            .join(
              '$, $',
            )}$ and so on, and the error is $${three(design.error)}$. One tap alone leaves $${three(design.curve[0] ?? 0)}$${pole < 0.005 ? ', the same: without memory nine more taps buy nothing' : `, so the nine older taps take off $${three((design.curve[0] ?? 0) - design.error)}$`}. On this record the filter measures $${three(run.measuredError)}$.`
        : scene === 'undo'
          ? `At ${minusSign(String(snrDb))} dB the zero-forcer of ${count(equalizerTaps)} leaves $${three(forcer.interference)}$ of interference and lets $${three(forcer.noise)}$ of noise through, $${three(forcer.error)}$ in all. On this record the two parts measure $${three(forcerRun.measuredInterference)}$ and $${three(forcerRun.measuredNoise)}$. Its taps have $\\|\\mathbf{h}\\|^2 = ${two(norm)}$, so the noise leaves $${two(norm)}$ times as strong as it came. From ${String(QUIET_SNR)} dB down to ${String(ASKED_SNR)} dB the noise at its input rises by ${String(QUIET_SNR - ASKED_SNR)} dB, and its error goes from $${three(quietForcer.error)}$ to $${three(askedForcer.error)}$: $${formatNumber(10 * Math.log10(askedForcer.error / quietForcer.error), 1)}$ dB more.`
          : `At ${minusSign(String(snrDb))} dB the Wiener filter of ${count(equalizerTaps)} leaves $${three(wiener.interference)}$ of interference and $${three(wiener.noise)}$ of noise, $${three(wiener.error)}$ in all. The zero-forcer leaves $${three(forcer.interference)}$ and $${three(forcer.noise)}$, $${three(forcer.error)}$ in all. On this record the two outputs measure $${three(wienerRun.measuredError)}$ and $${three(forcerRun.measuredError)}$.${snrDb === ASKED_SNR ? '' : ` At ${String(ASKED_SNR)} dB, where the question compares them, the zero-forcer leaves $${three(askedForcer.interference)}$ of interference and $${three(askedForcer.noise)}$ of noise, and the Wiener filter $${three(askedWiener.interference)}$ and $${three(askedWiener.noise)}$: $${three(askedForcer.error)}$ in all against $${three(askedWiener.error)}$.`}`

  const rivals: ReadonlyArray<Rival> =
    scene === 'price'
      ? [
          {
            name: 'zero-forcer',
            design: forcer,
            run: forcerRun,
            stroke: 'stroke-muted-foreground',
            split: true,
          },
          {
            name: 'Wiener',
            design: wiener,
            run: wienerRun,
            stroke: 'stroke-estimate',
            split: comparing,
          },
        ]
      : [
          {
            name: 'zero-forcer',
            design: forcer,
            run: forcerRun,
            stroke: 'stroke-estimate',
            split: comparing,
          },
        ]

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
          {scene === 'tap' ? (
            <SliderControl
              label="Filter length"
              variable="M"
              value={taps}
              min={1}
              max={MAX_DENOISER_TAPS}
              step={1}
              meaning="How many of the latest samples the filter weighs. Or drag the point."
              onValueChange={chooseTaps}
              format={(value) => `M = ${value.toFixed(0)}`}
            />
          ) : scene === 'memory' ? (
            <SliderControl
              label="Memory of the signal"
              variable="a"
              value={pole}
              min={POLE_RANGE.min}
              max={POLE_RANGE.max}
              step={POLE_RANGE.step}
              meaning="How much of each sample the next one keeps. At 0 it keeps none."
              onValueChange={setPoleSet}
              format={(value) => value.toFixed(2)}
            />
          ) : (
            <>
              <SliderControl
                label="Channel SNR"
                variable="SNR"
                value={snrDb}
                min={SNR_RANGE.min}
                max={SNR_RANGE.max}
                step={SNR_RANGE.step}
                meaning="Power of the symbols over the power of the noise."
                onValueChange={setSnrDb}
                format={(value) => `${minusSign(value.toFixed(0))} dB`}
              />
              <SliderControl
                label="Equalizer length"
                variable="Q"
                value={equalizerTaps}
                min={EQUALIZER_TAPS.min}
                max={EQUALIZER_TAPS.max}
                step={1}
                meaning="A filter of a few taps can only approximate the inverse of the channel."
                onValueChange={setEqualizerTaps}
                format={(value) => `Q = ${value.toFixed(0)}`}
              />
            </>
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
            onGo={setScene}
          />
        </>
      }
      readout={
        denoising ? (
          <>
            <ReadoutRow
              label="Error power of this filter, by its design"
              value={three(design.error)}
              tone="cursor"
            />
            <ReadoutRow
              label="The same, measured on the record"
              value={three(run.measuredError)}
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="First tap, $h_0 = \xi_{\min}/\sigma_w^2$"
                  value={three(design.taps[0] ?? 0)}
                  tone="estimate"
                />
                <ReadoutRow
                  label="Floor, for a filter of any length"
                  value={three(design.floor)}
                  tone="good"
                />
              </>
            ) : null}
          </>
        ) : (
          <>
            <ReadoutRow
              label="Error of the zero-forcer, measured"
              value={three(forcerRun.measuredError)}
            />
            {scene === 'price' ? (
              <ReadoutRow
                label="Error of the Wiener filter, measured"
                value={three(wienerRun.measuredError)}
                tone="estimate"
              />
            ) : null}
            {comparing ? (
              <>
                <ReadoutRow
                  label="Interference left, $\|\mathbf{c} * \mathbf{h} - \boldsymbol{\delta}\|^2$"
                  value={three(
                    (scene === 'price' ? wiener : forcer).interference,
                  )}
                  tone="h1"
                />
                <ReadoutRow
                  label="Noise let through, $\sigma_w^2\|\mathbf{h}\|^2$"
                  value={three((scene === 'price' ? wiener : forcer).noise)}
                  tone="bad"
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
      <div className="[--plot-max-h:max(55svh,25rem)]">
        {denoising ? (
          <DenoiserPlot
            layout={compact ? FIR_NARROW : FIR_WIDE}
            design={design}
            run={run}
            pole={pole}
            taps={length}
            tried={scene === 'memory' ? [] : tried}
            comparing={comparing}
            locked={scene === 'memory'}
            onTaps={chooseTaps}
          />
        ) : (
          <EqualizerPlot
            layout={compact ? FIR_NARROW : FIR_WIDE}
            rivals={rivals}
            comparing={comparing}
          />
        )}
      </div>
    </FigureShell>
  )
}

export { WienerFirFigure }
