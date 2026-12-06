import { useId, useMemo, useState } from 'react'
import { MathText } from '@/components/MathText.tsx'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  ALPHA_RANGE,
  CURVE_NARROW,
  CURVE_WIDE,
  ROWS_NARROW,
  ROWS_WIDE,
  RUNGS,
  SAMPLES_RANGE,
  WIDTHS_RANGE,
  densityRise,
  gapBarY,
  gapNameY,
  nearestRung,
  probabilityY,
  samplesAt,
  samplesX,
  widthsAt,
  widthsX,
} from '@/components/figures/energy-layout.ts'
import type {
  CurveLayout,
  RowsLayout,
} from '@/components/figures/energy-layout.ts'
import {
  approximatePercent,
  clamp,
  formatNumber,
  formatPercentValue,
  linePath,
  minusSign,
  percentInMath,
} from '@/components/figures/figure-utils.ts'
import {
  FIRM_COST,
  around,
  dotBox,
  firm,
  padded,
  pathBoxes,
  pickSpot,
  segmentBoxes,
  spotCost,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box, Spot } from '@/components/figures/label-layout.ts'
import {
  CompareButton,
  NextStepButton,
  PredictionQuestion,
  PredictionResult,
} from '@/components/figures/scene.tsx'
import {
  FigureShell,
  Hatch,
  Plot,
  ReadoutRow,
} from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import { Button } from '@/components/ui/button.tsx'
import { linspace, normalPdf } from '@/domain/math/distributions.ts'
import {
  EXACT_SAMPLES_MAX,
  averagePowerDensity,
  energyDeflection,
  energyDetection,
  energyDetectionGaussian,
  energyTail,
  energyThreshold,
  snrOnPath,
  waveformDeflection,
  waveformDetection,
} from '@/domain/math/energy.ts'
import { qInv } from '@/domain/math/kernel.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'square' | 'more' | 'whisper'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'square', label: 'Square and add' },
  { id: 'more', label: 'More samples' },
  { id: 'whisper', label: 'Whisper as N grows' },
]

/** The first step: a signal that doubles the received power. */
const DOUBLING = 1
/** The record length at which a fading power keeps the value set. */
const PATH_START = 16

type Fade = {
  readonly id: string
  readonly exponent: number
  /** The exponent, for a formula and for a name read aloud. */
  readonly latex: string
  readonly spoken: string
  /** How each gap then goes with N, as powers of N. */
  readonly energy: string
  readonly receiver: string
  /** What the comparison shows along this fade, as N grows. */
  readonly compared: string
}

const FADES: ReadonlyArray<Fade> = [
  {
    id: 'half',
    exponent: 1 / 2,
    latex: '-1/2',
    spoken: 'Fade like N to the minus one half',
    energy: 'N^{0}',
    receiver: 'N^{1/4}',
    compared:
      'With this fade the gap of the energy detector stays where it is: the power falls exactly as fast as averaging gains. The detector settles above the dashed red line, its false-alarm rate, and never reaches it. The receiver still climbs toward 1.',
  },
  {
    id: 'twothirds',
    exponent: 2 / 3,
    latex: '-2/3',
    spoken: 'Fade like N to the minus two thirds',
    energy: 'N^{-1/6}',
    receiver: 'N^{1/6}',
    compared:
      'One gap closes while the other opens. The energy detector sinks toward the dashed red line, its false-alarm rate, where it tells nothing. The receiver climbs toward 1.',
  },
  {
    id: 'one',
    exponent: 1,
    latex: '-1',
    spoken: 'Fade like N to the minus one',
    energy: 'N^{-1/2}',
    receiver: 'N^{0}',
    compared:
      'With this fade the energy detector sinks toward the dashed red line, its false-alarm rate. But the gap of the receiver stays where it is: the total energy collected no longer grows, so a longer record gains the receiver nothing.',
  },
]
const OPENING_FADE = 1

const TITLE = 'Hearing a signal by its loudness alone'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  square: {
    predict:
      'Two samples are squared and added. That is all a detector can do when it knows only that a signal would raise the power. The upper row shows that energy with noise alone and with the signal, counted in noise widths from its noise-only mean. The lower row is a receiver that knows the waveform and reads the same two samples. Drag the threshold: both rows spend the same budget of false alarms, the hatched red area.',
    compare:
      'The green area is what each detector catches. With two samples both piles of the energy are exponentials, and their tails are tied by a power: the caught share is the budget raised to the ratio of the two powers, here $1/2$. The receiver catches more of the same signals from the same two samples.',
  },
  more: {
    predict:
      'Each detector now reads $N$ samples at the same power. Drag the point in the other plot to lengthen the record, or press Four times the samples, and watch the gap of each row.',
    compare:
      'Both gaps grow like $\\sqrt{N}$, and the piles of the energy lose their skew as the record grows: a sum of many squares is close to Gaussian. The curves give the detections of each detector at every record length. The solid one is exact up to 512 samples. The dashed one is its Gaussian approximation, which errs for short records.',
  },
  whisper: {
    predict:
      'The power now falls as the record grows. It keeps the value you set at 16 samples and fades like the power of $N$ you choose. Lengthen the record and watch both gaps.',
    compare:
      'Past 512 samples the energy detector is drawn with its Gaussian approximation, and the plot says so.',
  },
}

