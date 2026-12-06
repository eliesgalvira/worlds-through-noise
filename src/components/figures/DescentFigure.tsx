import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  BOWL_NARROW,
  BOWL_WIDE,
  HOPS_MAX,
  LOG_RANGE,
  REACH,
  SIDE_NARROW,
  SIDE_WIDE,
  START_STEP,
  bowlPoint,
  bowlScale,
  filterAt,
  hopX,
  inWindow,
  logY,
} from '@/components/figures/descent-layout.ts'
import type {
  BowlLayout,
  SideLayout,
} from '@/components/figures/descent-layout.ts'
import {
  CONTEXT_OPACITY,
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
  FIRM_COST,
} from '@/components/figures/label-layout.ts'
import type { Box, Spot } from '@/components/figures/label-layout.ts'
import {
  PredictionQuestion,
  SceneOutcome,
} from '@/components/figures/scene.tsx'
import {
  AxisTicks,
  AxisTicksY,
  FigureShell,
  Plot,
  PlotArrow,
  ReadoutRow,
} from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import { Button } from '@/components/ui/button.tsx'
import { steepestDescent } from '@/domain/math/adaptive.ts'
import type { DescentRun } from '@/domain/math/adaptive.ts'
import { quadraticContour } from '@/domain/math/kernel.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'hop' | 'limit' | 'round'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'hop', label: 'One hop' },
  { id: 'limit', label: 'Too long a hop' },
  { id: 'round', label: 'Round the bowl' },
]

/**
 * The stretched bowl of the slides (Example 3): a two-tap predictor of a
 * narrowband signal, with eigenvalues 6.825 and 0.525.
 */
const BOWL = { r0: 3.675, r1: 3.15, hOpt: [0.75, 0.125] } as const
const BOTTOM: Vector2 = [BOWL.hOpt[0], BOWL.hOpt[1]]
/** Where the ball starts: off the bottom along both axes of the bowl. */
const START: Vector2 = [BOTTOM[0] - 1.1, BOTTOM[1] + 0.525]
/** The step is set as a share of the limit of the plain bowl, 2/λ_max. */
const SHARE = { min: 5, max: 115, step: 1 }
const ALPHA_RANGE = { min: 0, max: 2, step: 0.05 }
/** Shallow half axis of each ring, in coefficient units. */
const RINGS = [0.2, 0.45, 0.75, 1.1, 1.5]

const TITLE = 'Which part of the error does one hop remove?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  hop: {
    predict:
      'The rings are level curves of the error bowl of Topic 4, seen from above, and the green dot is its bottom. Steepest descent reads the slope where the ball stands and hops against it, by the slope times a step size $\\mu$. The red arrow is the hop it is about to take. Take hops one at a time.',
    compare:
      'The dashed lines are the two axes of the bowl. Measured along them, the error is two legs: an amber one across the valley and a blue one along it. One hop multiplies each leg by its own factor, and on the right each part falls on a straight line of its own.',
  },
  limit: {
    predict:
      'The same bowl and the same start. Only the step size changes: make the hops longer, a little at a time, and take them again from the start.',
    compare:
      'The amber leg is the one that misbehaves first. Its factor per hop is one minus $\\mu$ times the steep curvature. Past zero it changes sign, and the ball crosses the valley at every hop. At minus one the amber line on the right lies flat, and beyond it climbs.',
  },
  round: {
    predict:
      'One thing changes: a constant $\\alpha$ is added to the curvature that the descent feels along every axis. The rings are still the true bowl. Raise $\\alpha$ and hop down again.',
    compare:
      'The faint rings are the rounder bowl the descent now follows, and the ring with a dot is its bottom, where the ball comes to rest. The two legs are measured from there, and on the right both fall away. The error does not follow them to the floor: it settles on the dashed line, what that resting place costs on the true bowl.',
  },
}

const LIMIT_PREDICTION: PredictionRecord = {
  question:
    'Lengthen the hop little by little. From which step size does the steep part of the error stop shrinking?',
  options: [
    {
      label: 'From $1/\\lambda_{\\max}$, the floor of the valley',
      correct: false,
    },
    {
      label: 'From $2/\\lambda_{\\max}$, where each hop mirrors the last',
      correct: true,
    },
    { label: 'Never: a longer hop only overshoots more', correct: false },
  ],
  answer:
    'Past $1/\\lambda_{\\max}$ the steep factor $1 - \\mu\\lambda_{\\max}$ is negative: the ball lands on the other side of the valley, and it still ends closer as long as the factor is smaller than one in size. At $\\mu = 2/\\lambda_{\\max}$ the factor is $-1$ and every hop lands as far on the other side as it started. Beyond that each hop lands further out. The steepest axis sets the limit because it is the first to reach $-1$.',
}

