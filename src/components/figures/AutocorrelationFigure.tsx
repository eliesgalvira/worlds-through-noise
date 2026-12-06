import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  LAG_NARROW,
  LAG_WIDE,
  PROBE_RADIUS,
  PROBE_RIM,
  RECORD_NARROW,
  RECORD_WIDE,
  SPECTRUM_NARROW,
  SPECTRUM_WIDE,
  frequencyAt,
  frequencyX,
  guideStretches,
  lagAt,
  lagAxisTitleY,
  lagX,
  slotWidth,
  slotX,
  spectrumAxisTitleY,
  spectrumNumbersY,
  spectrumRows,
  spectrumY,
} from '@/components/figures/autocorrelation-layout.ts'
import type {
  LagLayout,
  RecordLayout,
  SpectrumLayout,
} from '@/components/figures/autocorrelation-layout.ts'
import {
  CONTEXT_OPACITY,
  clamp,
  formatNumber,
  linePath,
  minusSign,
} from '@/components/figures/figure-utils.ts'
import {
  labelMetrics,
  overMark,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import {
  CompareButton,
  NextStepButton,
  PredictionQuestion,
  PredictionResult,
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
import { Button } from '@/components/ui/button.tsx'
import {
  EXERCISE_TONE,
  NOISY_TONE,
  drawSignal,
  lagByLength,
  lagByPairs,
  lagPairs,
  lagSpectrum,
  lagSum,
  lawLag,
  periodogram,
  spectrumArea,
} from '@/domain/math/correlation.ts'
import type { LagPair, SignalKind } from '@/domain/math/correlation.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'pair' | 'divide' | 'spectrum' | 'signals'
type LongKind = Exclude<SignalKind, 'tone'>

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'pair', label: 'Pair up' },
  { id: 'divide', label: 'Divide' },
  { id: 'spectrum', label: 'By frequency' },
  { id: 'signals', label: 'Other signals' },
]

/** Shifts the short record allows: all of them. */
const TONE_MAX_LAG = EXERCISE_TONE.length - 1
/** The longer records of the last step, and the shifts shown for them. */
const LONG = { samples: 64, maxLag: 24 } as const
const OPENING_SEED = 3
/** Grid of the frequency probe, in cycles per sample. */
const PROBE_STEP = 0.005
const CURVE_POINTS = 257

const KINDS: ReadonlyArray<{ readonly id: LongKind; readonly label: string }> =
  [
    { id: 'white', label: 'White noise' },
    { id: 'filtered', label: 'Filtered noise' },
    { id: 'noisy-tone', label: 'Tone in noise' },
  ]

const KIND_NAME: Readonly<Record<LongKind, string>> = {
  white: 'White noise',
  filtered: 'Filtered noise',
  'noisy-tone': 'The tone in noise',
}

const TITLE = 'How much does a signal resemble its own past?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  pair: {
    predict:
      'Eight samples of a tone that repeats every 4 samples, in blue. The rose row is a copy of the same record, free to slide. Each sample of the copy faces one sample of the record, and the samples that stick out at the ends face nothing. Drag the copy, or use the arrow keys.',
    compare:
      'Under every pair stands the product of its two samples. Their sum is one number for this shift, drawn as a stem on the lag plot, with shifts to the left on the negative side. Slide to the other side and the same couples meet again.',
  },
  divide: {
    predict:
      'Each stem is a sum of products divided by 8, the length of the record. Slide the copy to shift 4 and set its stem against the one at shift 0.',
    compare:
      'The rings are the same sums divided by the number of pairs that made them. They sit on the memory of the tone, which never fades. The stems fall inside the dashed lines because fewer pairs face each other while the divisor stays at 8.',
  },
  spectrum: {
    predict:
      'Now ask the lags a question by frequency. The rose curve on the lag plot is a cosine of the frequency you choose. Each stem is multiplied by the cosine above it and the results are added up: one height on the last plot. Drag the rose point there to try frequencies.',
    compare:
      'The amber curve is that sum at every frequency, made from the stems divided by 8. It never goes below zero, and its area is the stem at shift 0. The thin green curve is made from the rings and goes negative where it is shaded red.',
  },
  signals: {
    predict:
      'The same instrument on a longer record of 64 samples. Choose a signal, slide the copy and collect its stems one shift at a time. Then try frequencies on the last plot.',
    compare:
      'All the stems at once. The rings are what the law of the signal expects of them. White noise keeps one stem, filtered noise a few, and the tone in noise all of them. By frequency that reads flat, low and narrow.',
  },
}

const PAIR_PREDICTION: PredictionRecord = {
  question:
    'The tone repeats every 4 samples. Slide the copy by 2 samples. Do the samples that face each other agree in sign?',
  options: [
    { label: 'They agree, as at shift 0', correct: false },
    { label: 'They disagree, up faces down', correct: true },
    { label: 'No pattern, the products cancel', correct: false },
  ],
  answer:
    'Half a period later a tone is its own mirror image. Every pair multiplies a positive sample by a negative one, or two zeros, so no product is positive and the sum is as negative as it can get. That sum, one per shift, is what the lag plot records.',
}

