import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  clamp,
  formatNumber,
  linePath,
} from '@/components/figures/figure-utils.ts'
import { curveNames, uprightPath } from '@/components/figures/curve-names.ts'
import {
  around,
  awayFrom,
  clearSpot,
  dotBox,
  ellipseBoxes,
  firm,
  hits,
  rowOfNames,
  segmentBoxes,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box } from '@/components/figures/label-layout.ts'
import {
  CURVE_NARROW,
  CURVE_WIDE,
  LENGTH_MAX,
  REACH,
  TERRAIN_NARROW,
  TERRAIN_WIDE,
  VECTOR_RADIUS,
  VECTOR_RIM,
  clampLength,
  curveAxisTitleY,
  curveX,
  curveY,
  directionDegrees,
  gradientScale,
  terrainAxisTitleY,
  terrainPoint,
  terrainScale,
  terrainVector,
  unitAt,
} from '@/components/figures/power-terrain-layout.ts'
import type {
  CurveLayout,
  TerrainLayout,
} from '@/components/figures/power-terrain-layout.ts'
import {
  CompareButton,
  NextStepButton,
  PredictionQuestion,
  PredictionResult,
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
import {
  formOnCircle,
  formValue,
  gainAlongCircle,
  neighbourCorrelation,
  tiltedCovariance,
} from '@/domain/math/constrained.ts'
import {
  eigSym2,
  gaussianVector,
  makeRng,
  quadraticContour,
} from '@/domain/math/kernel.ts'
import { inverse2x2, matVec2 } from '@/domain/math/linear-algebra.ts'
import type { Matrix2, Vector2 } from '@/domain/math/linear-algebra.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'lengthen' | 'circle' | 'noise'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'lengthen', label: 'Lengthen' },
  { id: 'circle', label: 'On the circle' },
  { id: 'noise', label: 'Quietest noise' },
]

/** Tone frequency in cycles per sample, and the white noise under it. */
const TONE_FREQUENCY = 0.11
const NOISE_POWER = 0.36
/** Colored noise of the codeword step: its two standard deviations. */
const LOUD = 1.3
const QUIET = 0.5
const NOISE_DRAWS = 160
/** One arrow-key press on a free filter, and on a direction. */
const NUDGE = 0.05
/** How long the gain arrow is drawn per unit of gain, in units of h. */
const GAIN_SCALE = 0.22

const TITLE = 'Which filter of a fixed length is loudest?'

/** The comparison on the circle when no tone is left: a round terrain. */
const ROUND_COMPARED =
  'The blue arrow is the slope of the power, $\\nabla f = 2\\mathbf{R}_x\\mathbf{h}$, and the grey one the slope of the constraint, $\\nabla g = 2\\mathbf{h}$, both drawn at one scale. With no tone left the two are parallel wherever you stand, so the rose arrow never appears: every direction of the circle is as loud as any other, and there are no two special lines to draw.'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  lengthen: {
    predict:
      'Every point of this plane is a filter with two weights, $\\mathbf{h} = (h_0, h_1)$. It listens to two neighbouring samples of a tone in noise, and its output power is measured wherever you put it. Drag $\\mathbf{h}$ and make the output as loud as you can.',
    compare:
      'The rings join filters of equal output power. Along your direction the power grows as the square of the length, and the same holds along any other. Loudness can be bought with length alone, so the question only makes sense once the length is fixed.',
  },
  circle: {
    predict:
      'The length is now fixed at 1: your filter stays on the dashed circle. The blue ring joins the filters as loud as yours. The rose arrow is what one small step along the circle would gain. Go around and look for the directions where it disappears.',
    compare:
      'The blue arrow is the slope of the power, $\\nabla f = 2\\mathbf{R}_x\\mathbf{h}$, and the grey one the slope of the constraint, $\\nabla g = 2\\mathbf{h}$, both drawn at one scale. Where the rose arrow disappears the two are parallel, and the blue one is the grey one times the power itself. That happens on two lines at right angles, drawn in green.',
  },
  noise: {
    predict:
      'A new plane. The dots are draws of a colored noise, and the rings join the points at the same distance from the origin when distance is counted in units of that noise. The vector $\\mathbf{a}$ is the difference between two codewords and has length 1. Turn it until the codewords stand as far apart as the noise allows.',
    compare:
      'The same walk, on the terrain of $\\mathbf{C}^{-1}$. The green lines are the axes of the noise. The distance is largest along the quiet one and smallest along the loud one: inverting the matrix kept the axes and swapped their roles.',
  },
}

