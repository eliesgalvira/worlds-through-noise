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
import { formatNumber, niceTicks } from '@/components/figures/figure-utils.ts'
import {
  CANCELLER_REFERENCE_POWER,
  CANCELLER_XI_MIN,
  blockMeans,
  cancellerEnsemble,
  lmsMisadjustment,
  powerToDb,
} from '@/domain/math/adaptive.ts'
import type { CancellerWorld } from '@/domain/math/adaptive.ts'

const STEPS = 3000
const RUNS = 25
/** Samples averaged into each point of the learning curves. */
const BLOCK = 50

const WORLDS: ReadonlyArray<{
  readonly kind: CancellerWorld
  readonly label: string
}> = [
  { kind: 'still', label: 'Still world' },
  { kind: 'drift', label: 'Optimum drifts' },
  { kind: 'jump', label: 'Optimum jumps' },
]

/** The slider moves μ on a logarithmic scale from 0.004 to 1.6. */
const MU_MIN = 0.004
const MU_NOTCHES = 100
const muAt = (notch: number) => MU_MIN * 400 ** (notch / MU_NOTCHES)

/** E{h²(n)} of the scalar LMS stays finite below this step (Gaussian input). */
const MEAN_SQUARE_LIMIT = 2 / (3 * CANCELLER_REFERENCE_POWER)

const W = 560
const H = 200
const LEFT = 36
/** The margin on the right holds the names of the level lines. */
const RIGHT = W - 92
const TOP = 26
const BOTTOM = H - 26
const H_MIN = -0.3
const H_MAX = 2.3
const MSE_MIN = 0.6

const xOf = (n: number) => LEFT + (n / STEPS) * (RIGHT - LEFT)

function linePath(
  points: ReadonlyArray<{ readonly x: number; readonly y: number }>,
): string {
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ')
}

/** Iteration axis shared by both panels. */
function IterationAxis() {
  return (
    <>
      <line
        x1={LEFT}
        y1={BOTTOM}
        x2={RIGHT}
        y2={BOTTOM}
        className="stroke-muted-foreground"
      />
      <AxisTicks
        y={BOTTOM}
        ticks={[0, 1000, 2000].map((n) => ({
          x: xOf(n),
          label: String(n),
        }))}
      />
      <text
        x={RIGHT}
        y={BOTTOM + 14}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        sample n
      </text>
    </>
  )
}