const SPECTRUM_PREDICTION: PredictionRecord = {
  question:
    'Add the lags up by frequency, each weighed by a cosine. Can the total go below zero at some frequency?',
  options: [
    { label: 'Never, however the lags were divided', correct: false },
    { label: 'Only when each lag was divided by its own pairs', correct: true },
    { label: 'Yes, with either divisor', correct: false },
  ],
  answer:
    'With the divisor $N$ the total equals the squared size of the match between the record and a tone of frequency $f$, divided by $N$, and a square cannot be negative. Its area over one period is the lag at shift 0, the power of the record. Divided by the pairs, the lags are no longer the autocorrelation of any signal, and their total can sink below zero.',
}

const SIGNALS_PREDICTION: PredictionRecord = {
  question:
    'White noise draws every sample afresh. For how many shifts does it still resemble itself?',
  options: [
    { label: 'Only at shift 0', correct: true },
    { label: 'For a few shifts', correct: false },
    { label: 'For every shift, like the tone', correct: false },
  ],
  answer:
    'Each sample of white noise is independent of the others, so its law gives $r(m) = 0$ for every $m \\neq 0$ and a flat spectrum. Filtered noise remembers for a few lags and its spectrum leans toward the low frequencies. A tone never forgets, and its spectrum piles up on one frequency. A finite record only approaches these laws: every stem away from shift 0 carries some chance.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  pair: { scene: 'divide', label: 'Next: what to divide by' },
  divide: { scene: 'spectrum', label: 'Next: read the lags by frequency' },
  spectrum: { scene: 'signals', label: 'Next: try other signals' },
  signals: null,
}

const signed = (value: number, digits: number) =>
  minusSign(formatNumber(value, digits))

/** A number as text, without the noise of a negative zero. */
const tidy = (value: number, digits: number) =>
  signed(Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value, digits)

type RecordPlotProps = {
  readonly layout: RecordLayout
  readonly record: ReadonlyArray<number>
  readonly maxLag: number
  readonly lag: number
  readonly pairs: ReadonlyArray<LagPair>
  readonly showProducts: boolean
  /** The products are what this step compares against, not its givens. */
  readonly productsAnswer: boolean
  readonly onLag: (lag: number) => void
}

/**
 * The record, its shifted copy and, under each pair, the product of the
 * two samples that face each other.
 */