const LENGTHEN_PREDICTION: PredictionRecord = {
  question:
    'Double the length of the filter and keep its direction. What happens to the output power?',
  options: [
    { label: 'It doubles', correct: false },
    { label: 'It is multiplied by 4', correct: true },
    { label: 'It depends on the direction', correct: false },
  ],
  answer:
    'The output is $y = \\mathbf{h}^T\\mathbf{x}$, so doubling both weights doubles every output sample and multiplies its power by 4, in any direction. Power can be bought with length alone, without end. To ask which filter is best the length has to be fixed first, and that is the constraint $\\|\\mathbf{h}\\| = 1$.',
}

const NOISE_PREDICTION: PredictionRecord = {
  question:
    'The noise is loud along one axis and quiet across it. To set two codewords as far apart as the noise allows, where should their difference point?',
  options: [
    { label: 'Along the loud axis', correct: false },
    { label: 'Along the quiet axis', correct: true },
    { label: 'Halfway between the two', correct: false },
  ],
  answer:
    'Distance in noise is counted in units of the noise itself, $d_M^2 = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a}$. The walk on the circle now runs on $\\mathbf{C}^{-1}$, which has the eigenvectors of $\\mathbf{C}$ and the inverse eigenvalues, so loud and quiet trade places. The best direction is the eigenvector of $\\mathbf{C}$ with the smallest eigenvalue, and the distance there is $1/\\lambda_{\\min}(\\mathbf{C})$.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  lengthen: { scene: 'circle', label: 'Next: fix the length' },
  circle: { scene: 'noise', label: 'Next: a codeword in colored noise' },
  noise: null,
}

/** The colours of the names over the plane: two slopes, then two axes. */
const KEY_TONES = [
  'fill-h0',
  'fill-threshold',
  'fill-detection',
  'fill-detection',
]

/** A direction folded into [0, 180): a line through the origin. */
const lineDegrees = (v: Vector2) => {
  const degrees = (Math.atan2(v[1], v[0]) * 180) / Math.PI
  return ((Math.round(degrees) % 180) + 180) % 180
}

type TerrainPlotProps = {
  readonly layout: TerrainLayout
  readonly scene: Scene
  /** The matrix of the form drawn as rings: R_x, or the inverse of C. */
  readonly form: Matrix2
  readonly point: Vector2
  readonly comparing: boolean
  /** Draws of the colored noise, in the codeword step. */
  readonly cloud: ReadonlyArray<Vector2> | null
  readonly valueText: string
  readonly onMove: (v: Vector2) => void
  readonly onNudge: (dx: number, dy: number) => void
}

