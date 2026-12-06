import { useId, useState } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { MathText } from '@/components/MathText.tsx'
import { SliderControl } from '@/components/SliderControl.tsx'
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
import { eigSym2 } from '@/domain/math/kernel.ts'
import {
  cosineSimilarity,
  errorPlaneAngleDeg,
  excessMse,
  identificationProblem,
  norm,
  orthogonalityResidual,
  solveWiener,
  wienerMse,
} from '@/domain/math/wiener.ts'

const W = 640
const H = 404
/** The filter plane: a square with the same scale on both taps. */
const B_LEFT = 40
const B_TOP = 12
const B_SIZE = 360
const B_RIGHT = B_LEFT + B_SIZE
const B_BOTTOM = B_TOP + B_SIZE
const RANGE = 1.5
const SCALE = B_SIZE / (2 * RANGE)
/** Side view of the input plane, right of the bowl. */
const S_LEFT = 424
const S_RIGHT = 630
/** Height of the plane seen edge-on, and where the filter output sits on it. */
const PLANE_Y = 310
const OUT_X = S_LEFT + 26
/** Drawn length of the error vector: the side view shows its angle. */
const NEEDLE = 160

const SYSTEM: readonly [number, number] = [0.8, -0.5]
const OUTPUT_NOISE = 0.35 * 0.35
/** Step size of one move along E{x e}; the arrow ends where the step lands. */
const MU = 0.5
/** Excess error of each iso-error contour. */
const LEVELS = [0.05, 0.2, 0.5, 1, 2, 3.5]

type Anchor = 'start' | 'middle' | 'end'
type Spot = { readonly x: number; readonly y: number; readonly anchor: Anchor }
type Box = {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** Room one mono character takes at the usual plot width, in viewBox units. */
const CHAR_W = 7.4
const TEXT_H = 14

function textBox(spot: Spot, chars: number): Box {
  const width = chars * CHAR_W
  const left =
    spot.anchor === 'start'
      ? spot.x
      : spot.anchor === 'middle'
        ? spot.x - width / 2
        : spot.x - width
  return {
    left,
    top: spot.y - TEXT_H + 3,
    right: left + width,
    bottom: spot.y + 3,
  }
}

function dotBox(x: number, y: number, r: number): Box {
  return { left: x - r, top: y - r, right: x + r, bottom: y + r }
}

function hits(a: Box, b: Box): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  )
}

/** The eight places a label can sit around a marker. */
function around(x: number, y: number, gap: number): Array<Spot> {
  const d = gap * 0.75
  return [
    { x: x + gap, y: y + 4, anchor: 'start' },
    { x: x - gap, y: y + 4, anchor: 'end' },
    { x, y: y - gap, anchor: 'middle' },
    { x, y: y + gap + 9, anchor: 'middle' },
    { x: x + d, y: y - d, anchor: 'start' },
    { x: x - d, y: y - d, anchor: 'end' },
    { x: x + d, y: y + d + 9, anchor: 'start' },
    { x: x - d, y: y + d + 9, anchor: 'end' },
  ]
}

/** Candidates ordered so the ones farthest from a point come first. */
function awayFrom(
  spots: ReadonlyArray<Spot>,
  px: number,
  py: number,
): Array<Spot> {
  const distance = (spot: Spot) => Math.hypot(spot.x - px, spot.y - py)
  return [...spots].sort((a, b) => distance(b) - distance(a))
}

/** First candidate that stays in the frame and touches nothing drawn so far. */
function pickSpot(
  candidates: ReadonlyArray<Spot>,
  chars: number,
  taken: ReadonlyArray<Box>,
  frame: Box,
  fallback: Spot,
): Spot {
  let best = fallback
  let bestCost = Number.POSITIVE_INFINITY
  for (const spot of candidates) {
    const box = textBox(spot, chars)
    const outside =
      box.left < frame.left ||
      box.right > frame.right ||
      box.top < frame.top ||
      box.bottom > frame.bottom
    const cost =
      taken.filter((other) => hits(box, other)).length + (outside ? 100 : 0)
    if (cost < bestCost) {
      best = spot
      bestCost = cost
    }
    if (cost === 0) {
      break
    }
  }
  return best
}

const clampTap = (value: number) => Math.min(RANGE, Math.max(-RANGE, value))
const toX = (h0: number) => B_LEFT + (h0 + RANGE) * SCALE
const toY = (h1: number) => B_BOTTOM - (h1 + RANGE) * SCALE

