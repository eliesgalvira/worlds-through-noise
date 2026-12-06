import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  COLUMNS_FLAT,
  COLUMNS_UPRIGHT,
  LIBRARY_NARROW,
  LIBRARY_WIDE,
  dotOffset,
  flatHeight,
  pageAt,
  pageX,
  valueX,
  valueY,
  valuesOffFrame,
} from '@/components/figures/ensemble-layout.ts'
import type {
  ColumnsLayout,
  LibraryLayout,
} from '@/components/figures/ensemble-layout.ts'
import {
  CONTEXT_OPACITY,
  clamp,
  formatNumber,
  linePath,
  minusSign,
} from '@/components/figures/figure-utils.ts'
import {
  dotBox,
  firm,
  hits,
  padded,
  pickSpot,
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
  column,
  columnStats,
  drawLibrary,
  lawRowAverageSpread,
  lawSpread,
  libraryOf,
  pagesOutsideBand,
  rowAverage,
  rowAverageStats,
  spreadBand,
} from '@/domain/math/ensemble.ts'
import type { Library, ProcessKind } from '@/domain/math/ensemble.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = ProcessKind

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'white', label: 'White noise' },
  { id: 'burst', label: 'A burst' },
  { id: 'offset', label: 'One book' },
]

const BOOKS = 28
const PAGES = 96
/** The page the first column is cut at, in every step. */
const PINNED = 30
const OPENING = { seed: 221, book: 6, page: 62 } as const
/** Share of the pages a measured spread should keep inside the band. */
const COVERAGE = 0.95
const BAND = spreadBand(BOOKS, COVERAGE)

const TITLE = 'What does one page say across the whole library?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  white: {
    predict:
      'Each faint line is one book read page after page, a realization $x(n, S_k)$. The ink line is your book. The dashed rule cuts page 30 and the rose rule cuts the page you move. On the other panel the 28 books answer on those two pages, one dot per book. Compare the two columns.',
    compare:
      'The green lines are the law, the spread the rule gives each page. Here it is the same on every page. The amber lines are the spread measured across the 28 books. It wanders around the law, almost always inside the green band, where 19 pages in 20 should land. Two columns can differ without the rule changing.',
  },
  burst: {
    predict:
      'The same books, with one change in the rule. Every page is now multiplied by a loudness that swells around page 62. Each book still averages to zero on every page. Compare the two columns again.',
    compare:
      'Now the law itself moves with the page, and the measured spread follows it far outside the band of a quiet page. The mean of the process never moved, and no book read alone could have told you.',
  },
  offset: {
    predict:
      'A third rule. Each book carries a level of its own, drawn once when the book was pulled, plus a quieter noise. Every page has the same law again. Slide the book dial and watch where each book hovers.',
    compare:
      'The dashed ink line is the average of your book along its 96 pages. It sits on the level that book was dealt, while the average down any column is zero. The third column collects the 28 book averages, scattered as widely as the books themselves.',
  },
}

const WHITE_PREDICTION: PredictionRecord = {
  question:
    'The two columns do not have the same spread. Does that show the rule changes from page to page?',
  options: [
    { label: 'Yes, a different spread means a different law', correct: false },
    { label: 'No, 28 books cannot pin a spread any closer', correct: true },
  ],
  answer:
    'A spread measured on 28 values is itself random. Around a true spread $\\sigma$ it lands anywhere in a band about a quarter of $\\sigma$ wide on each side, so two columns of one and the same law rarely agree. A difference only counts once it leaves that band.',
}

const OFFSET_PREDICTION: PredictionRecord = {
  question:
    'Every page of this process has the same law. Does the average along one book give the average down a column?',
  options: [
    { label: 'Yes, a long book speaks for the library', correct: false },
    { label: 'No, each book settles on its own level', correct: true },
  ],
  answer:
    'Stationary is not the same as ergodic. Each book keeps the level it was dealt, so its time average converges to that level and not to the mean of the library. Only for an ergodic process can one long book stand for all of them, and that is what is assumed whenever a single recording is all there is.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  white: { scene: 'burst', label: 'Next: let the loudness swell' },
  burst: { scene: 'offset', label: 'Next: give each book its own level' },
  offset: null,
}