/** The plane of two-weight filters, with the rings of the quadratic form. */
function TerrainPlot({
  layout,
  scene,
  form,
  point,
  comparing,
  cloud,
  valueText,
  onMove,
  onNudge,
}: TerrainPlotProps) {
  const clipId = useId()
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const small = widestLabelMetrics(10, unit)
  const { left, top, size } = layout
  const right = left + size
  const bottom = top + size
  const scale = terrainScale(layout)
  const at = (v: Vector2) => terrainPoint(layout, v)
  const origin = at([0, 0])
  const p = at(point)
  const constrained = scene !== 'lengthen'
  const letter = scene === 'noise' ? 'a' : 'h'

  const eig = eigSym2(form[0][0], form[0][1], form[1][1])
  const round = eig.lambda1 - eig.lambda2 < 1e-6
  const value = formValue(form, point)
  const length = Math.hypot(point[0], point[1])
  const radial: Vector2 =
    length < 1e-9 ? [1, 0] : [point[0] / length, point[1] / length]
  const tangent: Vector2 = [-radial[1], radial[0]]
  const angle = Math.atan2(radial[1], radial[0])
  const gain = gainAlongCircle(form, angle)

  const ring = (level: number, className: string, width: number) => {
    const contour = quadraticContour(form[0][0], form[0][1], form[1][1], level)
    return (
      <ellipse
        key={`${className}${level.toFixed(4)}`}
        cx={origin.x}
        cy={origin.y}
        rx={contour.major * scale}
        ry={contour.minor * scale}
        transform={`rotate(${((-contour.angle * 180) / Math.PI).toFixed(2)} ${origin.x.toFixed(2)} ${origin.y.toFixed(2)})`}
        fill="none"
        className={className}
        strokeWidth={width}
      />
    )
  }

  // Arrows, in units of h, then on the plot.
  const gScale = gradientScale(eig.lambda1)
  const slope = matVec2(form, point)
  const slopeTip = at([
    point[0] + 2 * slope[0] * gScale,
    point[1] + 2 * slope[1] * gScale,
  ])
  const circleTip = at([
    point[0] + 2 * point[0] * gScale,
    point[1] + 2 * point[1] * gScale,
  ])
  const gainTip = at([
    point[0] + tangent[0] * gain * GAIN_SCALE,
    point[1] + tangent[1] * gain * GAIN_SCALE,
  ])
  const head = 8 * unit

  // The two axes of the form, drawn across the origin.
  const axes = [
    { key: 'top', u: eig.u1 },
    { key: 'bottom', u: eig.u2 },
  ].map(({ key, u }) => ({
    key,
    from: at([-u[0] * 1.72, -u[1] * 1.72]),
    to: at([u[0] * 1.72, u[1] * 1.72]),
  }))
  const showGradients = comparing && constrained
  // Rings of the first step: through the lengths ½, 1 and 1½ of your ray.
  const unitValue = formValue(form, radial)
  const lengths = [0.5, 1, 1.5]

  // A name is drawn in the plane only where it touches nothing: no ring, no
  // line, no arrow and no draw of the noise. Everything drawn there is in
  // its way, a curve as a chain of boxes.
  const frame: Box = {
    left: left + 2,
    top: top + 2,
    right: right - 2,
    bottom: bottom - 2,
  }
  const ringBoxes = (level: number) => {
    const contour = quadraticContour(form[0][0], form[0][1], form[1][1], level)
    return ellipseBoxes(
      origin.x,
      origin.y,
      contour.major * scale,
      contour.minor * scale,
      -contour.angle,
      3 * unit,
    )
  }
  const taken: Array<Box> = [
    dotBox(p.x, p.y, 9 * unit),
    // The two zero lines: a name laid on one reads as struck through.
    { left: origin.x - 2 * unit, top, right: origin.x + 2 * unit, bottom },
    { left, top: origin.y - 2 * unit, right, bottom: origin.y + 2 * unit },
    ...segmentBoxes(origin.x, origin.y, p.x, p.y, 4 * unit),
    ...(constrained && Math.abs(gain) > 0.02
      ? segmentBoxes(p.x, p.y, gainTip.x, gainTip.y, 5 * unit)
      : []),
    ...(showGradients
      ? [
          ...segmentBoxes(p.x, p.y, slopeTip.x, slopeTip.y, 5 * unit),
          ...segmentBoxes(p.x, p.y, circleTip.x, circleTip.y, 5 * unit),
        ]
      : []),
    ...(scene === 'noise' ? [1, 4].flatMap(ringBoxes) : []),
    ...(scene === 'lengthen' && comparing
      ? lengths.flatMap((l) => {
          const q = at([radial[0] * l, radial[1] * l])
          return [...ringBoxes(unitValue * l * l), dotBox(q.x, q.y, 5 * unit)]
        })
      : []),
    ...(constrained
      ? [
          ...ringBoxes(value),
          ...ellipseBoxes(origin.x, origin.y, scale, scale, 0, 3 * unit),
        ]
      : []),
    ...(showGradients && !round
      ? [
          ...ringBoxes(eig.lambda1),
          ...ringBoxes(eig.lambda2),
          ...axes.flatMap((axis) =>
            segmentBoxes(
              axis.from.x,
              axis.from.y,
              axis.to.x,
              axis.to.y,
              3 * unit,
            ),
          ),
        ]
      : []),
    ...(cloud ?? []).map((draw) => {
      const q = at(draw)
      return dotBox(q.x, q.y, 3 * unit)
    }),
  ]
    .filter((box) => hits(box, frame))
    .map(firm)
  const gap = 11 * unit
  // Beside the mark first, then farther out while the near places are taken.
  const near = (x: number, y: number, from: { x: number; y: number }) =>
    [1, 2.2, 3.4, 4.8, 6.4].flatMap((reach) =>
      awayFrom(around(x, y, reach * gap, text), from.x, from.y),
    )
  // What the learner moves is named beside its mark, by its letter alone
  // where the whole name has no clear place, and not at all where the
  // letter has none: its mark still says what it is.
  const vectorLabel =
    (scene === 'noise' ? ['difference a', 'a'] : ['your filter h', 'h'])
      .map((name) => ({
        name,
        spot: clearSpot(
          near(p.x, p.y, constrained ? gainTip : origin),
          name.length,
          taken,
          frame,
          text,
        ),
      }))
      .find((label) => label.spot !== null) ?? null

  // What a comparison draws around it is named on the row over the plane,
  // where no ring runs: the two slopes in the colours of their arrows, and
  // the two green lines by the direction each one points along.
  const first = String(lineDegrees(eig.u1))
  const second = String(lineDegrees(eig.u2))
  const slopes =
    scene === 'noise' ? ['∇f = 2C⁻¹a', '∇g = 2a'] : ['∇f = 2Rh', '∇g = 2h']
  const lines = round
    ? [[]]
    : scene === 'noise'
      ? [
          [`quiet axis at ${first}°`, `loud axis at ${second}°`],
          [`quiet axis ${first}°`, `loud axis ${second}°`],
          [`quiet ${first}°`, `loud ${second}°`],
        ]
      : [
          [`loudest at ${first}°`, `quietest at ${second}°`],
          [`loudest ${first}°`, `quietest ${second}°`],
        ]
  const keys = showGradients
    ? rowOfNames(
        [
          ...lines.map((pair) => [...slopes, ...pair]),
          ['∇f', '∇g', ...(lines.at(-1) ?? [])],
        ],
        6,
        layout.width - 6,
        layout.keys,
        2 * small.charWidth,
        small,
      )
    : []

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`${
        scene === 'noise'
          ? 'Draws of a colored noise and the unit difference between two codewords, which turns around the origin.'
          : 'The plane of filters with two weights. Every point is a filter, and the rings join filters of equal output power.'
      }${
        showGradients
          ? ` The blue arrow is the slope of ${scene === 'noise' ? 'the distance' : 'the power'} and the grey arrow the slope of the constraint.${
              round
                ? ''
                : scene === 'noise'
                  ? ` The green lines are the quiet axis of the noise, at ${first} degrees, and its loud axis, at ${second} degrees.`
                  : ` The green lines are the loudest direction, at ${first} degrees, and the quietest, at ${second} degrees.`
            }`
          : ''
      }`}
      dragArea={{ x: left, y: top, width: size, height: size }}
      onDragPoint={(x, y) => {
        onMove(terrainVector(layout, { x, y }))
      }}
      handle={{
        x: p.x,
        y: p.y,
        label: constrained
          ? `The direction of ${letter} on the unit circle. Arrow keys turn it.`
          : 'Your filter h. Arrow keys move it.',
        valueText,
        value: constrained ? directionDegrees(point) : point[0],
        min: constrained ? 0 : -LENGTH_MAX,
        max: constrained ? 359 : LENGTH_MAX,
        onNudge,
      }}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={left} y={top} width={size} height={size} />
        </clipPath>
      </defs>
      <path
        d={`M ${String(origin.x)} ${String(top)} V ${String(bottom)} M ${String(left)} ${String(origin.y)} H ${String(right)}`}
        className="stroke-border"
        strokeWidth={1}
      />
      <g clipPath={`url(#${clipId})`}>
        {cloud !== null
          ? cloud.map((draw, index) => {
              const q = at(draw)
              return (
                <circle
                  key={index}
                  cx={q.x}
                  cy={q.y}
                  r={1.7}
                  className="fill-muted-foreground"
                  opacity={0.45}
                />
              )
            })
          : null}
        {scene === 'noise'
          ? [1, 4].map((level) => ring(level, 'stroke-h0/40', 1))
          : null}
        {scene === 'lengthen' && comparing ? (
          <g data-layer="comparison">
            {lengths.map((l) => ring(unitValue * l * l, 'stroke-h0/50', 1.1))}
          </g>
        ) : null}
        {constrained ? ring(value, 'stroke-h0', 2) : null}
        {showGradients && !round ? (
          <g data-layer="comparison">
            {ring(eig.lambda1, 'stroke-detection/50', 1.1)}
            {ring(eig.lambda2, 'stroke-detection/50', 1.1)}
            {axes.map((axis) => (
              <line
                key={axis.key}
                x1={axis.from.x}
                y1={axis.from.y}
                x2={axis.to.x}
                y2={axis.to.y}
                className="stroke-detection"
                strokeWidth={1.3}
                strokeDasharray="6 3"
              />
            ))}
          </g>
        ) : null}
        {constrained ? (
          <circle
            cx={origin.x}
            cy={origin.y}
            r={scale}
            fill="none"
            className="stroke-threshold"
            strokeWidth={1.4}
            strokeDasharray="4 4"
          />
        ) : null}
      </g>
      <path
        d={`M ${String(left)} ${String(top)} V ${String(bottom)} H ${String(right)}`}
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={bottom}
        labelY={layout.numbers}
        ticks={[-1, 0, 1].map((tick) => ({
          x: at([tick, 0]).x,
          label: String(tick).replace('-', '−'),
        }))}
      />
      <AxisTicksY
        x={left}
        ticks={[-1, 0, 1].map((tick) => ({
          y: at([0, tick]).y,
          label: String(tick).replace('-', '−'),
        }))}
      />
      <text
        x={right}
        y={terrainAxisTitleY(layout, unit)}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {scene === 'noise' ? 'a₀, first sample' : 'h₀, weight on x(n)'}
      </text>
      <text
        x={left}
        y={top - 9}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {scene === 'noise' ? 'a₁, second sample' : 'h₁, weight on x(n−1)'}
      </text>
      <line
        x1={origin.x}
        y1={origin.y}
        x2={p.x}
        y2={p.y}
        className="stroke-cursor"
        strokeWidth={1.8}
      />
      {scene === 'lengthen' && comparing ? (
        <g data-layer="comparison">
          {lengths.map((l) => {
            const q = at([radial[0] * l, radial[1] * l])
            return (
              <circle
                key={l}
                cx={q.x}
                cy={q.y}
                r={3}
                className="fill-card stroke-h0 [r:calc(3px*var(--plot-px,1))]"
                strokeWidth={1.4}
              />
            )
          })}
        </g>
      ) : null}
      {showGradients ? (
        <g data-layer="comparison">
          <PlotArrow
            x1={p.x}
            y1={p.y}
            x2={circleTip.x}
            y2={circleTip.y}
            stroke="stroke-threshold"
            fill="fill-threshold"
            width={3.2}
            head={head}
          />
          <PlotArrow
            x1={p.x}
            y1={p.y}
            x2={slopeTip.x}
            y2={slopeTip.y}
            stroke="stroke-h0"
            fill="fill-h0"
            width={2}
            head={head}
          />
        </g>
      ) : null}
      {constrained ? (
        <PlotArrow
          x1={p.x}
          y1={p.y}
          x2={gainTip.x}
          y2={gainTip.y}
          stroke="stroke-cursor"
          fill="fill-cursor"
          width={2}
          head={head}
        />
      ) : null}
      <circle
        data-mark="vector"
        cx={p.x}
        cy={p.y}
        r={VECTOR_RADIUS}
        className="fill-cursor stroke-card [r:calc(6.5px*var(--plot-px,1))]"
        strokeWidth={VECTOR_RIM}
      />
      {keys.length > 0 ? (
        <g data-layer="comparison">
          {keys.map((key, index) => (
            <text
              key={key.text}
              x={key.spot.x}
              y={key.spot.y}
              className={`${KEY_TONES[index] ?? 'fill-detection'} font-mono plot-text-xs`}
            >
              {key.text}
            </text>
          ))}
        </g>
      ) : null}
      {vectorLabel?.spot ? (
        <text
          x={vectorLabel.spot.x}
          y={vectorLabel.spot.y}
          textAnchor={vectorLabel.spot.anchor}
          className="fill-cursor font-mono plot-text-sm"
        >
          {vectorLabel.name}
        </text>
      ) : null}
    </Plot>
  )
}

