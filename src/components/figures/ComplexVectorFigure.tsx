import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  BIN_WIDTH,
  COMPLEX_NARROW,
  COMPLEX_WIDE,
  DENSITY_TOP,
  HANDLE_RADIUS,
  REACH,
  TURN_NARROW,
  TURN_WIDE,
  angleAt,
  clampPoint,
  planeNumber,
  planePoint,
  planeScale,
  realHistogram,
  stripTitleY,
  stripY,
  turnAxisTitleY,
  turnDegrees,
  turnX,
  turnY,
} from '@/components/figures/complex-plane-layout.ts'
import type {
  ComplexLayout,
  TurnLayout,
} from '@/components/figures/complex-plane-layout.ts'
import {
  CONTEXT_OPACITY,
  clamp,
  formatNumber,
  linePath,
  minusSign,
} from '@/components/figures/figure-utils.ts'
import { curveNames, uprightPath } from '@/components/figures/curve-names.ts'
import {
  around,
  awayFrom,
  cells,
  clearSpot,
  dotBox,
  ellipseBoxes,
  firm,
  hits,
  labelMetrics,
  padded,
  pickSpot,
  segmentBoxes,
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
import {
  CIRCULAR,
  PURELY_REAL,
  cost,
  covarianceAfterTurn,
  drawOf,
  measuredRealPower,
  modulus,
  pseudoVarianceOf,
  realPartPower,
  slopeAlong,
  slopesAt,
  stepQuotient,
  turn,
} from '@/domain/math/complex-cloud.ts'
import type { CloudShape, Complex } from '@/domain/math/complex-cloud.ts'
import { normalPdf } from '@/domain/math/distributions.ts'
import { eigSym2, gaussianVector, makeRng } from '@/domain/math/kernel.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'line' | 'round' | 'shape' | 'slope'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'line', label: 'A real cloud' },
  { id: 'round', label: 'A round cloud' },
  { id: 'shape', label: 'Any cloud' },
  { id: 'slope', label: 'A slope' },
]

const DRAWS = 260
/** A set of draws whose measured power sits close to the law. */
const OPENING_SEED = 162
/** The minimum of the cost of the last step, f(z) = |z − c|². */
const CENTRE: Complex = { re: 0.4, im: -0.3 }
/** Half length of the small step the slope is measured with. */
const STEP = 0.05
/** Plane units an arrow is drawn per unit of slope. */
const SLOPE_SCALE = 0.25
/** The slope panel shows slopes from −SLOPE_FULL to SLOPE_FULL. */
const SLOPE_FULL = 5

const TITLE = 'Turn a complex variable and watch its real part'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  line: {
    predict:
      'Each dot is one draw of a complex variable $z = u + jv$ of power 1. This one is purely real: every draw lies on the real axis, and the bars under the plane count where the real parts fall. One draw is in ink, with its real part in blue. Drag the rose handle to multiply every draw by $e^{j\\phi}$.',
    compare:
      'The blue curve is the law: the power the real part keeps at every angle. The real variable hands all of it over to the imaginary part in a quarter turn and takes it back in the next. The cloud at $90^\\circ$ is not a bell with no width: every real part is the same number, 0.',
  },
  round: {
    predict:
      'The same draws, shaped differently: real and imaginary part now share the power equally and are uncorrelated. Turn the cloud again and watch the bars and the power of the real part.',
    compare:
      'The law is flat at one half: a round cloud has no preferred angle. The dots you measured wobble around it because they come from 260 draws, not from the law.',
  },
  shape: {
    predict:
      'Now the two sliders shape the cloud. It opens with equal power in both parts, but they are correlated. Turn it and see whether the real part holds still.',
    compare:
      'The ellipse is where the law puts one standard deviation. The power of the real part swings around one half, twice per turn, by half the size of the pseudo-variance $E\\{z^2\\}$. Move the sliders until the curve goes flat.',
  },
  slope: {
    predict:
      'A different question on the same plane. The rings are a real cost, $f(z) = |z - c|^2$, the squared distance to the point $c$. The short rose segment is a small step from your point. Its direction is yours to choose, and the slope of $f$ along it is measured. Try a step along the real axis, then one along the imaginary axis.',
    compare:
      'The blue leg is the slope along the real axis and the amber leg the slope along the imaginary axis. Half of the first plus $j$ times half of the second is one complex number, the green arrow $\\partial f/\\partial z^*$. It points straight uphill, away from $c$.',
  },
}

const LINE_PREDICTION: PredictionRecord = {
  question:
    'Every draw of this variable is real, and its power is 1. Multiply it by $e^{j90^\\circ}$. How much power is left in the real part?',
  options: [
    { label: 'All of it', correct: false },
    { label: 'Half of it', correct: false },
    { label: 'None', correct: true },
  ],
  answer:
    'The quarter turn carries every draw from the real axis onto the imaginary axis, so the real part is exactly 0 in every draw. No power is lost: $E\\{|z|^2\\}$ is still 1, now all of it in the imaginary part. On the way there the real part keeps $\\cos^2\\phi$ of it.',
}

const SHAPE_PREDICTION: PredictionRecord = {
  question:
    'Both parts have the same power, but they are correlated. Is the cloud round, with a real part that holds still?',
  options: [
    { label: 'Yes, equal powers are enough', correct: false },
    { label: 'No, the correlation leaves a long diagonal', correct: true },
  ],
  answer:
    'Round needs two things at once: equal powers and no correlation. One number checks both, the pseudo-variance $E\\{z^2\\} = (\\sigma_u^2 - \\sigma_v^2) + j\\,2\\rho\\,\\sigma_u\\sigma_v$, with no conjugate inside. The power of the real part swings around one half by half the size of that number, and it stays flat only when $E\\{z^2\\} = 0$.',
}