const MORE_PREDICTION: PredictionRecord = {
  question:
    'Collect four times as many samples at the same power. What happens to the gap between the two piles of each detector, counted in noise widths?',
  options: [
    { label: 'It doubles for both', correct: true },
    { label: 'It quadruples for both', correct: false },
    {
      label: 'It doubles for the receiver only',
      correct: false,
    },
  ],
  answer:
    'Averaging $N$ squares leaves the two piles of the energy $P$ apart and narrows them like $1/\\sqrt{N}$, so their gap is $\\sqrt{N/2}\\,P/\\sigma^2$ noise widths. The receiver adds up the waveform itself, and its gap is $\\sqrt{N P/\\sigma^2}$. Both grow like $\\sqrt{N}$. They differ in how they depend on the power: in proportion for the energy detector, as a square root for the receiver. A weak signal hurts the energy detector far more.',
}

const WHISPER_PREDICTION: PredictionRecord = {
  question:
    'Lower the power as the record grows, like $N^{-2/3}$. What happens to the two detectors as $N$ grows?',
  options: [
    { label: 'Both improve, the total energy still grows', correct: false },
    {
      label: 'The receiver climbs and the energy detector sinks',
      correct: true,
    },
    { label: 'Both sink, the signal fades too fast', correct: false },
  ],
  answer:
    'With $P \\propto N^{-2/3}$ the gap of the energy detector goes like $\\sqrt{N}\\,N^{-2/3} = N^{-1/6}$ and closes, while the gap of the receiver goes like $\\sqrt{N \\cdot N^{-2/3}} = N^{1/6}$ and opens. Any fade between $N^{-1/2}$ and $N^{-1}$ does the same. The approach is slow, because a sixth root barely moves: a million times more samples close the gap of the energy detector by a factor of 10 only.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  square: { scene: 'more', label: 'Next: collect more samples' },
  more: { scene: 'whisper', label: 'Next: lower the power as N grows' },
  whisper: null,
}

/** A record length in words a plot can print: 1,024 or 10⁶. */
const samplesName = (samples: number) =>
  samples >= SAMPLES_RANGE.max ? '10⁶' : samples.toLocaleString('en-US')

/** The same inside a formula, where a bare comma would be spaced out. */
const samplesInMath = (samples: number) =>
  samples.toLocaleString('en-US').replaceAll(',', '{,}')

/** A power in units of the noise, with digits left when it is faint. */
const powerName = (power: number) => formatNumber(power, power < 0.01 ? 4 : 3)

/** What one detector does with a record: its piles and what it catches. */
type Detector = {
  readonly noise: (z: number) => number
  readonly signal: (z: number) => number
  /** Threshold, centre of the signal pile and its spread, in noise widths. */
  readonly threshold: number
  readonly gap: number
  readonly spread: number
  readonly caught: number
  /** Drawn with the Gaussian approximation, past the exact records. */
  readonly approximate: boolean
}

function energyDetector(samples: number, snr: number, alpha: number): Detector {
  const gap = energyDeflection(samples, snr)
  if (samples > EXACT_SAMPLES_MAX) {
    return {
      noise: (z) => normalPdf(z, 0, 1),
      signal: (z) => normalPdf(z, gap, 1 + snr),
      threshold: qInv(alpha),
      gap,
      spread: 1 + snr,
      caught: energyDetectionGaussian(samples, snr, alpha),
      approximate: true,
    }
  }
  const step = Math.sqrt(2 / samples)
  return {
    noise: (z) => step * averagePowerDensity(samples, 0, 1 + z * step),
    signal: (z) => step * averagePowerDensity(samples, snr, 1 + z * step),
    threshold: (energyThreshold(samples, alpha) - 1) / step,
    gap,
    spread: 1 + snr,
    caught: energyDetection(samples, snr, alpha),
    approximate: false,
  }
}

function receiverDetector(
  samples: number,
  snr: number,
  alpha: number,
): Detector {
  const gap = waveformDeflection(samples, snr)
  return {
    noise: (z) => normalPdf(z, 0, 1),
    signal: (z) => normalPdf(z, gap, 1),
    threshold: qInv(alpha),
    gap,
    spread: 1,
    caught: waveformDetection(samples, snr, alpha),
    approximate: false,
  }
}

/** Both detectors are read on one axis, in widths of the noise pile. */
const AXIS_NAME = 'noise widths'

/** What a detector catches, with ≈ where it comes from an approximation. */
const caughtName = (detector: Detector) =>
  detector.approximate
    ? approximatePercent(detector.caught)
    : formatPercentValue(detector.caught)

/** The same inside a formula. */
const caughtInMath = (detector: Detector) =>
  caughtName(detector).replace('≈', '\\approx ').replace('%', '\\%')

type RowsPlotProps = {
  readonly layout: RowsLayout
  readonly scene: Scene
  readonly samples: number
  readonly alpha: number
  readonly energy: Detector
  readonly receiver: Detector
  readonly comparing: boolean
  /** What each detector catches is printed: always, past the first step. */
  readonly reveal: boolean
  readonly onAlpha: (alpha: number) => void
}

