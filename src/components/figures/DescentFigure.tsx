import { useEffect, useId, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button.tsx'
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
import { linspace } from '@/domain/math/distributions.ts'
import { steepestDescent } from '@/domain/math/adaptive.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'

type BowlKind = 'round' | 'stretched'

type Bowl = {
  readonly label: string
  readonly r0: number
  readonly r1: number
  readonly hOpt: Vector2
}

/** The two linear predictors of the slides (Examples 2 and 3), Q = 2. */
const BOWLS: Readonly<Record<BowlKind, Bowl>> = {
  round: {
    label: 'Round bowl (spread 1.7)',
    r0: 5.855,
    r1: 1.535,
    hOpt: [0.5, -0.9],
  },
  stretched: {
    label: 'Stretched bowl (spread 13)',
    r0: 3.675,
    r1: 3.15,
    hOpt: [0.75, 0.125],
  },
}
const BOWL_KINDS: ReadonlyArray<BowlKind> = ['round', 'stretched']

/** Where the ball starts relative to h_opt: both modes are excited. */
const START_OFFSET: Vector2 = [-1.1, 0.525]
const startOf = (bowl: Bowl): Vector2 => [
  bowl.hOpt[0] + START_OFFSET[0],
  bowl.hOpt[1] + START_OFFSET[1],
]

const K_MAX = 60
/** The step slider runs to 1.15 times the limit 2/λ_max of the plain bowl. */
const MU_PERCENT_MAX = 115

// Bowl panel
const B = 420
const B_LEFT = 38
const B_RIGHT = B - 8
const B_TOP = 8
const B_BOTTOM = B - 34
/** Half width of the visible window, in coefficient units. */
const REACH = 1.25
const UNIT = (B_RIGHT - B_LEFT) / (2 * REACH)
/** Shallow semi-axis of each contour, in coefficient units. */
const CONTOURS = [0.2, 0.45, 0.75, 1.1, 1.5]

// The two panels beside it
const W = 470
const H = 206
const LEFT = 40
const RIGHT = W - 14
const TOP = 26
const BOTTOM = H - 30
/** Contraction factors up to this value fit the panel. */
const FACTOR_MAX = 1.4
/** Decades of |z| the mode panel shows. */
const LOG_MIN = -3
const LOG_MAX = 1

function linePath(
  points: ReadonlyArray<{ readonly x: number; readonly y: number }>,
): string {
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ')
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), hi)