type CurveMark = {
  readonly x: number
  readonly value: number
  readonly name: string
  /** What is left of the name where the whole of it has no clear place. */
  readonly short?: string
}

type CurvePlotProps = {
  readonly layout: CurveLayout
  readonly title: string
  readonly axis: string
  /** Largest value of each axis. */
  readonly fullX: number
  readonly fullY: number
  readonly ticksX: ReadonlyArray<{
    readonly at: number
    readonly label: string
  }>
  /** The law: the value at every x. Drawn once compared. */
  readonly curve: (x: number) => number
  readonly here: { readonly x: number; readonly value: number }
  /** What the student measured on the way. */
  readonly trail: ReadonlyArray<{ readonly x: number; readonly value: number }>
  readonly marks: ReadonlyArray<CurveMark>
  readonly comparing: boolean
}

/** The form against what the student moves: first its trail, then its law. */
function CurvePlot({
  layout,
  title,
  axis,
  fullX,
  fullY,
  ticksX,
  curve,
  here,
  trail,
  marks,
  comparing,
}: CurvePlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const x = (value: number) => curveX(layout, value, fullX)
  const y = (value: number) => curveY(layout, value, fullY)
  const step = fullY > 6 ? 4 : fullY > 3 ? 2 : fullY > 1.4 ? 1 : 0.5
  const ticksY: Array<number> = []
  for (let value = 0; value <= fullY; value += step) {
    ticksY.push(value)
  }
  const cursor = { x: x(here.x), y: y(here.value) }
  const offTop = here.value > fullY

  const frame: Box = {
    left: layout.left + 2,
    top: layout.top - 4,
    right: layout.right - 2,
    bottom: layout.bottom - 2,
  }
  const samples = Array.from({ length: 121 }, (_, i) => (i / 120) * fullX)
  const law = samples.map((value): readonly [number, number] => [
    x(value),
    y(curve(value)),
  ])
  // The names of the marks stay where they are while the learner moves. A
  // name with no clear place gives way to its number, then to nothing, and
  // the line of the reading leaves out the names it would cross.
  const names = curveNames({
    law: comparing ? law : [],
    marks: comparing
      ? marks.map((mark) => ({
          x: x(mark.x),
          y: y(mark.value),
          names: [mark.name, ...(mark.short === undefined ? [] : [mark.short])],
          drop: layout.bottom,
        }))
      : [],
    lines: [],
    cursor,
    base: layout.bottom,
    trail: comparing
      ? []
      : trail.map((dot) => ({ x: x(dot.x), y: y(dot.value) })),
    reading: offTop ? ['you, off the top', 'you'] : ['you'],
    frame,
    unit,
    text,
  })
  const reading = names.reading

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`${title}. You are at ${formatNumber(here.value, 2)}.`}
      onUnit={setUnit}
    >
      <text
        x={4}
        y={layout.top - 14}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {title}
      </text>
      {comparing ? (
        <g data-layer="comparison">
          <path
            d={linePath(samples.map((value) => [x(value), y(curve(value))]))}
            fill="none"
            className="stroke-h0"
            strokeWidth={2}
          />
          {marks.map((mark) => (
            <g key={mark.name}>
              <line
                x1={x(mark.x)}
                y1={y(mark.value)}
                x2={x(mark.x)}
                y2={layout.bottom}
                className="stroke-detection"
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
              <circle
                cx={x(mark.x)}
                cy={y(mark.value)}
                r={4}
                className="fill-detection [r:calc(4px*var(--plot-px,1))]"
              />
            </g>
          ))}
          {names.marks.map(({ index, name, spot }) => (
            <text
              key={index}
              x={spot.x}
              y={spot.y}
              textAnchor={spot.anchor}
              className="fill-detection font-mono plot-text-sm"
            >
              {name}
            </text>
          ))}
        </g>
      ) : (
        trail.map((dot) => (
          <circle
            key={dot.x}
            cx={x(dot.x)}
            cy={y(dot.value)}
            r={1.6}
            className="fill-h0 [r:calc(1.6px*var(--plot-px,1))]"
          />
        ))
      )}
      <line
        x1={layout.left}
        y1={layout.top}
        x2={layout.left}
        y2={layout.bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={layout.left}
        y1={layout.bottom}
        x2={layout.right}
        y2={layout.bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={layout.left}
        ticks={ticksY.map((value) => ({ y: y(value), label: String(value) }))}
      />
      <g className="fill-muted-foreground stroke-muted-foreground">
        {ticksX.map((tick) => (
          <g key={tick.label}>
            <line
              x1={x(tick.at)}
              y1={layout.bottom}
              x2={x(tick.at)}
              y2={layout.bottom + 4}
              strokeWidth={1}
            />
            <text
              x={x(tick.at)}
              y={layout.bottom + 12 + 9 * unit}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {tick.label}
            </text>
          </g>
        ))}
      </g>
      <text
        x={layout.right}
        y={curveAxisTitleY(layout, unit)}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {axis}
      </text>
      <path
        d={uprightPath(cursor.x, names.cursorLine)}
        fill="none"
        className="stroke-cursor"
        strokeWidth={1}
        opacity={0.5}
      />
      <circle
        data-mark="reading"
        cx={cursor.x}
        cy={cursor.y}
        r={6}
        className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
      {reading !== null ? (
        <text
          x={reading.spot.x}
          y={reading.spot.y}
          textAnchor={reading.spot.anchor}
          className="fill-cursor font-mono plot-text-sm"
        >
          {reading.name}
        </text>
      ) : null}
    </Plot>
  )
}