/** Both detectors on one axis of noise widths, each with its two piles. */
function RowsPlot({
  layout,
  scene,
  samples,
  alpha,
  energy,
  receiver,
  comparing,
  reveal,
  onAlpha,
}: RowsPlotProps) {
  const hatchId = `hatch-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const small = widestLabelMetrics(10, unit)
  const { left, right } = layout
  const x = (z: number) => widthsX(layout, z)
  const grid = useMemo(
    () => linspace(WIDTHS_RANGE.min, WIDTHS_RANGE.max, 391),
    [],
  )
  const columnsAt = useMemo(
    () => linspace(WIDTHS_RANGE.min, WIDTHS_RANGE.max, 66),
    [],
  )
  // Where the name of the axis starts: a tick number keeps clear of it.
  const axisNameLeft = right - (AXIS_NAME.length + 1) * small.charWidth
  const movable = scene === 'square'

  const drawRow = (
    detector: Detector,
    axis: number,
    title: string,
    ink: string,
    formula: string,
    named: boolean,
  ) => {
    const y = (density: number) => axis - densityRise(layout, density)
    const curve = (law: (z: number) => number) =>
      linePath(grid.map((z) => [x(z), y(law(z))]))
    const tail = (law: (z: number) => number) => {
      const from = clamp(detector.threshold, WIDTHS_RANGE.min, WIDTHS_RANGE.max)
      const inner = linspace(from, WIDTHS_RANGE.max, 140)
      return `${linePath(inner.map((z) => [x(z), y(law(z))]))} L ${x(WIDTHS_RANGE.max).toFixed(1)} ${String(axis)} L ${x(from).toFixed(1)} ${String(axis)} Z`
    }
    const tx = x(detector.threshold)
    const titleY =
      axis === layout.energyAxis ? layout.energyTitle : layout.receiverTitle
    const summaryY = titleY + 17
    const lineTop = summaryY + 6 * unit
    const away = detector.gap - 2 * detector.spread > WIDTHS_RANGE.max
    const offAxis = detector.gap > WIDTHS_RANGE.max - 0.6

    const summary = [
      { text: `spent ${formatPercentValue(alpha)}`, ink: 'fill-false-alarm' },
      ...(reveal
        ? [
            {
              text: `, caught ${caughtName(detector)}`,
              ink: 'fill-detection',
            },
          ]
        : []),
    ]
    const summaryChars = summary.reduce((n, part) => n + part.text.length, 0)
    const summaryHalf = ((summaryChars + 1) * text.charWidth) / 2
    const summarySpot: Spot = {
      x: clamp(tx, 2 + summaryHalf, layout.width - 2 - summaryHalf),
      y: summaryY,
      anchor: 'middle',
    }
    const fullTitle = detector.approximate
      ? `${title}, Gaussian approximation`
      : title

    // The gap of the two piles, measured under the axis.
    const gapEnd = Math.min(detector.gap, WIDTHS_RANGE.max)
    const bar = gapBarY(axis)
    const gapName = comparing
      ? `gap ${formula} = ${formatNumber(detector.gap, 2)}`
      : `gap ${formatNumber(detector.gap, 2)}`
    const gapHalf = ((gapName.length + 1) * small.charWidth) / 2
    const gapX = clamp(
      (x(0) + x(gapEnd)) / 2,
      2 + gapHalf,
      layout.width - 2 - gapHalf,
    )

    // The two piles are named once, above everything drawn in the row.
    const names: Array<{
      readonly spot: Spot
      readonly name: string
      readonly ink: string
    }> = []
    if (named) {
      const envelope = (z: number) =>
        Math.max(detector.noise(z), detector.signal(z))
      const taken: Array<Box> = [
        ...segmentBoxes(tx, lineTop, tx, axis, 4 * unit).map(firm),
        firm(padded(textBox(summarySpot, summaryChars, text), 2 * unit)),
        firm(
          padded(
            textBox(
              { x: left, y: titleY, anchor: 'start' },
              fullTitle.length,
              text,
            ),
            2 * unit,
          ),
        ),
        ...columnsAt.map((z) => ({
          left: x(z) - 3.2 * unit,
          top: y(envelope(z)) - 3 * unit,
          right: x(z) + 3.2 * unit,
          bottom: axis,
        })),
        // The outlines of the two piles: no name may lie on one.
        ...[detector.noise, ...(away ? [] : [detector.signal])].flatMap((law) =>
          pathBoxes(
            grid
              .filter((_, index) => index % 3 === 0)
              .map((z) => [x(z), y(law(z))]),
            3 * unit,
          ).map(firm),
        ),
      ]
      const frame: Box = {
        left: 2,
        top: 4,
        right: layout.width - 2,
        bottom: axis - 2,
      }
      const spotsFor = (centre: number, top: number, outward: 1 | -1) => {
        const spots: Array<{ readonly spot: Spot; readonly far: number }> = []
        for (let row = 0; row < 6; row += 1) {
          for (let k = -6; k <= 22; k += 1) {
            spots.push({
              spot: {
                x: x(centre) + outward * (k * 8 - 12) * unit,
                y: top - (7 + 13 * row) * unit,
                anchor: outward === 1 ? 'start' : 'end',
              },
              far: Math.abs(k) * 8 + row * 13 + (k < 0 ? 4 : 0),
            })
            // Beside the pile, lower down, when there is no room above it.
            spots.push({
              spot: {
                x: x(centre) + outward * (k * 8 + 20) * unit,
                y: top + (20 + 13 * row) * unit,
                anchor: outward === 1 ? 'start' : 'end',
              },
              far: 60 + Math.abs(k) * 8 + row * 13,
            })
          }
        }
        return spots.sort((a, b) => a.far - b.far).map((entry) => entry.spot)
      }
      // A name takes the place that costs the least among those that lie on
      // no outline, no line and no other name. With no such place it is said
      // in one word, and left out before it is laid on any of them.
      const place = (
        candidates: ReadonlyArray<Spot>,
        wordings: ReadonlyArray<string>,
      ) => {
        for (const name of wordings) {
          let best: Spot | null = null
          let least = FIRM_COST
          for (const spot of candidates) {
            const cost = spotCost(spot, name.length, taken, frame, text)
            if (cost < least) {
              best = spot
              least = cost
            }
            if (cost === 0) {
              break
            }
          }
          if (best !== null) {
            taken.push(firm(padded(textBox(best, name.length, text), 3 * unit)))
            return { name, spot: best }
          }
        }
        return null
      }
      const peakOf = (law: (z: number) => number) =>
        grid.reduce((best, z) => (law(z) > law(best) ? z : best), 0)
      const noisePeak = peakOf(detector.noise)
      const noiseName = place(
        spotsFor(noisePeak, y(detector.noise(noisePeak)), -1),
        ['noise only', 'noise'],
      )
      if (noiseName !== null) {
        names.push({ ...noiseName, ink: 'fill-h0' })
      }
      if (!offAxis) {
        const signalPeak = peakOf(detector.signal)
        const signalName = place(
          spotsFor(signalPeak, y(detector.signal(signalPeak)), 1),
          ['with the signal', 'signal'],
        )
        if (signalName !== null) {
          names.push({ ...signalName, ink: 'fill-h1-ink' })
        }
      }
    }

    return (
      <g>
        <text x={left} y={titleY} className={`${ink} font-mono plot-text-sm`}>
          {fullTitle}
        </text>
        {away ? null : (
          <path
            d={tail(detector.signal)}
            className="fill-detection"
            opacity={0.22}
          />
        )}
        <path d={tail(detector.noise)} fill={`url(#${hatchId})`} />
        <path
          d={curve(detector.noise)}
          fill="none"
          className="stroke-h0"
          strokeWidth={1.8}
          {...(detector.approximate ? { strokeDasharray: '5 3' } : {})}
        />
        {away ? null : (
          <path
            d={curve(detector.signal)}
            fill="none"
            className="stroke-h1"
            strokeWidth={1.8}
            {...(detector.approximate ? { strokeDasharray: '5 3' } : {})}
          />
        )}
        <line
          x1={left}
          y1={axis}
          x2={right}
          y2={axis}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <g className="fill-muted-foreground stroke-muted-foreground">
          {[-2, 0, 2, 4, 6].map((tick) => (
            <g key={tick}>
              <line
                x1={x(tick)}
                y1={axis}
                x2={x(tick)}
                y2={axis + 4}
                strokeWidth={1}
              />
              {x(tick) + small.charWidth < axisNameLeft ? (
                <text
                  x={x(tick)}
                  y={axis + 10 + 9 * unit}
                  textAnchor="middle"
                  stroke="none"
                  className="font-mono plot-text-xs"
                >
                  {minusSign(String(tick))}
                </text>
              ) : null}
            </g>
          ))}
          <text
            x={right}
            y={axis + 10 + 9 * unit}
            textAnchor="end"
            stroke="none"
            className="font-mono plot-text-xs"
          >
            {AXIS_NAME}
          </text>
        </g>
        <line
          x1={tx}
          y1={lineTop}
          x2={tx}
          y2={axis}
          className="stroke-threshold"
          strokeWidth={2}
          strokeDasharray="5 3"
        />
        <text
          x={summarySpot.x}
          y={summarySpot.y}
          textAnchor="middle"
          className="font-mono plot-text-sm"
        >
          {summary.map((part) => (
            <tspan key={part.ink} className={part.ink}>
              {part.text}
            </tspan>
          ))}
        </text>
        {names.map((entry) => (
          <text
            key={entry.name}
            x={entry.spot.x}
            y={entry.spot.y}
            textAnchor={entry.spot.anchor}
            className={`${entry.ink} font-mono plot-text-sm`}
          >
            {entry.name}
          </text>
        ))}
        <path
          d={`M ${x(0).toFixed(1)} ${String(bar - 4)} v 8 M ${x(0).toFixed(1)} ${String(bar)} H ${x(gapEnd).toFixed(1)}${offAxis ? '' : ` M ${x(gapEnd).toFixed(1)} ${String(bar - 4)} v 8`}`}
          fill="none"
          className="stroke-h1"
          strokeWidth={1.5}
        />
        {offAxis ? (
          <path
            d={`M ${(x(gapEnd) - 6).toFixed(1)} ${String(bar - 4)} L ${x(gapEnd).toFixed(1)} ${String(bar)} L ${(x(gapEnd) - 6).toFixed(1)} ${String(bar + 4)}`}
            fill="none"
            className="stroke-h1"
            strokeWidth={1.5}
          />
        ) : null}
        <text
          x={gapX}
          y={gapNameY(axis, unit)}
          textAnchor="middle"
          className="fill-h1-ink font-mono plot-text-xs"
        >
          {offAxis ? `${gapName}, off this axis` : gapName}
        </text>
      </g>
    )
  }

  const tx = x(energy.threshold)
  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Two detectors reading ${samplesName(samples)} samples. The piles of the energy detector stand ${formatNumber(energy.gap, 2)} noise widths apart, those of the receiver that knows the waveform ${formatNumber(receiver.gap, 2)}.`}
      {...(movable
        ? {
            dragArea: {
              x: 0,
              y: layout.energyTitle + 14,
              width: layout.width,
              height: layout.energyAxis + 20 - (layout.energyTitle + 14),
            },
            onDragPoint: (px: number) => {
              // The threshold under the pointer, turned into the budget it spends.
              const step = Math.sqrt(2 / samples)
              onAlpha(energyTail(samples, 0, 1 + widthsAt(layout, px) * step))
            },
            handle: {
              x: tx,
              y: layout.energyAxis,
              label:
                'The threshold of both detectors. Arrow keys spend or save half a point of false alarms.',
              valueText: `false alarms ${formatPercentValue(alpha)}`,
              value: alpha,
              min: ALPHA_RANGE.min,
              max: ALPHA_RANGE.max,
              onNudge: (dx: number, dy: number) => {
                // To the right the threshold rises and the budget shrinks.
                onAlpha(alpha - (dx + dy) * 0.005)
              },
            },
          }
        : {})}
      onUnit={setUnit}
    >
      <Hatch id={hatchId} className="stroke-false-alarm" />
      {drawRow(
        energy,
        layout.energyAxis,
        'energy detector',
        'fill-foreground',
        '√(N/2) P/σ²',
        true,
      )}
      {drawRow(
        receiver,
        layout.receiverAxis,
        'receiver that knows the waveform',
        'fill-prior',
        '√(NP/σ²)',
        false,
      )}
      {movable ? (
        <circle
          data-mark="threshold"
          cx={tx}
          cy={layout.energyAxis}
          r={7}
          className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
          strokeWidth={1.5}
        />
      ) : null}
    </Plot>
  )
}

type CurvePlotProps = {
  readonly layout: CurveLayout
  readonly scene: Scene
  readonly samples: number
  readonly alpha: number
  /** The signal power at a record length: fixed, or fading with it. */
  readonly powerAt: (samples: number) => number
  readonly energy: Detector
  readonly receiver: Detector
  readonly comparing: boolean
  /** The two points of the current record are drawn. */
  readonly reveal: boolean
  /** Record lengths already tried under these settings. */
  readonly trail: ReadonlyArray<number>
  readonly onSamples: (samples: number) => void
}

/** What each detector catches, against the record length. */
function CurvePlot({
  layout,
  scene,
  samples,
  alpha,
  powerAt,
  energy,
  receiver,
  comparing,
  reveal,
  trail,
  onSamples,
}: CurvePlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const x = (n: number) => samplesX(layout, n)
  const y = (p: number) => probabilityY(layout, p)
  const { left, right, top, bottom } = layout
  const movable = scene !== 'square'
  const exactAt = (n: number) => energyDetection(n, powerAt(n), alpha)
  const approxAt = (n: number) => energyDetectionGaussian(n, powerAt(n), alpha)
  const receiverAt = (n: number) => waveformDetection(n, powerAt(n), alpha)
  const energyAt = (n: number) =>
    n > EXACT_SAMPLES_MAX ? approxAt(n) : exactAt(n)

  // Record lengths spread evenly on the logarithmic axis.
  const sweep = useMemo(
    () =>
      linspace(
        Math.log10(SAMPLES_RANGE.min),
        Math.log10(SAMPLES_RANGE.max),
        140,
      ).map((exponent) => 10 ** exponent),
    [],
  )
  const exactRecords = useMemo(() => {
    const whole = sweep
      .map((n) => Math.round(n))
      .filter((n) => n >= SAMPLES_RANGE.min && n <= EXACT_SAMPLES_MAX)
    return [...new Set([...whole, EXACT_SAMPLES_MAX])].sort((a, b) => a - b)
  }, [sweep])
  const curves =
    comparing && movable
      ? {
          exact: linePath(exactRecords.map((n) => [x(n), y(exactAt(n))])),
          approximate: linePath(sweep.map((n) => [x(n), y(approxAt(n))])),
          receiver: linePath(sweep.map((n) => [x(n), y(receiverAt(n))])),
        }
      : null

  const here = {
    x: x(samples),
    energy: y(energy.caught),
    receiver: y(receiver.caught),
  }
  const frame: Box = {
    left: left + 2,
    top: top - 14,
    right: layout.width - 2,
    bottom: bottom - 2,
  }
  const floorName = `false alarms ${formatPercentValue(alpha)}`
  // The two points of this record, and the rule through them.
  const marks: ReadonlyArray<Box> = [
    ...segmentBoxes(here.x, top, here.x, bottom, 4 * unit),
    ...(reveal
      ? [
          firm(dotBox(here.x, here.energy, 9 * unit)),
          firm(dotBox(here.x, here.receiver, 8 * unit)),
        ]
      : []),
  ]
  // The floor is named at the right end of its line, under it, or over it
  // when the axis numbers are in the way. Where a detector has sunk onto
  // the floor there, the name moves to the other end of the line.
  const floorUnder = y(alpha) + 12 * unit
  const floorOver = y(alpha) - 5 * unit
  const floorRows =
    y(alpha) + 16 * unit < bottom ? [floorUnder, floorOver] : [floorOver]
  const floorSpot = pickSpot(
    [
      ...floorRows.map((row): Spot => ({ x: right, y: row, anchor: 'end' })),
      ...floorRows.map(
        (row): Spot => ({ x: left + 6 * unit, y: row, anchor: 'start' }),
      ),
    ],
    floorName.length,
    marks,
    frame,
    text,
    { x: right, y: floorOver, anchor: 'end' },
  )
  const taken: Array<Box> = [
    firm(padded(textBox(floorSpot, floorName.length, text), 2 * unit)),
    ...marks,
    ...(curves === null
      ? trail.flatMap((n) => [
          dotBox(x(n), y(energyAt(n)), 4 * unit),
          dotBox(x(n), y(receiverAt(n)), 4 * unit),
        ])
      : [
          ...exactRecords.map((n) => dotBox(x(n), y(exactAt(n)), 4 * unit)),
          ...sweep.flatMap((n) => [
            dotBox(x(n), y(approxAt(n)), 4 * unit),
            dotBox(x(n), y(receiverAt(n)), 4 * unit),
          ]),
        ]),
  ]
  const place = (candidates: ReadonlyArray<Spot>, chars: number): Spot => {
    const spot = pickSpot(candidates, chars, taken, frame, text, {
      x: frame.left + 4 * unit,
      y: frame.top + 14 * unit,
      anchor: 'start',
    })
    taken.push(firm(padded(textBox(spot, chars, text), 3 * unit)))
    return spot
  }
  const beside = (px: number, py: number, gap: number) =>
    [1, 2, 3.2, 4.6, 6.2, 8].flatMap((r) =>
      around(px, py, r * gap * unit, text),
    )
  const energyValue = caughtName(energy)
  const receiverValue = formatPercentValue(receiver.caught)
  const energySpot = reveal
    ? place(beside(here.x, here.energy, 12), energyValue.length)
    : null
  const receiverSpot = reveal
    ? place(beside(here.x, here.receiver, 12), receiverValue.length)
    : null
  // The curves are named where they run apart from one another.
  const nameAt = (n: number, law: (n: number) => number, name: string) =>
    place(beside(x(n), y(law(n)), 11), name.length)
  const names =
    curves === null
      ? []
      : [
          {
            name: 'receiver',
            ink: 'fill-prior',
            spot: nameAt(40, receiverAt, 'receiver'),
          },
          {
            name: 'energy, exact',
            ink: 'fill-foreground',
            spot: nameAt(90, exactAt, 'energy, exact'),
          },
          {
            name: 'approximation',
            ink: 'fill-muted-foreground',
            spot: nameAt(50000, approxAt, 'approximation'),
          },
        ]

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Detections against the record length, on a logarithmic axis from 2 samples to a million. At ${samplesName(samples)} samples the energy detector catches ${formatPercentValue(energy.caught)} and the receiver that knows the waveform ${formatPercentValue(receiver.caught)}.`}
      {...(movable
        ? {
            dragArea: {
              x: left - 6,
              y: top - 6,
              width: right - left + 12,
              height: bottom - top + 12,
            },
            onDragPoint: (px: number) => {
              onSamples(RUNGS[nearestRung(samplesAt(layout, px))] ?? samples)
            },
            handle: {
              x: here.x,
              y: here.energy,
              label:
                'The record length. Arrow keys go to the next longer or shorter record.',
              valueText: `${samplesName(samples)} samples, energy detector ${formatPercentValue(energy.caught)}, receiver ${formatPercentValue(receiver.caught)}`,
              value: nearestRung(samples),
              min: 0,
              max: RUNGS.length - 1,
              onNudge: (dx: number, dy: number) => {
                const index = clamp(
                  nearestRung(samples) + dx + dy,
                  0,
                  RUNGS.length - 1,
                )
                onSamples(RUNGS[index] ?? samples)
              },
            },
          }
        : {})}
      onUnit={setUnit}
    >
      <text
        x={left}
        y={top - 16}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        ↑ share of signals caught
      </text>
      <line
        x1={left}
        y1={y(1)}
        x2={right}
        y2={y(1)}
        className="stroke-border"
        strokeWidth={1}
        strokeDasharray="3 4"
      />
      {/* The floor: a detector that tells nothing still alarms this often. */}
      <line
        x1={left}
        y1={y(alpha)}
        x2={right}
        y2={y(alpha)}
        className="stroke-false-alarm"
        strokeWidth={1.2}
        strokeDasharray="4 3"
      />
      <text
        x={floorSpot.x}
        y={floorSpot.y}
        textAnchor={floorSpot.anchor}
        className="fill-false-alarm font-mono plot-text-sm"
      >
        {floorName}
      </text>
      <line
        x1={left}
        y1={bottom}
        x2={right}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={bottom}
        x2={left}
        y2={top}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <g className="fill-muted-foreground stroke-muted-foreground">
        {[
          { n: 10, name: '10' },
          { n: 100, name: '10²' },
          { n: 1000, name: '10³' },
          { n: 10000, name: '10⁴' },
          { n: 100000, name: '10⁵' },
          { n: 1000000, name: '10⁶' },
        ].map((tick) => (
          <g key={tick.n}>
            <line
              x1={x(tick.n)}
              y1={bottom}
              x2={x(tick.n)}
              y2={bottom + 4}
              strokeWidth={1}
            />
            <text
              x={x(tick.n)}
              y={bottom + 6 + 9 * unit}
              textAnchor={tick.n === 1000000 ? 'end' : 'middle'}
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {tick.name}
            </text>
          </g>
        ))}
        {[0, 0.5, 1].map((tick) => (
          <g key={tick}>
            <line
              x1={left - 4}
              y1={y(tick)}
              x2={left}
              y2={y(tick)}
              strokeWidth={1}
            />
            <text
              x={left - 6}
              y={y(tick) + 3 * unit}
              textAnchor="end"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {String(tick)}
            </text>
          </g>
        ))}
      </g>
      <text
        x={left}
        y={bottom + 8 + 21 * unit}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        samples N, each mark ten times more →
      </text>
      {/* Where the exact chi-squared ends and its approximation takes over. */}
      <line
        x1={x(EXACT_SAMPLES_MAX)}
        y1={bottom}
        x2={x(EXACT_SAMPLES_MAX)}
        y2={bottom - 7}
        className="stroke-foreground"
        strokeWidth={1.4}
      />
      <line
        x1={here.x}
        y1={top}
        x2={here.x}
        y2={bottom}
        className="stroke-cursor"
        strokeWidth={1}
        opacity={0.45}
      />
      {curves === null ? (
        trail.map((n) => (
          <g key={n}>
            <circle
              cx={x(n)}
              cy={y(receiverAt(n))}
              r={1.8}
              className="fill-prior [r:calc(1.8px*var(--plot-px,1))]"
            />
            <circle
              cx={x(n)}
              cy={y(energyAt(n))}
              r={1.8}
              className="fill-foreground [r:calc(1.8px*var(--plot-px,1))]"
            />
          </g>
        ))
      ) : (
        <g data-layer="comparison">
          <path
            d={curves.approximate}
            fill="none"
            className="stroke-muted-foreground"
            strokeWidth={1.4}
            strokeDasharray="5 3"
          />
          <path
            d={curves.exact}
            fill="none"
            className="stroke-foreground"
            strokeWidth={2.2}
          />
          <path
            d={curves.receiver}
            fill="none"
            className="stroke-prior"
            strokeWidth={2}
          />
        </g>
      )}
      {names.map((entry) => (
        <text
          key={entry.name}
          data-layer="comparison"
          x={entry.spot.x}
          y={entry.spot.y}
          textAnchor={entry.spot.anchor}
          className={`plot-halo ${entry.ink} font-mono plot-text-sm`}
        >
          {entry.name}
        </text>
      ))}
      {reveal ? (
        <g {...(movable ? {} : { 'data-layer': 'comparison' })}>
          <circle
            cx={here.x}
            cy={here.receiver}
            r={4.6}
            className="fill-prior stroke-card [r:calc(4.6px*var(--plot-px,1))]"
            strokeWidth={1.3}
          />
          <circle
            data-mark="record"
            cx={here.x}
            cy={here.energy}
            r={movable ? 6.5 : 4.6}
            className={
              movable
                ? 'fill-cursor stroke-card [r:calc(6.5px*var(--plot-px,1))]'
                : 'fill-foreground stroke-card [r:calc(4.6px*var(--plot-px,1))]'
            }
            strokeWidth={1.5}
          />
          {receiverSpot === null ? null : (
            <text
              x={receiverSpot.x}
              y={receiverSpot.y}
              textAnchor={receiverSpot.anchor}
              className="plot-halo fill-prior font-mono plot-text-sm"
            >
              {receiverValue}
            </text>
          )}
          {energySpot === null ? null : (
            <text
              x={energySpot.x}
              y={energySpot.y}
              textAnchor={energySpot.anchor}
              className="plot-halo fill-foreground font-mono plot-text-sm"
            >
              {energyValue}
            </text>
          )}
        </g>
      ) : null}
    </Plot>
  )
}

