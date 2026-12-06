import { useId, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  BOWL_VIEW,
  FILTER_RANGE,
  PLANE,
  PLANE_BOTTOM,
  PLANE_KEYS,
  PLANE_RIGHT,
  PLANE_SCALE,
  SIDE_FLAT,
  SIDE_WIDE,
  clampTaps,
  legNameFits,
  planePoint,
  planeTaps,
  printedSplit,
  sideView,
} from '@/components/figures/error-bowl-layout.ts'
import type {
  SideLayout,
  Taps,
} from '@/components/figures/error-bowl-layout.ts'
import {
  CONTEXT_OPACITY,
  formatNumber,
  linePath,
} from '@/components/figures/figure-utils.ts'
import {
  around,
  awayFrom,
  clearSpot,
  dotBox,
  ellipseBoxes,
  firm,
  hits,
  labelMetrics,
  segmentBoxes,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box, Spot } from '@/components/figures/label-layout.ts'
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
  Sym,
} from '@/components/figures/shared.tsx'
import {
  sceneTabId,
  useGlide,
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import { Button } from '@/components/ui/button.tsx'
import { quadraticContour } from '@/domain/math/kernel.ts'
import {
  cosineSimilarity,
  errorTriangle,
  identificationProblem,
  norm,
  orthogonalityResidual,
  solveWiener,
  wienerMse,
} from '@/domain/math/wiener.ts'
import type { ErrorTriangle } from '@/domain/math/wiener.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'descend' | 'unplug' | 'noise'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'descend', label: 'Descend' },
  { id: 'unplug', label: 'Unplug' },
  { id: 'noise', label: 'Add noise' },
]

/** The unknown system the filter identifies (slides, Example 1). */
const SYSTEM: readonly [number, number] = [0.8, -0.5]
const SYSTEM_TAPS: Taps = { h0: SYSTEM[0], h1: SYSTEM[1] }
const SILENT: Taps = { h0: 0, h1: 0 }
/** Power of the measurement noise on the target: the floor of the bowl. */
const OUTPUT_NOISE = 0.25
/** Correlation between neighbouring samples of the colored probe. */
const COLORED = 0.5
/** One step moves h by μ E{xe}. The arrow is drawn to where the step lands. */
const MU = 0.5
/** One arrow-key press on the filter. */
const NUDGE = 0.02
/** Excess error of each ring. */
const LEVELS = [0.02, 0.1, 0.25, 0.5, 1, 1.75, 2.75]
const MAX_TRAIL = 40

const TITLE = 'Which way is downhill, and what is left at the bottom?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  descend: {
    predict:
      'The filter starts at $(0, 0)$, so its error $e$ is the full target $d$. The red arrow plots $E\\{\\mathbf{x}e\\}$, the remaining correlation between the error and the two inputs $x(n)$ and $x(n-1)$. Step along the arrow or drag $\\mathbf{h}$, and watch $e$ shrink in the side view.',
    compare:
      'The bottom $\\mathbf{h}_{opt}$ is now marked inside the level rings of constant error power. In the side view, the error splits into two orthogonal legs: a red leg inside the input plane that vanishes at the bottom, and a green leg perpendicular to that plane that stays fixed as you drag $\\mathbf{h}$.',
  },
  unplug: {
    predict:
      'The unknown system is unplugged, leaving only measurement noise in $d$ that shares nothing with the input. Starting from where you left $\\mathbf{h}$, step along the red arrow again.',
    compare:
      'With zero correlation between input and target, the bottom sits at the silent filter $\\mathbf{h} = \\mathbf{0}$ and the floor equals the whole target power. In the side view, any nonzero output $y$ only lengthens the red horizontal leg and raises the error.',
  },
  noise: {
    predict:
      'The system is reconnected while noise now rides on the filter input, and the open ring marks the true system $\\mathbf{c}$. Set the input noise power, then follow the red arrow.',
    compare:
      'Input noise pulls the bottom off $\\mathbf{c}$ toward the silent filter. Switch between the white and colored probes while varying input noise to watch when the bottom stays on the line from the origin to $\\mathbf{c}$.',
  },
}

const UNPLUG_PREDICTION: PredictionRecord = {
  question:
    'The target now shares nothing with the input. Where does the arrow lead?',
  options: [
    { label: 'To the same bottom as before', correct: false },
    {
      label: 'To the silent filter, $\\mathbf{h} = \\mathbf{0}$',
      correct: true,
    },
    { label: 'Nowhere, every filter is equally bad', correct: false },
  ],
  answer:
    'With zero cross-correlation $\\mathbf{r}_{xd} = \\mathbf{0}$, the arrow vanishes at the silent filter and every step moves toward $\\mathbf{h} = \\mathbf{0}$. Any nonzero output adds its own power via $E\\{e^2\\} = E\\{d^2\\} + E\\{y^2\\}$, leaving the floor at $\\xi_{\\min} = P_d$.',
}

