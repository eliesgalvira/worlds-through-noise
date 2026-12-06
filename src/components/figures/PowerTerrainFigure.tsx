import { useId, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button.tsx'
import { SliderControl } from '@/components/SliderControl.tsx'
import { MathText } from '@/components/MathText.tsx'
import {
  AxisTicks,
  AxisTicksY,
  ControlRow,
  FigureShell,
  Legend,
  Plot,
  ReadoutNote,
  ReadoutRow,
  Sym,
} from '@/components/figures/shared.tsx'
import { formatNumber } from '@/components/figures/figure-utils.ts'
import { lagrangeTangency } from '@/domain/math/bayesian.ts'
import { eigSym2, gaussianVector, makeRng } from '@/domain/math/kernel.ts'
import { dot, inverse2x2 } from '@/domain/math/linear-algebra.ts'
import type { Matrix2, Vector2 } from '@/domain/math/linear-algebra.ts'

type Mode = 'power' | 'codeword'

const MODES: ReadonlyArray<{ readonly mode: Mode; readonly label: string }> = [
  {
    mode: 'power',
    label: 'Output power $\\mathbf{h}^T\\mathbf{R}_x\\mathbf{h}$',
  },
  {
    mode: 'codeword',
    label:
      'Colored-noise codeword $d_M^2 = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a}$',
  },
]

const W = 560
const H = 430
const LEFT = 42
const RIGHT = W - 10
const TOP = 10
const BOTTOM = H - 36
const CX = (LEFT + RIGHT) / 2
const CY = (TOP + BOTTOM) / 2
/** viewBox units per unit of h. */
const SCALE = 108
/** Tone frequency, in cycles per sample. */
const F0 = 0.11
/** Arrow lengths, in units of h. Only the directions carry meaning. */
const OBJECTIVE_ARROW = 0.56
const CONSTRAINT_ARROW = 0.36
/** Heights of the thin contours: output power, and squared noise distance. */
const POWER_LEVELS = [0.3, 0.7, 1.3, 2.8]
const DISTANCE_LEVELS = [1, 4, 9]
const NOISE_DRAWS = 160
/** Below this the two gradients count as aligned, in degrees. */
const ALIGNED_DEG = 0.5

type Point = { readonly x: number; readonly y: number }

function toScreen([h0, h1]: Vector2): Point {
  return { x: CX + h0 * SCALE, y: CY - h1 * SCALE }
}

const scaled = ([x, y]: Vector2, k: number): Vector2 => [x * k, y * k]

const plus = (a: Vector2, b: Vector2): Vector2 => [a[0] + b[0], a[1] + b[1]]

function unit(v: Vector2): Vector2 {
  const norm = Math.hypot(v[0], v[1])
  return norm < 1e-9 ? [1, 0] : scaled(v, 1 / norm)
}

const toDegrees = (radians: number) => (radians * 180) / Math.PI

/** Arrow from a point of the plane along a unit direction. */
function Arrow({
  from,
  direction,
  length,
  stroke,
  fill,
  width,
}: {
  readonly from: Vector2
  readonly direction: Vector2
  readonly length: number
  readonly stroke: string
  readonly fill: string
  readonly width: number
}) {
  const start = toScreen(from)
  const tip = toScreen(plus(from, scaled(direction, length)))
  const neck = toScreen(plus(from, scaled(direction, length - 0.1)))
  const side = { x: direction[1] * 5.5, y: direction[0] * 5.5 }
  return (
    <>
      <line
        x1={start.x}
        y1={start.y}
        x2={neck.x}
        y2={neck.y}
        className={stroke}
        strokeWidth={width}
      />
      <path
        d={`M ${tip.x} ${tip.y} L ${neck.x + side.x} ${neck.y + side.y} L ${neck.x - side.x} ${neck.y - side.y} Z`}
        className={fill}
      />
    </>
  )
}

function PowerTerrainFigure() {
  const clipId = useId()
  const [mode, setMode] = useState<Mode>('power')
  const [amplitude, setAmplitude] = useState(1.4)
  const [sigma, setSigma] = useState(0.6)
  const [h, setH] = useState<Vector2>([1.1, 0.5])
  const [snap, setSnap] = useState(true)

  const power = mode === 'power'
  const tonePower = (amplitude * amplitude) / 2
  // Correlation matrix of two consecutive samples of a real tone plus white
  // noise. In codeword mode the same process is the noise, so it is C.
  const diagonal = tonePower + sigma * sigma
  const offDiagonal = tonePower * Math.cos(2 * Math.PI * F0)
  const matrix: Matrix2 = [
    [diagonal, offDiagonal],
    [offDiagonal, diagonal],
  ]
  const eig = eigSym2(diagonal, offDiagonal, diagonal)
  const form = power ? matrix : inverse2x2(matrix)

  const point = snap ? unit(h) : h
  const tangency = lagrangeTangency(form, point)
  const value = dot(point, tangency.gradient)
  const angleDeg = toDegrees(tangency.angle)
  const aligned = angleDeg < ALIGNED_DEG
  const round = eig.lambda1 - eig.lambda2 < 1e-6
  const normal = unit(tangency.gradient)
  const radial = unit(point)
  const directionDeg = Math.round(toDegrees(Math.atan2(point[1], point[0])))

  const cloud = useMemo(() => {
    const draws = gaussianVector(makeRng(5), 2 * NOISE_DRAWS)
    return Array.from(
      { length: NOISE_DRAWS },
      (_, i): Vector2 => [draws[2 * i] ?? 0, draws[2 * i + 1] ?? 0],
    )
  }, [])

  // hᵀMh = level is an ellipse on the eigenvectors of R (or C), with
  // semi-axes √(level/λ) for M = R and √(level·λ) for M = C⁻¹.
  const semiAxis = (level: number, lambda: number) =>
    Math.sqrt(power ? level / lambda : level * lambda) * SCALE
  const ellipseTurn = -toDegrees(Math.atan2(eig.u1[1], eig.u1[0]))
  const contour = (level: number, className: string, width: number) => (
    <ellipse
      key={`${className}${String(level)}`}
      cx={CX}
      cy={CY}
      rx={semiAxis(level, eig.lambda1)}
      ry={semiAxis(level, eig.lambda2)}
      transform={`rotate(${ellipseTurn.toFixed(2)} ${CX} ${CY})`}
      fill="none"
      className={className}
      strokeWidth={width}
    />
  )

  // Eigenvector names sit on the end of their line away from h.
  const farEnd = (u: Vector2) => scaled(u, dot(u, point) > 0 ? -1 : 1)
  const axes = [
    { sub: 'max', u: eig.u1 },
    { sub: 'min', u: eig.u2 },
  ].map(({ sub, u }) => ({
    sub,
    u,
    label: toScreen(scaled(farEnd(u), 1.4)),
  }))

  const letter = power ? 'h' : 'a'
  const matrixLatex = power ? '\\mathbf{R}_x' : '\\mathbf{C}'
  const formLatex = power ? '\\mathbf{R}_x' : '\\mathbf{C}^{-1}'
  const vectorLatex = `\\mathbf{${letter}}`

  const hPoint = toScreen(point)
  // Inside the circle and to the left of the vector: the arrows go outward.
  const letterAt = {
    x: CX + (hPoint.x - CX) * 0.6 - radial[1] * 13,
    y: CY + (hPoint.y - CY) * 0.6 - radial[0] * 13,
  }
  const objectiveTip = toScreen(plus(point, scaled(normal, OBJECTIVE_ARROW)))
  const constraintTip = toScreen(plus(point, scaled(radial, CONSTRAINT_ARROW)))
  // The ∇g name goes to the side of its arrow that ∇f does not lean to.
  const lean = radial[0] * normal[1] - radial[1] * normal[0] > 0 ? 1 : -1
  const objectiveLabel = {
    x: objectiveTip.x + normal[0] * 13,
    y: objectiveTip.y - normal[1] * 11,
  }
  const constraintLabel = {
    x: constraintTip.x + lean * radial[1] * 19,
    y: constraintTip.y + lean * radial[0] * 16,
  }
  const alongTangent = (step: number) =>
    toScreen(plus(point, [-radial[1] * step, radial[0] * step]))
  const tangentFrom = alongTangent(-0.62)
  const tangentTo = alongTangent(0.62)

  const snapTo = (u: Vector2) => {
    setSnap(true)
    // The nearer of the two ends ±u: both are stationary points.
    setH(dot(u, point) < 0 ? scaled(u, -1) : u)
  }

  const note = !snap
    ? 'Without the constraint there is nothing to balance: the value keeps growing with the length of the vector. Tick the box to walk on the circle.'
    : round
      ? `${power ? 'White noise' : 'White noise has the same power in every direction'}: the ellipses are circles, the gradients are aligned everywhere and no direction is better than another.`
      : aligned
        ? `Aligned: $${formLatex}${vectorLatex} = \\gamma${vectorLatex}$. The ellipse touches the circle without crossing it, so no small step along the circle changes the value: ${
            Math.abs(dot(eig.u1, point)) > 0.7 === power
              ? 'the maximum.'
              : 'the minimum.'
          }`
        : 'The gradients disagree, so the ellipse crosses the circle: a step along the tangent, towards the side where $\\nabla f$ leans, still raises the value.'

  return (
    <FigureShell
      title={
        power
          ? 'Walk the power terrain $P_y = \\mathbf{h}^T\\mathbf{R}_x\\mathbf{h}$'
          : 'Place the codeword where the noise is quietest'
      }
      instruction={
        power
          ? 'Every point of the plane is a 2-tap filter, and the ellipses join filters with the same output power. Drag $\\mathbf{h}$ around the unit circle and watch the two arrows: one is normal to the ellipse through $\\mathbf{h}$, the other to the circle. Find the places where they line up.'
          : 'The dots are draws of the colored noise $\\mathbf{w} \\sim \\mathcal{N}(\\mathbf{0}, \\mathbf{C})$, and the ellipses join points at the same Mahalanobis distance. The difference $\\mathbf{a}$ between two codewords has unit length. Drag it around the circle until it reaches the farthest ellipse.'
      }
      controls={
        <>
          <SliderControl
            label="Tone amplitude"
            variable="A"
            value={amplitude}
            min={0}
            max={2.5}
            step={0.05}
            meaning={
              power
                ? 'Makes the terrain steeper, mostly along $\\mathbf{u}_{\\max}$.'
                : 'An interfering tone: it stretches the noise along $\\mathbf{u}_{\\max}$.'
            }
            onValueChange={setAmplitude}
            format={(v) => v.toFixed(2)}
          />
          <SliderControl
            label="Noise level"
            variable="σ"
            value={sigma}
            min={0.2}
            max={2}
            step={0.05}
            meaning="Adds the same power $\sigma^2$ in every direction."
            onValueChange={setSigma}
            format={(v) => v.toFixed(2)}
          />
          <SliderControl
            label="Direction of the vector"
            variable={`∠${letter}`}
            value={directionDeg}
            min={-180}
            max={180}
            step={1}
            meaning="Same as dragging the rose point around the origin."
            onValueChange={(deg) => {
              const radius = Math.hypot(point[0], point[1])
              const angle = (deg * Math.PI) / 180
              setH([radius * Math.cos(angle), radius * Math.sin(angle)])
            }}
            format={(v) => `${v.toFixed(0)}°`}
          />
          <ControlRow>
            <div className="flex flex-wrap gap-2">
              {[
                { name: '\\max', u: eig.u1 },
                { name: '\\min', u: eig.u2 },
              ].map(({ name, u }) => (
                <Button
                  key={name}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    snapTo(u)
                  }}
                >
                  <MathText
                    text={`Snap to $\\mathbf{u}_{${name}}(${matrixLatex})$`}
                  />
                </Button>
              ))}
            </div>
            <label className="flex min-h-9 items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={snap}
                onChange={(event) => {
                  setSnap(event.target.checked)
                }}
              />
              <MathText
                text={`Constrain to the unit circle $\\|${vectorLatex}\\| = 1$`}
              />
            </label>
          </ControlRow>
        </>
      }
      readout={
        <>
          <ReadoutRow
            label={
              power
                ? 'Output power $f = \\mathbf{h}^T\\mathbf{R}_x\\mathbf{h}$'
                : 'Distance $f = d_M^2 = \\mathbf{a}^T\\mathbf{C}^{-1}\\mathbf{a}$'
            }
            value={formatNumber(value, 3)}
            tone="cursor"
          />
          <ReadoutRow
            label={
              power
                ? '$\\lambda_{\\max}$ (best possible on circle)'
                : '$1/\\lambda_{\\min}(\\mathbf{C})$ (best possible on circle)'
            }
            value={formatNumber(power ? eig.lambda1 : 1 / eig.lambda2, 3)}
            tone="good"
          />
          <ReadoutRow
            label="Angle between $\nabla f$ and $\nabla g$"
            value={snap ? `${formatNumber(angleDeg, 1)}°` : '—'}
          />
          <ReadoutRow
            label={`Lagrange ratio $\\gamma = ${vectorLatex}^T${formLatex}${vectorLatex} / ${vectorLatex}^T${vectorLatex}$`}
            value={formatNumber(tangency.multiplier, 3)}
          />
          <ReadoutRow
            label={
              power
                ? '$\\lambda_{\\min}$ (quietest direction)'
                : '$\\lambda_{\\min}(\\mathbf{C})$ (quietest noise)'
            }
            value={formatNumber(eig.lambda2, 3)}
          />
          <ReadoutRow
            label="Eigenvalue spread $\lambda_{\max}/\lambda_{\min}$"
            value={formatNumber(eig.lambda1 / eig.lambda2, 1)}
          />
          <ReadoutNote>
            <MathText text={note} />
          </ReadoutNote>
        </>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2">
        {MODES.map((option) => (
          <Button
            key={option.mode}
            type="button"
            size="sm"
            variant={mode === option.mode ? 'secondary' : 'outline'}
            aria-pressed={mode === option.mode}
            onClick={() => {
              setMode(option.mode)
            }}
          >
            {mode === option.mode ? (
              <Check className="size-4" aria-hidden="true" />
            ) : null}
            <MathText text={option.label} />
          </Button>
        ))}
      </div>
      <Legend
        items={[
          {
            label: power
              ? 'equal output power'
              : 'equal distance $d_M^2 = 1, 4, 9$',
            swatchClass: 'stroke-h0/50',
          },
          {
            label: `$\\nabla f \\propto ${formLatex}${vectorLatex}$, normal to the ellipse`,
            swatchClass: 'stroke-h0',
          },
          {
            label: `circle $\\|${vectorLatex}\\|=1$ and its tangent`,
            swatchClass: 'stroke-muted-foreground',
            dash: true,
          },
          {
            label: `$\\nabla g \\propto ${vectorLatex}$, normal to the circle`,
            swatchClass: 'stroke-threshold',
          },
          {
            label: `eigenvectors of $${matrixLatex}$`,
            swatchClass: 'stroke-detection',
          },
        ]}
      />
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="Contours of a quadratic form with a draggable vector on the unit circle and the gradients of the objective and of the constraint"
        onDragPoint={(x, y) => {
          setH([(x - CX) / SCALE, (CY - y) / SCALE])
        }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <path
            d={`M ${CX} ${TOP} V ${BOTTOM} M ${LEFT} ${CY} H ${RIGHT}`}
            className="stroke-border"
            strokeWidth={1}
          />
          {power
            ? null
            : cloud.map((draw) => {
                const at = toScreen(
                  plus(
                    scaled(eig.u1, Math.sqrt(eig.lambda1) * draw[0]),
                    scaled(eig.u2, Math.sqrt(eig.lambda2) * draw[1]),
                  ),
                )
                return (
                  <circle
                    key={`${String(draw[0])},${String(draw[1])}`}
                    cx={at.x}
                    cy={at.y}
                    r={1.8}
                    className="fill-muted-foreground"
                    opacity={0.45}
                  />
                )
              })}
          {(power ? POWER_LEVELS : DISTANCE_LEVELS).map((level) =>
            contour(level, 'stroke-h0/50', 1.1),
          )}
          <circle
            cx={CX}
            cy={CY}
            r={SCALE}
            fill="none"
            className="stroke-muted-foreground"
            strokeWidth={1.4}
            strokeDasharray="4 4"
          />
          {axes.map(({ sub, u }) => {
            const end = toScreen(scaled(u, 1.28))
            const start = toScreen(scaled(u, -1.28))
            return (
              <line
                key={sub}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                className="stroke-detection"
                strokeWidth={1.4}
              />
            )
          })}
          {/* The contour through the vector: crossing the circle or tangent. */}
          {contour(value, 'stroke-h0', 2)}
          {snap ? (
            <line
              x1={tangentFrom.x}
              y1={tangentFrom.y}
              x2={tangentTo.x}
              y2={tangentTo.y}
              className="stroke-muted-foreground"
              strokeWidth={1.4}
              strokeDasharray="4 4"
            />
          ) : null}
        </g>
        {axes.map(({ sub, label }) => (
          <text
            key={sub}
            x={label.x}
            y={label.y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="plot-halo fill-detection font-mono plot-text-sm"
          >
            <Sym base="u" sub={sub} />
          </text>
        ))}
        <path
          d={`M ${LEFT} ${TOP} V ${BOTTOM} H ${RIGHT}`}
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <AxisTicks
          y={BOTTOM}
          ticks={[-2, -1, 0, 1, 2].map((tick) => ({
            x: toScreen([tick, 0]).x,
            label: String(tick),
          }))}
        />
        <AxisTicksY
          x={LEFT}
          ticks={[-1, 0, 1].map((tick) => ({
            y: toScreen([0, tick]).y,
            label: String(tick),
          }))}
        />
        <text
          x={RIGHT}
          y={H - 6}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          <Sym base={letter} sub="0" />
        </text>
        <text
          x={14}
          y={TOP + 12}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          <Sym base={letter} sub="1" />
        </text>
        <line
          x1={CX}
          y1={CY}
          x2={hPoint.x}
          y2={hPoint.y}
          className="stroke-cursor"
          strokeWidth={2}
        />
        {snap ? (
          <>
            <Arrow
              from={point}
              direction={normal}
              length={OBJECTIVE_ARROW}
              stroke="stroke-h0"
              fill="fill-h0"
              width={2.2}
            />
            <Arrow
              from={point}
              direction={radial}
              length={CONSTRAINT_ARROW}
              stroke="stroke-threshold"
              fill="fill-threshold"
              width={3.2}
            />
            <text
              x={objectiveLabel.x}
              y={objectiveLabel.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="plot-halo fill-h0 font-mono plot-text-sm"
            >
              ∇f
            </text>
            <text
              x={constraintLabel.x}
              y={constraintLabel.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="plot-halo fill-threshold font-mono plot-text-sm"
            >
              ∇g
            </text>
          </>
        ) : null}
        <circle
          cx={hPoint.x}
          cy={hPoint.y}
          r={6}
          className="fill-cursor stroke-card"
          strokeWidth={1.5}
        />
        <text
          x={letterAt.x}
          y={letterAt.y}
          textAnchor="middle"
          dominantBaseline="middle"
          className="plot-halo fill-cursor font-mono plot-text"
        >
          {letter}
        </text>
      </Plot>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        <MathText
          text={
            power
              ? 'The arrows have fixed lengths: only their directions matter. With $A \\to 0$ the ellipses become circles and every unit filter gives exactly $\\sigma^2$.'
              : 'The arrows have fixed lengths: only their directions matter. The best $\\mathbf{a}$ points along the short axis of the noise, $\\mathbf{u}_{\\min}(\\mathbf{C}) = \\mathbf{u}_{\\max}(\\mathbf{C}^{-1})$.'
          }
        />
      </p>
    </FigureShell>
  )
}

export { PowerTerrainFigure }