function DescentFigure() {
  const clipId = useId()
  const [kind, setKind] = useState<BowlKind>('stretched')
  const [muPercent, setMuPercent] = useState(30)
  const [alpha, setAlpha] = useState(0)
  const [start, setStart] = useState<Vector2>(startOf(BOWLS.stretched))
  const [k, setK] = useState(24)
  const [running, setRunning] = useState(false)

  const bowl = BOWLS[kind]
  const plainLimit = 2 / (bowl.r0 + bowl.r1)
  const mu = (muPercent / 100) * plainLimit
  const run = useMemo(
    () =>
      steepestDescent({
        r0: bowl.r0,
        r1: bowl.r1,
        alpha,
        hOpt: bowl.hOpt,
        mu,
        start,
        steps: K_MAX,
      }),
    [bowl, alpha, mu, start],
  )

  const playing = running && k < K_MAX
  useEffect(() => {
    if (!playing) {
      return
    }
    const timer = setInterval(() => {
      setK((prev) => Math.min(prev + 1, K_MAX))
    }, 90)
    return () => {
      clearInterval(timer)
    }
  }, [playing])

  const steep = run.lambdaMax + alpha
  const shallow = run.lambdaMin + alpha
  const shown = Math.min(k, run.trajectory.length - 1)
  const visited = run.trajectory.slice(0, shown + 1)
  const here = run.trajectory[shown] ?? start
  const worstFactor = Math.max(...run.factors.map(Math.abs))
  const iterationsToOnePercent =
    worstFactor < 1 ? Math.ceil(Math.log(0.01) / Math.log(worstFactor)) : null

  // Bowl panel geometry. Far points of a diverging run are pulled in to a few
  // windows away: they stay outside the clip and the SVG stays well formed.
  const far = 6 * REACH
  const bx = (v: number) =>
    B_LEFT + (clamp(v - bowl.hOpt[0], -far, far) + REACH) * UNIT
  const by = (v: number) =>
    B_TOP + (REACH - clamp(v - bowl.hOpt[1], -far, far)) * UNIT
  const outside = (h: Vector2) =>
    Math.abs(h[0] - bowl.hOpt[0]) > REACH ||
    Math.abs(h[1] - bowl.hOpt[1]) > REACH
  const leavesAt = visited.findIndex(outside)
  // A diverging run is drawn until it has bounced out of the view; the hops
  // after that only retrace the steep axis.
  const drawn =
    run.converges || leavesAt === -1 ? visited : visited.slice(0, leavesAt + 2)
  const axisTicks = (center: number) =>
    [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].filter(
      (t) => Math.abs(t - center) < REACH - 0.08,
    )
  const tickLabel = (t: number) =>
    t < 0 ? `−${String(Math.abs(t))}` : String(t)
  const [steepAxis, shallowAxis] = run.axes
  const steepAngle = (-Math.atan2(steepAxis[1], steepAxis[0]) * 180) / Math.PI
  const regularized = alpha > 0

  // Factor panel: |1 − μ(λ + α)| against μ.
  const muEnd = (MU_PERCENT_MAX / 100) * plainLimit
  const fx = (m: number) => LEFT + (m / muEnd) * (RIGHT - LEFT)
  const fy = (f: number) =>
    BOTTOM - (Math.min(f, FACTOR_MAX) / FACTOR_MAX) * (BOTTOM - TOP)
  const factorCurve = (lambda: number) =>
    linePath(
      linspace(0, muEnd, 200).flatMap((m) => {
        const factor = Math.abs(1 - m * lambda)
        return factor <= FACTOR_MAX ? [{ x: fx(m), y: fy(factor) }] : []
      }),
    )

  // Mode panel: |z_{k,i}| in decades against k.
  const mx = (iteration: number) => LEFT + (iteration / K_MAX) * (RIGHT - LEFT)
  const my = (z: number) => {
    const log = Math.log10(Math.max(Math.abs(z), 1e-9))
    return (
      BOTTOM -
      ((clamp(log, LOG_MIN - 1, LOG_MAX + 1) - LOG_MIN) / (LOG_MAX - LOG_MIN)) *
        (BOTTOM - TOP)
    )
  }
  const modePath = (mode: 0 | 1, until: number) =>
    linePath(
      run.modes
        .slice(0, until + 1)
        .map((z, i) => ({ x: mx(i), y: my(z[mode]) })),
    )
  const inMode = (z: number) =>
    Math.abs(z) >= 10 ** LOG_MIN && Math.abs(z) <= 10 ** LOG_MAX
  const modeNow = run.modes[shown] ?? [0, 0]

  const modes = [
    {
      name: 'steep',
      lambda: steep,
      factor: run.factors[0],
      index: 0,
      stroke: 'stroke-h1',
      fill: 'fill-h1-ink',
    },
    {
      name: 'shallow',
      lambda: shallow,
      factor: run.factors[1],
      index: 1,
      stroke: 'stroke-h0',
      fill: 'fill-h0',
    },
  ] as const

  return (
    <FigureShell
      title="Roll the ball, then break the speed limit"
      instruction="Click on the bowl to drop the filter $\mathbf{h}_0$. Raise $\mu$ past $1/\lambda_{\max}$ and the ball overshoots along the steep axis while it still crawls along the shallow one. Past $2/\lambda_{\max}$ it explodes. Then add $\alpha$ and watch the bowl get rounder."
      controls={
        <>
          <ControlRow>
            <div className="flex flex-wrap gap-2">
              {BOWL_KINDS.map((option) => (
                <Button
                  key={option}
                  type="button"
                  size="sm"
                  variant={kind === option ? 'secondary' : 'outline'}
                  aria-pressed={kind === option}
                  onClick={() => {
                    setKind(option)
                    setStart(startOf(BOWLS[option]))
                  }}
                >
                  {kind === option ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : null}
                  {BOWLS[option].label}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (!playing && k >= K_MAX) {
                    setK(0)
                  }
                  setRunning(!playing)
                }}
              >
                {playing ? 'Pause' : 'Play'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setRunning(false)
                  setK((prev) => Math.min(prev + 1, K_MAX))
                }}
              >
                One step
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setRunning(false)
                  setK(0)
                }}
              >
                Back to the start
              </Button>
            </div>
          </ControlRow>
          <SliderControl
            label="Step size"
            variable="μ"
            value={muPercent}
            min={1}
            max={MU_PERCENT_MAX}
            step={1}
            meaning={`How far each hop goes. The limit $2/(\\lambda_{\\max}+\\alpha)$ is ${formatNumber(run.muMax, 3)} now.`}
            onValueChange={setMuPercent}
            format={() => `μ = ${formatNumber(mu, 3)}`}
          />
          <SliderControl
            label="Regularization"
            variable="α"
            value={alpha}
            min={0}
            max={3}
            step={0.1}
            meaning="Added to every eigenvalue: the descent uses $\mathbf{R}_x + \alpha\mathbf{I}$."
            onValueChange={setAlpha}
            format={(v) => `α = ${v.toFixed(1)}`}
          />
          <SliderControl
            label="Iterations shown"
            variable="k"
            value={k}
            min={0}
            max={K_MAX}
            step={1}
            meaning="How many hops of the same run are drawn."
            onValueChange={(v) => {
              setRunning(false)
              setK(v)
            }}
            format={(v) => `k = ${v.toFixed(0)}`}
          />
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="$\mu$ / limit $2/(\lambda_{\max}+\alpha)$"
            value={`${formatNumber(mu, 3)} / ${formatNumber(run.muMax, 3)}`}
            tone={run.converges ? 'good' : 'bad'}
          />
          <ReadoutRow
            label="Steep factor $1-\mu(\lambda_{\max}+\alpha)$"
            value={formatNumber(run.factors[0], 3)}
            tone="h1"
          />
          <ReadoutRow
            label="Shallow factor $1-\mu(\lambda_{\min}+\alpha)$"
            value={formatNumber(run.factors[1], 3)}
            tone="h0"
          />
          <ReadoutRow
            label="Hops until both modes fall to 1%"
            value={
              iterationsToOnePercent === null
                ? 'never'
                : String(iterationsToOnePercent)
            }
          />
          <ReadoutRow
            label="Spread $\frac{\lambda_{\max}+\alpha}{\lambda_{\min}+\alpha}$"
            value={formatNumber(run.spread, 2)}
          />
          <ReadoutRow
            label="Excess error now $\Delta\xi(\mathbf{h}_k)$"
            value={formatNumber(run.excess[shown] ?? Number.NaN, 4)}
            tone="cursor"
          />
          <ReadoutRow
            label="Excess at the bottom $\Delta\xi(\mathbf{h}_r)$"
            value={formatNumber(run.excessAtHReg, 4)}
          />
          <ReadoutNote>
            {run.converges
              ? regularized
                ? 'The ball rests at the bottom of the regularized bowl, not at the optimum. The last number is the error that costs.'
                : 'Without regularization both bottoms are the same point, and the excess error can go to zero.'
              : 'The steep factor is larger than 1 in size, so every hop lands farther away than the last one.'}
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          {
            label: 'error contours the ball descends',
            swatchClass: 'stroke-muted-foreground',
          },
          ...(regularized
            ? [
                {
                  label: 'true contours ($\\alpha = 0$)',
                  swatchClass: 'stroke-truth/60',
                  dash: true,
                },
              ]
            : []),
          { label: 'descent $\\mathbf{h}_k$', swatchClass: 'stroke-cursor' },
          {
            label: 'steep mode ($\\lambda_{\\max}$)',
            swatchClass: 'stroke-h1',
          },
          {
            label: 'shallow mode ($\\lambda_{\\min}$)',
            swatchClass: 'stroke-h0',
          },
        ]}
      />
      <div className="grid items-center gap-4 lg:grid-cols-2">
        <Plot
          viewW={B}
          viewH={B}
          ariaLabel={`Steepest descent after ${String(shown)} iterations over the error contours`}
          onDragPoint={(x, y) => {
            setStart([
              bowl.hOpt[0] + clamp((x - B_LEFT) / UNIT - REACH, -REACH, REACH),
              bowl.hOpt[1] + clamp(REACH - (y - B_TOP) / UNIT, -REACH, REACH),
            ])
          }}
        >
          <clipPath id={clipId}>
            <rect
              x={B_LEFT}
              y={B_TOP}
              width={B_RIGHT - B_LEFT}
              height={B_BOTTOM - B_TOP}
            />
          </clipPath>
          <g clipPath={`url(#${clipId})`}>
            {regularized
              ? CONTOURS.map((radius) => (
                  <ellipse
                    key={radius}
                    cx={bx(bowl.hOpt[0])}
                    cy={by(bowl.hOpt[1])}
                    rx={
                      radius * Math.sqrt(run.lambdaMin / run.lambdaMax) * UNIT
                    }
                    ry={radius * UNIT}
                    transform={`rotate(${steepAngle.toFixed(2)} ${bx(bowl.hOpt[0]).toFixed(1)} ${by(bowl.hOpt[1]).toFixed(1)})`}
                    fill="none"
                    className="stroke-truth/35"
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                ))
              : null}
            {CONTOURS.map((radius) => (
              <ellipse
                key={radius}
                cx={bx(run.hReg[0])}
                cy={by(run.hReg[1])}
                rx={radius * Math.sqrt(shallow / steep) * UNIT}
                ry={radius * UNIT}
                transform={`rotate(${steepAngle.toFixed(2)} ${bx(run.hReg[0]).toFixed(1)} ${by(run.hReg[1]).toFixed(1)})`}
                fill="none"
                className="stroke-muted-foreground"
                strokeWidth={1.1}
                opacity={0.65}
              />
            ))}
            {[
              { axis: steepAxis, className: 'stroke-h1' },
              { axis: shallowAxis, className: 'stroke-h0' },
            ].map(({ axis, className }) => (
              <line
                key={className}
                x1={bx(run.hReg[0] - 3 * axis[0])}
                y1={by(run.hReg[1] - 3 * axis[1])}
                x2={bx(run.hReg[0] + 3 * axis[0])}
                y2={by(run.hReg[1] + 3 * axis[1])}
                className={className}
                strokeWidth={1.3}
                opacity={0.6}
              />
            ))}
            <path
              d={linePath(drawn.map((h) => ({ x: bx(h[0]), y: by(h[1]) })))}
              fill="none"
              className="stroke-cursor"
              strokeWidth={1.8}
              strokeLinejoin="round"
            />
            {drawn.map((h, i) => (
              <circle
                key={i}
                cx={bx(h[0])}
                cy={by(h[1])}
                r={2.4}
                className="fill-cursor"
              />
            ))}
            {regularized ? (
              <circle
                cx={bx(run.hReg[0])}
                cy={by(run.hReg[1])}
                r={5}
                className="fill-detection stroke-card"
                strokeWidth={1.5}
              />
            ) : null}
            <path
              d={`M ${bx(bowl.hOpt[0])} ${by(bowl.hOpt[1]) - 6} v 12 M ${bx(bowl.hOpt[0]) - 6} ${by(bowl.hOpt[1])} h 12`}
              className="stroke-truth"
              strokeWidth={2.2}
            />
            <circle
              cx={bx(here[0])}
              cy={by(here[1])}
              r={6}
              className="fill-cursor stroke-card"
              strokeWidth={1.8}
            />
          </g>
          {regularized ? (
            <text
              x={bx(run.hReg[0]) - 9}
              y={by(run.hReg[1]) - 8}
              textAnchor="end"
              className="plot-halo fill-detection font-mono plot-text-sm"
            >
              <Sym base="h" sub="r" />
            </text>
          ) : null}
          <text
            x={bx(bowl.hOpt[0]) + 9}
            y={by(bowl.hOpt[1]) + 18}
            className="plot-halo fill-truth font-mono plot-text-sm"
          >
            <Sym base="h" sub="opt" />
          </text>
          {outside(start) ? null : (
            <text
              x={clamp(bx(start[0]), B_LEFT + 14, B_RIGHT - 14)}
              y={by(start[1]) + (by(start[1]) > B_BOTTOM - 30 ? -12 : 22)}
              textAnchor="middle"
              className="plot-halo fill-cursor font-mono plot-text-sm"
            >
              <Sym base="h" sub="0" />
            </text>
          )}
          {leavesAt === -1 ? null : (
            <text
              x={B_RIGHT - 6}
              y={B_BOTTOM - 10}
              textAnchor="end"
              className="plot-halo fill-false-alarm font-mono plot-text-sm"
            >
              leaves the view at k = {leavesAt}
            </text>
          )}
          <rect
            x={B_LEFT}
            y={B_TOP}
            width={B_RIGHT - B_LEFT}
            height={B_BOTTOM - B_TOP}
            fill="none"
            className="stroke-border"
          />
          <AxisTicks
            y={B_BOTTOM}
            ticks={axisTicks(bowl.hOpt[0]).map((t) => ({
              x: bx(t),
              label: tickLabel(t),
            }))}
          />
          <AxisTicksY
            x={B_LEFT}
            ticks={axisTicks(bowl.hOpt[1]).map((t) => ({
              y: by(t),
              label: tickLabel(t),
            }))}
          />
          <text
            x={B_RIGHT - 4}
            y={B_BOTTOM + 29}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            coefficient h(0)
          </text>
          <text
            x={B_LEFT + 6}
            y={B_TOP + 16}
            className="plot-halo fill-muted-foreground font-mono plot-text-xs"
          >
            h(1)
          </text>
        </Plot>

        <div className="grid min-w-0 gap-4">
          <Plot
            viewW={W}
            viewH={H}
            ariaLabel="Size of the contraction factor of each mode against the step size"
            onDragPoint={(x) => {
              const ratio = (x - LEFT) / (RIGHT - LEFT)
              setMuPercent(
                clamp(Math.round(ratio * MU_PERCENT_MAX), 1, MU_PERCENT_MAX),
              )
            }}
          >
            <rect
              x={LEFT}
              y={TOP}
              width={RIGHT - LEFT}
              height={fy(1) - TOP}
              className="fill-false-alarm/10"
            />
            <text
              x={LEFT}
              y={16}
              className="fill-muted-foreground font-mono plot-text-xs"
            >
              error kept per hop, |1 − μ(λ + α)|
            </text>
            <text
              x={muPercent < 35 ? fx(mu) + 8 : LEFT + 8}
              y={(TOP + fy(1)) / 2 + 4}
              className="fill-false-alarm font-mono plot-text-xs"
            >
              error grows
            </text>
            <line
              x1={LEFT}
              y1={fy(1)}
              x2={RIGHT}
              y2={fy(1)}
              className="stroke-false-alarm"
              strokeWidth={1}
            />
            <line
              x1={fx(run.muMax)}
              y1={TOP}
              x2={fx(run.muMax)}
              y2={BOTTOM}
              className="stroke-threshold"
              strokeWidth={1.4}
              strokeDasharray="5 4"
            />
            <text
              x={fx(run.muMax) - 5}
              y={TOP + 12}
              textAnchor="end"
              className="plot-halo fill-threshold font-mono plot-text-xs"
            >
              limit
            </text>
            {modes.map((mode) => (
              <path
                key={mode.name}
                d={factorCurve(mode.lambda)}
                fill="none"
                className={mode.stroke}
                strokeWidth={2}
              />
            ))}
            <line
              x1={fx(run.muOpt)}
              y1={fy(Math.abs(1 - run.muOpt * steep))}
              x2={fx(run.muOpt)}
              y2={BOTTOM}
              className="stroke-muted-foreground"
              strokeWidth={1.2}
              strokeDasharray="2 3"
            />
            <text
              x={fx(run.muOpt) + 4}
              y={BOTTOM - 6}
              className="plot-halo fill-muted-foreground font-mono plot-text-xs"
            >
              <Sym base="μ" sub="opt" />
            </text>
            <line
              x1={fx(mu)}
              y1={TOP}
              x2={fx(mu)}
              y2={BOTTOM}
              className="stroke-cursor"
              strokeWidth={2}
            />
            {modes.map((mode) => (
              <circle
                key={mode.name}
                cx={fx(mu)}
                cy={fy(Math.abs(mode.factor))}
                r={4.5}
                className={`${mode.fill} stroke-card`}
                strokeWidth={1.5}
              />
            ))}
            <line
              x1={LEFT}
              y1={BOTTOM}
              x2={RIGHT}
              y2={BOTTOM}
              className="stroke-muted-foreground"
            />
            <AxisTicksY
              x={LEFT}
              ticks={[0, 0.5, 1].map((f) => ({ y: fy(f), label: String(f) }))}
            />
            <AxisTicks
              y={BOTTOM}
              ticks={[0, 0.1, 0.2].map((m) => ({
                x: fx(m),
                label: String(m),
              }))}
            />
            <text
              x={RIGHT}
              y={BOTTOM + 14}
              textAnchor="end"
              className="fill-muted-foreground font-mono plot-text-xs"
            >
              step μ
            </text>
          </Plot>

          <Plot
            viewW={W}
            viewH={H}
            ariaLabel="Size of the error along each eigenvector against the iteration"
            onDragPoint={(x) => {
              setRunning(false)
              setK(
                clamp(
                  Math.round(((x - LEFT) / (RIGHT - LEFT)) * K_MAX),
                  0,
                  K_MAX,
                ),
              )
            }}
          >
            <clipPath id={`${clipId}-modes`}>
              <rect
                x={LEFT}
                y={TOP}
                width={RIGHT - LEFT}
                height={BOTTOM - TOP}
              />
            </clipPath>
            <text
              x={LEFT}
              y={16}
              className="fill-muted-foreground font-mono plot-text-xs"
            >
              error along each axis, |
              <Sym base="z" sub="k,i" />|
            </text>
            {[-3, -2, -1, 0, 1].map((decade) => (
              <line
                key={decade}
                x1={LEFT}
                y1={my(10 ** decade)}
                x2={RIGHT}
                y2={my(10 ** decade)}
                className="stroke-border"
                strokeWidth={1}
              />
            ))}
            <line
              x1={mx(shown)}
              y1={TOP}
              x2={mx(shown)}
              y2={BOTTOM}
              className="stroke-cursor"
              strokeWidth={1.4}
              opacity={0.7}
            />
            <g clipPath={`url(#${clipId}-modes)`}>
              {modes.map((mode) => (
                <g key={mode.name} className={mode.stroke} fill="none">
                  <path
                    d={modePath(mode.index, K_MAX)}
                    strokeWidth={1.2}
                    opacity={0.35}
                  />
                  <path d={modePath(mode.index, shown)} strokeWidth={2.2} />
                </g>
              ))}
            </g>
            {modes.map((mode) =>
              inMode(modeNow[mode.index]) ? (
                <circle
                  key={mode.name}
                  cx={mx(shown)}
                  cy={my(modeNow[mode.index])}
                  r={4.5}
                  className={`${mode.fill} stroke-card`}
                  strokeWidth={1.5}
                />
              ) : null,
            )}
            <line
              x1={LEFT}
              y1={BOTTOM}
              x2={RIGHT}
              y2={BOTTOM}
              className="stroke-muted-foreground"
            />
            <AxisTicksY
              x={LEFT}
              ticks={[
                { y: my(0.001), label: '.001' },
                { y: my(0.01), label: '.01' },
                { y: my(0.1), label: '.1' },
                { y: my(1), label: '1' },
                { y: my(10), label: '10' },
              ]}
            />
            <AxisTicks
              y={BOTTOM}
              ticks={[0, 10, 20, 30, 40].map((t) => ({
                x: mx(t),
                label: String(t),
              }))}
            />
            <text
              x={RIGHT}
              y={BOTTOM + 14}
              textAnchor="end"
              className="fill-muted-foreground font-mono plot-text-xs"
            >
              iteration k
            </text>
          </Plot>
        </div>
      </div>
    </FigureShell>
  )
}

export { DescentFigure }