type PowerTerrainFigureProps = {
  /** The module's prediction, staged in the step on the circle. */
  readonly prediction: PredictionRecord
}

function PowerTerrainFigure({ prediction }: PowerTerrainFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('lengthen')
  const [free, setFree] = useState<Vector2>([0.9, 0.3])
  const [amplitude, setAmplitude] = useState(1.4)
  const [tilt, setTilt] = useState(20)
  const [trails, setTrails] = useState<
    Readonly<Record<string, ReadonlyArray<number>>>
  >({})
  const comparing = stage === 'compare'
  const constrained = scene !== 'lengthen'

  // Two neighbouring samples of a tone in white noise: R_x. For the
  // codeword, a covariance whose axes can be turned, and its inverse.
  const tonePower = (amplitude * amplitude) / 2
  const correlation = neighbourCorrelation(
    tonePower + NOISE_POWER,
    tonePower * Math.cos(2 * Math.PI * TONE_FREQUENCY),
  )
  const covariance = tiltedCovariance((tilt * Math.PI) / 180, LOUD, QUIET)
  const form = scene === 'noise' ? inverse2x2(covariance) : correlation
  const eig = eigSym2(form[0][0], form[0][1], form[1][1])
  const round = eig.lambda1 - eig.lambda2 < 1e-6

  const degrees = directionDegrees(free)
  const point: Vector2 = constrained ? unitAt(degrees) : free
  const length = Math.hypot(point[0], point[1])
  const value = formValue(form, point)
  const angle = (degrees * Math.PI) / 180
  const gain = gainAlongCircle(form, angle)
  const unitValue = formOnCircle(form, angle)

  const cloud = useMemo(() => {
    const raw = gaussianVector(makeRng(5), 2 * NOISE_DRAWS)
    const c = Math.cos((tilt * Math.PI) / 180)
    const s = Math.sin((tilt * Math.PI) / 180)
    return Array.from({ length: NOISE_DRAWS }, (_, i): Vector2 => {
      const along = LOUD * (raw[2 * i] ?? 0)
      const across = QUIET * (raw[2 * i + 1] ?? 0)
      return [along * c - across * s, along * s + across * c]
    })
  }, [tilt])

  // What the curve panel shows: the form against the length, or against
  // the direction once the length is fixed.
  const trailKey =
    scene === 'lengthen'
      ? `lengthen-${String(degrees)}`
      : scene === 'circle'
        ? `circle-${amplitude.toFixed(2)}`
        : `noise-${String(tilt)}`
  const hereX = constrained ? degrees % 180 : length
  const grid = constrained ? 2 : 0.05
  const remember = (x: number) => {
    const snapped = Math.round(x / grid) * grid
    setTrails((current) => {
      const list = current[trailKey] ?? []
      return list.some((other) => Math.abs(other - snapped) < grid / 2)
        ? current
        : { ...current, [trailKey]: [...list, snapped] }
    })
  }
  const moveTo = (v: Vector2) => {
    const next = constrained ? v : clampLength(v)
    if (Math.hypot(next[0], next[1]) < 1e-6) {
      return
    }
    remember(hereX)
    setFree(constrained ? unitAt(directionDegrees(next)) : next)
  }
  const turnTo = (next: number) => {
    remember(hereX)
    const r = constrained ? 1 : Math.max(length, 0.05)
    const turned = unitAt(((next % 360) + 360) % 360)
    setFree([turned[0] * r, turned[1] * r])
  }
  const curve = constrained
    ? (x: number) => formOnCircle(form, (x * Math.PI) / 180)
    : (x: number) => unitValue * x * x
  const fullY = constrained ? eig.lambda1 * 1.16 : eig.lambda1 * 4.2
  const trail = (trails[trailKey] ?? []).map((x) => ({ x, value: curve(x) }))

  const topDegrees = lineDegrees(eig.u1)
  const bottomDegrees = lineDegrees(eig.u2)
  const marks: ReadonlyArray<CurveMark> = constrained
    ? round
      ? []
      : [
          {
            x: topDegrees,
            value: eig.lambda1,
            name: `top ${formatNumber(eig.lambda1, 2)}`,
            short: formatNumber(eig.lambda1, 2),
          },
          {
            x: bottomDegrees,
            value: eig.lambda2,
            name: `bottom ${formatNumber(eig.lambda2, 2)}`,
            short: formatNumber(eig.lambda2, 2),
          },
        ]
    : [
        { x: 1, value: unitValue, name: formatNumber(unitValue, 2) },
        { x: 2, value: unitValue * 4, name: formatNumber(unitValue * 4, 2) },
      ]

  const gate =
    scene === 'lengthen'
      ? LENGTHEN_PREDICTION
      : scene === 'circle'
        ? prediction
        : NOISE_PREDICTION
  const options = gate.options ?? []
  const measured =
    scene === 'lengthen'
      ? `At length $${formatNumber(length, 2)}$ your filter gives a power of $${formatNumber(value, 2)}$. At length 1 in the same direction it gives $${formatNumber(unitValue, 2)}$, and at length 2, $${formatNumber(4 * unitValue, 2)}$, four times as much.`
      : round
        ? `With this matrix every direction gives $${formatNumber(value, 2)}$. The rings are circles, nothing is gained anywhere on the circle, and no direction is better than another.`
        : scene === 'circle'
          ? `The gain along the circle vanishes at $${String(topDegrees)}^\\circ$ and at $${String(bottomDegrees)}^\\circ$, a right angle apart. The power there is $${formatNumber(eig.lambda1, 2)}$ and $${formatNumber(eig.lambda2, 2)}$. At your direction, $${String(degrees)}^\\circ$, the power is $${formatNumber(value, 2)}$ and one radian along the circle is worth $${formatNumber(Math.abs(gain), 2)}$.`
          : `The gain along the circle vanishes at $${String(topDegrees)}^\\circ$, the quiet axis of the noise, where $d_M^2 = ${formatNumber(eig.lambda1, 2)}$, and at $${String(bottomDegrees)}^\\circ$, the loud axis, where $d_M^2 = ${formatNumber(eig.lambda2, 2)}$. Your $\\mathbf{a}$ points at $${String(degrees)}^\\circ$ and reaches $${formatNumber(value, 2)}$.`
  const next = NEXT[scene]
  const letter = scene === 'noise' ? 'a' : 'h'

  return (
    <FigureShell
      title={TITLE}
      instruction={
        scene === 'circle' && comparing && round
          ? ROUND_COMPARED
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
          {constrained ? (
            <SliderControl
              label={
                scene === 'noise'
                  ? 'Direction of the difference'
                  : 'Direction of the filter'
              }
              variable={`∠${letter}`}
              value={degrees}
              min={0}
              max={359}
              step={1}
              meaning="Same as dragging the rose point around the circle."
              onValueChange={turnTo}
              format={(v) => `${v.toFixed(0)}°`}
            />
          ) : (
            <SliderControl
              label="Length of the filter"
              variable="‖h‖"
              value={length}
              min={0.05}
              max={LENGTH_MAX}
              step={0.05}
              meaning="Keeps the direction and stretches both weights. Or drag the rose point."
              onValueChange={(v) => {
                moveTo([Math.cos(angle) * v, Math.sin(angle) * v])
              }}
              format={(v) => v.toFixed(2)}
            />
          )}
          {scene === 'circle' ? (
            <SliderControl
              label="Tone amplitude"
              variable="A"
              value={amplitude}
              min={0}
              max={1.6}
              step={0.05}
              meaning="How much of the input is tone. At 0 only white noise is left."
              onValueChange={setAmplitude}
              format={(v) => v.toFixed(2)}
            />
          ) : null}
          {scene === 'noise' ? (
            <SliderControl
              label="Tilt of the loud axis"
              variable="θ"
              value={tilt}
              min={0}
              max={175}
              step={5}
              meaning="Turns the noise. Its two spreads stay at 1.3 and 0.5."
              onValueChange={setTilt}
              format={(v) => `${v.toFixed(0)}°`}
            />
          ) : null}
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
          {constrained ? (
            <ReadoutRow
              label={`Direction of $\\mathbf{${letter}}$`}
              value={`${String(degrees)}°`}
              tone="cursor"
            />
          ) : (
            <ReadoutRow
              label="Length $\|\mathbf{h}\|$"
              value={formatNumber(length, 2)}
              tone="cursor"
            />
          )}
          <ReadoutRow
            label={
              scene === 'noise'
                ? 'Distance $d_M^2 = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a}$'
                : 'Output power $\\mathbf{h}^T\\mathbf{R}_x\\mathbf{h}$'
            }
            value={formatNumber(value, 3)}
            tone="h0"
          />
          {constrained ? (
            <ReadoutRow
              label="Gain along the circle, per radian"
              value={formatNumber(gain, 3).replace('-', '−')}
            />
          ) : null}
          {comparing && constrained ? (
            <ReadoutRow
              label="Blue arrow over grey arrow, $\|\nabla f\| / \|\nabla g\|$"
              value={formatNumber(
                Math.hypot(...matVec2(form, point)) / Math.max(length, 1e-9),
                3,
              )}
              tone="good"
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
      <div className="grid gap-2 [--plot-max-h:max(55svh,17rem)] sm:grid-cols-2 sm:gap-3 md:grid-cols-[360fr_330fr]">
        <TerrainPlot
          layout={compact ? TERRAIN_NARROW : TERRAIN_WIDE}
          scene={scene}
          form={form}
          point={point}
          comparing={comparing}
          cloud={scene === 'noise' ? cloud : null}
          valueText={
            constrained
              ? `direction ${String(degrees)} degrees, ${scene === 'noise' ? 'distance' : 'output power'} ${formatNumber(value, 2)}`
              : `h0 ${formatNumber(point[0], 2)}, h1 ${formatNumber(point[1], 2)}, output power ${formatNumber(value, 2)}`
          }
          onMove={moveTo}
          onNudge={(dx, dy) => {
            if (constrained) {
              turnTo(degrees + dx + dy)
            } else {
              moveTo([
                clamp(point[0] + dx * NUDGE, -REACH, REACH),
                clamp(point[1] + dy * NUDGE, -REACH, REACH),
              ])
            }
          }}
        />
        <CurvePlot
          layout={compact ? CURVE_NARROW : CURVE_WIDE}
          title={
            scene === 'lengthen'
              ? 'output power along your direction'
              : scene === 'circle'
                ? 'output power around the circle'
                : 'distance around the circle'
          }
          axis={constrained ? `direction of ${letter}` : 'length of the filter'}
          fullX={constrained ? 180 : 2}
          fullY={fullY}
          ticksX={
            constrained
              ? [0, 45, 90, 135, 180].map((d) => ({
                  at: d,
                  label: `${String(d)}°`,
                }))
              : [0, 0.5, 1, 1.5, 2].map((l) => ({ at: l, label: String(l) }))
          }
          curve={curve}
          here={{ x: hereX, value }}
          trail={trail}
          marks={marks}
          comparing={comparing}
        />
      </div>
    </FigureShell>
  )
}

export { PowerTerrainFigure }