function RecordPlot({
  layout,
  record,
  maxLag,
  lag,
  pairs,
  showProducts,
  productsAnswer,
  onLag,
}: RecordPlotProps) {
  const [unit, setUnit] = useState(1)
  const samples = record.length
  const dense = samples > 16
  const x = (position: number) => slotX(layout, position, samples, maxLag)
  const peak = Math.max(...record.map((value) => Math.abs(value)), 1e-9)
  const amp = layout.reach / peak
  const productAmp = layout.productReach / (peak * peak)
  const slot = slotWidth(layout, samples, maxLag)
  const paired = new Set(pairs.map((pair) => pair.n))
  const pairedCopy = new Set(pairs.map((pair) => pair.partner))
  const sum = pairs.reduce((total, pair) => total + pair.product, 0)
  const middle = x((samples - 1) / 2 + lag)
  const nameY = (row: number) => row - layout.reach - 6 * unit
  const productsNameY = layout.products - layout.productReach - 6 * unit
  const dot = dense ? 0 : Math.min(3.2, slot * 0.22)
  // The guides that join a pair leave out the names they would cross, so
  // they strike none of them out wherever the copy stands.
  const text = widestLabelMetrics(11, unit)
  const copyName = 'copy, slid by m'
  const productsName = showProducts
    ? `products of the pairs, sum ${tidy(sum, 2)}`
    : 'products of the pairs'
  const crossed = [
    textBox(
      { x: layout.left, y: nameY(layout.copy), anchor: 'start' },
      copyName.length,
      text,
    ),
    textBox(
      { x: layout.left, y: productsNameY, anchor: 'start' },
      productsName.length,
      text,
    ),
  ]

  const stems = (
    row: number,
    offset: number,
    stroke: string,
    fill: string,
    isPaired: (n: number) => boolean,
  ) =>
    record.map((value, n) => {
      const cx = x(n + offset)
      const faint = !isPaired(n)
      return (
        <g key={n} opacity={faint ? CONTEXT_OPACITY + 0.2 : 1}>
          <line
            x1={cx}
            y1={row}
            x2={cx}
            y2={row - value * amp}
            className={stroke}
            strokeWidth={2.2}
          />
          <circle cx={cx} cy={row - value * amp} r={dot} className={fill} />
        </g>
      )
    })
  const trace = (row: number, offset: number) =>
    linePath(record.map((value, n) => [x(n + offset), row - value * amp]))

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`A record of ${String(samples)} samples and a copy of it shifted by ${String(lag)} samples. ${String(pairs.length)} pairs of samples face each other.`}
      dragArea={{
        x: 0,
        y: layout.record - layout.reach,
        width: layout.width,
        height: layout.height - (layout.record - layout.reach),
      }}
      onDragPoint={(px) => {
        onLag(lagAt(layout, px, samples, maxLag))
      }}
      handle={{
        x: middle,
        y: layout.copy,
        label: 'The copy of the record. Arrow keys slide it one sample.',
        valueText: `shift ${String(lag)}, ${String(pairs.length)} pairs`,
        value: lag,
        min: -maxLag,
        max: maxLag,
        onNudge: (dx, dy) => {
          onLag(clamp(lag + dx + dy, -maxLag, maxLag))
        },
      }}
      onUnit={setUnit}
    >
      {[layout.record, layout.copy, layout.products].map((row) => (
        <line
          key={row}
          x1={layout.left}
          y1={row}
          x2={layout.right}
          y2={row}
          className="stroke-border"
          strokeWidth={1}
        />
      ))}
      {/* Faint guides join the samples that face each other. */}
      {dense
        ? null
        : pairs.map((pair) => (
            <path
              key={pair.n}
              d={guideStretches(layout, x(pair.n), crossed, unit)
                .map(
                  ([from, to]) =>
                    `M ${x(pair.n).toFixed(1)} ${from.toFixed(1)} V ${to.toFixed(1)}`,
                )
                .join(' ')}
              fill="none"
              className="stroke-muted-foreground"
              strokeWidth={0.8}
              strokeDasharray="2 3"
              opacity={0.55}
            />
          ))}
      {dense ? (
        <>
          <path
            d={trace(layout.record, 0)}
            fill="none"
            className="stroke-h0"
            strokeWidth={1.3}
          />
          <path
            d={trace(layout.copy, lag)}
            fill="none"
            className="stroke-cursor"
            strokeWidth={1.3}
          />
        </>
      ) : (
        <>
          {stems(layout.record, 0, 'stroke-h0', 'fill-h0', (n) =>
            paired.has(n),
          )}
          {stems(layout.copy, lag, 'stroke-cursor', 'fill-cursor', (n) =>
            pairedCopy.has(n),
          )}
        </>
      )}
      {showProducts ? (
        <g
          data-layer={
            productsAnswer ? 'comparison' : dense ? undefined : 'products'
          }
        >
          {pairs.map((pair) => {
            const height = pair.product * productAmp
            const width = Math.max(slot * (dense ? 0.72 : 0.42), 1.2)
            return (
              <g key={pair.n}>
                <rect
                  x={x(pair.n) - width / 2}
                  y={Math.min(layout.products, layout.products - height)}
                  width={width}
                  height={Math.abs(height)}
                  className="fill-truth"
                />
                {/* A product of zero still marks its pair. */}
                {dense || Math.abs(pair.product) > 1e-9 ? null : (
                  <circle
                    cx={x(pair.n)}
                    cy={layout.products}
                    r={2}
                    className="fill-truth"
                  />
                )}
              </g>
            )
          })}
        </g>
      ) : null}
      <text
        x={layout.left}
        y={layout.header}
        className="fill-foreground font-mono plot-text-sm"
      >
        shift m = {minusSign(String(lag))}, {String(pairs.length)}{' '}
        {pairs.length === 1 ? 'pair' : 'pairs'}
      </text>
      <text
        x={layout.left}
        y={nameY(layout.record)}
        className="fill-h0 font-mono plot-text-sm"
      >
        record x(n)
      </text>
      <text
        x={layout.left}
        y={nameY(layout.copy)}
        className="fill-cursor font-mono plot-text-sm"
      >
        {copyName}
      </text>
      <text
        x={layout.left}
        y={productsNameY}
        className="fill-truth font-mono plot-text-sm"
      >
        {productsName}
      </text>
      <circle
        data-mark="copy"
        cx={middle}
        cy={layout.copy}
        r={6.5}
        className="fill-cursor stroke-card [r:calc(6.5px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type Stem = { readonly lag: number; readonly value: number }

type LagPlotProps = {
  readonly layout: LagLayout
  readonly maxLag: number
  readonly lag: number
  /** Sums divided by N, for the shifts already measured. */
  readonly stems: ReadonlyArray<Stem>
  /** A second estimate or a law, drawn as rings, and its name. */
  readonly rings: ReadonlyArray<Stem> | null
  readonly ringName: string
  /** Value that reaches the top of the plot. */
  readonly full: number
  /** Stem at shift 0, for the dashed taper. */
  readonly taper: number | null
  /** Frequency of the cosine laid over the stems, if any. */
  readonly weights: number | null
  readonly divisor: number
  readonly onLag: (lag: number) => void
}