const NOISE_PREDICTION: PredictionRecord = {
  question:
    'With noise on its input, does the best filter still sit on the true system $\\mathbf{c}$?',
  options: [
    { label: 'Yes, the bottom stays on $\\mathbf{c}$', correct: false },
    { label: 'No, it retreats toward the silent filter', correct: true },
    { label: 'No, it moves out past $\\mathbf{c}$', correct: false },
  ],
  answer:
    'Because the filter cannot separate the probe from input noise, it shrinks every weight toward zero. A white probe shrinks all directions by the same factor along the line to $\\mathbf{c}$, whereas a colored probe shrinks each principal axis differently and turns the bottom off that line.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  descend: { scene: 'unplug', label: 'Next: unplug the system' },
  unplug: { scene: 'noise', label: 'Next: add input noise' },
  noise: null,
}

const H0_AXIS = 'h₀, weight on x(n)'
const H1_AXIS = 'h₁, weight on x(n−1)'
const FILTER_LABEL = 'your filter h'
const SYSTEM_LABEL = 'true system c'
const ARROW_LABEL = 'E{xe}'
/** "● bottom h" plus a small subscript, on the row over the plane. */
const BOTTOM_KEY_CHARS = 13

const minus = (text: string) => text.replace('-', '−')

type BowlPlotProps = {
  readonly h: Taps
  /** Where the filter stood before each step taken so far. */
  readonly trail: ReadonlyArray<Taps>
  /** E{xe} at h: what the error still shares with each input. */
  readonly residual: readonly [number, number]
  readonly bottom: Taps
  /** R_x = [[a, b], [b, a]]: it shapes the rings. */
  readonly rx: { readonly a: number; readonly b: number }
  readonly comparing: boolean
  /** Mark the true system, in the step where the bottom leaves it. */
  readonly showSystem: boolean
  readonly valueText: string
  readonly onMove: (taps: Taps) => void
  readonly onNudge: (dx: number, dy: number) => void
}