const ROUND_PREDICTION: PredictionRecord = {
  question:
    'With $\\alpha$ added to every curvature the descent feels a rounder bowl and gets down sooner. Where does it come to rest?',
  options: [
    { label: 'On the same bottom, sooner', correct: false },
    { label: 'Beside the bottom, at a small price', correct: true },
    { label: 'It no longer comes to rest', correct: false },
  ],
  answer:
    'The descent now follows $\\mathbf{R}_x + \\alpha\\mathbf{I}$, whose axes have curvatures $\\lambda_i + \\alpha$. The shallow one gains far more in proportion than the steep one, so the spread falls and the crawl shortens. But that rounder bowl has its bottom elsewhere, at $\\mathbf{h}_r = (\\mathbf{R}_x + \\alpha\\mathbf{I})^{-1}\\mathbf{R}_x\\mathbf{h}_{opt}$, pulled toward the origin. The ball rests there, and on the true bowl that point stands $\\Delta\\xi(\\mathbf{h}_r)$ above the floor for good.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  hop: { scene: 'limit', label: 'Next: lengthen the hop' },
  limit: { scene: 'round', label: 'Next: round the bowl' },
  round: null,
}

const three = (value: number) => formatNumber(value, 3)
const two = (value: number) => formatNumber(value, 2)
/** An error as it is printed: plain when it has a size, a power of ten when tiny. */
const errorText = (value: number) =>
  value >= 0.001 || value === 0
    ? three(value)
    : value.toExponential(1).replace('e-', ' × 10^−')

type BowlPlotProps = {
  readonly layout: BowlLayout
  readonly scene: Scene
  readonly run: DescentRun
  readonly start: Vector2
  /** Hops shown: the ball stands on point `hops` of the path. */
  readonly hops: number
  readonly alpha: number
  readonly comparing: boolean
  readonly onStart: (start: Vector2) => void
}