type EnergyFigureProps = {
  /** The module's prediction, staged in the first step. */
  readonly prediction: PredictionRecord
}

function EnergyFigure({ prediction }: EnergyFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('square')
  const [alpha, setAlphaRaw] = useState(0.1)
  const [samplesSet, setSamplesSet] = useState<number>(SAMPLES_RANGE.min)
  const [powerSet, setPowerSet] = useState(DOUBLING)
  const [fadeIndex, setFadeIndex] = useState(OPENING_FADE)
  const [trails, setTrails] = useState<
    Readonly<Record<string, ReadonlyArray<number>>>
  >({})
  const comparing = stage === 'compare'
  const setAlpha = (next: number) => {
    setAlphaRaw(clamp(next, ALPHA_RANGE.min, ALPHA_RANGE.max))
  }

  // Each step changes one condition: the record, then how the power goes with it.
  const samples = scene === 'square' ? SAMPLES_RANGE.min : samplesSet
  const fade = FADES[fadeIndex] ?? FADES[OPENING_FADE]
  const exponent = fade?.exponent ?? 2 / 3
  const start = scene === 'square' ? DOUBLING : powerSet
  const powerAt = (n: number) =>
    scene === 'whisper'
      ? snrOnPath(n, { samples: PATH_START, snr: start }, exponent)
      : start
  const power = powerAt(samples)
  const energy = energyDetector(samples, power, alpha)
  const receiver = receiverDetector(samples, power, alpha)

  // Every record tried leaves its two points behind, until the curves are shown.
  const trailKey = `${scene} ${String(start)} ${String(exponent)} ${alpha.toFixed(3)}`
  const record = (next: number) => {
    setTrails((current) => {
      const list = current[trailKey] ?? []
      return list.includes(samples)
        ? current
        : { ...current, [trailKey]: [...list, samples] }
    })
    setSamplesSet(next)
  }
  const pct = percentInMath
  const two = (value: number) => formatNumber(value, 2)

  const gate =
    scene === 'square'
      ? prediction
      : scene === 'more'
        ? MORE_PREDICTION
        : WHISPER_PREDICTION
  const options = gate.options ?? []
  const closedForm = alpha ** (1 / (1 + power))
  const fourfold = 4 * samples
  const million = SAMPLES_RANGE.max
  const farEnergy = energyDetectionGaussian(million, powerAt(million), alpha)
  const farReceiver = waveformDetection(million, powerAt(million), alpha)
  const measured =
    scene === 'square'
      ? `With a budget of $${pct(alpha)}$ the threshold stands at $${two(energyThreshold(samples, alpha))}$ times the noise power. The energy detector catches $${pct(energy.caught)}$, which is the budget raised to the power $1/2$: $${formatNumber(alpha, 3)}^{1/2} = ${formatNumber(closedForm, 3)}$. The receiver catches $${pct(receiver.caught)}$ of the same signals.`
      : scene === 'more'
        ? `With $N = ${samplesInMath(samples)}$ the piles of the energy detector stand $${two(energy.gap)}$ noise widths apart and those of the receiver $${two(receiver.gap)}$. With four times the samples, $N = ${samplesInMath(fourfold)}$, they would stand $${two(energyDeflection(fourfold, power))}$ and $${two(waveformDeflection(fourfold, power))}$ apart, twice as far. Here the energy detector catches $${caughtInMath(energy)}$ and the receiver $${pct(receiver.caught)}$.`
        : `At $N = ${samplesInMath(samples)}$ the power is $${powerName(power)}$ of the noise. The energy detector catches $${caughtInMath(energy)}$ and the receiver $${pct(receiver.caught)}$. The gap of the energy detector goes like $${fade?.energy ?? ''}$ and that of the receiver like $${fade?.receiver ?? ''}$. At a million samples the approximation gives $${pct(farEnergy)}$ for the energy detector, against a false-alarm rate of $${pct(alpha)}$, and the receiver catches $${pct(farReceiver)}$.`
  const next = NEXT[scene]
  const rung = nearestRung(samples)

  return (
    <FigureShell
      title={TITLE}
      instruction={
        scene === 'whisper' && comparing
          ? `${fade?.compared ?? ''} ${PROMPTS.whisper.compare}`
          : PROMPTS[scene][stage]
      }
      scenes={{
        id: figureId,
        steps: SCENES,
        current: scene,
        onChange: setScene,
      }}
      controls={
        <>
          {scene === 'square' ? (
            <SliderControl
              label="False-alarm budget"
              variable="α"
              value={Math.round(alpha * 1000) / 10}
              min={ALPHA_RANGE.min * 100}
              max={ALPHA_RANGE.max * 100}
              step={0.5}
              meaning="The share of noise you let across. Or drag the threshold."
              onValueChange={(value) => {
                setAlpha(value / 100)
              }}
              format={(value) => `${value.toFixed(1)}%`}
            />
          ) : (
            <>
              <SliderControl
                label="Samples"
                variable="N"
                value={rung}
                min={0}
                max={RUNGS.length - 1}
                step={1}
                meaning="The record length, on a logarithmic scale. Or drag the point."
                onValueChange={(value) => {
                  record(RUNGS[value] ?? samples)
                }}
                format={() => `N = ${samplesName(samples)}`}
              />
              <SliderControl
                label={
                  scene === 'whisper' ? 'Power at 16 samples' : 'Signal power'
                }
                variable="P/σ²"
                value={powerSet}
                min={0.05}
                max={2}
                step={0.05}
                meaning="How loud the signal is, in units of the noise power."
                onValueChange={setPowerSet}
                format={(value) => value.toFixed(2)}
              />
            </>
          )}
          <div className="flex w-full flex-wrap items-center gap-2 lg:justify-end">
            {scene === 'more' ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={fourfold > SAMPLES_RANGE.max}
                onClick={() => {
                  record(fourfold)
                }}
              >
                Four times the samples
              </Button>
            ) : null}
            {scene === 'whisper'
              ? FADES.map((option, index) => (
                  <Button
                    key={option.id}
                    type="button"
                    size="sm"
                    variant={index === fadeIndex ? 'secondary' : 'outline'}
                    aria-pressed={index === fadeIndex}
                    aria-label={option.spoken}
                    onClick={() => {
                      setFadeIndex(index)
                    }}
                  >
                    <MathText text={`$P \\propto N^{${option.latex}}$`} />
                  </Button>
                ))
              : null}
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
            label="Samples $N$, and the power $P/\sigma^2$ they see"
            value={`${samplesName(samples)}, ${powerName(power)}`}
          />
          <ReadoutRow
            label="Gap of the energy detector, in noise widths"
            value={two(energy.gap)}
            tone="h1"
          />
          <ReadoutRow
            label="Gap of the receiver, in noise widths"
            value={two(receiver.gap)}
            tone="h1"
          />
          <ReadoutRow
            label="False-alarm budget of both"
            value={formatPercentValue(alpha)}
            tone="bad"
          />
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
        <RowsPlot
          layout={compact ? ROWS_NARROW : ROWS_WIDE}
          scene={scene}
          samples={samples}
          alpha={alpha}
          energy={energy}
          receiver={receiver}
          comparing={comparing}
          reveal={comparing || scene !== 'square'}
          onAlpha={setAlpha}
        />
        <CurvePlot
          layout={compact ? CURVE_NARROW : CURVE_WIDE}
          scene={scene}
          samples={samples}
          alpha={alpha}
          powerAt={powerAt}
          energy={energy}
          receiver={receiver}
          comparing={comparing}
          reveal={comparing || scene !== 'square'}
          trail={trails[trailKey] ?? []}
          onSamples={record}
        />
      </div>
    </FigureShell>
  )
}

export { EnergyFigure }