/** One stem per shift, shifts to the left on the negative side. */
function LagPlot({
  layout,
  maxLag,
  lag,
  stems,
  rings,
  ringName,
  full,
  taper,
  weights,
  divisor,
  onLag,
}: LagPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = labelMetrics(11, unit)
  const x = (m: number) => lagX(layout, m, maxLag)
  const y = (value: number) => layout.zero - (value / full) * layout.reach
  const current = stems.find((stem) => stem.lag === lag)
  const tickEvery = maxLag > 12 ? 8 : 2
  const ticks: Array<number> = []
  for (let m = 0; m <= maxLag; m += tickEvery) {
    ticks.push(m)
    if (m > 0) {
      ticks.unshift(-m)
    }
  }
  const scaleTick = Math.max(0.5, Math.floor(full * 2) / 2)
  const lagUnder = (px: number) => {
    const half = (layout.right - layout.left) / 2
    return clamp(
      Math.round(((px - layout.left - half) / half) * (maxLag + 0.6)),
      -maxLag,
      maxLag,
    )
  }
  const cosine =
    weights === null
      ? ''
      : linePath(
          Array.from({ length: 241 }, (_, i) => {
            const m = -maxLag + (i / 240) * 2 * maxLag
            return [x(m), y(full * Math.cos(2 * Math.PI * weights * m))]
          }),
        )
  const stemName = `sum ÷ ${String(divisor)}`
  // Names sit in the two top corners, over the short stems of large shifts.
  const cornerY = layout.zero - layout.reach - 4 * unit
  const roomForRingName =
    (stemName.length + ringName.length + 4) * text.charWidth <
    layout.right - layout.left

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Autocorrelation against the shift, from ${String(-maxLag)} to ${String(maxLag)} samples. ${current === undefined ? 'The stem of this shift is not measured yet.' : `At shift ${String(lag)} the stem is ${formatNumber(current.value, 2)}.`}`}
      dragArea={{
        x: layout.left,
        y: layout.zero - layout.reach,
        width: layout.right - layout.left,
        height: 2 * layout.reach,
      }}
      onDragPoint={(px) => {
        onLag(lagUnder(px))
      }}
      handle={{
        x: x(lag),
        y: current === undefined ? layout.zero : y(current.value),
        label: 'The shift on the lag plot. Arrow keys move it one sample.',
        valueText:
          current === undefined
            ? `shift ${String(lag)}`
            : `shift ${String(lag)}, stem ${formatNumber(current.value, 2)}`,
        value: lag,
        min: -maxLag,
        max: maxLag,
        onNudge: (dx, dy) => {
          onLag(clamp(lag + dx + dy, -maxLag, maxLag))
        },
      }}
      onUnit={setUnit}
    >
      <line
        x1={layout.left}
        y1={layout.zero}
        x2={layout.right}
        y2={layout.zero}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={layout.left}
        y1={layout.zero - layout.reach}
        x2={layout.left}
        y2={layout.zero + layout.reach}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={layout.left}
        ticks={[scaleTick, 0, -scaleTick].map((value) => ({
          y: y(value),
          label: minusSign(String(value)),
        }))}
      />
      {taper !== null ? (
        <g data-layer="comparison">
          {([1, -1] as const).map((side) => (
            <path
              key={side}
              d={linePath([
                [x(-maxLag - 0.6), y(0)],
                [x(0), y(side * taper)],
                [x(maxLag + 0.6), y(0)],
              ])}
              fill="none"
              className="stroke-detection"
              strokeWidth={1.3}
              strokeDasharray="5 3"
            />
          ))}
        </g>
      ) : null}
      {weights !== null ? (
        <path
          d={cosine}
          fill="none"
          className="stroke-cursor"
          strokeWidth={1.2}
          opacity={0.75}
        />
      ) : null}
      {stems.map((stem) => {
        const on = stem.lag === lag
        return (
          <g key={stem.lag}>
            <line
              x1={x(stem.lag)}
              y1={layout.zero}
              x2={x(stem.lag)}
              y2={y(stem.value)}
              className={on ? 'stroke-cursor' : 'stroke-h0'}
              strokeWidth={on ? 3 : maxLag > 12 ? 1.6 : 2.2}
            />
            <circle
              cx={x(stem.lag)}
              cy={y(stem.value)}
              r={maxLag > 12 ? 1.8 : 3}
              className={on ? 'fill-cursor' : 'fill-h0'}
            />
          </g>
        )
      })}
      {rings !== null ? (
        <g data-layer="comparison">
          {rings.map((ring) => (
            <circle
              key={ring.lag}
              cx={x(ring.lag)}
              cy={y(ring.value)}
              r={maxLag > 12 ? 2.6 : 4.4}
              fill="none"
              className="stroke-detection"
              strokeWidth={1.5}
            />
          ))}
          {roomForRingName ? (
            <text
              x={layout.right - 2}
              y={cornerY}
              textAnchor="end"
              className="fill-detection font-mono plot-text-sm"
            >
              {ringName}
            </text>
          ) : null}
        </g>
      ) : null}
      <text
        x={layout.left + 6}
        y={cornerY}
        className="fill-h0 font-mono plot-text-sm"
      >
        {stemName}
      </text>
      <g className="fill-muted-foreground stroke-muted-foreground">
        {ticks.map((m) => (
          <g key={m}>
            <line
              x1={x(m)}
              y1={layout.zero + layout.reach + 2}
              x2={x(m)}
              y2={layout.zero + layout.reach + 6}
              strokeWidth={1}
            />
            <text
              x={x(m)}
              y={layout.ticks}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {minusSign(String(m))}
            </text>
          </g>
        ))}
      </g>
      <text
        x={layout.right}
        y={lagAxisTitleY(layout, unit)}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        shift m, in samples
      </text>
      <circle
        data-mark="lag"
        cx={x(lag)}
        cy={current === undefined ? layout.zero : y(current.value)}
        r={5.5}
        className="fill-cursor stroke-card [r:calc(5.5px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type SpectrumPlotProps = {
  readonly layout: SpectrumLayout
  /** The lags divided by N, read at one frequency. */
  readonly spectrum: (frequency: number) => number
  /** The lags divided by their pairs, read the same way, if shown. */
  readonly rival: ((frequency: number) => number) | null
  readonly floor: number
  readonly ceiling: number
  readonly probe: number
  /** Frequencies already tried. */
  readonly trail: ReadonlyArray<number>
  readonly comparing: boolean
  /** Where the law of the signal puts a tone, if it has one. */
  readonly toneAt: number | null
  readonly tonePeriod: number
  readonly area: number
  readonly onProbe: (frequency: number) => void
}

/** The lags added up by frequency: one height per frequency tried. */
function SpectrumPlot({
  layout,
  spectrum,
  rival,
  floor,
  ceiling,
  probe,
  trail,
  comparing,
  toneAt,
  tonePeriod,
  area,
  onProbe,
}: SpectrumPlotProps) {
  const clipId = useId()
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const small = widestLabelMetrics(10, unit)
  const x = (f: number) => frequencyX(layout, f)
  const y = (value: number) => spectrumY(layout, value, floor, ceiling)
  // A curve that leaves the frame is cut by it, not flattened on its edge.
  const yFree = (value: number) =>
    layout.bottom -
    ((value - floor) / (ceiling - floor)) * (layout.bottom - layout.top)
  const here = spectrum(probe)
  const grid = useMemo(
    () =>
      Array.from(
        { length: CURVE_POINTS },
        (_, i) => -0.5 + i / (CURVE_POINTS - 1),
      ),
    [],
  )
  const curve = comparing ? grid.map((f) => spectrum(f)) : []
  const rivalCurve =
    comparing && rival !== null ? grid.map((f) => rival(f)) : []
  const rivalTop = rivalCurve.length > 0 ? Math.max(...rivalCurve) : 0
  const zero = y(0)
  // Everything said of the curves stands on rows over the frame, where none
  // of them runs. The heading gives the area once it is measured, and beside
  // it, or under it on a small plot, a curve that leaves the frame says how
  // far it goes. Both take fewer words where the plot is too small.
  const offTop = formatNumber(rivalTop, 1)
  const rows = spectrumRows(
    layout,
    comparing
      ? [
          `the lags by frequency, area ${formatNumber(area, 3)}`,
          `by frequency, area ${formatNumber(area, 3)}`,
        ]
      : ['the lags by frequency'],
    comparing && rival !== null && rivalTop > ceiling
      ? [
          `÷ pairs runs off the top, to ${offTop}`,
          `÷ pairs off the top, to ${offTop}`,
          `÷ pairs, to ${offTop}`,
        ]
      : [],
    text,
    small,
  )
  // The dashed lines of a tone are named on the row next to the frame,
  // between the two of them.
  const toneName =
    [
      `1/${String(tonePeriod)}: one cycle every ${String(tonePeriod)} samples`,
      `one cycle every ${String(tonePeriod)} samples`,
    ].find((name) => name.length * small.charWidth <= layout.width - 8) ??
    `1/${String(tonePeriod)}`
  const toneSpot = overMark(
    x(0),
    layout.tone,
    toneName.length,
    4,
    layout.width - 4,
    small,
  )
  const tick = ceiling > 12 ? 10 : ceiling > 5 ? 4 : 2

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The lags added up by frequency. At ${formatNumber(probe, 3)} cycles per sample the sum is ${formatNumber(here, 2)}.${rows.note === null ? '' : ` The curve made from the lags divided by their pairs runs off the top, to ${offTop}.`}`}
      dragArea={{
        x: layout.left,
        y: layout.top,
        width: layout.right - layout.left,
        height: layout.bottom - layout.top,
      }}
      onDragPoint={(px) => {
        onProbe(frequencyAt(layout, px, PROBE_STEP))
      }}
      handle={{
        x: x(probe),
        y: y(here),
        label: 'The frequency you try. Arrow keys move it.',
        valueText: `frequency ${formatNumber(probe, 3)}, height ${formatNumber(here, 2)}`,
        value: probe,
        min: -0.5,
        max: 0.5,
        onNudge: (dx, dy) => {
          onProbe(clamp(probe + (dx + dy) * PROBE_STEP, -0.5, 0.5))
        },
      }}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={layout.left}
            y={layout.top}
            width={layout.right - layout.left}
            height={layout.bottom - layout.top}
          />
        </clipPath>
      </defs>
      {comparing ? (
        <g data-layer="comparison" clipPath={`url(#${clipId})`}>
          <path
            d={`${linePath(grid.map((f, i) => [x(f), y(curve[i] ?? 0)]))} L ${x(0.5).toFixed(1)} ${zero.toFixed(1)} L ${x(-0.5).toFixed(1)} ${zero.toFixed(1)} Z`}
            className="fill-h1"
            opacity={0.2}
          />
          {rival !== null ? (
            <>
              <path
                d={`${linePath(grid.map((f, i) => [x(f), yFree(Math.min(rivalCurve[i] ?? 0, 0))]))} L ${x(0.5).toFixed(1)} ${zero.toFixed(1)} L ${x(-0.5).toFixed(1)} ${zero.toFixed(1)} Z`}
                className="fill-false-alarm"
                opacity={0.3}
              />
              <path
                d={linePath(
                  grid.map((f, i) => [x(f), yFree(rivalCurve[i] ?? 0)]),
                )}
                fill="none"
                className="stroke-detection"
                strokeWidth={1.2}
              />
            </>
          ) : null}
          <path
            d={linePath(grid.map((f, i) => [x(f), y(curve[i] ?? 0)]))}
            fill="none"
            className="stroke-h1"
            strokeWidth={2}
          />
          {toneAt !== null
            ? [toneAt, -toneAt].map((f) => (
                <line
                  key={f}
                  x1={x(f)}
                  y1={layout.top}
                  x2={x(f)}
                  y2={layout.bottom}
                  className="stroke-truth"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                />
              ))
            : null}
        </g>
      ) : (
        trail.map((f) => (
          <circle
            key={f}
            cx={x(f)}
            cy={y(spectrum(f))}
            r={1.7}
            className="fill-h1 [r:calc(1.7px*var(--plot-px,1))]"
          />
        ))
      )}
      <line
        x1={layout.left}
        y1={zero}
        x2={layout.right}
        y2={zero}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={layout.left}
        y1={layout.top}
        x2={layout.left}
        y2={layout.bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={layout.left}
        ticks={[0, tick, 2 * tick]
          // With zero on the frequency axis itself, its number is the axis.
          .filter((value) => value <= ceiling && (value > 0 || floor < 0))
          .map((value) => ({ y: y(value), label: String(value) }))}
      />
      <g className="fill-muted-foreground stroke-muted-foreground">
        {[-0.5, -0.25, 0, 0.25, 0.5].map((f) => (
          <g key={f}>
            <line
              x1={x(f)}
              y1={layout.bottom}
              x2={x(f)}
              y2={layout.bottom + 4}
              strokeWidth={1}
            />
            <text
              x={x(f)}
              y={spectrumNumbersY(layout, unit)}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {minusSign(String(f))}
            </text>
          </g>
        ))}
      </g>
      <text
        x={layout.right}
        y={spectrumAxisTitleY(layout, unit)}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        frequency f, in cycles per sample
      </text>
      <text
        x={rows.heading.spot.x}
        y={rows.heading.spot.y}
        className="fill-h1-ink font-mono plot-text-sm"
      >
        {rows.heading.text}
      </text>
      {comparing && toneAt !== null ? (
        <text
          data-layer="comparison"
          x={toneSpot.x}
          y={toneSpot.y}
          textAnchor={toneSpot.anchor}
          className="fill-truth font-mono plot-text-xs"
        >
          {toneName}
        </text>
      ) : null}
      {rows.note === null ? null : (
        <text
          data-layer="comparison"
          x={rows.note.spot.x}
          y={rows.note.spot.y}
          textAnchor={rows.note.spot.anchor}
          className="fill-detection font-mono plot-text-xs"
        >
          {rows.note.text}
        </text>
      )}
      <line
        x1={x(probe)}
        y1={y(here)}
        x2={x(probe)}
        y2={zero}
        className="stroke-cursor"
        strokeWidth={1}
        opacity={0.5}
      />
      <circle
        data-mark="probe"
        cx={x(probe)}
        cy={y(here)}
        r={PROBE_RADIUS}
        className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
        strokeWidth={PROBE_RIM}
      />
    </Plot>
  )
}