function LmsFigure() {
  const clipId = useId()
  const [notch, setNotch] = useState(60)
  const [world, setWorld] = useState<CancellerWorld>('still')
  const [seed, setSeed] = useState(2)

  const mu = muAt(notch)
  const ensemble = useMemo(
    () => cancellerEnsemble(mu, world, STEPS, RUNS, seed),
    [mu, world, seed],
  )
  const { single, optimum, divergedRuns } = ensemble
  const { divergedAt } = single
  const misadjustment = lmsMisadjustment(mu, CANCELLER_REFERENCE_POWER)
  const theoryFloor = CANCELLER_XI_MIN * (1 + misadjustment)

  // Coefficient panel
  const yOfH = (v: number) =>
    BOTTOM -
    ((Math.min(Math.max(v, H_MIN - 1), H_MAX + 1) - H_MIN) / (H_MAX - H_MIN)) *
      (BOTTOM - TOP)
  const alive = divergedAt ?? STEPS
  const hShown = single.h.slice(0, alive)
  const beyond = hShown.filter((h) => h < H_MIN || h > H_MAX).length

  // Learning curves
  const ensembleBlocks = useMemo(
    () => blockMeans(ensemble.mse, BLOCK),
    [ensemble],
  )
  const singleBlocks = useMemo(
    () => blockMeans(single.errorPower, BLOCK),
    [single],
  )
  const plateau = ensembleBlocks.slice(-10)
  const plateauLevel = plateau.reduce((a, b) => a + b, 0) / plateau.length
  const mseMax = Math.min(Math.max(2, 1.5 * plateauLevel), 8)
  const yOfMse = (v: number) =>
    BOTTOM -
    ((Math.min(v, 2 * mseMax) - MSE_MIN) / (mseMax - MSE_MIN)) * (BOTTOM - TOP)
  const learningPath = (blocks: ReadonlyArray<number>) =>
    linePath(
      blocks.map((v, i) => ({ x: xOf((i + 0.5) * BLOCK), y: yOfMse(v) })),
    )
  const blownUp = plateauLevel > mseMax

  return (
    <FigureShell
      title="The drunken descent that never sits still"
      instruction="LMS on the two-microphone canceller: $h(n{+}1) = h(n) + \mu\,y(n)\,z(n)$, with $\mathbf{R}_y = P_y = 1$. The top panel is one run. The bottom panel is its error power and the average of 25 runs, which flattens above $\xi_{\min}$. Move $\mu$, then let the optimum drift or jump."
      controls={
        <>
          <ControlRow>
            <div className="flex flex-wrap gap-2">
              {WORLDS.map((option) => (
                <Button
                  key={option.kind}
                  type="button"
                  size="sm"
                  variant={world === option.kind ? 'secondary' : 'outline'}
                  aria-pressed={world === option.kind}
                  onClick={() => {
                    setWorld(option.kind)
                  }}
                >
                  {world === option.kind ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : null}
                  {option.label}
                </Button>
              ))}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setSeed((s) => s + 1)
              }}
            >
              New realization
            </Button>
          </ControlRow>
          <SliderControl
            label="Step size"
            variable="μ"
            value={notch}
            min={0}
            max={MU_NOTCHES}
            step={1}
            meaning="Logarithmic scale. Left: slow and clean. Right: fast, noisy, and finally unstable."
            onValueChange={setNotch}
            format={(v) => `μ = ${muAt(v).toFixed(3)}`}
          />
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Small-step theory: $\mathcal{M} \approx \frac{\mu}{2}P_y$"
            value={formatNumber(misadjustment, 3)}
            tone="good"
          />
          <ReadoutRow
            label="Exact stationary Gaussian $\mathcal M = \mu P_y/(2-3\mu P_y)$"
            value={
              mu >= MEAN_SQUARE_LIMIT
                ? 'unbounded'
                : formatNumber(
                    (mu * CANCELLER_REFERENCE_POWER) /
                      (2 - 3 * mu * CANCELLER_REFERENCE_POWER),
                    3,
                  )
            }
          />
          <ReadoutRow
            label="Measured $\mathcal{M}$, last 30% of 25 runs"
            value={
              divergedRuns > 0
                ? 'diverged'
                : formatNumber(ensemble.misadjustment, 3)
            }
            tone={divergedRuns > 0 ? 'bad' : 'h1'}
          />
          <ReadoutRow
            label="Theory: output SNR $2/\mu$"
            value={`${formatNumber(powerToDb(2 / mu), 1)} dB`}
            tone="good"
          />
          <ReadoutRow
            label="Measured output SNR"
            value={
              divergedRuns > 0
                ? 'diverged'
                : `${formatNumber(powerToDb(ensemble.outputSnr), 1)} dB`
            }
            tone={divergedRuns > 0 ? 'bad' : 'h1'}
          />
          <ReadoutRow
            label="Tracking RMSE of $h(n)$, second half"
            value={
              divergedRuns > 0
                ? 'diverged'
                : formatNumber(ensemble.trackingRmse, 3)
            }
            tone={divergedRuns > 0 ? 'bad' : 'estimate'}
          />
          <ReadoutRow
            label="Runs that blew up"
            value={`${String(divergedRuns)} of ${String(RUNS)}`}
            tone={divergedRuns > 0 ? 'bad' : 'default'}
          />
          <ReadoutNote>
            <MathText
              text={
                mu >= MEAN_SQUARE_LIMIT
                  ? 'The mean still converges for $\\mu < 2/P_y = 2$, but with Gaussian data the variance of $h(n)$ grows without limit from $\\mu = 2/(3P_y) \\approx 0.67$ on.'
                  : world === 'still'
                    ? 'The formulas assume a small step. As the step shrinks, the exact stationary misadjustment approaches $\\mu P_y/2$.'
                    : 'The formulas describe the still world. Here the measured values also contain the lag behind $h_{opt}(n)$.'
              }
            />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          {
            label: 'coefficient $h(n)$, one run',
            swatchClass: 'stroke-estimate',
          },
          {
            label: 'optimum $h_{opt}(n)$',
            swatchClass: 'stroke-truth',
            dash: true,
          },
        ]}
      />
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="LMS coefficient of one run against the true optimum"
      >
        <clipPath id={clipId}>
          <rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} />
        </clipPath>
        <text
          x={LEFT}
          y={16}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          coefficient
        </text>
        {[0, 1, 2].map((h) => (
          <line
            key={h}
            x1={LEFT}
            y1={yOfH(h)}
            x2={RIGHT}
            y2={yOfH(h)}
            className="stroke-border"
          />
        ))}
        <g clipPath={`url(#${clipId})`} fill="none">
          <path
            d={linePath(hShown.map((h, n) => ({ x: xOf(n), y: yOfH(h) })))}
            className="stroke-estimate"
            strokeWidth={1.2}
          />
          <path
            d={linePath(optimum.map((h, n) => ({ x: xOf(n), y: yOfH(h) })))}
            className="stroke-card"
            strokeWidth={4}
            opacity={0.7}
          />
          <path
            d={linePath(optimum.map((h, n) => ({ x: xOf(n), y: yOfH(h) })))}
            className="stroke-truth"
            strokeWidth={1.8}
            strokeDasharray="6 4"
          />
        </g>
        <text
          x={RIGHT + 5}
          y={yOfH(optimum[STEPS - 1] ?? 1) + 4}
          className="fill-truth font-mono plot-text-xs"
        >
          <Sym base="h" sub="opt" />
          (n)
        </text>
        {divergedAt !== null ? (
          <text
            x={RIGHT}
            y={16}
            textAnchor="end"
            className="fill-false-alarm font-mono plot-text-xs"
          >
            this run blows up at n = {divergedAt}
          </text>
        ) : beyond > 0 ? (
          <text
            x={RIGHT}
            y={16}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            {beyond} samples beyond the axis
          </text>
        ) : null}
        <AxisTicksY
          x={LEFT}
          ticks={[0, 1, 2].map((h) => ({ y: yOfH(h), label: String(h) }))}
        />
        <IterationAxis />
      </Plot>

      <div className="mt-4">
        <Legend
          items={[
            {
              label: 'error power $|z(n)|^2$, same run',
              swatchClass: 'stroke-muted-foreground/60',
            },
            {
              label: 'average of 25 runs, $\\xi(n)$',
              swatchClass: 'stroke-h1',
            },
            {
              label: 'theory floor $\\xi_{\\min}(1+\\mathcal{M})$',
              swatchClass: 'stroke-detection',
              dash: true,
            },
            {
              label: 'Wiener floor $\\xi_{\\min} = P_s$',
              swatchClass: 'stroke-truth',
            },
          ]}
        />
      </div>
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="Learning curves: one run and the average of 25 runs against the Wiener floor and the LMS floor"
      >
        <clipPath id={`${clipId}-learning`}>
          <rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} />
        </clipPath>
        <line
          x1={LEFT}
          y1={yOfMse(CANCELLER_XI_MIN)}
          x2={RIGHT}
          y2={yOfMse(CANCELLER_XI_MIN)}
          className="stroke-truth"
          strokeWidth={1.4}
        />
        <g clipPath={`url(#${clipId}-learning)`} fill="none">
          <path
            d={learningPath(singleBlocks)}
            className="stroke-muted-foreground"
            strokeWidth={1.1}
            opacity={0.55}
          />
          <path
            d={learningPath(ensembleBlocks)}
            className="stroke-h1"
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
        </g>
        <line
          x1={LEFT}
          y1={yOfMse(theoryFloor)}
          x2={RIGHT}
          y2={yOfMse(theoryFloor)}
          className="stroke-detection"
          strokeWidth={1.8}
          strokeDasharray="5 4"
        />
        <text
          x={RIGHT + 5}
          y={yOfMse(theoryFloor) - 2}
          className="fill-detection font-mono plot-text-xs"
        >
          <Sym base="ξ" sub="min" />
          (1+M)
        </text>
        <text
          x={RIGHT + 5}
          y={yOfMse(CANCELLER_XI_MIN) + 11}
          className="fill-truth font-mono plot-text-xs"
        >
          <Sym base="ξ" sub="min" /> = 1
        </text>
        {blownUp ? (
          <text
            x={RIGHT}
            y={16}
            textAnchor="end"
            className="fill-false-alarm font-mono plot-text-xs"
          >
            average off scale ↑
          </text>
        ) : null}
        <text
          x={LEFT}
          y={16}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          error power, {BLOCK}-sample means
        </text>
        <AxisTicksY
          x={LEFT}
          ticks={niceTicks(mseMax, 4)
            .filter((t) => t >= MSE_MIN)
            .map((t) => ({ y: yOfMse(t), label: String(t) }))}
        />
        <IterationAxis />
      </Plot>
    </FigureShell>
  )
}

export { LmsFigure }
