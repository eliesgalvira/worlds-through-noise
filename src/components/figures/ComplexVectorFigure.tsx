import { useId, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { MathText } from '@/components/MathText.tsx'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  AxisTicks,
  AxisTicksY,
  FigureShell,
  Legend,
  Plot,
  ReadoutNote,
  ReadoutRow,
} from '@/components/figures/shared.tsx'
import { formatNumber } from '@/components/figures/figure-utils.ts'
import {
  pseudoVariance,
  rotateSpread,
  sampleSecondMoments,
} from '@/domain/math/bayesian.ts'
import type { ComplexNumber, ComplexSpread } from '@/domain/math/bayesian.ts'
import { linspace, normalPdf } from '@/domain/math/distributions.ts'
import { eigSym2, gaussianVector, makeRng } from '@/domain/math/kernel.ts'

const DRAWS = 260
/** σ_z² = E|z|², split between the real and the imaginary part. */
const TOTAL_POWER = 1

const W = 300
const H = 404
// Complex plane, with one unit of length on both axes.
const LEFT = 32
const RIGHT = W - 10
const TOP = 10
const REACH = 2.6
const UNIT = (RIGHT - LEFT) / (2 * REACH)
const PLANE_BOTTOM = TOP + 2 * REACH * UNIT
const CX = (LEFT + RIGHT) / 2
const CY = (TOP + PLANE_BOTTOM) / 2
/** Radius of the rotation handle: outside the 2σ ellipse in most states. */
const HANDLE_R = 2.3
// Histogram of the real part, on the same horizontal axis.
const HIST_TOP = PLANE_BOTTOM + 14
const HIST_BOTTOM = H - 34
const BINS = 26
const BIN_WIDTH = (2 * REACH) / BINS

// Power split against the rotation angle
const SPLIT_LEFT = 34
const SPLIT_RIGHT = W - 14
const SPLIT_TOP = 30
const SPLIT_BOTTOM = H - 34

const planeX = (u: number) => CX + u * UNIT
const planeY = (v: number) => CY - v * UNIT
const splitX = (deg: number) =>
  SPLIT_LEFT + (deg / 360) * (SPLIT_RIGHT - SPLIT_LEFT)
const splitY = (power: number) =>
  SPLIT_BOTTOM - (power / TOTAL_POWER) * (SPLIT_BOTTOM - SPLIT_TOP)

const toRadians = (deg: number) => (deg * Math.PI) / 180

/** Colors a pair of independent unit Gaussians, then multiplies by e^{jφ}. */
function drawFrom(
  spread: ComplexSpread,
  phi: number,
  [g, w]: readonly [number, number],
): ComplexNumber {
  const u = Math.sqrt(spread.varRe) * g
  const v =
    Math.sqrt(spread.varIm) *
    (spread.rho * g + Math.sqrt(1 - spread.rho * spread.rho) * w)
  return {
    re: u * Math.cos(phi) - v * Math.sin(phi),
    im: u * Math.sin(phi) + v * Math.cos(phi),
  }
}

const magnitude = ({ re, im }: ComplexNumber) => Math.hypot(re, im)