type AutocorrelationFigureProps = {
  /** The module's prediction, staged in the step of the divisor. */
  readonly prediction: PredictionRecord
}

function AutocorrelationFigure({ prediction }: AutocorrelationFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('pair')
  const [lagSet, setLagSet] = useState(0)
  const [kind, setKind] = useState<LongKind>('white')
  const [seed, setSeed] = useState(OPENING_SEED)
  const [probeSet, setProbeSet] = useState(0.1)
  // Shifts and frequencies already tried, per record.
  const [visited, setVisited] = useState<
    Readonly<Record<string, ReadonlyArray<number>>>
  >({})
  const [probed, setProbed] = useState<
    Readonly<Record<string, ReadonlyArray<number>>>
  >({})

  const long = scene === 'signals'
  const signal: SignalKind = long ? kind : 'tone'
  const record = useMemo(
    () => (long ? drawSignal(kind, seed, LONG.samples) : EXERCISE_TONE),
    [long, kind, seed],
  )
  const recordKey = long ? `${kind}-${String(seed)}` : 'tone'
  const samples = record.length
  const maxLag = long ? LONG.maxLag : TONE_MAX_LAG
  // The short record allows fewer shifts: the setting is kept, not the excess.
  const lag = clamp(lagSet, -maxLag, maxLag)
  const probe = probeSet
  const comparing = stage === 'compare'

  const pairs = lagPairs(record, lag)
  const sum = pairs.reduce((total, pair) => total + pair.product, 0)
  const power = lagByLength(record, 0)
  const allLags = useMemo(
    () =>
      Array.from({ length: 2 * maxLag + 1 }, (_, i) => {
        const m = i - maxLag
        return { lag: m, value: lagByLength(record, m) }
      }),
    [record, maxLag],
  )
  const seen = new Set([lag, ...(visited[recordKey] ?? [])])
  const everyStem = scene === 'spectrum' || (comparing && scene !== 'pair')
  const stems =
    scene === 'pair' && !comparing
      ? []
      : everyStem
        ? allLags
        : allLags.filter((stem) => seen.has(stem.lag))
  const rings =
    comparing && scene === 'divide'
      ? allLags.map((stem) => ({
          lag: stem.lag,
          value: lagByPairs(record, stem.lag),
        }))
      : comparing && long
        ? allLags.map((stem) => ({
            lag: stem.lag,
            value:
              ((samples - Math.abs(stem.lag)) / samples) *
              lawLag(signal, stem.lag),
          }))
        : null
  const full = Math.max(power, long ? lawLag(signal, 0) : 1) * 1.08

  const byLength = useMemo(
    () => (f: number) => periodogram(record, f),
    [record],
  )
  const byPairs = useMemo(
    () => (f: number) =>
      lagSpectrum((m) => lagByPairs(record, m), samples - 1, f),
    [record, samples],
  )
  const fromLags = lagSpectrum(
    (m) => lagByLength(record, m),
    samples - 1,
    probe,
  )
  const fromRecord = byLength(probe)
  const survey = useMemo(() => {
    const grid = Array.from({ length: 513 }, (_, i) => -0.5 + i / 512)
    const values = grid.map((f) => periodogram(record, f))
    const rivals = grid.map((f) =>
      lagSpectrum((m) => lagByPairs(record, m), record.length - 1, f),
    )
    const top = Math.max(...values)
    return {
      top,
      least: Math.min(...values),
      peak: Math.abs(grid[values.indexOf(top)] ?? 0),
      rivalLeast: Math.min(...rivals),
      area: spectrumArea((f) => periodogram(record, f), 4 * record.length),
    }
  }, [record])
  const ceiling = survey.top * 1.14
  const floor = long ? 0 : -0.52 * survey.top

  const tallestElsewhere = Math.max(
    ...allLags
      .filter((stem) => stem.lag !== 0)
      .map((stem) => Math.abs(stem.value)),
  )
  const gate =
    scene === 'pair'
      ? PAIR_PREDICTION
      : scene === 'divide'
        ? prediction
        : scene === 'spectrum'
          ? SPECTRUM_PREDICTION
          : SIGNALS_PREDICTION
  const options = gate.options ?? []
  const atTwo = lagPairs(EXERCISE_TONE, 2)
  const measured =
    scene === 'pair'
      ? `At shift $${signed(lag, 0)}$, $${String(pairs.length)}$ pairs face each other and their products add up to $${tidy(sum, 2)}$. At shift $2$ the sum is $${tidy(lagSum(EXERCISE_TONE, 2), 0)}$: of the $${String(atTwo.length)}$ pairs, $${String(atTwo.filter((pair) => pair.product < -1e-9).length)}$ give $-2$ and the others give $0$.`
      : scene === 'divide'
        ? `At shift $0$ the sum is $${tidy(lagSum(record, 0), 0)}$, from 8 pairs, and its stem is $${tidy(lagByLength(record, 0), 2)}$. At shift $4$ the sum is $${tidy(lagSum(record, 4), 0)}$, from 4 pairs: the stem is $${tidy(lagByLength(record, 4), 2)}$ and the ring is $${tidy(lagByPairs(record, 4), 2)}$. At your shift, $${signed(lag, 0)}$, the stem is $${tidy(sum / samples, 2)}$ and the ring $${tidy(lagByPairs(record, lag), 2)}$.`
        : scene === 'spectrum'
          ? `At $f = ${signed(probe, 3)}$ the stems add up to $${tidy(fromLags, 2)}$, and matching the record itself against a tone of that frequency gives $${tidy(fromRecord, 2)}$, the same number. The amber curve peaks at $f = \\pm ${formatNumber(survey.peak, 2)}$, one cycle every 4 samples, never goes below $${tidy(survey.least, 2)}$, and its area is $${formatNumber(survey.area, 3)}$, the power of the record. The green curve dips to $${tidy(survey.rivalLeast, 2)}$.`
          : `${KIND_NAME[kind]}: away from shift 0 the tallest stem reaches $${formatNumber(tallestElsewhere, 2)}$, against $${formatNumber(power, 2)}$ at shift 0. Its spectrum is highest at $f = \\pm ${formatNumber(survey.peak, 3)}$${kind === 'noisy-tone' ? `, one cycle every ${String(NOISY_TONE.period)} samples,` : ''} and has area $${formatNumber(survey.area, 3)}$, the power of the record.`

  const remember = (update: typeof setVisited, value: number, grid: number) => {
    update((current) => {
      const list = current[recordKey] ?? []
      return list.some((other) => Math.abs(other - value) < grid / 2)
        ? current
        : { ...current, [recordKey]: [...list, value] }
    })
  }
  const slideTo = (next: number) => {
    const value = clamp(Math.round(next), -maxLag, maxLag)
    remember(setVisited, lag, 1)
    remember(setVisited, value, 1)
    setLagSet(value)
  }
  const probeTo = (next: number) => {
    const value = clamp(Math.round(next / PROBE_STEP) * PROBE_STEP, -0.5, 0.5)
    remember(setProbed, probe, PROBE_STEP)
    remember(setProbed, value, PROBE_STEP)
    setProbeSet(value)
  }
  const next = NEXT[scene]
  const showSpectrum = scene === 'spectrum' || long
  const showProducts = scene !== 'pair' || comparing
  const stemHere = stems.find((stem) => stem.lag === lag)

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
            label="Shift of the copy"
            variable="m"
            value={lag}
            min={-maxLag}
            max={maxLag}
            step={1}
            meaning="How many samples the copy is slid. Or drag the copy."
            onValueChange={slideTo}
            format={(value) => `m = ${minusSign(value.toFixed(0))}`}
          />
          {showSpectrum ? (
            <SliderControl
              label="Frequency tried"
              variable="f"
              value={probe}
              min={-0.5}
              max={0.5}
              step={PROBE_STEP}
              meaning="Cycles per sample of the cosine laid over the lags."
              onValueChange={probeTo}
              format={(value) => minusSign(value.toFixed(3))}
            />
          ) : null}
          <div className="flex w-full flex-wrap items-center gap-2 lg:justify-end">
            {long ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSeed((current) => current + 1)
                }}
              >
                New record
              </Button>
            ) : null}
            <CompareButton stage={stage} onCompare={compare} onRetry={retry} />
          </div>
          {long ? (
            <div
              role="group"
              aria-label="Signal"
              className="col-span-full flex flex-wrap gap-2"
            >
              {KINDS.map((option) => (
                <Button
                  key={option.id}
                  type="button"
                  size="sm"
                  variant={kind === option.id ? 'secondary' : 'outline'}
                  aria-pressed={kind === option.id}
                  onClick={() => {
                    setKind(option.id)
                  }}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          ) : null}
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
            label={`Pairs at shift ${signed(lag, 0)}`}
            value={String(pairs.length)}
            tone="cursor"
          />
          {showProducts ? (
            <ReadoutRow label="Sum of their products" value={tidy(sum, 2)} />
          ) : null}
          {stemHere !== undefined ? (
            <ReadoutRow
              label={`Sum divided by $N = ${String(samples)}$`}
              value={tidy(stemHere.value, 3)}
              tone="h0"
            />
          ) : null}
          {comparing && scene === 'divide' ? (
            <ReadoutRow
              label="Sum divided by the pairs"
              value={tidy(lagByPairs(record, lag), 3)}
              tone="good"
            />
          ) : null}
          {showSpectrum ? (
            <ReadoutRow
              label="Height at $f$: from the lags, from the record"
              value={`${tidy(fromLags, 3)}, ${tidy(fromRecord, 3)}`}
              tone="h1"
            />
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
      <div className="grid gap-2 [--plot-max-h:max(55svh,16rem)] sm:gap-3">
        <RecordPlot
          layout={compact ? RECORD_NARROW : RECORD_WIDE}
          record={record}
          maxLag={maxLag}
          lag={lag}
          pairs={pairs}
          showProducts={showProducts}
          productsAnswer={scene === 'pair'}
          onLag={slideTo}
        />
        <LagPlot
          layout={compact ? LAG_NARROW : LAG_WIDE}
          maxLag={maxLag}
          lag={lag}
          stems={stems}
          rings={rings}
          ringName={long ? 'rings: the law' : 'rings: sum ÷ pairs'}
          full={full}
          taper={comparing && scene === 'divide' ? power : null}
          weights={scene === 'spectrum' ? probe : null}
          divisor={samples}
          onLag={slideTo}
        />
        {showSpectrum ? (
          <SpectrumPlot
            layout={compact ? SPECTRUM_NARROW : SPECTRUM_WIDE}
            spectrum={byLength}
            rival={scene === 'spectrum' ? byPairs : null}
            floor={floor}
            ceiling={ceiling}
            probe={probe}
            trail={probed[recordKey] ?? []}
            comparing={comparing}
            toneAt={
              signal === 'tone'
                ? 0.25
                : signal === 'noisy-tone'
                  ? 1 / NOISY_TONE.period
                  : null
            }
            tonePeriod={signal === 'tone' ? 4 : NOISY_TONE.period}
            area={survey.area}
            onProbe={probeTo}
          />
        ) : null}
      </div>
    </FigureShell>
  )
}

export { AutocorrelationFigure }