const SLOPE_PREDICTION: PredictionRecord = {
  question:
    'Take one small step along the real axis and one along the imaginary axis. Is the ratio $\\Delta f / \\Delta z$ the same for both?',
  options: [
    { label: 'Yes, a derivative is one number', correct: false },
    { label: 'No, each direction gives its own', correct: true },
  ],
  answer:
    'The cost is real. Along a real step the ratio is the real slope $\\partial f/\\partial u$, and along an imaginary step it is $-j\\,\\partial f/\\partial v$. The two agree only where both slopes are zero, so $f$ has no ordinary derivative anywhere else. What it has is a slope with two parts, and $\\partial f/\\partial z^* = \\tfrac{1}{2}(\\partial f/\\partial u + j\\,\\partial f/\\partial v)$ packs them into one number: an arrow that points straight uphill, half the steepest slope long, and zero only at the minimum.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  line: { scene: 'round', label: 'Next: a round cloud' },
  round: { scene: 'shape', label: 'Next: shape the cloud yourself' },
  shape: { scene: 'slope', label: 'Next: the slope of a real cost' },
  slope: null,
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180
const signed = (value: number, digits: number) =>
  minusSign(
    formatNumber(Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value, digits),
  )

/** A complex number as it is written by hand: 0.90 − 0.80j. */
function complexText(z: Complex, digits: number): string {
  const im = Math.abs(z.im) < 0.5 * 10 ** -digits ? 0 : z.im
  return `${signed(z.re, digits)} ${im < 0 ? '−' : '+'} ${formatNumber(Math.abs(im), digits)}j`
}

type CloudPlotProps = {
  readonly layout: ComplexLayout
  readonly shape: CloudShape
  readonly phiDegrees: number
  readonly draws: ReadonlyArray<Complex>
  /** Index of the draw shown in ink with its two parts. */
  readonly chosen: number
  readonly comparing: boolean
  /** The law's ellipse is part of the last cloud step only. */
  readonly showEllipse: boolean
  readonly onTurn: (degrees: number) => void
}

/** The cloud in the complex plane and, under it, where the real parts fall. */
function CloudPlot({
  layout,
  shape,
  phiDegrees,
  draws,
  chosen,
  comparing,
  showEllipse,
  onTurn,
}: CloudPlotProps) {
  const clipId = useId()
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const { left, top, size } = layout
  const right = left + size
  const bottom = top + size
  const scale = planeScale(layout)
  const at = (z: Complex) => planePoint(layout, z)
  const origin = at({ re: 0, im: 0 })
  const phi = toRadians(phiDegrees)
  const handle = at({
    re: HANDLE_RADIUS * Math.cos(phi),
    im: HANDLE_RADIUS * Math.sin(phi),
  })
  const z = draws[chosen] ?? { re: 0, im: 0 }
  const p = at(z)
  const foot = at({ re: z.re, im: 0 })

  const bars = realHistogram(draws)
  const power = realPartPower(shape, phi)
  const spread = Math.sqrt(power)
  const pointMass = spread < 0.02
  const tallest = Math.max(...bars)
  const cut = tallest > DENSITY_TOP
  const density =
    comparing && !pointMass
      ? linePath(
          Array.from({ length: 161 }, (_, i) => {
            const re = -REACH + (i / 160) * 2 * REACH
            return [
              at({ re, im: 0 }).x,
              stripY(layout, normalPdf(re, 0, spread)),
            ]
          }),
        )
      : ''
  const covariance = covarianceAfterTurn(shape, phi)
  const eig = eigSym2(covariance.a, covariance.b, covariance.d)
  const ellipseTurn = (-Math.atan2(eig.u1[1], eig.u1[0]) * 180) / Math.PI

  // A name is drawn in the plane only where it touches nothing: no draw, no
  // leg and no line. The handle and the draw in ink are named beside their
  // marks where such a place is left, the handle by its angle alone before
  // it goes unnamed.
  const frame: Box = {
    left: left + 2,
    top: top + 2,
    right: right - 2,
    bottom: bottom - 2,
  }
  const taken: Array<Box> = [
    dotBox(p.x, p.y, 8 * unit),
    dotBox(handle.x, handle.y, 10 * unit),
    // The two zero lines: a name laid on one reads as struck through.
    { left: origin.x - 2 * unit, top, right: origin.x + 2 * unit, bottom },
    { left, top: origin.y - 2 * unit, right, bottom: origin.y + 2 * unit },
    ...segmentBoxes(origin.x, origin.y, handle.x, handle.y, 4 * unit),
    ...segmentBoxes(origin.x, origin.y, foot.x, foot.y, 4 * unit),
    ...segmentBoxes(foot.x, foot.y, p.x, p.y, 4 * unit),
    ...segmentBoxes(origin.x, origin.y, p.x, p.y, 3 * unit),
    ...draws.flatMap((draw, index) => {
      const q = at(draw)
      return index === chosen ? [] : [dotBox(q.x, q.y, 3 * unit)]
    }),
    ...(comparing && showEllipse
      ? ellipseBoxes(
          origin.x,
          origin.y,
          Math.sqrt(Math.max(eig.lambda1, 0)) * scale,
          Math.sqrt(Math.max(eig.lambda2, 0)) * scale,
          toRadians(ellipseTurn),
          3 * unit,
        )
      : []),
  ]
    .filter((box) => hits(box, frame))
    .map(firm)
  const gap = 11 * unit
  const near = (x: number, y: number, from: { x: number; y: number }) =>
    [1, 2.2, 3.4, 4.8].flatMap((reach) =>
      awayFrom(around(x, y, reach * gap, text), from.x, from.y),
    )
  const place = (
    candidates: ReadonlyArray<Spot>,
    names: ReadonlyArray<string>,
  ) => {
    for (const name of names) {
      // The face lacks φ, which is set in another one and may run wider.
      const spot = clearSpot(candidates, cells(name), taken, frame, text)
      if (spot !== null) {
        taken.push(firm(padded(textBox(spot, cells(name), text), 3 * unit)))
        return { name, spot }
      }
    }
    return null
  }
  const turnLabel = place(near(handle.x, handle.y, origin), [
    `turn φ = ${String(phiDegrees)}°`,
    `φ = ${String(phiDegrees)}°`,
  ])
  const drawLabel = place(near(p.x, p.y, foot), ['one draw'])
  // The real part of that draw is read on the row over the plane, in the
  // blue of its leg: the leg itself lies in the thick of the cloud.
  const realName = `real part ${signed(z.re, 2)}`

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`${String(draws.length)} draws of a complex variable turned by ${String(phiDegrees)} degrees, and under them the histogram of their real parts. One draw is in ink, and its real part is ${signed(z.re, 2)}.`}
      dragArea={{ x: left, y: top, width: size, height: size }}
      onDragPoint={(x, y) => {
        onTurn(angleAt(layout, { x, y }))
      }}
      handle={{
        x: handle.x,
        y: handle.y,
        label: 'The turn applied to every draw. Arrow keys turn it one degree.',
        valueText: `turned ${String(phiDegrees)} degrees`,
        value: phiDegrees,
        min: 0,
        max: 359,
        onNudge: (dx, dy) => {
          onTurn((((phiDegrees + dx + dy) % 360) + 360) % 360)
        },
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
        {draws.map((draw, index) => {
          const q = at(draw)
          return index === chosen ? null : (
            <circle
              key={index}
              cx={q.x}
              cy={q.y}
              r={1.8}
              className="fill-muted-foreground"
              opacity={0.5}
            />
          )
        })}
        {comparing && showEllipse ? (
          <ellipse
            data-layer="comparison"
            cx={origin.x}
            cy={origin.y}
            rx={Math.sqrt(Math.max(eig.lambda1, 0)) * scale}
            ry={Math.sqrt(Math.max(eig.lambda2, 0)) * scale}
            transform={`rotate(${ellipseTurn.toFixed(2)} ${origin.x.toFixed(2)} ${origin.y.toFixed(2)})`}
            fill="none"
            className="stroke-h0"
            strokeWidth={1.8}
          />
        ) : null}
      </g>
      <path
        d={`M ${String(left)} ${String(top)} V ${String(bottom)} H ${String(right)}`}
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={[-2, -1, 0, 1, 2].map((v) => ({
          y: at({ re: 0, im: v }).y,
          label: minusSign(String(v)),
        }))}
      />
      <text
        x={left}
        y={top - 7}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        imaginary part v
      </text>
      <line
        x1={origin.x}
        y1={origin.y}
        x2={handle.x}
        y2={handle.y}
        className="stroke-cursor"
        strokeWidth={1.4}
        opacity={0.6}
      />
      {/* The chosen draw and its two parts, as the legs of a right triangle. */}
      <line
        x1={origin.x}
        y1={origin.y}
        x2={p.x}
        y2={p.y}
        className="stroke-truth"
        strokeWidth={1.2}
        opacity={CONTEXT_OPACITY + 0.3}
      />
      <line
        x1={foot.x}
        y1={foot.y}
        x2={p.x}
        y2={p.y}
        className="stroke-h1"
        strokeWidth={2.4}
      />
      <line
        x1={origin.x}
        y1={origin.y}
        x2={foot.x}
        y2={foot.y}
        className="stroke-h0"
        strokeWidth={3}
      />
      <circle
        data-mark="draw"
        cx={p.x}
        cy={p.y}
        r={4.5}
        className="fill-truth stroke-card [r:calc(4.5px*var(--plot-px,1))]"
        strokeWidth={1.3}
      />

      {/* The histogram of the real parts, straight under the plane. */}
      {bars.map((bar, index) => {
        const x0 = at({ re: -REACH + index * BIN_WIDTH, im: 0 }).x
        return bar > 0 ? (
          <rect
            key={index}
            x={x0 + 0.5}
            y={stripY(layout, bar)}
            width={BIN_WIDTH * scale - 1}
            height={layout.stripBottom - stripY(layout, bar)}
            className="fill-muted-foreground"
            opacity={0.45}
          />
        ) : null
      })}
      {comparing ? (
        <g data-layer="comparison">
          {pointMass ? (
            <line
              x1={origin.x}
              y1={layout.stripBottom}
              x2={origin.x}
              y2={layout.stripTop}
              className="stroke-h0"
              strokeWidth={2.4}
            />
          ) : (
            <path
              d={density}
              fill="none"
              className="stroke-h0"
              strokeWidth={1.8}
            />
          )}
        </g>
      ) : null}
      <line
        x1={left}
        y1={layout.stripBottom}
        x2={right}
        y2={layout.stripBottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={layout.stripBottom}
        ticks={[-2, -1, 0, 1, 2].map((v) => ({
          x: at({ re: v, im: 0 }).x,
          label: minusSign(String(v)),
        }))}
      />
      <text
        x={right}
        y={stripTitleY(layout)}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {cut
          ? pointMass
            ? `all ${String(draws.length)} real parts at 0`
            : 'real part u, tallest bar cut'
          : 'real part u, counted'}
      </text>
      <text
        x={right}
        y={top - 7}
        textAnchor="end"
        className="fill-h0 font-mono plot-text-sm"
      >
        {realName}
      </text>
      {turnLabel !== null ? (
        <text
          x={turnLabel.spot.x}
          y={turnLabel.spot.y}
          textAnchor={turnLabel.spot.anchor}
          className="fill-cursor font-mono plot-text-sm"
        >
          {turnLabel.name}
        </text>
      ) : null}
      {drawLabel !== null ? (
        <text
          x={drawLabel.spot.x}
          y={drawLabel.spot.y}
          textAnchor={drawLabel.spot.anchor}
          className="fill-truth font-mono plot-text-sm"
        >
          {drawLabel.name}
        </text>
      ) : null}
      <circle
        data-mark="turn"
        cx={handle.x}
        cy={handle.y}
        r={6.5}
        className="fill-cursor stroke-card [r:calc(6.5px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type CostPlotProps = {
  readonly layout: ComplexLayout
  readonly z: Complex
  readonly thetaDegrees: number
  readonly comparing: boolean
  readonly onMove: (z: Complex) => void
}

/** A real cost over the complex plane, your point, and one small step. */
function CostPlot({
  layout,
  z,
  thetaDegrees,
  comparing,
  onMove,
}: CostPlotProps) {
  const clipId = useId()
  const [unit, setUnit] = useState(1)
  const text = labelMetrics(11, unit)
  const { left, top, size } = layout
  const right = left + size
  const bottom = top + size
  const scale = planeScale(layout)
  const at = (w: Complex) => planePoint(layout, w)
  const origin = at({ re: 0, im: 0 })
  const c = at(CENTRE)
  const p = at(z)
  const theta = toRadians(thetaDegrees)
  const reach = 0.42
  const stepFrom = at({
    re: z.re - reach * Math.cos(theta),
    im: z.im - reach * Math.sin(theta),
  })
  const stepTo = at({
    re: z.re + reach * Math.cos(theta),
    im: z.im + reach * Math.sin(theta),
  })
  const slopes = slopesAt(CENTRE, z, STEP)
  const corner = at({ re: z.re + slopes.du * SLOPE_SCALE, im: z.im })
  const far = at({
    re: z.re + slopes.du * SLOPE_SCALE,
    im: z.im + slopes.dv * SLOPE_SCALE,
  })
  const tip = at({
    re: z.re + slopes.conjugate.re * SLOPE_SCALE,
    im: z.im + slopes.conjugate.im * SLOPE_SCALE,
  })
  const head = 8 * unit

  const frame: Box = {
    left: left + 2,
    top: top + 2,
    right: right - 2,
    bottom: bottom - 2,
  }
  const taken: Array<Box> = [
    firm(dotBox(p.x, p.y, 9 * unit)),
    firm(dotBox(c.x, c.y, 6 * unit)),
    ...segmentBoxes(stepFrom.x, stepFrom.y, stepTo.x, stepTo.y, 5 * unit).map(
      firm,
    ),
    ...(comparing
      ? [
          ...segmentBoxes(p.x, p.y, corner.x, corner.y, 5 * unit).map(firm),
          ...segmentBoxes(corner.x, corner.y, far.x, far.y, 5 * unit).map(firm),
          ...segmentBoxes(p.x, p.y, tip.x, tip.y, 5 * unit).map(firm),
        ]
      : []),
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
  const gap = 11 * unit
  const near = (x: number, y: number, from: { x: number; y: number }) =>
    [1, 2.2, 3.4, 4.8, 6.4, 8.2].flatMap((r) =>
      awayFrom(around(x, y, r * gap, text), from.x, from.y),
    )
  const realName = `∂f/∂u = ${signed(slopes.du, 2)}`
  const imaginaryName = `∂f/∂v = ${signed(slopes.dv, 2)}`
  const packedName = '∂f/∂z*'
  const realSpot = comparing
    ? place(near((p.x + corner.x) / 2, corner.y, far), realName.length)
    : null
  const imaginarySpot = comparing
    ? place(near(corner.x, (corner.y + far.y) / 2, p), imaginaryName.length)
    : null
  const packedSpot = comparing
    ? place(near(tip.x, tip.y, corner), packedName.length)
    : null
  const centreSpot = place(near(c.x, c.y, p), 'minimum c'.length)
  const pointSpot = place(
    near(p.x, p.y, comparing ? far : c),
    'your point z'.length,
  )
  const stepSpot = comparing
    ? null
    : place(near(stepTo.x, stepTo.y, p), 'step Δz'.length)

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.heightPlane}
      ariaLabel={`Level rings of the cost f, the squared distance to c. Your point is at ${complexText(z, 2)}, where f is ${formatNumber(cost(CENTRE, z), 2)}.`}
      dragArea={{ x: left, y: top, width: size, height: size }}
      onDragPoint={(x, y) => {
        onMove(planeNumber(layout, { x, y }))
      }}
      handle={{
        x: p.x,
        y: p.y,
        label: 'Your point z. Arrow keys move it.',
        valueText: `z = ${complexText(z, 2)}, cost ${formatNumber(cost(CENTRE, z), 2)}`,
        value: z.re,
        min: -REACH,
        max: REACH,
        onNudge: (dx, dy) => {
          onMove({ re: z.re + dx * 0.05, im: z.im + dy * 0.05 })
        },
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
        {[0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((radius) => (
          <circle
            key={radius}
            cx={c.x}
            cy={c.y}
            r={radius * scale}
            fill="none"
            className="stroke-h0"
            strokeWidth={1}
            opacity={0.3}
          />
        ))}
      </g>
      <path
        d={`M ${String(left)} ${String(top)} V ${String(bottom)} H ${String(right)}`}
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={bottom}
        ticks={[-2, -1, 0, 1, 2].map((v) => ({
          x: at({ re: v, im: 0 }).x,
          label: minusSign(String(v)),
        }))}
      />
      <AxisTicksY
        x={left}
        ticks={[-2, -1, 0, 1, 2].map((v) => ({
          y: at({ re: 0, im: v }).y,
          label: minusSign(String(v)),
        }))}
      />
      <text
        x={right}
        y={bottom + 15 + 13 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        real part u
      </text>
      <text
        x={left}
        y={top - 7}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        imaginary part v
      </text>
      <circle
        cx={c.x}
        cy={c.y}
        r={3.6}
        className="fill-truth [r:calc(3.6px*var(--plot-px,1))]"
      />
      {comparing ? (
        <g data-layer="comparison">
          <line
            x1={p.x}
            y1={p.y}
            x2={far.x}
            y2={far.y}
            className="stroke-muted-foreground"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
          <PlotArrow
            x1={p.x}
            y1={p.y}
            x2={corner.x}
            y2={corner.y}
            stroke="stroke-h0"
            fill="fill-h0"
            head={head}
          />
          <PlotArrow
            x1={corner.x}
            y1={corner.y}
            x2={far.x}
            y2={far.y}
            stroke="stroke-h1"
            fill="fill-h1"
            head={head}
          />
          <PlotArrow
            x1={p.x}
            y1={p.y}
            x2={tip.x}
            y2={tip.y}
            stroke="stroke-detection"
            fill="fill-detection"
            width={3}
            head={head}
          />
        </g>
      ) : (
        <PlotArrow
          x1={stepFrom.x}
          y1={stepFrom.y}
          x2={stepTo.x}
          y2={stepTo.y}
          stroke="stroke-cursor"
          fill="fill-cursor"
          width={2.4}
          head={head}
        />
      )}
      <circle
        data-mark="point"
        cx={p.x}
        cy={p.y}
        r={6.5}
        className="fill-cursor stroke-card [r:calc(6.5px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
      <text
        x={centreSpot.x}
        y={centreSpot.y}
        textAnchor={centreSpot.anchor}
        className="plot-halo fill-truth font-mono plot-text-sm"
      >
        minimum c
      </text>
      <text
        x={pointSpot.x}
        y={pointSpot.y}
        textAnchor={pointSpot.anchor}
        className="plot-halo fill-cursor font-mono plot-text-sm"
      >
        your point z
      </text>
      {stepSpot !== null ? (
        <text
          x={stepSpot.x}
          y={stepSpot.y}
          textAnchor={stepSpot.anchor}
          className="plot-halo fill-cursor font-mono plot-text-sm"
        >
          step Δz
        </text>
      ) : null}
      {realSpot !== null ? (
        <text
          data-layer="comparison"
          x={realSpot.x}
          y={realSpot.y}
          textAnchor={realSpot.anchor}
          className="plot-halo fill-h0 font-mono plot-text-sm"
        >
          {realName}
        </text>
      ) : null}
      {imaginarySpot !== null ? (
        <text
          data-layer="comparison"
          x={imaginarySpot.x}
          y={imaginarySpot.y}
          textAnchor={imaginarySpot.anchor}
          className="plot-halo fill-h1-ink font-mono plot-text-sm"
        >
          {imaginaryName}
        </text>
      ) : null}
      {packedSpot !== null ? (
        <text
          data-layer="comparison"
          x={packedSpot.x}
          y={packedSpot.y}
          textAnchor={packedSpot.anchor}
          className="plot-halo fill-detection font-mono plot-text-sm"
        >
          {packedName}
        </text>
      ) : null}
    </Plot>
  )
}

type TurnMark = {
  readonly degrees: number
  readonly value: number
  readonly name: string
  /** Fill class of the dot and of its name. */
  readonly dot: string
  readonly ink: string
}

type TurnPlotProps = {
  readonly layout: TurnLayout
  readonly title: string
  readonly axis: string
  readonly low: number
  readonly high: number
  readonly ticksY: ReadonlyArray<number>
  /** A dashed level the eye should keep: half the power, or zero slope. */
  readonly level: { readonly value: number; readonly name: string } | null
  readonly law: (degrees: number) => number
  readonly here: { readonly degrees: number; readonly value: number }
  readonly trail: ReadonlyArray<{
    readonly degrees: number
    readonly value: number
  }>
  readonly marks: ReadonlyArray<TurnMark>
  readonly comparing: boolean
  /** With a handler, the reading is a handle that sets the angle. */
  readonly onAngle: ((degrees: number) => void) | null
  readonly handleLabel: string
}

/** A quantity against an angle: first what was measured, then its law. */
function TurnPlot({
  layout,
  title,
  axis,
  low,
  high,
  ticksY,
  level,
  law,
  here,
  trail,
  marks,
  comparing,
  onAngle,
  handleLabel,
}: TurnPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const x = (degrees: number) => turnX(layout, degrees)
  const y = (value: number) => turnY(layout, value, low, high)
  const cursor = { x: x(here.degrees), y: y(here.value) }
  const base = y(Math.max(low, 0))
  const grid = Array.from({ length: 181 }, (_, i) => i * 2)

  const frame: Box = {
    left: layout.left + 2,
    top: layout.top - 6,
    right: layout.right - 2,
    bottom: layout.bottom - 2,
  }
  // A name laid on the zero line or on the dashed level reads as struck out.
  const acrossAt = (height: number): Box => ({
    left: layout.left,
    top: height - 3 * unit,
    right: layout.right,
    bottom: height + 3 * unit,
  })
  // The names of the marks stay where they are while the learner moves, the
  // reading is named only where its name touches nothing, and its line
  // leaves out the names it would cross.
  const names = curveNames({
    law: comparing ? grid.map((degrees) => [x(degrees), y(law(degrees))]) : [],
    marks: comparing
      ? marks.map((mark) => ({
          x: x(mark.degrees),
          y: y(mark.value),
          names: [mark.name],
        }))
      : [],
    lines: [
      ...(low < 0 ? [acrossAt(base)] : []),
      ...(level !== null ? [acrossAt(y(level.value))] : []),
    ],
    cursor,
    base,
    trail: comparing
      ? []
      : trail.map((dot) => ({ x: x(dot.degrees), y: y(dot.value) })),
    reading: [`you, ${signed(here.value, 2)}`, 'you'],
    frame,
    unit,
    text,
  })
  const reading = names.reading

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`${title}. At ${String(here.degrees)} degrees it is ${formatNumber(here.value, 2)}.`}
      {...(onAngle !== null
        ? {
            dragArea: {
              x: layout.left,
              y: layout.top,
              width: layout.right - layout.left,
              height: layout.bottom - layout.top,
            },
            onDragPoint: (px: number) => {
              onAngle(turnDegrees(layout, px) % 360)
            },
            handle: {
              x: cursor.x,
              y: cursor.y,
              label: handleLabel,
              valueText: `${String(here.degrees)} degrees, ${formatNumber(here.value, 2)}`,
              value: here.degrees,
              min: 0,
              max: 359,
              onNudge: (dx: number, dy: number) => {
                onAngle((((here.degrees + dx + dy) % 360) + 360) % 360)
              },
            },
          }
        : {})}
      onUnit={setUnit}
    >
      <text
        x={4}
        y={layout.top - 18}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {title}
      </text>
      {level !== null ? (
        <>
          <line
            x1={layout.left}
            y1={y(level.value)}
            x2={layout.right}
            y2={y(level.value)}
            className="stroke-threshold"
            strokeWidth={1.2}
            strokeDasharray="5 3"
          />
          {/* Named under the plot, beside the title of the axis: the
              reading rides along this line, and no place on it stays clear. */}
          <text
            x={layout.left}
            y={turnAxisTitleY(layout, unit)}
            className="fill-threshold font-mono plot-text-xs"
          >
            dashed: {level.name}
          </text>
        </>
      ) : null}
      {comparing ? (
        <g data-layer="comparison">
          <path
            d={linePath(grid.map((degrees) => [x(degrees), y(law(degrees))]))}
            fill="none"
            className="stroke-h0"
            strokeWidth={2}
          />
          {marks.map((mark) => (
            <circle
              key={mark.name}
              cx={x(mark.degrees)}
              cy={y(mark.value)}
              r={4}
              className={`${mark.dot} [r:calc(4px*var(--plot-px,1))]`}
            />
          ))}
          {names.marks.map(({ index, name, spot }) => (
            <text
              key={index}
              x={spot.x}
              y={spot.y}
              textAnchor={spot.anchor}
              className={`${marks[index]?.ink ?? ''} font-mono plot-text-sm`}
            >
              {name}
            </text>
          ))}
        </g>
      ) : (
        trail.map((dot) => (
          <circle
            key={dot.degrees}
            cx={x(dot.degrees)}
            cy={y(dot.value)}
            r={1.7}
            className="fill-h0 [r:calc(1.7px*var(--plot-px,1))]"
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
        y1={base}
        x2={layout.right}
        y2={base}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={layout.left}
        ticks={ticksY.map((value) => ({
          y: y(value),
          label: minusSign(String(value)),
        }))}
      />
      <g className="fill-muted-foreground stroke-muted-foreground">
        {[0, 90, 180, 270, 360].map((degrees) => (
          <g key={degrees}>
            <line
              x1={x(degrees)}
              y1={layout.bottom}
              x2={x(degrees)}
              y2={layout.bottom + 4}
              strokeWidth={1}
            />
            <text
              x={x(degrees)}
              y={layout.bottom + 12 + 9 * unit}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {String(degrees)}°
            </text>
          </g>
        ))}
      </g>
      <text
        x={layout.right}
        y={turnAxisTitleY(layout, unit)}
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

type ComplexVectorFigureProps = {
  /** The module's prediction, staged in the step of the round cloud. */
  readonly prediction: PredictionRecord
}

function ComplexVectorFigure({ prediction }: ComplexVectorFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('line')
  const [phiDegrees, setPhiDegrees] = useState(0)
  const [seed, setSeed] = useState(OPENING_SEED)
  const [balance, setBalance] = useState(0.5)
  const [rho, setRho] = useState(0.6)
  const [point, setPoint] = useState<Complex>({ re: 1.3, im: 0.5 })
  const [thetaDegrees, setThetaDegrees] = useState(0)
  const [trails, setTrails] = useState<
    Readonly<Record<string, ReadonlyArray<number>>>
  >({})
  const comparing = stage === 'compare'

  const shape: CloudShape =
    scene === 'line'
      ? PURELY_REAL
      : scene === 'round'
        ? CIRCULAR
        : { balance, rho }
  const phi = toRadians(phiDegrees)
  const noise = useMemo(() => {
    const raw = gaussianVector(makeRng(seed), 2 * DRAWS)
    return Array.from({ length: DRAWS }, (_, i): readonly [number, number] => [
      raw[2 * i] ?? 0,
      raw[2 * i + 1] ?? 0,
    ])
  }, [seed])
  // The draw shown in ink: the first one well away from both axes.
  const chosen = useMemo(() => {
    const index = noise.findIndex(
      ([g, w]) => Math.abs(g) > 1.2 && Math.abs(g) < 2 && Math.abs(w) > 0.6,
    )
    return Math.max(index, 0)
  }, [noise])
  const draws = noise.map((pair) => turn(drawOf(shape, pair), phi))
  const measuredAt = (degrees: number) =>
    measuredRealPower(
      noise.map((pair) => turn(drawOf(shape, pair), toRadians(degrees))),
    )
  const measuredPower = measuredRealPower(draws)
  const lawPower = realPartPower(shape, phi)
  const pseudo = modulus(pseudoVarianceOf(shape))
  const circular = pseudo < 1e-9

  const slopes = slopesAt(CENTRE, point, STEP)
  const theta = toRadians(thetaDegrees)
  const slope = slopeAlong(CENTRE, point, theta, STEP)
  const quotient = stepQuotient(CENTRE, point, theta, STEP)
  const steepest = 2 * modulus(slopes.conjugate)
  const uphill =
    ((Math.round(
      (Math.atan2(slopes.conjugate.im, slopes.conjugate.re) * 180) / Math.PI,
    ) %
      360) +
      360) %
    360
  const atMinimum = steepest < 1e-6

  const trailKey =
    scene === 'slope'
      ? `slope-${point.re.toFixed(2)}-${point.im.toFixed(2)}`
      : `${scene}-${String(seed)}-${balance.toFixed(2)}-${rho.toFixed(2)}`
  const remember = (degrees: number) => {
    const snapped = Math.round(degrees / 3) * 3
    setTrails((current) => {
      const list = current[trailKey] ?? []
      return list.includes(snapped)
        ? current
        : { ...current, [trailKey]: [...list, snapped] }
    })
  }
  const turnTo = (degrees: number) => {
    remember(phiDegrees)
    setPhiDegrees(clamp(Math.round(degrees), 0, 359))
  }
  const aimTo = (degrees: number) => {
    remember(thetaDegrees)
    setThetaDegrees(clamp(Math.round(degrees), 0, 359))
  }
  const tried = [
    ...(trails[trailKey] ?? []),
    scene === 'slope' ? thetaDegrees : phiDegrees,
  ]
  const trail = (trails[trailKey] ?? []).map((degrees) => ({
    degrees,
    value:
      scene === 'slope'
        ? slopeAlong(CENTRE, point, toRadians(degrees), STEP)
        : measuredAt(degrees),
  }))
  const triedPowers = scene === 'slope' ? [] : tried.map(measuredAt)

  const lawSwing = [0, 1, 2, 3].map((quarter) =>
    realPartPower(
      shape,
      toRadians(45 * quarter) -
        Math.atan2(pseudoVarianceOf(shape).im, pseudoVarianceOf(shape).re) / 2,
    ),
  )
  const gate =
    scene === 'line'
      ? LINE_PREDICTION
      : scene === 'round'
        ? prediction
        : scene === 'shape'
          ? SHAPE_PREDICTION
          : SLOPE_PREDICTION
  const options = gate.options ?? []
  const real = stepQuotient(CENTRE, point, 0, STEP)
  const imaginary = stepQuotient(CENTRE, point, Math.PI / 2, STEP)
  const measured =
    scene === 'line'
      ? `At $\\phi = ${String(phiDegrees)}^\\circ$ the real parts of the ${String(DRAWS)} draws have power $${formatNumber(measuredPower, 2)}$, and the law gives $\\cos^2\\phi = ${formatNumber(lawPower, 2)}$. At $90^\\circ$ every real part is exactly 0.`
      : scene === 'round'
        ? `At $\\phi = ${String(phiDegrees)}^\\circ$ the ${String(DRAWS)} draws give $${formatNumber(measuredPower, 2)}$ and the law gives $${formatNumber(lawPower, 2)}$. Over the angles you tried, the measured power stayed between $${formatNumber(Math.min(...triedPowers), 2)}$ and $${formatNumber(Math.max(...triedPowers), 2)}$.`
        : scene === 'shape'
          ? circular
            ? `The pseudo-variance is $0$: the cloud is round, and the law gives the real part $${formatNumber(lawPower, 2)}$ at every angle. At $\\phi = ${String(phiDegrees)}^\\circ$ the ${String(DRAWS)} draws measure $${formatNumber(measuredPower, 2)}$.`
            : `The pseudo-variance has size $|E\\{z^2\\}| = ${formatNumber(pseudo, 2)}$, so the law swings the power of the real part between $${formatNumber(Math.min(...lawSwing), 2)}$ and $${formatNumber(Math.max(...lawSwing), 2)}$, twice per turn. At $\\phi = ${String(phiDegrees)}^\\circ$ it gives $${formatNumber(lawPower, 2)}$ and the ${String(DRAWS)} draws measure $${formatNumber(measuredPower, 2)}$.`
          : atMinimum
            ? 'Here both slopes are zero and every step gives the ratio 0: you are at the minimum, the one point where the cost has a derivative in the ordinary sense.'
            : `A real step gives $\\Delta f/\\Delta z = ${complexText(real, 2)}$ and an imaginary step gives $${complexText(imaginary, 2)}$. The two real slopes pack into $\\partial f/\\partial z^* = ${complexText(slopes.conjugate, 2)}$, which is $z - c$. The steepest slope is $${formatNumber(steepest, 2)}$, twice the length of that arrow, straight away from the minimum.`
  const next = NEXT[scene]
  const freshDraws = (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => {
        setSeed((current) => current + 1)
      }}
    >
      Draw fresh samples
    </Button>
  )

  return (
    <FigureShell
      title={
        scene === 'slope' ? 'The slope of a real cost has two parts' : TITLE
      }
      instruction={PROMPTS[scene][stage]}
      scenes={{
        id: figureId,
        steps: SCENES,
        current: scene,
        onChange: setScene,
      }}
      controls={
        <>
          {scene === 'slope' ? (
            <SliderControl
              label="Direction of the step"
              variable="θ"
              value={thetaDegrees}
              min={0}
              max={359}
              step={1}
              meaning="0° is a step along the real axis, 90° along the imaginary axis."
              onValueChange={aimTo}
              format={(v) => `${v.toFixed(0)}°`}
            />
          ) : (
            <SliderControl
              label="Phase rotation"
              variable="φ"
              value={phiDegrees}
              min={0}
              max={359}
              step={1}
              meaning="Multiplies every draw by $e^{j\phi}$. Or drag the rose handle."
              onValueChange={turnTo}
              format={(v) => `${v.toFixed(0)}°`}
            />
          )}
          {scene === 'shape' ? (
            <>
              <SliderControl
                label="Share of the power in the real part"
                variable="σ_u²/σ_z²"
                value={balance}
                min={0}
                max={1}
                step={0.05}
                meaning="At 0.5 both parts get half. At 1 the variable is purely real."
                onValueChange={setBalance}
                format={(v) => v.toFixed(2)}
              />
              <SliderControl
                label="Correlation of the two parts"
                variable="ρ"
                value={rho}
                min={-1}
                max={1}
                step={0.05}
                meaning="At 0 the real part says nothing about the imaginary part."
                onValueChange={setRho}
                format={(v) => minusSign(v.toFixed(2))}
              />
            </>
          ) : null}
          <div className="flex w-full flex-wrap items-center gap-2 lg:justify-end">
            {scene === 'slope' ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    aimTo(0)
                  }}
                >
                  Real step
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    aimTo(90)
                  }}
                >
                  Imaginary step
                </Button>
              </>
            ) : (
              freshDraws
            )}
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
        scene === 'slope' ? (
          <>
            <ReadoutRow
              label={`Slope of $f$ along a step at ${String(thetaDegrees)}°`}
              value={signed(slope, 2)}
              tone="cursor"
            />
            <ReadoutRow
              label="Ratio $\Delta f/\Delta z$ for that step"
              value={complexText(quotient, 2)}
            />
            {comparing ? (
              <ReadoutRow
                label="$\partial f/\partial z^*$, and $z - c$"
                value={`${complexText(slopes.conjugate, 2)}, ${complexText({ re: point.re - CENTRE.re, im: point.im - CENTRE.im }, 2)}`}
                tone="good"
              />
            ) : null}
          </>
        ) : (
          <>
            <ReadoutRow
              label={`Power of the real part, measured on ${String(DRAWS)} draws`}
              value={formatNumber(measuredPower, 3)}
              tone="cursor"
            />
            <ReadoutRow
              label="Total power $E\{|z|^2\}$, measured"
              value={formatNumber(
                draws.reduce(
                  (total, z) => total + z.re * z.re + z.im * z.im,
                  0,
                ) / DRAWS,
                3,
              )}
            />
            {comparing ? (
              <ReadoutRow
                label="Power of the real part, law"
                value={formatNumber(lawPower, 3)}
                tone="h0"
              />
            ) : null}
            {comparing && scene !== 'line' ? (
              <ReadoutRow
                label="Pseudo-variance $|E\{z^2\}|$, law"
                value={formatNumber(pseudo, 3)}
                tone={circular ? 'good' : 'default'}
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
      <div className="grid gap-2 [--plot-max-h:max(55svh,19rem)] sm:grid-cols-2 sm:gap-3 md:grid-cols-[340fr_330fr]">
        {scene === 'slope' ? (
          <CostPlot
            layout={compact ? COMPLEX_NARROW : COMPLEX_WIDE}
            z={point}
            thetaDegrees={thetaDegrees}
            comparing={comparing}
            onMove={(z) => {
              setPoint(clampPoint(z))
            }}
          />
        ) : (
          <CloudPlot
            layout={compact ? COMPLEX_NARROW : COMPLEX_WIDE}
            shape={shape}
            phiDegrees={phiDegrees}
            draws={draws}
            chosen={chosen}
            comparing={comparing}
            showEllipse={scene === 'shape'}
            onTurn={turnTo}
          />
        )}
        {scene === 'slope' ? (
          <TurnPlot
            layout={compact ? TURN_NARROW : TURN_WIDE}
            title="slope of f along the step"
            axis="direction of the step"
            low={-SLOPE_FULL}
            high={SLOPE_FULL}
            ticksY={[4, 2, 0, -2, -4]}
            level={null}
            law={(degrees) =>
              slopeAlong(CENTRE, point, toRadians(degrees), STEP)
            }
            here={{ degrees: thetaDegrees, value: slope }}
            trail={trail}
            marks={
              atMinimum
                ? []
                : [
                    {
                      degrees: 0,
                      value: slopes.du,
                      name: 'real step',
                      dot: 'fill-h0',
                      ink: 'fill-h0',
                    },
                    {
                      degrees: 90,
                      value: slopes.dv,
                      name: 'imaginary step',
                      dot: 'fill-h1',
                      ink: 'fill-h1-ink',
                    },
                    {
                      degrees: uphill,
                      value: steepest,
                      name: `steepest ${formatNumber(steepest, 2)}`,
                      dot: 'fill-detection',
                      ink: 'fill-detection',
                    },
                  ]
            }
            comparing={comparing}
            onAngle={aimTo}
            handleLabel="The direction of the step. Arrow keys turn it one degree."
          />
        ) : (
          <TurnPlot
            layout={compact ? TURN_NARROW : TURN_WIDE}
            title="power of the real part, of a total of 1"
            axis="rotation φ"
            low={0}
            high={1.08}
            ticksY={[1, 0.5, 0]}
            level={{ value: 0.5, name: 'half the power' }}
            law={(degrees) => realPartPower(shape, toRadians(degrees))}
            here={{ degrees: phiDegrees, value: measuredPower }}
            trail={trail}
            marks={[]}
            comparing={comparing}
            onAngle={null}
            handleLabel=""
          />
        )}
      </div>
    </FigureShell>
  )
}

export { ComplexVectorFigure }