/** The filter plane: every point is a pair of weights. */
function BowlPlot({
  h,
  trail,
  residual,
  bottom,
  rx,
  comparing,
  showSystem,
  valueText,
  onMove,
  onNudge,
}: BowlPlotProps) {
  const clipId = useId()
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const small = widestLabelMetrics(10, unit)

  const p = planePoint(h)
  const o = planePoint(bottom)
  const c = planePoint(SYSTEM_TAPS)
  const origin = planePoint(SILENT)
  const tip = planePoint({
    h0: h.h0 + MU * residual[0],
    h1: h.h1 + MU * residual[1],
  })
  const arrow = Math.hypot(tip.x - p.x, tip.y - p.y)
  const ux = arrow > 0 ? (tip.x - p.x) / arrow : 0
  const uy = arrow > 0 ? (tip.y - p.y) / arrow : 0
  const head = 9 * unit
  const path = [...trail, h].map(planePoint)
  const visited = path.slice(0, -1)
  const rings = comparing
    ? LEVELS.map((level) => quadraticContour(rx.a, rx.b, rx.a, level))
    : []
  /** Where the line from the silent filter through the true system ends. */
  const beyond = {
    x: origin.x + (c.x - origin.x) * 3,
    y: origin.y + (c.y - origin.y) * 3,
  }

  // A name is drawn only where it touches nothing: no mark, no ring, no
  // line. Everything drawn in the plane is in its way, as a box or as a
  // chain of boxes along a line.
  const frame: Box = {
    left: PLANE.left + 2,
    top: PLANE.top + 2,
    right: PLANE_RIGHT - 2,
    bottom: PLANE_BOTTOM - 2,
  }
  const drawn: Array<Box> = [
    dotBox(p.x, p.y, 9 * unit),
    // The two zero lines: a name laid on one reads as struck through.
    {
      left: origin.x - 2 * unit,
      top: PLANE.top,
      right: origin.x + 2 * unit,
      bottom: PLANE_BOTTOM,
    },
    {
      left: PLANE.left,
      top: origin.y - 2 * unit,
      right: PLANE_RIGHT,
      bottom: origin.y + 2 * unit,
    },
    ...visited.map((q) => dotBox(q.x, q.y, 4 * unit)),
    ...path
      .slice(1)
      .flatMap((q, index) =>
        segmentBoxes(
          path[index]?.x ?? q.x,
          path[index]?.y ?? q.y,
          q.x,
          q.y,
          4 * unit,
        ),
      ),
    ...(arrow > 3 ? segmentBoxes(p.x, p.y, tip.x, tip.y, 5 * unit) : []),
    ...(comparing ? [dotBox(o.x, o.y, 8 * unit)] : []),
    ...(showSystem ? [dotBox(c.x, c.y, 8 * unit)] : []),
    ...rings.flatMap((ring) =>
      ellipseBoxes(
        o.x,
        o.y,
        ring.major * PLANE_SCALE,
        ring.minor * PLANE_SCALE,
        -ring.angle,
        3 * unit,
      ),
    ),
    ...(comparing && showSystem
      ? segmentBoxes(origin.x, origin.y, beyond.x, beyond.y, 3 * unit)
      : []),
  ].filter((box) => hits(box, frame))
  const taken = drawn.map(firm)
  const place = (candidates: ReadonlyArray<Spot>, chars: number) => {
    const spot = clearSpot(candidates, chars, taken, frame, text)
    if (spot !== null) {
      taken.push(firm(textBox(spot, chars, text)))
    }
    return spot
  }
  const gap = 11 * unit
  // Beside the mark first, then farther out when the near places are taken.
  const near = (x: number, y: number, from: { x: number; y: number }) => [
    ...awayFrom(around(x, y, gap, text), from.x, from.y),
    ...awayFrom(around(x, y, 2.2 * gap, text), from.x, from.y),
    ...awayFrom(around(x, y, 3.6 * gap, text), from.x, from.y),
  ]
  // The rings of a comparison leave no clear place beside the marks they
  // are drawn around, so those are named on the row over the plane.
  const systemLabel =
    showSystem && !comparing
      ? place(near(c.x, c.y, origin), SYSTEM_LABEL.length)
      : null
  const systemKey = showSystem && systemLabel === null
  // What the learner moves gives way first: its mark still says what it is.
  const filterLabel = place(near(p.x, p.y, tip), FILTER_LABEL.length)
  const tipInside =
    tip.x > frame.left &&
    tip.x < frame.right &&
    tip.y > frame.top &&
    tip.y < frame.bottom
  // The arrow is named only where its name touches nothing else.
  const arrowLabel =
    arrow >= 22 * unit && tipInside
      ? place(
          [
            {
              x: tip.x + ux * gap,
              y: tip.y + uy * gap + 0.3 * text.height,
              anchor: ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle',
            },
            ...around(tip.x, tip.y, gap, text),
            ...around(tip.x, tip.y, 2.2 * gap, text),
          ],
          ARROW_LABEL.length,
        )
      : null

  return (
    <Plot
      viewW={BOWL_VIEW.width}
      viewH={BOWL_VIEW.height}
      ariaLabel={`The filter plane. Every point is a pair of weights, and the arrow at your filter is what the error still shares with the inputs.${comparing ? ' The green dot marks the bottom, the best filter, and each ring joins filters with the same error power.' : ''}${showSystem ? ' The ring marks the true system c.' : ''}`}
      dragArea={{
        x: PLANE.left,
        y: PLANE.top,
        width: PLANE.size,
        height: PLANE.size,
      }}
      onDragPoint={(x, y) => {
        onMove(planeTaps({ x, y }))
      }}
      handle={{
        x: p.x,
        y: p.y,
        label: 'Your filter h. Arrow keys move it.',
        valueText,
        value: h.h0,
        min: FILTER_RANGE.h0[0],
        max: FILTER_RANGE.h0[1],
        onNudge,
      }}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={PLANE.left}
            y={PLANE.top}
            width={PLANE.size}
            height={PLANE.size}
          />
        </clipPath>
      </defs>
      <line
        x1={origin.x}
        y1={PLANE.top}
        x2={origin.x}
        y2={PLANE_BOTTOM}
        className="stroke-border"
        strokeWidth={1}
      />
      <line
        x1={PLANE.left}
        y1={origin.y}
        x2={PLANE_RIGHT}
        y2={origin.y}
        className="stroke-border"
        strokeWidth={1}
      />
      <g clipPath={`url(#${clipId})`}>
        {comparing ? (
          <g data-layer="comparison">
            {LEVELS.map((level) => {
              const ring = quadraticContour(rx.a, rx.b, rx.a, level)
              return (
                <ellipse
                  key={level}
                  cx={o.x}
                  cy={o.y}
                  rx={ring.major * PLANE_SCALE}
                  ry={ring.minor * PLANE_SCALE}
                  transform={`rotate(${((-ring.angle * 180) / Math.PI).toFixed(2)} ${o.x.toFixed(2)} ${o.y.toFixed(2)})`}
                  fill="none"
                  className="stroke-h0"
                  strokeWidth={1.1}
                  opacity={0.45}
                />
              )
            })}
            {showSystem ? (
              <line
                x1={origin.x}
                y1={origin.y}
                x2={beyond.x}
                y2={beyond.y}
                className="stroke-truth"
                strokeWidth={1.1}
                strokeDasharray="4 3"
                opacity={0.55}
              />
            ) : null}
          </g>
        ) : null}
        {path.length > 1 ? (
          <path
            d={linePath(path.map((q) => [q.x, q.y]))}
            fill="none"
            className="stroke-cursor"
            strokeWidth={1.3}
            opacity={0.6}
          />
        ) : null}
        {arrow > 3 ? (
          <g className="fill-false-alarm stroke-false-alarm">
            <line
              x1={p.x}
              y1={p.y}
              x2={tip.x - ux * head * 0.7}
              y2={tip.y - uy * head * 0.7}
              strokeWidth={2.2}
            />
            <path
              d={`M ${tip.x.toFixed(1)} ${tip.y.toFixed(1)} L ${(tip.x - ux * head - uy * head * 0.5).toFixed(1)} ${(tip.y - uy * head + ux * head * 0.5).toFixed(1)} L ${(tip.x - ux * head + uy * head * 0.5).toFixed(1)} ${(tip.y - uy * head - ux * head * 0.5).toFixed(1)} Z`}
              stroke="none"
            />
          </g>
        ) : null}
      </g>
      <line
        x1={PLANE.left}
        y1={PLANE.top}
        x2={PLANE.left}
        y2={PLANE_BOTTOM}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={PLANE.left}
        y1={PLANE_BOTTOM}
        x2={PLANE_RIGHT}
        y2={PLANE_BOTTOM}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={PLANE_BOTTOM}
        ticks={[-0.5, 0, 0.5, 1].map((t) => ({
          x: planePoint({ h0: t, h1: 0 }).x,
          label: minus(String(t)),
        }))}
      />
      <AxisTicksY
        x={PLANE.left}
        ticks={[-1, -0.5, 0, 0.5].map((t) => ({
          y: planePoint({ h0: 0, h1: t }).y,
          label: minus(String(t)),
        }))}
      />
      {/* Under the tick numbers, however much room their text takes. */}
      <text
        x={PLANE_RIGHT}
        y={PLANE_BOTTOM + 15 + 13 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {H0_AXIS}
      </text>
      <text
        x={PLANE.left}
        y={PLANE.top - 9}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {H1_AXIS}
      </text>
      {showSystem ? (
        <circle
          cx={c.x}
          cy={c.y}
          className="fill-card stroke-truth [r:calc(4.5px*var(--plot-px,1))]"
          r={4.5}
          strokeWidth={1.6}
        />
      ) : null}
      {comparing ? (
        <circle
          data-layer="comparison"
          data-mark="bottom"
          cx={o.x}
          cy={o.y}
          r={5}
          className="fill-detection stroke-card [r:calc(5px*var(--plot-px,1))]"
          strokeWidth={1.5}
        />
      ) : null}
      {visited.map((q, index) => (
        <circle
          key={index}
          cx={q.x}
          cy={q.y}
          r={2.6}
          className="fill-card stroke-cursor [r:calc(2.6px*var(--plot-px,1))]"
          strokeWidth={1.2}
        />
      ))}
      <circle
        data-mark="filter"
        cx={p.x}
        cy={p.y}
        r={6.5}
        className="fill-cursor stroke-card [r:calc(6.5px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
      {comparing ? (
        <text
          data-layer="comparison"
          x={PLANE.left}
          y={PLANE_KEYS}
          className="fill-detection font-mono plot-text-xs"
        >
          ● bottom <Sym base="h" sub="opt" />
        </text>
      ) : null}
      {systemKey ? (
        <text
          x={
            PLANE.left +
            (comparing ? (BOTTOM_KEY_CHARS + 2) * small.charWidth : 0)
          }
          y={PLANE_KEYS}
          className="fill-truth font-mono plot-text-xs"
        >
          ○ {SYSTEM_LABEL}
        </text>
      ) : null}
      {systemLabel !== null ? (
        <text
          x={systemLabel.x}
          y={systemLabel.y}
          textAnchor={systemLabel.anchor}
          className="fill-truth font-mono plot-text-sm"
        >
          {SYSTEM_LABEL}
        </text>
      ) : null}
      {arrowLabel !== null ? (
        <text
          x={arrowLabel.x}
          y={arrowLabel.y}
          textAnchor={arrowLabel.anchor}
          className="fill-false-alarm font-mono plot-text-sm"
        >
          {ARROW_LABEL}
        </text>
      ) : null}
      {filterLabel !== null ? (
        <text
          x={filterLabel.x}
          y={filterLabel.y}
          textAnchor={filterLabel.anchor}
          className="fill-cursor font-mono plot-text-sm"
        >
          {FILTER_LABEL}
        </text>
      ) : null}
    </Plot>
  )
}

type SidePlotProps = {
  readonly layout: SideLayout
  readonly triangle: ErrorTriangle
  /** The triangle before the last step, kept dim behind the new one. */
  readonly before: ErrorTriangle | null
  readonly xi: number
  readonly xiMin: number
  /** Error power of the silent filter, P_d. */
  readonly silent: number
  readonly comparing: boolean
}

/**
 * The plane of the inputs seen edge-on, at one scale: the error runs from
 * the output y to the target d, and each side is the square root of a power.
 */
function SidePlot({
  layout,
  triangle,
  before,
  xi,
  xiMin,
  silent,
  comparing,
}: SidePlotProps) {
  const [unit, setUnit] = useState(1)
  const text = labelMetrics(11, unit)
  const view = sideView(layout, triangle)
  const ghost = before === null ? null : sideView(layout, before)
  const printed = printedSplit(xi, xiMin, 2)
  const { bar, rows } = layout

  const leg = view.foot.x - view.y.x
  const rise = view.foot.y - view.d.y
  const mid = { x: (view.y.x + view.d.x) / 2, y: (view.y.y + view.d.y) / 2 }
  const errorLabel = `e, length √${printed.total}`
  const errorWidth = errorLabel.length * text.charWidth
  const legLabel = view.clipped
    ? `√${printed.excess}, off the panel`
    : `√${printed.excess}`
  // The output's name sits under it, and steps aside for the foot's name.
  const outputLabel = 'y = hᵀx'
  const outputWidth = outputLabel.length * text.charWidth
  const outputRight = Math.min(
    view.y.x + 0.5 * outputWidth,
    view.foot.x - 14 * unit,
  )
  const outputStart = outputRight - outputWidth < 4

  const barLength = Math.min(xi, bar.full) * bar.perPower
  const floorLength = Math.min(xiMin, bar.full) * bar.perPower
  const silentX = bar.x + Math.min(silent, bar.full) * bar.perPower
  const silentLabel = `silent filter ${formatNumber(silent, 2)}`
  const silentEnd =
    silentX + 4 * unit + silentLabel.length * labelMetrics(10, unit).charWidth >
    layout.width - 4

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Side view of the plane of the inputs, at one scale. The error e runs from the output y to the target d and has power ${printed.total}.`}
      onUnit={setUnit}
    >
      {/* The power bar: the squares of the sides below. */}
      <text
        x={bar.x}
        y={rows.title}
        className="fill-foreground font-mono plot-text-sm"
      >
        error power {printed.total}
      </text>
      {comparing ? (
        <g data-layer="comparison">
          <text x={bar.x} y={rows.split} className="font-mono plot-text-sm">
            <tspan className="fill-muted-foreground">= </tspan>
            <tspan className="fill-detection">floor {printed.floor}</tspan>
            <tspan className="fill-muted-foreground"> + </tspan>
            <tspan className="fill-false-alarm">excess {printed.excess}</tspan>
          </text>
          <rect
            x={bar.x}
            y={bar.y}
            width={Math.min(floorLength, barLength)}
            height={bar.height}
            className="fill-detection"
          />
          <rect
            x={bar.x + Math.min(floorLength, barLength)}
            y={bar.y}
            width={Math.max(barLength - floorLength, 0)}
            height={bar.height}
            className="fill-false-alarm"
          />
        </g>
      ) : (
        <rect
          x={bar.x}
          y={bar.y}
          width={barLength}
          height={bar.height}
          className="fill-foreground"
        />
      )}
      {xi > bar.full ? (
        <path
          d={`M ${bar.x + barLength + 3} ${bar.y} l ${bar.height / 2} ${bar.height / 2} l ${-bar.height / 2} ${bar.height / 2}`}
          fill="none"
          className="stroke-foreground"
          strokeWidth={1.5}
        />
      ) : null}
      <line
        x1={silentX}
        y1={bar.y - 4}
        x2={silentX}
        y2={bar.y + bar.height + 5}
        className="stroke-muted-foreground"
        strokeWidth={1}
        strokeDasharray="2 2"
      />
      <text
        x={silentEnd ? silentX - 4 * unit : silentX + 4 * unit}
        y={rows.tick}
        textAnchor={silentEnd ? 'end' : 'start'}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {silentLabel}
      </text>

      {/* The plane of the inputs, seen as a line. */}
      <line
        x1={4}
        y1={layout.planeY}
        x2={layout.width - 4}
        y2={layout.planeY}
        className="stroke-muted-foreground"
        strokeWidth={1.2}
      />
      <text
        x={layout.leftX}
        y={rows.caption}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        plane of the inputs x(n), x(n−1)
      </text>
      {ghost !== null && Math.abs(ghost.y.x - view.y.x) > 3 ? (
        <g opacity={CONTEXT_OPACITY}>
          <line
            x1={ghost.y.x}
            y1={ghost.y.y}
            x2={ghost.d.x}
            y2={ghost.d.y}
            className="stroke-foreground"
            strokeWidth={2}
          />
          <circle
            cx={ghost.y.x}
            cy={ghost.y.y}
            r={4}
            className="fill-cursor [r:calc(4px*var(--plot-px,1))]"
          />
        </g>
      ) : null}
      {comparing ? (
        <g data-layer="comparison">
          <line
            x1={view.foot.x}
            y1={view.d.y}
            x2={view.foot.x}
            y2={view.foot.y}
            className="stroke-detection"
            strokeWidth={2.4}
          />
          <line
            x1={view.y.x}
            y1={view.foot.y}
            x2={view.foot.x}
            y2={view.foot.y}
            className="stroke-false-alarm"
            strokeWidth={3.2}
          />
          {leg > 14 * unit ? (
            <path
              d={`M ${(view.foot.x - 8 * unit).toFixed(1)} ${view.foot.y} v ${(-8 * unit).toFixed(1)} h ${(8 * unit).toFixed(1)}`}
              fill="none"
              className="stroke-detection"
              strokeWidth={1}
            />
          ) : null}
          <circle
            data-mark="foot"
            cx={view.foot.x}
            cy={view.foot.y}
            r={4}
            className="fill-detection stroke-card [r:calc(4px*var(--plot-px,1))]"
            strokeWidth={1.2}
          />
          <text
            x={view.foot.x + 8 * unit}
            y={view.foot.y - rise / 2 + 0.3 * text.height}
            className="fill-detection font-mono plot-text-sm"
          >
            √{printed.floor}
          </text>
          {view.clipped ||
          legNameFits(layout, leg, legLabel.length, text, unit) ? (
            <text
              x={view.clipped ? layout.leftX : (view.y.x + view.foot.x) / 2}
              y={rows.leg}
              textAnchor={view.clipped ? 'start' : 'middle'}
              className="fill-false-alarm font-mono plot-text-sm"
            >
              {legLabel}
            </text>
          ) : null}
          <text
            x={view.foot.x - 6 * unit}
            y={rows.points}
            className="fill-detection font-mono plot-text-sm"
          >
            <Sym base="y" sub="opt" />
          </text>
        </g>
      ) : null}
      <line
        x1={view.y.x}
        y1={view.y.y}
        x2={view.d.x}
        y2={view.d.y}
        className="stroke-foreground"
        strokeWidth={2}
        {...(view.clipped ? { strokeDasharray: '5 4' } : {})}
      />
      <circle
        data-mark="output"
        cx={view.y.x}
        cy={view.y.y}
        r={5}
        className="fill-cursor stroke-card [r:calc(5px*var(--plot-px,1))]"
        strokeWidth={1.2}
      />
      <circle
        data-mark="target"
        cx={view.d.x}
        cy={view.d.y}
        r={4}
        className="fill-truth stroke-card [r:calc(4px*var(--plot-px,1))]"
        strokeWidth={1.2}
      />
      <text
        x={view.d.x}
        y={view.d.y - 9 * unit}
        textAnchor="middle"
        className="fill-truth font-mono plot-text-sm"
      >
        {view.clippedUp ? 'target d, off the panel' : 'target d'}
      </text>
      <text
        x={Math.max(mid.x - 9 * unit, 4 + errorWidth)}
        y={mid.y - 5 * unit}
        textAnchor="end"
        className="plot-halo fill-foreground font-mono plot-text-sm"
      >
        {errorLabel}
      </text>
      <text
        x={outputStart ? 4 : outputRight}
        y={rows.points}
        textAnchor={outputStart ? 'start' : 'end'}
        className="fill-cursor font-mono plot-text-sm"
      >
        {outputLabel}
      </text>
    </Plot>
  )
}

type ErrorBowlFigureProps = {
  /** The module's prediction, staged in the first step of the figure. */
  readonly prediction: PredictionRecord
}

function ErrorBowlFigure({ prediction }: ErrorBowlFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('descend')
  const [h, setH] = useState<Taps>(SILENT)
  const [trail, setTrail] = useState<ReadonlyArray<Taps>>([])
  const [inputNoise, setInputNoise] = useState(1)
  const [whiteProbe, setWhiteProbe] = useState(false)
  const { glide, stop } = useGlide()
  // Where a step in flight will land: the next step starts from there.
  const landing = useRef<Taps | null>(null)

  // Identification (slides, Example 1): x = s + w_x, d = cᵀs + w_d, with a
  // unit-power probe s. Each step changes one condition of that model.
  const linked = scene !== 'unplug'
  const noise = scene === 'noise' ? inputNoise : 0
  const correlation = scene === 'noise' && whiteProbe ? 0 : COLORED
  const problem = identificationProblem({
    system: linked ? SYSTEM : [0, 0],
    signalPower: 1,
    signalCorrelation: correlation,
    inputNoisePower: noise,
    outputNoisePower: OUTPUT_NOISE,
  })
  const solution = solveWiener(problem)
  const bottom: Taps = { h0: solution.h[0] ?? 0, h1: solution.h[1] ?? 0 }
  const taps = [h.h0, h.h1]
  const xi = wienerMse(problem, taps)
  const triangle = errorTriangle(problem, taps, solution)
  const residual = orthogonalityResidual(problem, taps)
  const g0 = residual[0] ?? 0
  const g1 = residual[1] ?? 0
  const comparing = stage === 'compare'
  const last = trail.at(-1)
  const before =
    last === undefined
      ? null
      : errorTriangle(problem, [last.h0, last.h1], solution)
  const printed = printedSplit(xi, solution.xiMin, 2)

  const gate =
    scene === 'descend'
      ? prediction
      : scene === 'unplug'
        ? UNPLUG_PREDICTION
        : NOISE_PREDICTION
  const options = gate.options ?? []

  const shrink = norm(solution.h) / norm(SYSTEM)
  const turn =
    (Math.acos(Math.min(1, cosineSimilarity(solution.h, SYSTEM))) * 180) /
    Math.PI
  const whiteRule = 1 / (1 + noise)

  const measured =
    scene === 'descend'
      ? `With the arrow at zero the error power is still $${printed.floor}$. Your filter is at $${printed.total} = ${printed.floor} + ${printed.excess}$, the floor plus an excess that a better filter removes.`
      : scene === 'unplug'
        ? `The arrow leads to $\\mathbf{h} = \\mathbf{0}$, where the error power is $${printed.floor}$, all of the target. Your filter is at $${printed.total} = ${printed.floor} + ${printed.excess}$, the target plus the power of its own output.`
        : noise === 0
          ? 'Without input noise the bottom sits exactly on $\\mathbf{c}$.'
          : `With noise power $${formatNumber(noise, 2)}$ on the input, the bottom sits at $${formatNumber(shrink, 2)}$ of the length of $\\mathbf{c}$, turned $${formatNumber(turn, 1)}^\\circ$ away from it.${whiteProbe ? ` For a white probe the rule is $\\frac{SNR}{SNR+1} = ${formatNumber(whiteRule, 2)}$.` : ' Switch to a white probe and the turn disappears.'}`

  const settle = () => {
    stop()
    landing.current = null
  }
  const moveTo = (next: Taps) => {
    settle()
    setTrail([])
    setH(next)
  }
  const goTo = (next: Scene) => {
    settle()
    setTrail([])
    setScene(next)
  }
  const stepAlongArrow = () => {
    const from = landing.current ?? h
    const pull = orthogonalityResidual(problem, [from.h0, from.h1])
    const to = clampTaps({
      h0: from.h0 + MU * (pull[0] ?? 0),
      h1: from.h1 + MU * (pull[1] ?? 0),
    })
    if (Math.hypot(to.h0 - from.h0, to.h1 - from.h1) < 1e-4) {
      return
    }
    setTrail((current) => [...current, from].slice(-MAX_TRAIL))
    landing.current = to
    const target = [to.h0, to.h1]
    glide([h.h0, h.h1], target, (point) => {
      setH({ h0: point[0] ?? to.h0, h1: point[1] ?? to.h1 })
      if (point === target) {
        landing.current = null
      }
    })
  }
  const start = scene === 'unplug' ? SYSTEM_TAPS : SILENT
  const next = NEXT[scene]

  return (
    <FigureShell
      title={TITLE}
      instruction={PROMPTS[scene][stage]}
      scenes={{ id: figureId, steps: SCENES, current: scene, onChange: goTo }}
      controls={
        <>
          <div className="col-span-full flex w-full flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={stepAlongArrow}>
              Step along the arrow
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                moveTo(start)
              }}
            >
              {scene === 'unplug'
                ? 'Back to the old bottom'
                : 'Back to silence'}
            </Button>
            <span className="ml-auto">
              <CompareButton
                stage={stage}
                onCompare={compare}
                onRetry={retry}
              />
            </span>
          </div>
          {scene === 'noise' ? (
            <>
              <SliderControl
                label="Input noise power"
                variable="σ²"
                value={inputNoise}
                min={0}
                max={2}
                step={0.05}
                meaning="Power of the noise $w_x(n)$ riding on the filter input. The probe itself has power 1."
                onValueChange={(value) => {
                  settle()
                  setTrail([])
                  setInputNoise(value)
                }}
                format={(value) => value.toFixed(2)}
              />
              {comparing ? (
                <div
                  role="group"
                  aria-label="Probe signal"
                  className="flex flex-wrap gap-2"
                >
                  <Button
                    type="button"
                    size="sm"
                    variant={whiteProbe ? 'outline' : 'secondary'}
                    aria-pressed={!whiteProbe}
                    onClick={() => {
                      setWhiteProbe(false)
                    }}
                  >
                    Colored probe
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={whiteProbe ? 'secondary' : 'outline'}
                    aria-pressed={whiteProbe}
                    onClick={() => {
                      setWhiteProbe(true)
                    }}
                  >
                    White probe
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
          <PredictionResult
            stage={stage}
            options={options}
            choice={choice}
            measured={measured}
            answer={gate.answer}
          />
          {comparing && next !== null ? (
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
            label="Error power $\xi(\mathbf{h})$"
            value={formatNumber(xi, 3)}
            tone="cursor"
          />
          <ReadoutRow
            label="Arrow length $\|E\{\mathbf{x}e\}\|$"
            value={formatNumber(Math.hypot(g0, g1), 3)}
            tone="bad"
          />
          {comparing ? (
            <ReadoutRow
              label="Floor $\xi_{\min}$"
              value={formatNumber(solution.xiMin, 3)}
              tone="good"
            />
          ) : (
            <ReadoutRow label="Steps taken" value={String(trail.length)} />
          )}
          {comparing && scene === 'noise' ? (
            <ReadoutRow
              label="Length of $\mathbf{h}_{opt}$ over $\mathbf{c}$, and turn"
              value={`${formatNumber(shrink, 3)}, ${formatNumber(turn, 1)}°`}
              tone="good"
            />
          ) : comparing ? (
            <ReadoutRow
              label="Angle of $e$ over the plane"
              value={`${formatNumber((Math.atan2(triangle.orthogonal, triangle.inPlane) * 180) / Math.PI, 1)}°`}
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
      {/* In a short window the plots keep the size the plane and the compact side view are drawn for. */}
      <div className="grid gap-2 [--plot-max-h:max(55svh,17rem)] sm:grid-cols-2 sm:gap-3 md:grid-cols-[360fr_330fr]">
        <BowlPlot
          h={h}
          trail={trail}
          residual={[g0, g1]}
          bottom={bottom}
          rx={{ a: 1 + noise, b: correlation }}
          comparing={comparing}
          showSystem={scene === 'noise'}
          valueText={`h0 ${formatNumber(h.h0, 2)}, h1 ${formatNumber(h.h1, 2)}, error power ${formatNumber(xi, 2)}`}
          onMove={moveTo}
          onNudge={(dx, dy) => {
            moveTo(clampTaps({ h0: h.h0 + dx * NUDGE, h1: h.h1 + dy * NUDGE }))
          }}
        />
        <SidePlot
          layout={compact ? SIDE_FLAT : SIDE_WIDE}
          triangle={triangle}
          before={before}
          xi={xi}
          xiMin={solution.xiMin}
          silent={problem.pd}
          comparing={comparing}
        />
      </div>
    </FigureShell>
  )
}

export { ErrorBowlFigure }