function ComplexVectorFigure() {
  const clipId = useId()
  const [balance, setBalance] = useState(0.8)
  const [rho, setRho] = useState(0.4)
  const [phiDeg, setPhiDeg] = useState(30)
  const [seed, setSeed] = useState(4)

  const phi = toRadians(phiDeg)
  const spread: ComplexSpread = {
    varRe: balance * TOTAL_POWER,
    varIm: (1 - balance) * TOTAL_POWER,
    rho,
  }
  const turned = rotateSpread(spread, phi)
  const pseudo = magnitude(pseudoVariance(spread))
  const circular = pseudo < 1e-9

  const noise = useMemo(() => {
    const raw = gaussianVector(makeRng(seed), 2 * DRAWS)
    return Array.from({ length: DRAWS }, (_, i): readonly [number, number] => [
      raw[2 * i] ?? 0,
      raw[2 * i + 1] ?? 0,
    ])
  }, [seed])
  const draws = noise.map((pair) => drawFrom(spread, phi, pair))
  const measured = sampleSecondMoments(draws)
  const outside = draws.filter(
    (z) => Math.abs(z.re) > REACH || Math.abs(z.im) > REACH,
  ).length

  // Covariance ellipse of (Re, Im) after the rotation.
  const eig = eigSym2(
    turned.varRe,
    turned.rho * Math.sqrt(turned.varRe * turned.varIm),
    turned.varIm,
  )
  const ellipseTurn = (-Math.atan2(eig.u1[1], eig.u1[0]) * 180) / Math.PI

  const counts = Array.from({ length: BINS }, () => 0)
  for (const z of draws) {
    const bin = Math.floor((z.re + REACH) / BIN_WIDTH)
    if (bin >= 0 && bin < BINS) {
      counts[bin] = (counts[bin] ?? 0) + 1
    }
  }
  const histogram = counts.map((count) => count / (DRAWS * BIN_WIDTH))
  const realStd = Math.sqrt(turned.varRe)
  const tallest = Math.max(...histogram, normalPdf(0, 0, realStd))
  const histY = (density: number) =>
    HIST_BOTTOM - (density / tallest) * (HIST_BOTTOM - HIST_TOP)
  const marginal = linspace(-REACH, REACH, 160)
    .map(
      (u, i) =>
        `${i === 0 ? 'M' : 'L'} ${planeX(u).toFixed(1)} ${histY(normalPdf(u, 0, realStd)).toFixed(1)}`,
    )
    .join(' ')

  const splitCurve = linspace(0, 360, 121)
    .map(
      (deg) =>
        `L ${splitX(deg).toFixed(1)} ${splitY(rotateSpread(spread, toRadians(deg)).varRe).toFixed(1)}`,
    )
    .join(' ')
  // The dot's number goes to the side with room, off the curve's crest.
  const dotX = splitX(phiDeg)
  const dotY = splitY(turned.varRe)
  const dotLabelLeft = phiDeg > 200
  const dotLabelY = turned.varRe > 0.5 ? dotY - 12 : dotY + 20

  const handle = {
    x: planeX(HANDLE_R * Math.cos(phi)),
    y: planeY(HANDLE_R * Math.sin(phi)),
  }

  return (
    <FigureShell
      title="Turn a complex variable and watch its real part"
      instruction="Each dot is one draw of $z = u + jv$, with total power $\sigma_z^2 = 1$. Drag the rose handle to multiply every draw by $e^{j\phi}$ and watch the histogram of $\mathrm{Re}\{z\}$ breathe. Then make the variable circular and turn it again."
      controls={
        <>
          <SliderControl
            label="Variance balance"
            variable="σ_u²/σ_z²"
            value={balance}
            min={0.1}
            max={0.9}
            step={0.05}
            meaning="Share of the power in the real part. At $0.5$ both parts have $\sigma_z^2/2$."
            onValueChange={setBalance}
            format={(v) => v.toFixed(2)}
          />
          <SliderControl
            label="Real–imaginary correlation"
            variable="ρ_uv"
            value={rho}
            min={-0.85}
            max={0.85}
            step={0.05}
            meaning="At $0$ knowing the real part says nothing about the imaginary part."
            onValueChange={setRho}
            format={(v) => v.toFixed(2)}
          />
          <SliderControl
            label="Phase rotation"
            variable="φ"
            value={phiDeg}
            min={0}
            max={360}
            step={1}
            meaning="Multiplies every draw by $e^{j\phi}$: an unknown carrier phase, for instance."
            onValueChange={setPhiDeg}
            format={(v) => `${v.toFixed(0)}°`}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setBalance(0.5)
                setRho(0)
              }}
            >
              <MathText text="Make circular ($\mathcal{CN}$)" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setSeed((s) => s + 1)
              }}
            >
              Draw fresh samples
            </Button>
          </div>
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Pseudo-variance $|E\{z^2\}|$ (model)"
            value={formatNumber(pseudo, 3)}
            tone={circular ? 'good' : 'bad'}
          />
          <ReadoutRow
            label={`$|\\hat{E}\\{z^2\\}|$ measured on ${String(DRAWS)} draws`}
            value={formatNumber(magnitude(measured.pseudo), 3)}
          />
          <ReadoutRow
            label="$\mathrm{Var}(\mathrm{Re}\{e^{j\phi}z\})$ (model)"
            value={formatNumber(turned.varRe, 3)}
            tone="cursor"
          />
          <ReadoutRow
            label="Power $E\{|z|^2\}$: model, measured"
            value={`${formatNumber(TOTAL_POWER, 3)}, ${formatNumber(measured.power, 3)}`}
          />
          <ReadoutNote>
            <MathText
              text={
                circular
                  ? 'Circular: $E\\{z^2\\} = 0$, the cloud looks the same from every angle and the real part keeps $\\sigma_z^2/2$. The measured value is small but not zero, because it averages a finite number of draws.'
                  : 'Not circular: the rotation moves power between the real and the imaginary part, but neither the total power nor $|E\\{z^2\\}|$ changes.'
              }
            />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          {
            label: `${String(DRAWS)} draws of $e^{j\\phi}z$`,
            swatchClass: 'fill-muted-foreground',
            mark: 'dot',
          },
          {
            label:
              'model: $1\\sigma$ and $2\\sigma$ ellipses, density and power',
            swatchClass: 'stroke-h0',
          },
          { label: 'rotation $\\phi$', swatchClass: 'stroke-cursor' },
          {
            label: 'half the power, $\\sigma_z^2/2$',
            swatchClass: 'stroke-threshold',
            dash: true,
          },
        ]}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        <Plot
          viewW={W}
          viewH={H}
          ariaLabel="Draws of a complex Gaussian variable in the complex plane, with the histogram of their real part underneath"
          onDragPoint={(x, y) => {
            const deg = (Math.atan2(CY - y, x - CX) * 180) / Math.PI
            setPhiDeg(Math.round((deg + 360) % 360))
          }}
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                x={LEFT}
                y={TOP}
                width={RIGHT - LEFT}
                height={PLANE_BOTTOM - TOP}
              />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            <path
              d={`M ${CX} ${TOP} V ${PLANE_BOTTOM} M ${LEFT} ${CY} H ${RIGHT}`}
              className="stroke-border"
              strokeWidth={1}
            />
            {draws.map((z, i) => (
              <circle
                key={i}
                cx={planeX(z.re)}
                cy={planeY(z.im)}
                r={1.8}
                className="fill-muted-foreground"
                opacity={0.55}
              />
            ))}
            {[1, 2].map((k) => (
              <ellipse
                key={k}
                cx={CX}
                cy={CY}
                rx={k * Math.sqrt(eig.lambda1) * UNIT}
                ry={k * Math.sqrt(eig.lambda2) * UNIT}
                transform={`rotate(${ellipseTurn.toFixed(2)} ${CX} ${CY})`}
                fill="none"
                className="stroke-h0"
                strokeWidth={k === 1 ? 2 : 1.3}
              />
            ))}
          </g>
          <path
            d={`M ${LEFT} ${TOP} V ${PLANE_BOTTOM} H ${RIGHT}`}
            fill="none"
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <AxisTicksY
            x={LEFT}
            ticks={[-2, -1, 0, 1, 2].map((v) => ({
              y: planeY(v),
              label: String(v),
            }))}
          />
          <text
            x={CX + 5}
            y={TOP + 12}
            className="plot-halo fill-muted-foreground font-mono plot-text-xs"
          >
            Im
          </text>
          <line
            x1={CX}
            y1={CY}
            x2={handle.x}
            y2={handle.y}
            className="stroke-cursor"
            strokeWidth={1.8}
          />
          <circle
            cx={handle.x}
            cy={handle.y}
            r={6}
            className="fill-cursor stroke-card"
            strokeWidth={1.5}
          />
          {histogram.map((density, i) => (
            <rect
              key={i}
              x={planeX(-REACH + i * BIN_WIDTH) + 0.5}
              y={histY(density)}
              width={BIN_WIDTH * UNIT - 1}
              height={HIST_BOTTOM - histY(density)}
              className="fill-muted-foreground"
              opacity={0.4}
            />
          ))}
          <path
            d={marginal}
            fill="none"
            className="stroke-h0"
            strokeWidth={1.8}
          />
          <line
            x1={LEFT}
            y1={HIST_BOTTOM}
            x2={RIGHT}
            y2={HIST_BOTTOM}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <AxisTicks
            y={HIST_BOTTOM}
            ticks={[-2, -1, 0, 1, 2].map((v) => ({
              x: planeX(v),
              label: String(v),
            }))}
          />
          <text
            x={RIGHT}
            y={H - 6}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            Re, with its histogram
          </text>
        </Plot>
        <Plot
          viewW={W}
          viewH={H}
          ariaLabel="Share of the power in the real part against the rotation angle"
          onDragPoint={(x) => {
            const deg = ((x - SPLIT_LEFT) / (SPLIT_RIGHT - SPLIT_LEFT)) * 360
            setPhiDeg(Math.round(Math.min(Math.max(deg, 0), 360)))
          }}
        >
          <path
            d={`M ${SPLIT_LEFT} ${SPLIT_BOTTOM} ${splitCurve} L ${SPLIT_RIGHT} ${SPLIT_BOTTOM} Z`}
            className="fill-h0"
            opacity={0.12}
          />
          <line
            x1={SPLIT_LEFT}
            y1={splitY(TOTAL_POWER)}
            x2={SPLIT_RIGHT}
            y2={splitY(TOTAL_POWER)}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <line
            x1={SPLIT_LEFT}
            y1={splitY(TOTAL_POWER / 2)}
            x2={SPLIT_RIGHT}
            y2={splitY(TOTAL_POWER / 2)}
            className="stroke-threshold"
            strokeWidth={1.6}
            strokeDasharray="5 3"
          />
          <path
            d={splitCurve.replace('L', 'M')}
            fill="none"
            className="stroke-h0"
            strokeWidth={2}
          />
          <path
            d={`M ${SPLIT_LEFT} ${SPLIT_TOP} V ${SPLIT_BOTTOM} H ${SPLIT_RIGHT}`}
            fill="none"
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <line
            x1={dotX}
            y1={SPLIT_TOP}
            x2={dotX}
            y2={SPLIT_BOTTOM}
            className="stroke-cursor"
            strokeWidth={1.4}
          />
          <circle
            cx={dotX}
            cy={dotY}
            r={5}
            className="fill-cursor stroke-card"
            strokeWidth={1.5}
          />
          <text
            x={dotLabelLeft ? dotX - 8 : dotX + 8}
            y={dotLabelY}
            textAnchor={dotLabelLeft ? 'end' : 'start'}
            className="plot-halo fill-cursor font-mono plot-text-sm"
          >
            {formatNumber(turned.varRe, 2)}
          </text>
          <AxisTicksY
            x={SPLIT_LEFT}
            ticks={[0, 0.5, 1].map((v) => ({ y: splitY(v), label: String(v) }))}
          />
          <text
            x={8}
            y={16}
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            power below the curve: real, above: imaginary
          </text>
          <AxisTicks
            y={SPLIT_BOTTOM}
            ticks={[0, 90, 180, 270, 360].map((deg) => ({
              x: splitX(deg),
              label: `${String(deg)}°`,
            }))}
          />
          <text
            x={SPLIT_RIGHT}
            y={H - 6}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            rotation φ
          </text>
        </Plot>
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        <MathText
          text={`The histogram is rescaled to fill its strip: read its width, not its height.${outside > 0 ? ` ${String(outside)} ${outside === 1 ? 'draw falls' : 'draws fall'} outside the frame.` : ''}`}
        />
      </p>
    </FigureShell>
  )
}

export { ComplexVectorFigure }