function ErrorBowlFigure() {
  const clipId = useId()
  const [inputCorr, setInputCorr] = useState(0.5)
  const [inputNoise, setInputNoise] = useState(0)
  const [h, setH] = useState({ h0: -0.4, h1: 0.55 })

  // Identification (slides, Example 1): x = s + w_x, d = cᵀs + w_d, with a
  // unit-power probe s whose neighbouring samples correlate by r_s(1).
  const problem = identificationProblem({
    system: SYSTEM,
    signalPower: 1,
    signalCorrelation: inputCorr,
    inputNoisePower: inputNoise,
    outputNoisePower: OUTPUT_NOISE,
  })
  const solution = solveWiener(problem)
  const hOpt0 = solution.h[0] ?? 0
  const hOpt1 = solution.h[1] ?? 0
  const taps = [h.h0, h.h1]

  const xi = wienerMse(problem, taps)
  const excess = excessMse(problem, taps, solution.h)
  const residual = orthogonalityResidual(problem, taps)
  const g0 = residual[0] ?? 0
  const g1 = residual[1] ?? 0
  const residualNorm = Math.hypot(g0, g1)
  const angle = errorPlaneAngleDeg(problem, taps, solution)
  const atBottom = residualNorm < 0.005

  const eig = eigSym2(1 + inputNoise, inputCorr, 1 + inputNoise)
  const tiltDeg = (-Math.atan2(eig.u1[1], eig.u1[0]) * 180) / Math.PI

  const shrink = norm(solution.h) / norm(SYSTEM)
  const turnDeg =
    (Math.acos(Math.min(1, cosineSimilarity(solution.h, SYSTEM))) * 180) /
    Math.PI
  const snr = inputNoise > 0 ? 1 / inputNoise : Number.POSITIVE_INFINITY

  // Screen positions.
  const px = toX(h.h0)
  const py = toY(h.h1)
  const ox = toX(hOpt0)
  const oy = toY(hOpt1)
  const cx = toX(SYSTEM[0])
  const cy = toY(SYSTEM[1])
  const systemApart = Math.hypot(cx - ox, cy - oy) > 9
  // One step h + μ E{x e}: the arrow ends where the step button lands.
  const stepH0 = h.h0 + MU * g0
  const stepH1 = h.h1 + MU * g1
  const tipX = toX(stepH0)
  const tipY = toY(stepH1)
  const arrowLength = Math.hypot(tipX - px, tipY - py)
  const ux = arrowLength > 0 ? (tipX - px) / arrowLength : 0
  const uy = arrowLength > 0 ? (tipY - py) / arrowLength : 0
  const tipInside =
    tipX > B_LEFT + 4 &&
    tipX < B_RIGHT - 4 &&
    tipY > B_TOP + 4 &&
    tipY < B_BOTTOM - 4

  // Labels are placed one after another, each clear of what is already drawn.
  const frame: Box = {
    left: B_LEFT + 3,
    top: B_TOP + 3,
    right: B_RIGHT - 3,
    bottom: B_BOTTOM - 3,
  }
  const taken: Array<Box> = [
    dotBox(px, py, 8),
    dotBox(ox, oy, 7),
    ...(systemApart ? [dotBox(cx, cy, 7)] : []),
    // The arrow itself, as a chain of small boxes one every 8 units.
    ...Array.from({ length: Math.ceil(arrowLength / 8) }, (_, i) => {
      const t = (i + 1) / Math.ceil(arrowLength / 8)
      return dotBox(px + (tipX - px) * t, py + (tipY - py) * t, 5)
    }),
  ]
  const place = (candidates: ReadonlyArray<Spot>, chars: number): Spot => {
    const spot = pickSpot(candidates, chars, taken, frame, {
      x: frame.left + 4,
      y: frame.top + 12,
      anchor: 'start',
    })
    taken.push(textBox(spot, chars))
    return spot
  }
  const cursorLabel = place(awayFrom(around(px, py, 12), tipX, tipY), 1.2)
  const optLabel = place(awayFrom(around(ox, oy, 11), px, py), 3.6)
  const systemLabel = systemApart
    ? place(awayFrom(around(cx, cy, 11), ox, oy), 1.2)
    : null
  const arrowLabel =
    arrowLength >= 20 && tipInside
      ? place(
          [
            {
              x: tipX + ux * 12,
              y: tipY + uy * 12 + 4,
              anchor: ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle',
            },
            ...around(tipX, tipY, 12),
          ],
          5.2,
        )
      : null
  const axisTip = (u: readonly [number, number], lambda: number) => {
    const reach = Math.min(
      150,
      Math.max(34, Math.sqrt(1 / Math.max(lambda, 1e-9)) * SCALE + 14),
    )
    const ends: Array<Spot> = [1, -1].flatMap((sign) =>
      [reach, reach * 0.6, reach * 1.4].map(
        (length): Spot => ({
          x: ox + sign * u[0] * length,
          y: oy - sign * u[1] * length + 4,
          anchor: 'middle',
        }),
      ),
    )
    return place(awayFrom(ends, px, py), 2.2)
  }
  const lambda1Label = axisTip(eig.u1, eig.lambda1)
  const lambda2Label = axisTip(eig.u2, eig.lambda2)

  // Side view: the error drawn at a fixed length, leaning at its true angle.
  const theta = (angle * Math.PI) / 180
  const dX = OUT_X + NEEDLE * Math.cos(theta)
  const dY = PLANE_Y - NEEDLE * Math.sin(theta)
  const footApart = dX - OUT_X > 5
  const arc = 26

  const snapToOptimum = () => {
    setH({ h0: hOpt0, h1: hOpt1 })
  }
  const stepDownhill = () => {
    setH({ h0: clampTap(stepH0), h1: clampTap(stepH1) })
  }

  return (
    <FigureShell
      title="Feel for the bottom of the bowl"
      instruction="Every point of the left panel is a 2-tap filter $\mathbf{h}$; the ellipses are iso-error contours of $\xi(\mathbf{h})$. The red arrow is $E\{\mathbf{x}e\}$, the correlation your error still has with the input: it points downhill. Drag $\mathbf{h}$ along it and watch the right panel, where the error $e$ leans over the plane of the inputs. At the bottom the arrow is gone and $e$ stands at $90^\circ$."
      controls={
        <>
          <SliderControl
            label="First tap"
            variable="h₀"
            value={h.h0}
            min={-RANGE}
            max={RANGE}
            step={0.01}
            meaning="Weight on $x(n)$. Or drag the point on the plot."
            onValueChange={(v) => {
              setH((current) => ({ ...current, h0: v }))
            }}
            format={(v) => v.toFixed(2)}
          />
          <SliderControl
            label="Second tap"
            variable="h₁"
            value={h.h1}
            min={-RANGE}
            max={RANGE}
            step={0.01}
            meaning="Weight on $x(n-1)$."
            onValueChange={(v) => {
              setH((current) => ({ ...current, h1: v }))
            }}
            format={(v) => v.toFixed(2)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={stepDownhill}>
              Step along the arrow
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={snapToOptimum}
            >
              <MathText text="Snap to $\mathbf{h}_{opt}$" />
            </Button>
          </div>
          <ControlRow>
            <div className="w-full sm:max-w-xs">
              <SliderControl
                label="Input correlation"
                variable="r_x(1)"
                value={inputCorr}
                min={0}
                max={0.9}
                step={0.02}
                meaning="0: white probe, round bowl. Large: a long, flat valley."
                onValueChange={setInputCorr}
                format={(v) => v.toFixed(2)}
              />
            </div>
            <div className="w-full sm:max-w-xs">
              <SliderControl
                label="Input noise power"
                variable="σ²_wx"
                value={inputNoise}
                min={0}
                max={2}
                step={0.05}
                meaning="Noise on the filter input, $SNR = 1/\sigma_{w_x}^2$. It pulls the bottom toward the origin."
                onValueChange={setInputNoise}
                format={(v) =>
                  v > 0
                    ? `${v.toFixed(2)} (SNR ${(1 / v).toFixed(2)})`
                    : '0 (SNR ∞)'
                }
              />
            </div>
          </ControlRow>
          <ReadoutNote>
            <MathText text="Scenario (identification): find the unknown system $\mathbf{c} = [0.8,\,-0.5]^T$ from $\mathbf{x} = \mathbf{s} + \mathbf{w}_x$ and $d = \mathbf{c}^T\mathbf{s} + w_d$, with a unit-power probe $s(n)$ and $\sigma_{w_d}^2 = 0.1225$. Each press of the step button moves $\mathbf{h}$ by $\mu\,E\{\mathbf{x}e\}$ with $\mu = 0.5$, to the tip of the arrow." />
          </ReadoutNote>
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
            label="Floor $\xi_{\min}$"
            value={formatNumber(solution.xiMin, 3)}
            tone="good"
          />
          <ReadoutRow
            label="Excess $\Delta\mathbf{h}^T\mathbf{R}_x\Delta\mathbf{h}$"
            value={formatNumber(excess, 3)}
            tone={atBottom ? 'good' : 'bad'}
          />
          <ReadoutRow
            label="$\|E\{\mathbf{x}e\}\|$, the orthogonality meter"
            value={formatNumber(residualNorm, 3)}
            tone={atBottom ? 'good' : 'bad'}
          />
          <ReadoutRow
            label="Angle of $e$ over the input plane"
            value={`${formatNumber(angle, 1)}°`}
            tone={atBottom ? 'good' : 'default'}
          />
          <ReadoutRow
            label="Eigenvalues $\lambda_1,\ \lambda_2$ of $\mathbf{R}_x$"
            value={`${formatNumber(eig.lambda1, 2)}, ${formatNumber(eig.lambda2, 2)}`}
            tone="h0"
          />
          <ReadoutRow
            label="$\mathbf{h}_{opt}$ against $\mathbf{c}$: length ratio, turn"
            value={`${formatNumber(shrink, 3)}, ${formatNumber(turnDeg, 1)}°`}
            tone="good"
          />
          <ReadoutRow
            label="White-probe theory $\frac{SNR}{SNR+1}$"
            value={
              Number.isFinite(snr) ? formatNumber(snr / (snr + 1), 3) : '1.000'
            }
          />
          <ReadoutNote>
            <MathText text="With a white probe ($r_x(1) = 0$) input noise shrinks $\mathbf{h}_{opt}$ along $\mathbf{c}$ by exactly $\frac{SNR}{SNR+1}$ and never turns it. Color the probe and each eigen-direction of $\mathbf{R}_s$ shrinks by its own $\frac{\lambda_i}{\lambda_i + \sigma_{w_x}^2}$, so the bottom leaves the ray. Without input noise $\mathbf{h}_{opt} = \mathbf{c}$ for any coloring." />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          {
            label: 'iso-error contours and principal axes of $\\mathbf{R}_x$',
            swatchClass: 'stroke-h0',
          },
          {
            label: 'your filter $\\mathbf{h}$ and its output $y$',
            swatchClass: 'fill-cursor',
            mark: 'dot',
          },
          {
            label:
              'bottom $\\mathbf{h}_{opt} = \\mathbf{R}_x^{-1}\\mathbf{r}_{xd}$',
            swatchClass: 'fill-detection',
            mark: 'dot',
          },
          {
            label: '$E\\{\\mathbf{x}e\\}$: what $e$ keeps of the input',
            swatchClass: 'stroke-false-alarm',
          },
          {
            label: 'true system $\\mathbf{c}$',
            swatchClass: 'stroke-truth',
            dash: true,
          },
        ]}
      />
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="Iso-error contours of the Wiener cost with a draggable filter, and a side view of the error leaning over the plane of the inputs"
        onDragPoint={(x, y) => {
          if (x > B_RIGHT + 10) {
            return
          }
          setH({
            h0: clampTap((x - B_LEFT) / SCALE - RANGE),
            h1: clampTap((B_BOTTOM - y) / SCALE - RANGE),
          })
        }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={B_LEFT} y={B_TOP} width={B_SIZE} height={B_SIZE} />
          </clipPath>
        </defs>
        {/* Filter plane */}
        <line
          x1={toX(0)}
          y1={B_TOP}
          x2={toX(0)}
          y2={B_BOTTOM}
          className="stroke-border"
          strokeWidth={1}
        />
        <line
          x1={B_LEFT}
          y1={toY(0)}
          x2={B_RIGHT}
          y2={toY(0)}
          className="stroke-border"
          strokeWidth={1}
        />
        <g clipPath={`url(#${clipId})`}>
          {LEVELS.map((level) => (
            <ellipse
              key={level}
              cx={ox}
              cy={oy}
              rx={Math.sqrt(level / Math.max(eig.lambda1, 1e-9)) * SCALE}
              ry={Math.sqrt(level / Math.max(eig.lambda2, 1e-9)) * SCALE}
              transform={`rotate(${tiltDeg.toFixed(2)} ${ox.toFixed(2)} ${oy.toFixed(2)})`}
              fill="none"
              className="stroke-h0"
              strokeWidth={1.1}
              opacity={0.55}
            />
          ))}
          {[eig.u1, eig.u2].map((u, index) => (
            <line
              key={index}
              x1={ox - u[0] * 2 * B_SIZE}
              y1={oy + u[1] * 2 * B_SIZE}
              x2={ox + u[0] * 2 * B_SIZE}
              y2={oy - u[1] * 2 * B_SIZE}
              className="stroke-h0"
              strokeWidth={1}
              strokeDasharray="2 4"
              opacity={0.8}
            />
          ))}
          <line
            x1={toX(0)}
            y1={toY(0)}
            x2={cx}
            y2={cy}
            className="stroke-truth"
            strokeWidth={1.2}
            strokeDasharray="4 3"
            opacity={0.6}
          />
          <line
            x1={px}
            y1={py}
            x2={ox}
            y2={oy}
            className="stroke-muted-foreground"
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={0.6}
          />
          {arrowLength > 3 ? (
            <g className="fill-false-alarm stroke-false-alarm">
              <line
                x1={px}
                y1={py}
                x2={tipX - ux * 6}
                y2={tipY - uy * 6}
                strokeWidth={2.2}
              />
              <path
                d={`M ${tipX.toFixed(1)} ${tipY.toFixed(1)} L ${(tipX - ux * 9 - uy * 4.5).toFixed(1)} ${(tipY - uy * 9 + ux * 4.5).toFixed(1)} L ${(tipX - ux * 9 + uy * 4.5).toFixed(1)} ${(tipY - uy * 9 - ux * 4.5).toFixed(1)} Z`}
                stroke="none"
              />
            </g>
          ) : null}
        </g>
        <line
          x1={B_LEFT}
          y1={B_TOP}
          x2={B_LEFT}
          y2={B_BOTTOM}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <line
          x1={B_LEFT}
          y1={B_BOTTOM}
          x2={B_RIGHT}
          y2={B_BOTTOM}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <AxisTicks
          y={B_BOTTOM}
          ticks={[-1, 0, 1].map((t) => ({
            x: toX(t),
            label: t < 0 ? `−${String(-t)}` : String(t),
          }))}
        />
        <AxisTicksY
          x={B_LEFT}
          ticks={[-1, 0, 1].map((t) => ({
            y: toY(t),
            label: t < 0 ? `−${String(-t)}` : String(t),
          }))}
        />
        <text
          x={B_RIGHT}
          y={B_BOTTOM + 28}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          h₀
        </text>
        <text
          x={B_LEFT - 8}
          y={B_TOP + 9}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          h₁
        </text>
        {systemApart ? (
          <circle
            cx={cx}
            cy={cy}
            r={4.5}
            className="fill-card stroke-truth"
            strokeWidth={1.6}
          />
        ) : null}
        <circle
          cx={ox}
          cy={oy}
          r={5}
          className="fill-detection stroke-card"
          strokeWidth={1.5}
        />
        <circle
          cx={px}
          cy={py}
          r={6.5}
          className="fill-cursor stroke-card"
          strokeWidth={1.5}
        />
        <text
          x={lambda1Label.x}
          y={lambda1Label.y}
          textAnchor={lambda1Label.anchor}
          className="plot-halo fill-h0 font-mono plot-text-sm"
        >
          λ₁
        </text>
        <text
          x={lambda2Label.x}
          y={lambda2Label.y}
          textAnchor={lambda2Label.anchor}
          className="plot-halo fill-h0 font-mono plot-text-sm"
        >
          λ₂
        </text>
        {systemLabel !== null ? (
          <text
            x={systemLabel.x}
            y={systemLabel.y}
            textAnchor={systemLabel.anchor}
            className="plot-halo fill-truth font-mono plot-text-sm"
          >
            c
          </text>
        ) : null}
        <text
          x={optLabel.x}
          y={optLabel.y}
          textAnchor={optLabel.anchor}
          className="plot-halo fill-detection font-mono plot-text-sm"
        >
          <Sym base="h" sub="opt" />
        </text>
        {arrowLabel !== null ? (
          <text
            x={arrowLabel.x}
            y={arrowLabel.y}
            textAnchor={arrowLabel.anchor}
            className="plot-halo fill-false-alarm font-mono plot-text-sm"
          >
            E{'{'}xe{'}'}
          </text>
        ) : null}
        <text
          x={cursorLabel.x}
          y={cursorLabel.y}
          textAnchor={cursorLabel.anchor}
          className="plot-halo fill-cursor font-mono plot-text"
        >
          h
        </text>

        {/* Side view of the plane spanned by x(n) and x(n−1) */}
        <line
          x1={S_LEFT - 12}
          y1={B_TOP}
          x2={S_LEFT - 12}
          y2={H - 12}
          className="stroke-border"
          strokeWidth={1}
        />
        <text
          x={S_LEFT}
          y={22}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          error e, side view
        </text>
        <text x={S_LEFT} y={48} className="fill-foreground font-mono plot-text">
          angle = {formatNumber(angle, 1)}°
        </text>
        <text
          x={S_LEFT}
          y={72}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          ξ ={' '}
          <tspan className="fill-detection">
            <Sym base="ξ" sub="min" />
          </tspan>{' '}
          + <tspan className="fill-false-alarm">Δξ</tspan>
        </text>
        <text
          x={S_LEFT}
          y={95}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          {formatNumber(xi, 2)} ={' '}
          <tspan className="fill-detection">
            {formatNumber(solution.xiMin, 2)}
          </tspan>{' '}
          +{' '}
          <tspan className="fill-false-alarm">{formatNumber(excess, 2)}</tspan>
        </text>
        <line
          x1={S_LEFT - 4}
          y1={PLANE_Y}
          x2={S_RIGHT}
          y2={PLANE_Y}
          className="stroke-muted-foreground"
          strokeWidth={1.2}
        />
        {/* Angle the error makes with the plane. */}
        <path
          d={`M ${OUT_X + arc} ${PLANE_Y} A ${arc} ${arc} 0 0 0 ${(OUT_X + arc * Math.cos(theta)).toFixed(1)} ${(PLANE_Y - arc * Math.sin(theta)).toFixed(1)}`}
          fill="none"
          className="stroke-foreground"
          strokeWidth={1}
        />
        {/* Floor: the part of e orthogonal to the inputs. */}
        <line
          x1={dX}
          y1={dY}
          x2={dX}
          y2={PLANE_Y}
          className="stroke-detection"
          strokeWidth={1.6}
          strokeDasharray="4 3"
        />
        {footApart ? (
          <path
            d={`M ${(dX - 8).toFixed(1)} ${PLANE_Y} v -8 h 8`}
            fill="none"
            className="stroke-detection"
            strokeWidth={1}
          />
        ) : null}
        {/* Excess: the part of e still inside the plane. */}
        <line
          x1={OUT_X}
          y1={PLANE_Y}
          x2={dX}
          y2={PLANE_Y}
          className="stroke-false-alarm"
          strokeWidth={3.2}
        />
        <line
          x1={OUT_X}
          y1={PLANE_Y}
          x2={dX}
          y2={dY}
          className="stroke-foreground"
          strokeWidth={2}
        />
        <circle
          cx={dX}
          cy={PLANE_Y}
          r={4}
          className="fill-detection stroke-card"
          strokeWidth={1.2}
        />
        <circle
          cx={OUT_X}
          cy={PLANE_Y}
          r={5}
          className="fill-cursor stroke-card"
          strokeWidth={1.2}
        />
        <circle
          cx={dX}
          cy={dY}
          r={4}
          className="fill-truth stroke-card"
          strokeWidth={1.2}
        />
        <text
          x={dX}
          y={dY - 9}
          textAnchor="middle"
          className="plot-halo fill-truth font-mono plot-text-sm"
        >
          d
        </text>
        <text
          x={(OUT_X + dX) / 2 - 11 * Math.sin(theta)}
          y={(PLANE_Y + dY) / 2 - 11 * Math.cos(theta) + 4}
          textAnchor="middle"
          className="plot-halo fill-foreground font-mono plot-text-sm"
        >
          e
        </text>
        <text
          x={OUT_X - 8}
          y={PLANE_Y + 19}
          className="fill-cursor font-mono plot-text-sm"
        >
          y = hᵀx
        </text>
        <text
          x={Math.min(S_RIGHT - 16, Math.max(S_LEFT + 16, dX))}
          y={PLANE_Y + 42}
          textAnchor="middle"
          className="fill-detection font-mono plot-text-sm"
        >
          <Sym base="y" sub="opt" />
        </text>
        <text
          x={S_RIGHT}
          y={PLANE_Y + 66}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          input plane
        </text>
      </Plot>
    </FigureShell>
  )
}

export { ErrorBowlFigure }