/** The bowl from above: its rings, the path of the ball and its next hop. */
function BowlPlot({
  layout,
  scene,
  run,
  start,
  hops,
  alpha,
  comparing,
  onStart,
}: BowlPlotProps) {
  const [unit, setUnit] = useState(1)
  const clipId = useId()
  const text = widestLabelMetrics(11, unit)
  const { left, right, top, bottom } = layout
  const scale = bowlScale(layout)
  const at = (h: Vector2) => bowlPoint(layout, BOTTOM, h)
  const path = run.trajectory.slice(0, hops + 1)
  const ball = path[path.length - 1] ?? start
  const next = run.trajectory[path.length]
  const centre = at(BOTTOM)
  const ballAt = at(ball)
  const startAt = at(start)
  const [steepAxis, shallowAxis] = run.axes
  const gone = !inWindow(BOTTOM, ball)
  const rest = at(run.hReg)

  // The legs of the error along the two axes, from the point the descent
  // is heading for: the shallow leg first, then the steep one to the ball.
  const target = scene === 'round' ? run.hReg : BOTTOM
  const modes = run.modes[path.length - 1] ?? [0, 0]
  const corner: Vector2 = [
    target[0] + modes[1] * shallowAxis[0],
    target[1] + modes[1] * shallowAxis[1],
  ]
  const cornerAt = at(corner)
  const targetAt = at(target)
  const ring = (matrix: { r0: number; r1: number }, around0: Vector2) =>
    RINGS.map((shallow) => {
      const lambdaMin = matrix.r0 - Math.abs(matrix.r1)
      const contour = quadraticContour(
        matrix.r0,
        matrix.r1,
        matrix.r0,
        lambdaMin * shallow * shallow,
      )
      const middle = at(around0)
      return {
        shallow,
        cx: middle.x,
        cy: middle.y,
        rx: contour.major * scale,
        ry: contour.minor * scale,
        turn: (-contour.angle * 180) / Math.PI,
      }
    })

  const frame: Box = {
    left: left + 2,
    top: top + 2,
    right: right - 2,
    bottom: bottom - 2,
  }
  const axisLine = (axis: Vector2) => {
    const a = at([BOTTOM[0] - 2 * axis[0], BOTTOM[1] - 2 * axis[1]])
    const b = at([BOTTOM[0] + 2 * axis[0], BOTTOM[1] + 2 * axis[1]])
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  }
  type Point = { readonly x: number; readonly y: number }
  const chain = (from: Point, to: Point, r: number) =>
    segmentBoxes(from.x, from.y, to.x, to.y, r)
  const between = (from: Point, to: Point, share: number): Point => ({
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
  })
  // What a name must keep off: the marks and the next hop, and once they
  // are drawn the two legs. The path so far and the two axes of the bowl
  // only cost.
  const taken: Array<Box> = [
    firm(dotBox(ballAt.x, ballAt.y, 9 * unit)),
    firm(dotBox(centre.x, centre.y, 6 * unit)),
    firm(dotBox(startAt.x, startAt.y, 6 * unit)),
    ...(scene === 'round' && alpha > 0
      ? [firm(dotBox(rest.x, rest.y, 7 * unit))]
      : []),
    ...(next === undefined ? [] : chain(ballAt, at(next), 3 * unit).map(firm)),
    ...path
      .slice(1)
      .flatMap((h, i) => chain(at(path[i] ?? h), at(h), 4 * unit)),
    ...(comparing
      ? [
          ...chain(targetAt, cornerAt, 3 * unit).map(firm),
          ...chain(cornerAt, ballAt, 3 * unit).map(firm),
          ...[steepAxis, shallowAxis].flatMap((axis) => {
            const line = axisLine(axis)
            return segmentBoxes(line.x1, line.y1, line.x2, line.y2, 2 * unit)
          }),
        ]
      : []),
  ]
  type Placed = { readonly name: string; readonly spot: Spot }
  /**
   * The places a name may take beside its points, tried for each of
   * `names`, long to short: near one of the points, or a little further out.
   */
  const attempts = (
    anchors: ReadonlyArray<Point>,
    names: ReadonlyArray<string>,
    gap: number,
  ) => {
    const first = anchors[0] ?? centre
    const fallback: Spot = { x: first.x, y: first.y - gap, anchor: 'middle' }
    // Beside a point at the edge of the plot a place is held inside it.
    const held = (spot: Spot): Spot => ({
      ...spot,
      y: clamp(
        spot.y,
        frame.top + 0.8 * text.height,
        frame.bottom - 0.2 * text.height,
      ),
    })
    return names.map((name) => {
      const spot = pickSpot(
        [0, 12, 26].flatMap((more) =>
          anchors.flatMap((anchor) =>
            around(anchor.x, anchor.y, gap + more * unit, text).map(held),
          ),
        ),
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
  }
  const settle = (chosen: Placed): Placed => {
    taken.push(
      firm(padded(textBox(chosen.spot, chosen.name.length, text), 2 * unit)),
    )
    return { name: chosen.name, spot: chosen.spot }
  }
  /** The first name with a clear place, or the place that covers least. */
  const place = (
    anchors: ReadonlyArray<Point>,
    names: ReadonlyArray<string>,
    gap: number,
  ): Placed => {
    const tries = attempts(anchors, names, gap)
    const first = anchors[0] ?? centre
    return settle(
      tries.find((one) => one.cost === 0) ??
        [...tries].sort((a, b) => a.cost - b.cost)[0] ?? {
          name: names[0] ?? '',
          spot: { x: first.x, y: first.y - gap, anchor: 'middle' },
        },
    )
  }
  /** The first name with a clear place, or no name at all. */
  const placeIfClear = (
    anchors: ReadonlyArray<Point>,
    names: ReadonlyArray<string>,
    gap: number,
  ): Placed | null => {
    const clear = attempts(anchors, names, gap).find((one) => one.cost === 0)
    return clear === undefined ? null : settle(clear)
  }
  const bottomSpot = place([centre], ['bottom'], 10 * unit).spot
  // The resting place is named where its name stands clear of the legs and
  // of the axes. Where it cannot, the ring with a dot is still its mark.
  const restSpot =
    scene === 'round' && alpha > 0
      ? (placeIfClear([rest], ['rests here'], 11 * unit)?.spot ?? null)
      : null
  // A leg is named beside its middle, or beside another of its points, and
  // by its length alone where the legs leave no room for the word.
  const steepLabel = comparing
    ? place(
        [0.5, 0, 0.25, 0.75].map((share) => between(cornerAt, ballAt, share)),
        [`across ${two(Math.abs(modes[0]))}`, two(Math.abs(modes[0]))],
        11 * unit,
      )
    : null
  const shallowLabel = comparing
    ? place(
        [0.5, 0.3, 0.7].map((share) => between(cornerAt, targetAt, share)),
        [`along ${two(Math.abs(modes[1]))}`, two(Math.abs(modes[1]))],
        11 * unit,
      )
    : null
  // The name of the ball comes last. Once the legs are drawn it steps aside
  // when they leave it no clear place: the rose dot is still the ball.
  const ballName = hops === 0 ? 'the ball' : `after ${String(hops)}`
  const ballLabel = gone
    ? null
    : comparing
      ? placeIfClear([ballAt], [ballName], 13 * unit)
      : place([ballAt], [ballName], 13 * unit)

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The error bowl seen from above. The ball started at ${minusSign(two(start[0]))}, ${minusSign(two(start[1]))} and has taken ${String(hops)} ${hops === 1 ? 'hop' : 'hops'}.`}
      dragArea={{ x: left, y: top, width: right - left, height: bottom - top }}
      onDragPoint={(px, py) => {
        onStart(filterAt(layout, BOTTOM, px, py))
      }}
      handle={{
        x: startAt.x,
        y: startAt.y,
        label: 'Where the ball starts. Arrow keys move it.',
        valueText: `start at ${minusSign(two(start[0]))}, ${minusSign(two(start[1]))}`,
        value: start[0],
        min: BOTTOM[0] - REACH,
        max: BOTTOM[0] + REACH,
        onNudge: (dx, dy) => {
          onStart([
            clamp(
              start[0] + dx * START_STEP,
              BOTTOM[0] - REACH + START_STEP,
              BOTTOM[0] + REACH - START_STEP,
            ),
            clamp(
              start[1] + dy * START_STEP,
              BOTTOM[1] - REACH + START_STEP,
              BOTTOM[1] + REACH - START_STEP,
            ),
          ])
        },
      }}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={left} y={top} width={right - left} height={bottom - top} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {ring(BOWL, BOTTOM).map((contour) => (
          <ellipse
            key={contour.shallow}
            cx={contour.cx}
            cy={contour.cy}
            rx={contour.rx}
            ry={contour.ry}
            transform={`rotate(${contour.turn.toFixed(2)} ${contour.cx.toFixed(1)} ${contour.cy.toFixed(1)})`}
            fill="none"
            className="stroke-border"
            strokeWidth={1.2}
          />
        ))}
        {comparing ? (
          <g data-layer="comparison">
            {scene === 'round' && alpha > 0
              ? ring({ r0: BOWL.r0 + alpha, r1: BOWL.r1 }, run.hReg).map(
                  (contour) => (
                    <ellipse
                      key={contour.shallow}
                      cx={contour.cx}
                      cy={contour.cy}
                      rx={contour.rx}
                      ry={contour.ry}
                      transform={`rotate(${contour.turn.toFixed(2)} ${contour.cx.toFixed(1)} ${contour.cy.toFixed(1)})`}
                      fill="none"
                      className="stroke-estimate"
                      strokeWidth={1}
                      opacity={CONTEXT_OPACITY + 0.08}
                    />
                  ),
                )
              : null}
            <line
              {...axisLine(steepAxis)}
              className="stroke-h1"
              strokeWidth={1}
              strokeDasharray="4 4"
              opacity={0.7}
            />
            <line
              {...axisLine(shallowAxis)}
              className="stroke-estimate"
              strokeWidth={1}
              strokeDasharray="4 4"
              opacity={0.7}
            />
            <line
              x1={targetAt.x}
              y1={targetAt.y}
              x2={cornerAt.x}
              y2={cornerAt.y}
              className="stroke-estimate"
              strokeWidth={3}
            />
            <line
              x1={cornerAt.x}
              y1={cornerAt.y}
              x2={ballAt.x}
              y2={ballAt.y}
              className="stroke-h1"
              strokeWidth={3}
            />
          </g>
        ) : null}
        <path
          d={linePath(
            path.map((h): readonly [number, number] => {
              const point = at(h)
              return [point.x, point.y]
            }),
          )}
          fill="none"
          className="stroke-truth"
          strokeWidth={1.2}
          opacity={0.65}
        />
        {next !== undefined ? (
          <PlotArrow
            x1={ballAt.x}
            y1={ballAt.y}
            x2={at(next).x}
            y2={at(next).y}
            stroke="stroke-false-alarm"
            fill="fill-false-alarm"
            width={2.2}
            head={7 * unit}
          />
        ) : null}
      </g>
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
      <AxisTicks
        y={bottom}
        ticks={[0, 0.5, 1, 1.5].map((value) => ({
          x: at([value, 0]).x,
          label: String(value),
        }))}
      />
      <AxisTicksY
        x={left}
        ticks={[-1, -0.5, 0, 0.5, 1].map((value) => ({
          y: at([0, value]).y,
          label: minusSign(String(value)),
        }))}
      />
      <text
        x={right}
        y={bottom + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        tap h₀ across, tap h₁ up
      </text>
      <circle
        cx={centre.x}
        cy={centre.y}
        r={4}
        className="fill-detection [r:calc(4px*var(--plot-px,1))]"
      />
      <text
        x={bottomSpot.x}
        y={bottomSpot.y}
        textAnchor={bottomSpot.anchor}
        className="plot-halo fill-detection font-mono plot-text-sm"
      >
        bottom
      </text>
      {comparing ? (
        <g data-layer="comparison">
          {restSpot !== null ? (
            <>
              <circle
                cx={rest.x}
                cy={rest.y}
                r={5}
                className="fill-card stroke-estimate [r:calc(5px*var(--plot-px,1))]"
                strokeWidth={1.6}
              />
              <circle
                cx={rest.x}
                cy={rest.y}
                r={1.6}
                className="fill-estimate [r:calc(1.6px*var(--plot-px,1))]"
              />
              <text
                x={restSpot.x}
                y={restSpot.y}
                textAnchor={restSpot.anchor}
                className="plot-halo fill-estimate font-mono plot-text-sm"
              >
                rests here
              </text>
            </>
          ) : null}
          {gone || steepLabel === null || shallowLabel === null ? null : (
            <>
              <text
                x={steepLabel.spot.x}
                y={steepLabel.spot.y}
                textAnchor={steepLabel.spot.anchor}
                className="plot-halo fill-h1-ink font-mono plot-text-sm"
              >
                {steepLabel.name}
              </text>
              <text
                x={shallowLabel.spot.x}
                y={shallowLabel.spot.y}
                textAnchor={shallowLabel.spot.anchor}
                className="plot-halo fill-estimate font-mono plot-text-sm"
              >
                {shallowLabel.name}
              </text>
            </>
          )}
        </g>
      ) : null}
      <circle
        data-mark="start"
        cx={startAt.x}
        cy={startAt.y}
        r={4.5}
        className="fill-card stroke-cursor [r:calc(4.5px*var(--plot-px,1))]"
        strokeWidth={2}
      />
      {gone ? (
        <text
          x={(left + right) / 2}
          y={top + 16 * unit}
          textAnchor="middle"
          className="plot-halo fill-cursor font-mono plot-text-sm"
        >
          {`after ${String(hops)} the ball is off the plot`}
        </text>
      ) : (
        <>
          <circle
            data-mark="ball"
            cx={ballAt.x}
            cy={ballAt.y}
            r={6}
            className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
            strokeWidth={1.5}
          />
          {ballLabel === null ? null : (
            <text
              x={ballLabel.spot.x}
              y={ballLabel.spot.y}
              textAnchor={ballLabel.spot.anchor}
              className="plot-halo fill-cursor font-mono plot-text-sm"
            >
              {ballLabel.name}
            </text>
          )}
        </>
      )}
    </Plot>
  )
}

type SidePlotProps = {
  readonly layout: SideLayout
  readonly scene: Scene
  readonly run: DescentRun
  readonly hops: number
  readonly comparing: boolean
}

/** The error above the floor after each hop, on a logarithmic scale. */
function SidePlot({ layout, scene, run, hops, comparing }: SidePlotProps) {
  const [unit, setUnit] = useState(1)
  const { left, right, top, bottom } = layout
  const x = (hop: number) => hopX(layout, hop)
  const y = (error: number) => logY(layout, error)
  // The share of each axis in the distance still to go, hop by hop.
  const share = (which: 0 | 1, hop: number) =>
    (which === 0 ? run.lambdaMax : run.lambdaMin) *
    (run.modes[hop]?.[which] ?? 0) ** 2
  const part = (which: 0 | 1) =>
    run.modes.map((_, hop): readonly [number, number] => [
      x(hop),
      y(share(which, hop)),
    ])
  const shown = run.excess.slice(0, hops + 1)
  const steepAt = Math.min(4, run.modes.length - 1)
  const shallowAt = Math.min(18, run.modes.length - 1)
  const floor = 10 ** LOG_RANGE.min
  const ceiling = 10 ** LOG_RANGE.max
  // A line held at an edge of the plot is named with the edge it passed.
  const named = (name: string, value: number) =>
    value < floor
      ? `${name}: under ${String(floor)}`
      : value > ceiling
        ? `${name}: over ${String(ceiling)}`
        : name
  const text = widestLabelMetrics(11, unit)
  const small = widestLabelMetrics(10, unit)
  const within: Box = {
    left: left + 2,
    top,
    right: right - 2,
    bottom: bottom - 2,
  }
  const chainOf = (points: ReadonlyArray<readonly [number, number]>) =>
    points.slice(1).flatMap((point, index) => {
      const before = points[index] ?? point
      return segmentBoxes(before[0], before[1], point[0], point[1], 3 * unit)
    })
  const resting = scene === 'round' && run.excessAtHReg > floor
  // What a name must keep off: the two lines and the dots of the hops
  // taken. No name lies on a line, its own included.
  const lines = [...chainOf(part(0)), ...chainOf(part(1))].map(firm)
  const dots = shown.map((error, hop) =>
    firm(dotBox(x(hop), y(error), 5 * unit)),
  )
  // The level of the resting place is named at an end of its line, over it
  // or under it: by its whole name, by one word, or not at all when the two
  // lines leave no clear place for either. The prompt says what it is.
  const priceY = y(run.excessAtHReg)
  const priceSpots: ReadonlyArray<Spot> = [
    { x: right - 2, y: priceY - 5 * unit, anchor: 'end' },
    { x: left + 6 * unit, y: priceY - 5 * unit, anchor: 'start' },
    { x: right - 2, y: priceY + 12 * unit, anchor: 'end' },
    { x: left + 6 * unit, y: priceY + 12 * unit, anchor: 'start' },
  ]
  const price =
    ['price of resting there', 'price']
      .flatMap((name) => priceSpots.map((spot) => ({ name, spot })))
      .find(
        ({ name, spot }) =>
          spotCost(spot, name.length, [...lines, ...dots], within, small) === 0,
      ) ?? null
  const taken: Array<Box> = [
    ...lines,
    ...dots,
    ...(resting
      ? [
          ...segmentBoxes(left, priceY, right, priceY, 2 * unit),
          ...(price === null
            ? []
            : [
                firm(
                  padded(
                    textBox(price.spot, price.name.length, small),
                    2 * unit,
                  ),
                ),
              ]),
        ]
      : []),
  ]
  /**
   * A line is named beside the hop its name speaks of. When the lines leave
   * no clear place there, the word alone stands beside another hop, and
   * when every place would cover a line or a name the line goes unnamed.
   */
  const nameLine = (
    which: 0 | 1,
    hop: number,
    word: string,
  ): { readonly name: string; readonly spot: Spot } | null => {
    const points = part(which)
    const whole = named(word, share(which, hop))
    const spotsAt = (hops: ReadonlyArray<number>) =>
      hops.flatMap((one) => {
        const point = points[clamp(one, 0, points.length - 1)]
        return point === undefined
          ? []
          : around(point[0], point[1], 10 * unit, text)
      })
    const fallback: Spot = {
      x: left + 8 * unit,
      y: top + 14 * unit,
      anchor: 'start',
    }
    const tries = [
      { name: whole, spots: spotsAt([hop]) },
      {
        name: word,
        spots: spotsAt([hop, hop - 2, hop + 3, hop - 4, hop + 6, 1]),
      },
    ].map(({ name, spots }) => {
      const spot = pickSpot(spots, name.length, taken, within, text, fallback)
      return {
        name,
        spot,
        cost: spotCost(spot, name.length, taken, within, text),
      }
    })
    const chosen =
      tries.find((one) => one.cost === 0) ??
      [...tries].sort((a, b) => a.cost - b.cost)[0]
    if (chosen === undefined || chosen.cost >= FIRM_COST) {
      return null
    }
    taken.push(
      firm(padded(textBox(chosen.spot, chosen.name.length, text), 2 * unit)),
    )
    return { name: chosen.name, spot: chosen.spot }
  }
  const steepLabel = nameLine(0, steepAt, 'across')
  const shallowLabel = nameLine(1, shallowAt, 'along')

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The error above the floor after each of ${String(hops)} hops, on a logarithmic scale.`}
      onUnit={setUnit}
    >
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        error above the floor, per hop
      </text>
      {comparing ? (
        <g data-layer="comparison">
          <path
            d={linePath(part(0))}
            fill="none"
            className="stroke-h1"
            strokeWidth={1.8}
          />
          <path
            d={linePath(part(1))}
            fill="none"
            className="stroke-estimate"
            strokeWidth={1.8}
          />
          {steepLabel === null ? null : (
            <text
              x={steepLabel.spot.x}
              y={steepLabel.spot.y}
              textAnchor={steepLabel.spot.anchor}
              className="plot-halo fill-h1-ink font-mono plot-text-sm"
            >
              {steepLabel.name}
            </text>
          )}
          {shallowLabel === null ? null : (
            <text
              x={shallowLabel.spot.x}
              y={shallowLabel.spot.y}
              textAnchor={shallowLabel.spot.anchor}
              className="plot-halo fill-estimate font-mono plot-text-sm"
            >
              {shallowLabel.name}
            </text>
          )}
          {resting ? (
            <>
              <line
                x1={left}
                y1={y(run.excessAtHReg)}
                x2={right}
                y2={y(run.excessAtHReg)}
                className="stroke-truth"
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
              {price === null ? null : (
                <text
                  x={price.spot.x}
                  y={price.spot.y}
                  textAnchor={price.spot.anchor}
                  className="plot-halo fill-truth font-mono plot-text-xs"
                >
                  {price.name}
                </text>
              )}
            </>
          ) : null}
        </g>
      ) : null}
      {shown.map((error, hop) => (
        <circle
          key={hop}
          cx={x(hop)}
          cy={y(error)}
          r={hop === shown.length - 1 ? 4.5 : 3}
          className={hop === shown.length - 1 ? 'fill-cursor' : 'fill-truth'}
        />
      ))}
      <line
        x1={left}
        y1={top - 6}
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
        ticks={[10, 1, 0.1, 0.01, 0.001, 0.0001].map((value) => ({
          y: y(value),
          label: String(value),
        }))}
      />
      <AxisTicks
        y={bottom}
        ticks={[0, 10, 20, 30].map((hop) => ({
          x: x(hop),
          label: String(hop),
        }))}
      />
      <text
        x={right}
        y={bottom + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        hops taken
      </text>
    </Plot>
  )
}

type DescentFigureProps = {
  /** The module's prediction, staged in the step of the single hop. */
  readonly prediction: PredictionRecord
}

function DescentFigure({ prediction }: DescentFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('hop')
  const [share, setShare] = useState(50)
  const [start, setStart] = useState<Vector2>(START)
  const [hops, setHops] = useState(0)
  const [alphaSet, setAlphaSet] = useState(1)
  const comparing = stage === 'compare'

  // Each step changes one condition: a hop, its length, the bowl it follows.
  const alpha = scene === 'round' ? alphaSet : 0
  const plainLimit = 2 / (BOWL.r0 + BOWL.r1)
  const mu = (share / 100) * plainLimit
  const run = useMemo(
    () =>
      steepestDescent({
        r0: BOWL.r0,
        r1: BOWL.r1,
        alpha,
        hOpt: BOTTOM,
        mu,
        start,
        steps: HOPS_MAX,
      }),
    [alpha, mu, start],
  )
  // A run that left for good is shorter than the hops asked for.
  const taken = Math.min(hops, run.trajectory.length - 1)
  const [steepFactor, shallowFactor] = run.factors
  const modesAt = (hop: number) => run.modes[hop] ?? [0, 0]
  const first = modesAt(0)
  const now = modesAt(taken)
  const excess = run.excess[taken] ?? 0
  const steep = run.lambdaMax + alpha
  const shallow = run.lambdaMin + alpha

  const moveStart = (next: Vector2) => {
    setStart(next)
    setHops(0)
  }
  const gate =
    scene === 'hop'
      ? prediction
      : scene === 'limit'
        ? LIMIT_PREDICTION
        : ROUND_PREDICTION
  const options = gate.options ?? []
  const hopCount = `${String(taken)} ${taken === 1 ? 'hop' : 'hops'}`
  const factors = `With $\\mu = ${three(mu)}$, one hop multiplies the part of the error across the valley by $${signedNumber(steepFactor, 3)}$ and the part along it by $${signedNumber(shallowFactor, 3)}$.`
  const measured =
    scene === 'hop'
      ? `${factors} ${taken === 0 ? 'Take a hop to see it.' : `After your ${hopCount} the part across went from $${two(Math.abs(first[0]))}$ to $${two(Math.abs(now[0]))}$ and the part along from $${two(Math.abs(first[1]))}$ to $${two(Math.abs(now[1]))}$.`} At $\\mu = 1/\\lambda_{\\max} = ${three(1 / run.lambdaMax)}$ the first factor is $0$ and the second $1 - ${three(run.lambdaMin)}/${three(run.lambdaMax)} = ${three(1 - run.lambdaMin / run.lambdaMax)}$.`
      : scene === 'limit'
        ? `The limit of this bowl is $2/\\lambda_{\\max} = ${three(plainLimit)}$. ${factors} ${Math.abs(steepFactor) >= 1 ? 'The first is no smaller than one in size, so the part across the valley is not shrinking.' : steepFactor < 0 ? 'The first is negative, so the ball changes side at every hop, and smaller than one in size, so it still closes in.' : 'Both are between zero and one: the ball stays on its side of the valley and closes in.'} After ${hopCount} the error above the floor is $${errorText(excess)}$${run.trajectory.length - 1 < hops ? ', and the ball has left for good' : ''}.`
        : `With $\\alpha = ${two(alpha)}$ the descent feels curvatures of $${three(steep)}$ and $${three(shallow)}$, a spread of $${two(run.spread)}$ where the true bowl has $${two(run.lambdaMax / run.lambdaMin)}$. It comes to rest at $(${minusSign(two(run.hReg[0]))},\\, ${minusSign(two(run.hReg[1]))})$, which stands $${errorText(run.excessAtHReg)}$ above the floor of the true bowl. After ${hopCount} the error above the floor is $${errorText(excess)}$.`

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
            value={share}
            min={SHARE.min}
            max={SHARE.max}
            step={SHARE.step}
            meaning="How far a hop goes for a given slope. The path is taken again from the start."
            onValueChange={setShare}
            format={(value) => `μ = ${((value / 100) * plainLimit).toFixed(3)}`}
          />
          {scene === 'round' ? (
            <SliderControl
              label="Added curvature"
              variable="α"
              value={alpha}
              min={ALPHA_RANGE.min}
              max={ALPHA_RANGE.max}
              step={ALPHA_RANGE.step}
              meaning="The descent follows the bowl of $\mathbf{R}_x + \alpha\mathbf{I}$."
              onValueChange={setAlphaSet}
              format={(value) => value.toFixed(2)}
            />
          ) : null}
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
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={hops >= HOPS_MAX}
              onClick={() => {
                setHops((current) => Math.min(HOPS_MAX, current + 1))
              }}
            >
              Take one hop
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={hops >= HOPS_MAX}
              onClick={() => {
                setHops((current) => Math.min(HOPS_MAX, current + 10))
              }}
            >
              Take ten
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={hops === 0}
              onClick={() => {
                setHops(0)
              }}
            >
              Back to the start
            </Button>
          </SceneOutcome>
        </>
      }
      readout={
        <>
          <ReadoutRow label="Hops taken" value={String(taken)} tone="cursor" />
          <ReadoutRow
            label="Error above the floor, $\Delta\xi$"
            value={errorText(excess)}
          />
          {comparing ? (
            <>
              <ReadoutRow
                label="Factor per hop across the valley"
                value={signedNumber(steepFactor, 3)}
                tone="h1"
              />
              <ReadoutRow
                label="Factor per hop along the valley"
                value={signedNumber(shallowFactor, 3)}
                tone="estimate"
              />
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
      <div className="grid gap-2 [--plot-max-h:max(55svh,16rem)] sm:grid-cols-2 sm:gap-3">
        <BowlPlot
          layout={compact ? BOWL_NARROW : BOWL_WIDE}
          scene={scene}
          run={run}
          start={start}
          hops={taken}
          alpha={alpha}
          comparing={comparing}
          onStart={moveStart}
        />
        <SidePlot
          layout={compact ? SIDE_NARROW : SIDE_WIDE}
          scene={scene}
          run={run}
          hops={taken}
          comparing={comparing}
        />
      </div>
    </FigureShell>
  )
}

export { DescentFigure }