const VALUE_TICKS = [4, 2, 0, -2, -4]
const signed = (value: number, digits: number) =>
  minusSign(formatNumber(value, digits))

type LibraryPlotProps = {
  readonly layout: LibraryLayout
  readonly kind: ProcessKind
  readonly library: Library
  /** Spread measured across the books on every page. */
  readonly spreads: ReadonlyArray<number>
  readonly book: number
  readonly page: number
  readonly comparing: boolean
  readonly offFrame: number
  readonly onPage: (page: number) => void
}

/** The books of the library against the page, with the two cuts. */
function LibraryPlot({
  layout,
  kind,
  library,
  spreads,
  book,
  page,
  comparing,
  offFrame,
  onPage,
}: LibraryPlotProps) {
  const clipId = useId()
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const { left, right, top, bottom } = layout
  const x = (n: number) => pageX(layout, n, PAGES)
  const y = (value: number) => valueY(layout, value)
  const pages = useMemo(() => Array.from({ length: PAGES }, (_, n) => n), [])

  const traces = useMemo(
    () =>
      library.map((row) =>
        linePath(
          row.map((value, n) => [
            pageX(layout, n, PAGES),
            valueY(layout, value),
          ]),
        ),
      ),
    [library, layout],
  )
  const yours = library[book] ?? []
  const here = yours[page] ?? 0
  const atPinned = yours[PINNED] ?? 0
  const average = rowAverage(library, book)

  // The two page names sit over their rules. The pinned one keeps to the
  // side away from your page, and yours shortens, then gives way, when the
  // two rules come too close for both names.
  const pinnedName = `page ${String(PINNED)}`
  const nameY = top - 7
  const pinnedSpot: Spot = {
    x: page >= PINNED ? x(PINNED) - 5 * unit : x(PINNED) + 5 * unit,
    y: nameY,
    anchor: page >= PINNED ? 'end' : 'start',
  }
  const pinnedBox = textBox(pinnedSpot, pinnedName.length, text)
  const pageLabel = [`your page ${String(page)}`, `page ${String(page)}`]
    .flatMap((name) =>
      (page >= PINNED
        ? (['start', 'end'] as const)
        : (['end', 'start'] as const)
      ).map((anchor) => ({
        name,
        spot: {
          x: anchor === 'start' ? x(page) + 5 * unit : x(page) - 5 * unit,
          y: nameY,
          anchor,
        } satisfies Spot,
      })),
    )
    .find(({ name, spot }) => {
      const box = textBox(spot, name.length, text)
      return (
        box.left >= 2 && box.right <= layout.width - 2 && !hits(box, pinnedBox)
      )
    })

  const frame: Box = {
    left: left + 2,
    top: top + 2,
    right: right - 2,
    bottom: bottom - 2,
  }
  const taken: Array<Box> = [
    firm(dotBox(x(page), y(here), 8 * unit)),
    firm(dotBox(x(PINNED), y(atPinned), 6 * unit)),
    firm({
      left: x(page) - 3 * unit,
      top,
      right: x(page) + 3 * unit,
      bottom,
    }),
  ]
  const place = (candidates: ReadonlyArray<Spot>, chars: number): Spot => {
    const spot = pickSpot(candidates, chars, taken, frame, text, {
      x: frame.left + 4 * unit,
      y: frame.top + text.height,
      anchor: 'start',
    })
    taken.push(firm(padded(textBox(spot, chars, text), 3 * unit)))
    return spot
  }
  const numberLabel = `x = ${signed(here, 2)}`
  const numberSpot = place(
    [
      { x: x(page) + 10 * unit, y: y(here) - 8 * unit, anchor: 'start' },
      { x: x(page) - 10 * unit, y: y(here) - 8 * unit, anchor: 'end' },
      { x: x(page) + 10 * unit, y: y(here) + 16 * unit, anchor: 'start' },
      { x: x(page) - 10 * unit, y: y(here) + 16 * unit, anchor: 'end' },
    ],
    numberLabel.length,
  )
  // The average of the book is named on its own line, clear of the rules.
  const averageName = `average along book ${String(book + 1)}`
  const averageSpot =
    comparing && kind === 'offset'
      ? place(
          [-5 * unit, 0.9 * text.height].flatMap(
            (drop): Array<Spot> => [
              { x: right - 4, y: y(average) + drop, anchor: 'end' },
              { x: left + 6, y: y(average) + drop, anchor: 'start' },
              { x: x(page) + 8 * unit, y: y(average) + drop, anchor: 'start' },
              { x: x(page) - 8 * unit, y: y(average) + drop, anchor: 'end' },
            ],
          ),
          averageName.length,
        )
      : null
  // Names of the two envelopes, each beside its own line: the law above the
  // band, the measured spread under it, wherever a stretch is free.
  const lawName = 'law, ±σ(n)'
  const measuredName = 'measured, ±s(n)'
  const besideBand = (side: 1 | -1): Array<Spot> =>
    [0, 1, 2].flatMap((row) =>
      [84, 12, 46, 72, 24].map((n): Spot => {
        const edge = y(side * BAND.high * lawSpread(kind, n))
        const away = (6 + row * 1.1 * 11) * unit
        return {
          x: x(n),
          y: side > 0 ? edge - away : edge + away + 0.7 * text.height,
          anchor: n > 60 ? 'end' : 'start',
        }
      }),
    )
  const lawSpot = comparing ? place(besideBand(1), lawName.length) : null
  const measuredSpot = comparing
    ? place(besideBand(-1), measuredName.length)
    : null

  // What the frame cuts off is said in a bottom corner, the one away from
  // the page the learner holds, in as many words as two fifths of the
  // width take, so the note and the handle never meet.
  const small = widestLabelMetrics(10, unit)
  const offCount = `${String(offFrame)} ${offFrame === 1 ? 'value' : 'values'}`
  const offText =
    [`${offCount} off the frame`, `${String(offFrame)} off the frame`].find(
      (name) => name.length * small.charWidth <= 0.4 * (right - left),
    ) ?? `${String(offFrame)} off`
  const offNote =
    offFrame > 0
      ? {
          text: offText,
          spot: (x(page) < (left + right) / 2
            ? { x: right - 6, y: bottom - 6, anchor: 'end' }
            : { x: left + 6, y: bottom - 6, anchor: 'start' }) satisfies Spot,
        }
      : null

  const envelope = (height: (n: number) => number, side: 1 | -1) =>
    linePath(pages.map((n) => [x(n), y(side * height(n))]))

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The ${String(BOOKS)} books of the library against the page. Book ${String(book + 1)} is drawn in ink, with one cut at page ${String(PINNED)} and one at page ${String(page)}.`}
      dragArea={{
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
      }}
      onDragPoint={(px) => {
        onPage(pageAt(layout, px, PAGES))
      }}
      handle={{
        x: x(page),
        y: bottom,
        label: 'The page you cut. Arrow keys move it one page.',
        valueText: `page ${String(page)}, your book reads ${formatNumber(here, 2)}`,
        value: page,
        min: 0,
        max: PAGES - 1,
        onNudge: (dx, dy) => {
          onPage(clamp(page + dx + dy, 0, PAGES - 1))
        },
      }}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={left} y={top} width={right - left} height={bottom - top} />
        </clipPath>
      </defs>
      <line
        x1={left}
        y1={y(0)}
        x2={right}
        y2={y(0)}
        className="stroke-border"
        strokeWidth={1}
      />
      <g clipPath={`url(#${clipId})`}>
        {comparing ? (
          <g data-layer="comparison">
            {([1, -1] as const).map((side) => (
              <path
                key={side}
                d={`${envelope((n) => BAND.high * lawSpread(kind, n), side)} ${linePath(
                  [...pages]
                    .reverse()
                    .map((n) => [
                      x(n),
                      y(side * BAND.low * lawSpread(kind, n)),
                    ]),
                ).replace('M', 'L')} Z`}
                className="fill-detection"
                opacity={0.14}
              />
            ))}
          </g>
        ) : null}
        {traces.map((d, index) =>
          index === book ? null : (
            <path
              key={index}
              d={d}
              fill="none"
              className="stroke-h0"
              strokeWidth={0.7}
              opacity={CONTEXT_OPACITY + 0.04}
            />
          ),
        )}
        {comparing ? (
          <g data-layer="comparison">
            {([1, -1] as const).map((side) => (
              <g key={side}>
                <path
                  d={envelope((n) => lawSpread(kind, n), side)}
                  fill="none"
                  className="stroke-detection"
                  strokeWidth={1.7}
                />
                <path
                  d={envelope((n) => spreads[n] ?? 0, side)}
                  fill="none"
                  className="stroke-h1"
                  strokeWidth={1.3}
                />
              </g>
            ))}
            {kind === 'offset' ? (
              <line
                x1={left}
                y1={y(average)}
                x2={right}
                y2={y(average)}
                className="stroke-truth"
                strokeWidth={1.4}
                strokeDasharray="6 3"
              />
            ) : null}
          </g>
        ) : null}
        <path
          d={traces[book] ?? ''}
          fill="none"
          className="stroke-truth"
          strokeWidth={1.4}
        />
      </g>
      <line
        x1={x(PINNED)}
        y1={top}
        x2={x(PINNED)}
        y2={bottom}
        className="stroke-threshold"
        strokeWidth={1.6}
        strokeDasharray="5 3"
      />
      <line
        x1={x(page)}
        y1={top}
        x2={x(page)}
        y2={bottom}
        className="stroke-cursor"
        strokeWidth={2}
      />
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
        ticks={VALUE_TICKS.map((value) => ({
          y: y(value),
          label: minusSign(String(value)),
        }))}
      />
      {/* The numbers sit a little lower than usual: the knob rests on the axis. */}
      <g className="fill-muted-foreground stroke-muted-foreground">
        {[0, 30, 60].map((n) => (
          <g key={n}>
            <line
              x1={x(n)}
              y1={bottom}
              x2={x(n)}
              y2={bottom + 4}
              strokeWidth={1}
            />
            <text
              x={x(n)}
              y={bottom + 12 + 9 * unit}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {String(n)}
            </text>
          </g>
        ))}
      </g>
      <text
        x={right}
        y={bottom + 12 + 9 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        page n
      </text>
      {offNote === null ? null : (
        <text
          x={offNote.spot.x}
          y={offNote.spot.y}
          textAnchor={offNote.spot.anchor}
          className="plot-halo fill-muted-foreground font-mono plot-text-xs"
        >
          {offNote.text}
        </text>
      )}
      <circle
        data-mark="crossing-pinned"
        cx={x(PINNED)}
        cy={y(atPinned)}
        r={3.6}
        className="fill-card stroke-truth [r:calc(3.6px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
      <circle
        data-mark="crossing"
        cx={x(page)}
        cy={y(here)}
        r={4.6}
        className="fill-truth stroke-card [r:calc(4.6px*var(--plot-px,1))]"
        strokeWidth={1.4}
      />
      <text
        x={pinnedSpot.x}
        y={pinnedSpot.y}
        textAnchor={pinnedSpot.anchor}
        className="fill-threshold font-mono plot-text-sm"
      >
        {pinnedName}
      </text>
      {pageLabel !== undefined ? (
        <text
          x={pageLabel.spot.x}
          y={pageLabel.spot.y}
          textAnchor={pageLabel.spot.anchor}
          className="fill-cursor font-mono plot-text-sm"
        >
          {pageLabel.name}
        </text>
      ) : null}
      <text
        x={numberSpot.x}
        y={numberSpot.y}
        textAnchor={numberSpot.anchor}
        className="plot-halo fill-truth font-mono plot-text-sm"
      >
        {numberLabel}
      </text>
      {lawSpot !== null ? (
        <text
          data-layer="comparison"
          x={lawSpot.x}
          y={lawSpot.y}
          textAnchor={lawSpot.anchor}
          className="plot-halo fill-detection font-mono plot-text-sm"
        >
          {lawName}
        </text>
      ) : null}
      {measuredSpot !== null ? (
        <text
          data-layer="comparison"
          x={measuredSpot.x}
          y={measuredSpot.y}
          textAnchor={measuredSpot.anchor}
          className="plot-halo fill-h1-ink font-mono plot-text-sm"
        >
          {measuredName}
        </text>
      ) : null}
      {averageSpot !== null ? (
        <text
          data-layer="comparison"
          x={averageSpot.x}
          y={averageSpot.y}
          textAnchor={averageSpot.anchor}
          className="plot-halo fill-truth font-mono plot-text-sm"
        >
          {averageName}
        </text>
      ) : null}
      <circle
        data-mark="page"
        cx={x(page)}
        cy={bottom}
        r={6.5}
        className="fill-cursor stroke-card [r:calc(6.5px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type ColumnSpec = {
  readonly id: string
  readonly name: string
  /** A shorter name, for a column too narrow to carry the whole one. */
  readonly short?: string
  /** Color class of the name: the rule the column was cut with. */
  readonly tone: string
  readonly values: ReadonlyArray<number>
  /** Spread the law gives these values. */
  readonly law: number
}

type ColumnsPlotProps = {
  readonly layout: ColumnsLayout
  readonly columns: ReadonlyArray<ColumnSpec>
  /** Slots of the panel: columns still to come keep their place. */
  readonly slots: 2 | 3
  readonly book: number
  readonly comparing: boolean
}

function statsOf(values: ReadonlyArray<number>) {
  const mean = values.reduce((total, value) => total + value, 0) / values.length
  const spread = Math.sqrt(
    values.reduce((total, value) => total + (value - mean) ** 2, 0) /
      Math.max(values.length - 1, 1),
  )
  return { mean, spread }
}

/**
 * What the books say on each cut, one dot per book, on the value scale of
 * the library. A whisker shows the spread measured on the dots, and, once
 * compared, another the spread the law gives.
 */
function ColumnsPlot({
  layout,
  columns,
  slots,
  book,
  comparing,
}: ColumnsPlotProps) {
  const [unit, setUnit] = useState(1)
  const label = `One dot per book on ${columns.map((c) => c.name).join(', ')}.`

  if (layout.kind === 'upright') {
    const { top, bottom, axis } = layout
    const xs = slots === 2 ? layout.slots.two : layout.slots.three
    const y = (value: number) => valueY(layout, value)
    // A name stands centred under its column. One too long to stay inside
    // the panel, or clear of the name before it, is said in its short form.
    const text = widestLabelMetrics(11, unit)
    const half = (name: string) => (name.length * text.charWidth) / 2
    const names = columns.reduce<ReadonlyArray<string>>(
      (placed, spec, index) => {
        const cx = xs[index] ?? 0
        const before = placed[index - 1]
        const clear =
          cx + half(spec.name) <= layout.width - 2 &&
          (before === undefined ||
            cx - half(spec.name) >=
              (xs[index - 1] ?? 0) + half(before) + 4 * unit)
        return [...placed, clear ? spec.name : (spec.short ?? spec.name)]
      },
      [],
    )
    return (
      <Plot
        viewW={layout.width}
        viewH={layout.height}
        ariaLabel={label}
        onUnit={setUnit}
      >
        <line
          x1={axis}
          y1={y(0)}
          x2={layout.width - 6}
          y2={y(0)}
          className="stroke-border"
          strokeWidth={1}
        />
        <line
          x1={axis}
          y1={top}
          x2={axis}
          y2={bottom}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <AxisTicksY
          x={axis}
          ticks={VALUE_TICKS.map((value) => ({
            y: y(value),
            label: minusSign(String(value)),
          }))}
        />
        <text
          x={axis + 6}
          y={top - 7}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          one dot per book
        </text>
        {columns.map((spec, index) => {
          const cx = xs[index] ?? 0
          const { mean, spread } = statsOf(spec.values)
          return (
            <g key={spec.id} data-column={spec.id}>
              {spec.values.map((value, i) =>
                i === book ? null : (
                  <circle
                    key={i}
                    cx={cx + dotOffset(i) * 4.4}
                    cy={y(value)}
                    r={2.2}
                    className="fill-h0"
                    opacity={0.55}
                  />
                ),
              )}
              <path
                d={`M ${String(cx - 24)} ${y(mean - spread).toFixed(1)} V ${y(mean + spread).toFixed(1)} M ${String(cx - 29)} ${y(mean - spread).toFixed(1)} h 10 M ${String(cx - 29)} ${y(mean + spread).toFixed(1)} h 10`}
                fill="none"
                className="stroke-h1"
                strokeWidth={2}
              />
              {comparing ? (
                <path
                  data-layer="comparison"
                  d={`M ${String(cx + 24)} ${y(-spec.law).toFixed(1)} V ${y(spec.law).toFixed(1)} M ${String(cx + 19)} ${y(-spec.law).toFixed(1)} h 10 M ${String(cx + 19)} ${y(spec.law).toFixed(1)} h 10`}
                  fill="none"
                  className="stroke-detection"
                  strokeWidth={2}
                />
              ) : null}
              <circle
                data-mark={`dot-${spec.id}`}
                cx={cx + dotOffset(book) * 4.4}
                cy={y(spec.values[book] ?? 0)}
                r={4}
                className="fill-truth stroke-card [r:calc(4px*var(--plot-px,1))]"
                strokeWidth={1.2}
              />
              <text
                x={cx}
                y={bottom + 4 + 10 * unit}
                textAnchor="middle"
                className={`${spec.tone} font-mono plot-text-sm`}
              >
                {names[index] ?? spec.name}
              </text>
              <text
                x={cx}
                y={bottom + 6 + 23 * unit}
                textAnchor="middle"
                className="fill-h1-ink font-mono plot-text-xs"
              >
                s {formatNumber(spread, 2)}
              </text>
            </g>
          )
        })}
      </Plot>
    )
  }

  const { left, right, firstRow, rowGap } = layout
  const height = flatHeight(layout, slots)
  const x = (value: number) => valueX(layout, value)
  const axisY = firstRow + (slots - 1) * rowGap + layout.foot
  return (
    <Plot
      viewW={layout.width}
      viewH={height}
      ariaLabel={label}
      onUnit={setUnit}
    >
      <line
        x1={x(0)}
        y1={firstRow - 26}
        x2={x(0)}
        y2={axisY}
        className="stroke-border"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={axisY}
        x2={right}
        y2={axisY}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <g className="fill-muted-foreground stroke-muted-foreground">
        {VALUE_TICKS.map((value) => (
          <g key={value}>
            <line
              x1={x(value)}
              y1={axisY}
              x2={x(value)}
              y2={axisY + 4}
              strokeWidth={1}
            />
            <text
              x={x(value)}
              y={axisY + 5 + 9 * unit}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {minusSign(String(value))}
            </text>
          </g>
        ))}
      </g>
      {columns.map((spec, index) => {
        const cy = firstRow + index * rowGap
        const { mean, spread } = statsOf(spec.values)
        return (
          <g key={spec.id} data-column={spec.id}>
            {spec.values.map((value, i) =>
              i === book ? null : (
                <circle
                  key={i}
                  cx={x(value)}
                  cy={cy + dotOffset(i) * 3.2}
                  r={2.2}
                  className="fill-h0"
                  opacity={0.55}
                />
              ),
            )}
            <path
              d={`M ${x(mean - spread).toFixed(1)} ${String(cy - 14)} H ${x(mean + spread).toFixed(1)} M ${x(mean - spread).toFixed(1)} ${String(cy - 18)} v 8 M ${x(mean + spread).toFixed(1)} ${String(cy - 18)} v 8`}
              fill="none"
              className="stroke-h1"
              strokeWidth={2}
            />
            {comparing ? (
              <path
                data-layer="comparison"
                d={`M ${x(-spec.law).toFixed(1)} ${String(cy + 14)} H ${x(spec.law).toFixed(1)} M ${x(-spec.law).toFixed(1)} ${String(cy + 10)} v 8 M ${x(spec.law).toFixed(1)} ${String(cy + 10)} v 8`}
                fill="none"
                className="stroke-detection"
                strokeWidth={2}
              />
            ) : null}
            <circle
              data-mark={`dot-${spec.id}`}
              cx={x(spec.values[book] ?? 0)}
              cy={cy + dotOffset(book) * 3.2}
              r={4}
              className="fill-truth stroke-card [r:calc(4px*var(--plot-px,1))]"
              strokeWidth={1.2}
            />
            <text
              x={left}
              y={cy - 22 - 2 * unit}
              className="font-mono plot-text-sm"
            >
              <tspan className={spec.tone}>{spec.name}</tspan>
              <tspan className="fill-h1-ink">
                , s {formatNumber(spread, 2)}
              </tspan>
            </text>
          </g>
        )
      })}
    </Plot>
  )
}

type EnsembleFigureProps = {
  /** The module's prediction, staged in the step of the burst. */
  readonly prediction: PredictionRecord
}

function EnsembleFigure({ prediction }: EnsembleFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('white')
  const [seed, setSeed] = useState<number>(OPENING.seed)
  const [book, setBook] = useState<number>(OPENING.book)
  const [page, setPage] = useState<number>(OPENING.page)

  // One set of draws for the three processes: a step changes the rule only.
  const draws = useMemo(() => drawLibrary(seed, BOOKS, PAGES), [seed])
  const library = useMemo(() => libraryOf(scene, draws), [scene, draws])
  const spreads = useMemo(
    () =>
      Array.from({ length: PAGES }, (_, n) => columnStats(library, n).spread),
    [library],
  )
  const offFrame = useMemo(() => valuesOffFrame(library), [library])
  const comparing = stage === 'compare'

  const atPinned = columnStats(library, PINNED)
  const atPage = columnStats(library, page)
  const lawPinned = lawSpread(scene, PINNED)
  const lawPage = lawSpread(scene, page)
  const yours = library[book]?.[page] ?? 0
  const average = rowAverage(library, book)
  const averages = rowAverageStats(library)
  const outside = pagesOutsideBand(library, scene, COVERAGE)

  const gate =
    scene === 'white'
      ? WHITE_PREDICTION
      : scene === 'burst'
        ? prediction
        : OFFSET_PREDICTION
  const options = gate.options ?? []
  const band = `$${formatNumber(BAND.low, 2)}$ and $${formatNumber(BAND.high, 2)}$`
  const wider = Math.max(atPage.spread, atPinned.spread)
  const narrower = Math.max(Math.min(atPage.spread, atPinned.spread), 1e-9)
  // Both rules on one page cut the same column: there is nothing to set
  // against anything until the learner moves one of them.
  const samePage = `Your page is page ${String(PINNED)} itself, so the two columns are one and the same. It measures a spread of $${formatNumber(atPinned.spread, 2)}$, where the law gives $${formatNumber(lawPinned, 2)}$. Move your page and compare again.`
  const measured =
    scene !== 'offset' && page === PINNED
      ? samePage
      : scene === 'white'
        ? `Page ${String(PINNED)} measures a spread of $${formatNumber(atPinned.spread, 2)}$ and page ${String(page)} one of $${formatNumber(atPage.spread, 2)}$. The law gives $1$ on both, and a spread of 28 books lands between ${band} of it nineteen times in twenty. Of the ${String(PAGES)} pages, ${String(outside)} leave that band.`
        : scene === 'burst'
          ? `Page ${String(PINNED)} measures $${formatNumber(atPinned.spread, 2)}$, where the law gives $${formatNumber(lawPinned, 2)}$. Page ${String(page)} measures $${formatNumber(atPage.spread, 2)}$, where the law gives $${formatNumber(lawPage, 2)}$. One column is $${formatNumber(wider / narrower, 1)}$ times as wide as the other, and chance alone rarely allows a factor above $${formatNumber(BAND.high / BAND.low, 2)}$.`
          : `Book ${String(book + 1)} averages $${signed(average, 2)}$ along its pages, while the 28 books average $${signed(atPage.mean, 2)}$ down page ${String(page)}. The 28 book averages have a spread of $${formatNumber(averages.spread, 2)}$. For the white noise of the first step the law gives $${formatNumber(lawRowAverageSpread('white', PAGES), 2)}$.`

  const columns: ReadonlyArray<ColumnSpec> = [
    {
      id: 'pinned',
      name: `page ${String(PINNED)}`,
      tone: 'fill-threshold',
      values: column(library, PINNED),
      law: lawPinned,
    },
    {
      id: 'page',
      name: `page ${String(page)}`,
      tone: 'fill-cursor',
      values: column(library, page),
      law: lawPage,
    },
    ...(scene === 'offset' && comparing
      ? [
          {
            id: 'averages',
            name: 'book averages',
            short: 'averages',
            tone: 'fill-truth',
            values: library.map((_, index) => rowAverage(library, index)),
            law: lawRowAverageSpread(scene, PAGES),
          },
        ]
      : []),
  ]
  const next = NEXT[scene]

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
            label="Fix the page"
            variable="n"
            value={page}
            min={0}
            max={PAGES - 1}
            step={1}
            meaning="Where the rose rule cuts every book. Or drag it on the plot."
            onValueChange={setPage}
            format={(value) => `page ${value.toFixed(0)}`}
          />
          <SliderControl
            label="Fix the book"
            variable="S"
            value={book + 1}
            min={1}
            max={BOOKS}
            step={1}
            meaning="Which book is drawn in ink: the row you read along."
            onValueChange={(value) => {
              setBook(value - 1)
            }}
            format={(value) => `book ${value.toFixed(0)}`}
          />
          <div className="flex w-full flex-wrap items-center gap-2 lg:justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setSeed((current) => current + 1)
              }}
            >
              Deal a fresh library
            </Button>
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
            label={`Your book on page ${String(page)}, $x(n, S_k)$`}
            value={signed(yours, 2)}
          />
          <ReadoutRow
            label={`Across the books on page ${String(page)}: mean, spread`}
            value={`${signed(atPage.mean, 2)}, ${formatNumber(atPage.spread, 2)}`}
            tone="h1"
          />
          {comparing ? (
            <ReadoutRow
              label={`Law of page ${String(page)}: spread, and where 28 books land`}
              value={`${formatNumber(lawPage, 2)}, ${formatNumber(BAND.low * lawPage, 2)} to ${formatNumber(BAND.high * lawPage, 2)}`}
              tone="good"
            />
          ) : null}
          {comparing && scene === 'offset' ? (
            <ReadoutRow
              label={`Average along book ${String(book + 1)}`}
              value={signed(average, 2)}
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
      {/* In a short window the plots keep the size the compact layouts are drawn for. */}
      <div className="grid gap-2 [--plot-max-h:max(55svh,16rem)] sm:grid-cols-2 sm:gap-3 md:grid-cols-[470fr_270fr]">
        <LibraryPlot
          layout={compact ? LIBRARY_NARROW : LIBRARY_WIDE}
          kind={scene}
          library={library}
          spreads={spreads}
          book={book}
          page={page}
          comparing={comparing}
          offFrame={offFrame}
          onPage={setPage}
        />
        <ColumnsPlot
          layout={compact ? COLUMNS_FLAT : COLUMNS_UPRIGHT}
          columns={columns}
          slots={scene === 'offset' ? 3 : 2}
          book={book}
          comparing={comparing}
        />
      </div>
    </FigureShell>
  )
}

export { EnsembleFigure }
