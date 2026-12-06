import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button.tsx'
import { MathText } from '@/components/MathText.tsx'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  FigureShell,
  Legend,
  Plot,
  ReadoutRow,
  ReadoutNote,
  AxisTicks,
} from '@/components/figures/shared.tsx'
import { formatNumber } from '@/components/figures/figure-utils.ts'
import {
  centeredSquares,
  varianceEstimatorTheory,
} from '@/domain/math/bayesian.ts'
import {
  bias,
  mse,
  populationStd,
  sampleMean,
} from '@/domain/math/estimation.ts'
import { gaussian, gaussianVector, makeRng } from '@/domain/math/kernel.ts'

const TRUTH = 0.5
const RUNS = 500
const W = 470
const H = 240
/** The estimate axis; piles grow up from it. */
const AXIS_Y = H - 44
/** Fixed rows for the two brackets, above the tallest a pile may grow. */
const MEAN_ROW = 40
const MID_ROW = 72
const PILE_CEILING = 86
/** Generous width of one monospace label character, in viewBox units. */
const LABEL_CHAR_W = 9
const X_MIN = -0.3
const X_MAX = 1.3
/** Variance of the noise in the variance race, and its estimate axis. */
const TRUE_VARIANCE = 1
const V_MIN = 0
const V_MAX = 3.5

type Task = 'mean' | 'variance'

const TASKS: ReadonlyArray<{ readonly task: Task; readonly label: string }> = [
  { task: 'mean', label: 'Mean (sample mean vs midrange)' },
  { task: 'variance', label: 'Variance ($1/N$ vs $1/(N-1)$)' },
]

/** What each task puts into the shared figure frame. */
type RaceView = {
  readonly title: string
  readonly instruction: string
  readonly controls: ReactNode
  readonly readout: ReactNode
  readonly plot: ReactNode
}

type NoiseKind = 'gaussian' | 'uniform'

type RaceResult = {
  readonly means: ReadonlyArray<number>
  readonly midranges: ReadonlyArray<number>
}

function runRace(kind: NoiseKind, n: number, seed: number): RaceResult {
  const rng = makeRng(seed)
  const means: Array<number> = []
  const midranges: Array<number> = []
  for (let run = 0; run < RUNS; run += 1) {
    let sum = 0
    let min = Infinity
    let max = -Infinity
    for (let i = 0; i < n; i += 1) {
      // Both noises have variance 1: uniform over ±√3.
      const noise =
        kind === 'gaussian' ? gaussian(rng) : (rng() * 2 - 1) * Math.sqrt(3)
      const x = TRUTH + noise
      sum += x
      min = Math.min(min, x)
      max = Math.max(max, x)
    }
    means.push(sum / n)
    midranges.push((min + max) / 2)
  }
  return { means, midranges }
}

function stats(values: ReadonlyArray<number>): { mean: number; sd: number } {
  return { mean: sampleMean(values), sd: populationStd(values) }
}

/** MSE of a pile of estimates around the truth, from its measured stats. */
function raceMse(
  { mean, sd }: { mean: number; sd: number },
  truth = TRUTH,
): number {
  return mse(bias(mean, truth), sd * sd)
}

function histogramOf(
  values: ReadonlyArray<number>,
  bins: number,
  min = X_MIN,
  max = X_MAX,
): Array<number> {
  const counts = Array.from({ length: bins }, () => 0)
  for (const v of values) {
    const index = Math.floor(((v - min) / (max - min)) * bins)
    if (index >= 0 && index < bins) {
      counts[index] = (counts[index] ?? 0) + 1
    }
  }
  return counts
}

type BracketRow = {
  readonly name: string
  readonly stat: { readonly mean: number; readonly sd: number }
  readonly y: number
  readonly stroke: string
  readonly fill: string
  /** Side of the bracket its label goes to when there is room. */
  readonly side: 'left' | 'right'
}

/** Center and ±σ of each pile, one row each, above the piles. */
function PileBrackets({
  rows,
  xOf,
  min,
  max,
}: {
  readonly rows: ReadonlyArray<BracketRow>
  readonly xOf: (v: number) => number
  readonly min: number
  readonly max: number
}) {
  return rows.map(({ name, stat, y, stroke, fill, side }) => {
    const left = xOf(Math.max(stat.mean - stat.sd, min))
    const right = xOf(Math.min(stat.mean + stat.sd, max))
    const center = xOf(stat.mean)
    const label = `${name} ±${formatNumber(stat.sd, 3)}`
    // Above the bracket when there is no room beside it.
    const labelW = label.length * LABEL_CHAR_W
    const place: { x: number; y: number; anchor: 'start' | 'end' } =
      side === 'right' && right + 6 + labelW <= W - 10
        ? { x: right + 6, y: y + 4, anchor: 'start' }
        : side === 'left' && left - 6 - labelW >= 10
          ? { x: left - 6, y: y + 4, anchor: 'end' }
          : {
              x: Math.min(Math.max(left, 12), W - 10 - labelW),
              y: y - 9,
              anchor: 'start',
            }
    return (
      <g key={name}>
        <path
          d={`M ${left} ${y - 4} V ${y + 4} M ${left} ${y} H ${right} M ${right} ${y - 4} V ${y + 4} M ${center} ${y - 6} V ${y + 6}`}
          className={stroke}
          strokeWidth={1.6}
          fill="none"
        />
        <text
          x={place.x}
          y={place.y}
          textAnchor={place.anchor}
          className={`plot-halo font-mono plot-text-xs ${fill}`}
        >
          {label}
        </text>
      </g>
    )
  })
}

/** Two histograms over one axis: the first filled, the second an outline. */
function Piles({
  filled,
  outline,
  barH,
}: {
  readonly filled: ReadonlyArray<number>
  readonly outline: ReadonlyArray<number>
  readonly barH: (count: number) => number
}) {
  const slotW = (W - 20) / filled.length
  return (
    <>
      {filled.map((count, i) => (
        <rect
          key={`m${i}`}
          x={10 + i * slotW}
          y={AXIS_Y - barH(count)}
          width={slotW * 0.9}
          height={barH(count)}
          className="fill-estimate/60"
        />
      ))}
      <path
        d={outline
          .map(
            (count, i) =>
              `${i === 0 ? 'M' : 'L'} ${(10 + i * slotW).toFixed(1)} ${(AXIS_Y - 1.5 - barH(count)).toFixed(1)} H ${(10 + (i + 1) * slotW).toFixed(1)}`,
          )
          .join(' ')}
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth={2}
      />
    </>
  )
}

function useMeanRace(): RaceView {
  const [kind, setKind] = useState<NoiseKind>('gaussian')
  const [n, setN] = useState(64)
  const [seed, setSeed] = useState(1)
  // Empty until the first run: the student predicts before seeing a pile.
  const [result, setResult] = useState<RaceResult | null>(null)

  const bins = 80
  const meanHist = histogramOf(result?.means ?? [], bins)
  const midHist = histogramOf(result?.midranges ?? [], bins)
  // One fixed count scale for every N and noise, so a pile only changes
  // when its estimator does. A pile taller than the frame is clipped and
  // prints the count of its tallest bar.
  const maxCount = RUNS * 0.2
  const barH = (count: number) =>
    Math.min(count / maxCount, 1) * (AXIS_Y - PILE_CEILING)
  const clippedPeak = (hist: ReadonlyArray<number>) => {
    const peak = Math.max(...hist)
    return peak > maxCount ? [{ count: peak, i: hist.indexOf(peak) }] : []
  }
  const meanStats = stats(result?.means ?? [])
  const midStats = stats(result?.midranges ?? [])
  const readout = (stat: { mean: number; sd: number }) =>
    result === null
      ? '—'
      : `${formatNumber(stat.mean - TRUTH, 3)}, ${formatNumber(stat.sd, 3)}`

  const xOf = (v: number) => 10 + ((v - X_MIN) / (X_MAX - X_MIN)) * (W - 20)
  const slotW = (W - 20) / bins

  const beyondAxis =
    result === null
      ? 0
      : [...result.means, ...result.midranges].filter(
          (v) => v < X_MIN || v > X_MAX,
        ).length
  // Beside the bracket on the side away from the truth line, so the line
  // never crosses the label.
  const sideOf = (stat: { mean: number }) =>
    stat.mean >= TRUTH ? 'right' : 'left'
  const bracketRows: ReadonlyArray<BracketRow> = [
    {
      name: 'mean',
      stat: meanStats,
      y: MEAN_ROW,
      stroke: 'stroke-estimate',
      fill: 'fill-estimate',
      side: sideOf(meanStats),
    },
    {
      name: 'midrange',
      stat: midStats,
      y: MID_ROW,
      stroke: 'stroke-muted-foreground',
      fill: 'fill-muted-foreground',
      side: sideOf(midStats),
    },
  ]

  const rerun = (nextKind: NoiseKind, nextN: number) => {
    const nextSeed = seed + 1
    setSeed(nextSeed)
    setResult(runRace(nextKind, nextN, nextSeed))
  }

  return {
    title: 'Race two estimators over 500 repeated experiments',
    instruction:
      'Both machines estimate the same hidden mean (dashed line) from the same data. The piles are their outputs over 500 fresh experiments. The bracket above each pile marks its center and its spread $\\pm\\sigma_{\\hat{\\theta}}$: the bias $b_{\\hat{\\theta}}$ is how far the center sits from the truth $\\theta$. Now switch the noise from Gaussian to uniform and run again.',
    controls: (
      <>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={kind === 'gaussian' ? 'secondary' : 'outline'}
            aria-pressed={kind === 'gaussian'}
            onClick={() => {
              setKind('gaussian')
              rerun('gaussian', n)
            }}
          >
            {kind === 'gaussian' ? (
              <Check className="size-4" aria-hidden="true" />
            ) : null}
            Gaussian noise
          </Button>
          <Button
            type="button"
            size="sm"
            variant={kind === 'uniform' ? 'secondary' : 'outline'}
            aria-pressed={kind === 'uniform'}
            onClick={() => {
              setKind('uniform')
              rerun('uniform', n)
            }}
          >
            {kind === 'uniform' ? (
              <Check className="size-4" aria-hidden="true" />
            ) : null}
            Uniform noise
          </Button>
        </div>
        <SliderControl
          label="Samples per experiment"
          variable="N"
          value={n}
          min={8}
          max={256}
          step={8}
          meaning="Consistency: watch the good pile tighten as $N$ grows."
          onValueChange={(v) => {
            setN(v)
            rerun(kind, v)
          }}
          format={(v) => `N = ${v.toFixed(0)}`}
        />
        <Button
          type="button"
          size="sm"
          onClick={() => {
            rerun(kind, n)
          }}
        >
          Run 500 fresh experiments
        </Button>
      </>
    ),
    readout: (
      <>
        <ReadoutRow
          label="Sample mean: $b_{\hat{\theta}}$, $\sigma_{\hat{\theta}}$ (measured)"
          value={readout(meanStats)}
          tone="estimate"
        />
        <ReadoutRow
          label="Midrange: $b_{\hat{\theta}}$, $\sigma_{\hat{\theta}}$ (measured)"
          value={readout(midStats)}
        />
        <ReadoutRow
          label="Lower MSE $= \sigma_{\hat{\theta}}^2 + b_{\hat{\theta}}^2$"
          value={
            result === null
              ? '—'
              : raceMse(meanStats) < raceMse(midStats)
                ? `mean, ${formatNumber(raceMse(meanStats), 4)}`
                : `midrange, ${formatNumber(raceMse(midStats), 4)}`
          }
        />
        <ReadoutNote>
          {kind === 'uniform' &&
          result !== null &&
          raceMse(midStats) < raceMse(meanStats)
            ? 'Both noises have variance 1. The ranking flipped with the distribution: “best estimator” is a property of the pair.'
            : 'Both noises have variance 1.'}
        </ReadoutNote>
      </>
    ),
    plot: (
      <>
        <Legend
          items={[
            {
              label: 'sample mean pile',
              swatchClass: 'fill-estimate/60',
              mark: 'square',
            },
            {
              label: 'midrange $(\\max{+}\\min)/2$ pile (outline)',
              swatchClass: 'stroke-muted-foreground',
            },
            {
              label: 'hidden truth $\\theta$',
              swatchClass: 'stroke-truth',
              dash: true,
            },
          ]}
        />
        <Plot
          viewW={W}
          viewH={H}
          ariaLabel="Histograms of two estimators' outputs over repeated experiments"
        >
          <Piles filled={meanHist} outline={midHist} barH={barH} />
          {[
            { hist: meanHist, className: 'fill-estimate' },
            { hist: midHist, className: 'fill-muted-foreground' },
          ].flatMap(({ hist, className }) =>
            clippedPeak(hist).map(({ count, i }) => (
              <text
                key={`${className}${i}`}
                x={10 + (i + 1) * slotW + 3}
                y={PILE_CEILING + 6}
                className={`plot-halo font-mono plot-text-xs ${className}`}
              >
                {count} runs, off scale ↑
              </text>
            )),
          )}
          <line
            x1={xOf(TRUTH)}
            y1={24}
            x2={xOf(TRUTH)}
            y2={AXIS_Y}
            className="stroke-truth"
            strokeWidth={1.6}
            strokeDasharray="4 4"
          />
          {result === null ? (
            <text
              x={xOf(TRUTH) + 10}
              y={AXIS_Y - 50}
              className="plot-halo fill-muted-foreground font-mono plot-text-sm"
            >
              Which pile is narrower?
            </text>
          ) : (
            <PileBrackets
              rows={bracketRows}
              xOf={xOf}
              min={X_MIN}
              max={X_MAX}
            />
          )}
          <line
            x1={10}
            y1={AXIS_Y}
            x2={W - 10}
            y2={AXIS_Y}
            className="stroke-border"
            strokeWidth={1}
          />
          <text
            x={xOf(TRUTH) + 6}
            y={16}
            className="fill-truth font-mono plot-text-sm"
          >
            θ = 0.5
          </text>
          <AxisTicks
            y={AXIS_Y}
            ticks={[0, 0.25, 0.5, 0.75, 1].map((v) => ({
              x: xOf(v),
              label: String(v),
            }))}
          />
          <text
            x={W - 12}
            y={H - 6}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-sm"
          >
            estimate θ̂ (bar height: experiments per bin)
          </text>
        </Plot>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          <MathText
            text={`Every bar counts real experiments: ${String(RUNS)} runs of $N = ${String(n)}$ samples each, no fitted curves.${beyondAxis > 0 ? ` ${String(beyondAxis)} ${beyondAxis === 1 ? 'estimate falls' : 'estimates fall'} beyond the axis.` : ''}`}
          />
        </p>
      </>
    ),
  }
}

type VariancePile = {
  readonly divisor: number
  readonly stat: { readonly mean: number; readonly sd: number }
  readonly mse: number
  readonly theory: ReturnType<typeof varianceEstimatorTheory>
}

/** One sum of squares per experiment, so every divisor sees the same data. */
function runVarianceRace(n: number, seed: number): ReadonlyArray<number> {
  const rng = makeRng(seed)
  return Array.from({ length: RUNS }, () =>
    centeredSquares(
      gaussianVector(rng, n).map((g) => Math.sqrt(TRUE_VARIANCE) * g),
    ),
  )
}

function varianceSummary(
  sums: ReadonlyArray<number>,
  n: number,
  divisor: number,
): VariancePile {
  const stat = stats(sums.map((s) => s / divisor))
  return {
    divisor,
    stat,
    mse: raceMse(stat, TRUE_VARIANCE),
    theory: varianceEstimatorTheory(n, divisor, TRUE_VARIANCE),
  }
}

function useVarianceRace(): RaceView {
  const [n, setN] = useState(6)
  const [seed, setSeed] = useState(1)
  const sums = useMemo(() => runVarianceRace(n, seed), [n, seed])

  const byN = varianceSummary(sums, n, n)
  const unbiased = varianceSummary(sums, n, n - 1)
  const byNPlus1 = varianceSummary(sums, n, n + 1)

  const bins = 70
  const hist = (divisor: number) =>
    histogramOf(
      sums.map((s) => s / divisor),
      bins,
      V_MIN,
      V_MAX,
    )
  const byNHist = hist(n)
  const unbiasedHist = hist(n - 1)
  // The tallest bar fills the frame, and the caption prints its count: the
  // piles of N = 3 and N = 64 differ too much in width to share a scale.
  const tallest = Math.max(...byNHist, ...unbiasedHist, 1)
  const barH = (count: number) => (count / tallest) * (AXIS_Y - PILE_CEILING)
  const xOf = (v: number) => 10 + ((v - V_MIN) / (V_MAX - V_MIN)) * (W - 20)
  const beyondAxis = sums.filter((s) => s / (n - 1) > V_MAX).length

  const pair = (measured: number, theory: number) =>
    `${formatNumber(measured, 3)}, ${formatNumber(theory, 3)}`
  const ranking =
    byN.mse < unbiased.mse
      ? `In these ${String(RUNS)} experiments dividing by $N$ has the smaller MSE, although it is the biased one: its pile is narrower by more than the bias costs.`
      : `In these ${String(RUNS)} experiments the unbiased pile happens to have the smaller MSE. In theory $1/N$ wins for every $N$, by less and less as $N$ grows.`

  return {
    title: 'Race two divisors over 500 repeated experiments',
    instruction:
      'Each experiment draws $N$ Gaussian samples with variance $\\sigma^2 = 1$ (dashed line), but the estimators do not know the mean, so they measure distances to the sample mean $\\bar{x}$. Both use the same sum of squares and only divide it by a different number. Lower $N$ to 3 and compare each pile with the truth, then raise it.',
    controls: (
      <>
        <SliderControl
          label="Samples per experiment"
          variable="N"
          value={n}
          min={3}
          max={64}
          step={1}
          meaning="The bias $-\sigma^2/N$ fades as $N$ grows: both estimators are consistent."
          onValueChange={setN}
          format={(v) => `N = ${v.toFixed(0)}`}
        />
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setSeed((s) => s + 1)
          }}
        >
          Run 500 fresh experiments
        </Button>
      </>
    ),
    readout: (
      <>
        <ReadoutRow
          label="$1/N$: bias measured, theory $-\sigma^2/N$"
          value={pair(byN.stat.mean - TRUE_VARIANCE, byN.theory.bias)}
          tone="estimate"
        />
        <ReadoutRow
          label="$1/N$: std measured, theory $\sqrt{2(N-1)}\,\sigma^2/N$"
          value={pair(byN.stat.sd, Math.sqrt(byN.theory.variance))}
          tone="estimate"
        />
        <ReadoutRow
          label="$1/N$: MSE measured, theory"
          value={pair(byN.mse, byN.theory.mse)}
          tone="estimate"
        />
        <ReadoutRow
          label="$1/(N+1)$: MSE measured, theory"
          value={pair(byNPlus1.mse, byNPlus1.theory.mse)}
        />
        <ReadoutRow
          label="$1/(N-1)$: bias measured, theory $0$"
          value={pair(unbiased.stat.mean - TRUE_VARIANCE, unbiased.theory.bias)}
        />
        <ReadoutRow
          label="$1/(N-1)$: std measured, theory $\sqrt{2/(N-1)}\,\sigma^2$"
          value={pair(unbiased.stat.sd, Math.sqrt(unbiased.theory.variance))}
        />
        <ReadoutRow
          label="$1/(N-1)$: MSE measured, theory"
          value={pair(unbiased.mse, unbiased.theory.mse)}
        />
        <ReadoutNote>
          <MathText
            text={`${ranking} The divisor with the lowest theoretical MSE for Gaussian data is $N + 1$.`}
          />
        </ReadoutNote>
      </>
    ),
    plot: (
      <>
        <Legend
          items={[
            {
              label: 'divide by $N$ pile',
              swatchClass: 'fill-estimate/60',
              mark: 'square',
            },
            {
              label: 'divide by $N-1$ pile (outline)',
              swatchClass: 'stroke-muted-foreground',
            },
            {
              label: 'true variance $\\sigma^2$',
              swatchClass: 'stroke-truth',
              dash: true,
            },
          ]}
        />
        <Plot
          viewW={W}
          viewH={H}
          ariaLabel="Histograms of the variance estimates obtained by dividing by N and by N minus 1"
        >
          <Piles filled={byNHist} outline={unbiasedHist} barH={barH} />
          <line
            x1={xOf(TRUE_VARIANCE)}
            y1={24}
            x2={xOf(TRUE_VARIANCE)}
            y2={AXIS_Y}
            className="stroke-truth"
            strokeWidth={1.6}
            strokeDasharray="4 4"
          />
          <PileBrackets
            rows={[
              {
                name: `1/N ${formatNumber(byN.stat.mean, 2)}`,
                stat: byN.stat,
                y: MEAN_ROW,
                stroke: 'stroke-estimate',
                fill: 'fill-estimate',
                side: 'right',
              },
              {
                name: `1/(N−1) ${formatNumber(unbiased.stat.mean, 2)}`,
                stat: unbiased.stat,
                y: MID_ROW,
                stroke: 'stroke-muted-foreground',
                fill: 'fill-muted-foreground',
                side: 'right',
              },
            ]}
            xOf={xOf}
            min={V_MIN}
            max={V_MAX}
          />
          <line
            x1={10}
            y1={AXIS_Y}
            x2={W - 10}
            y2={AXIS_Y}
            className="stroke-border"
            strokeWidth={1}
          />
          <text
            x={xOf(TRUE_VARIANCE) + 6}
            y={16}
            className="fill-truth font-mono plot-text-sm"
          >
            σ² = {TRUE_VARIANCE}
          </text>
          <AxisTicks
            y={AXIS_Y}
            ticks={[0, 0.5, 1, 1.5, 2, 2.5, 3].map((v) => ({
              x: xOf(v),
              label: String(v),
            }))}
          />
          <text
            x={W - 12}
            y={H - 6}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-sm"
          >
            estimate (bar height: experiments per bin)
          </text>
        </Plot>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          <MathText
            text={`The sample mean is the point with the smallest sum of squared distances to the data, so distances to $\\bar{x}$ come out too short: the sum averages $(N-1)\\sigma^2$, not $N\\sigma^2$. The tallest bar counts ${String(tallest)} experiments.${beyondAxis > 0 ? ` ${String(beyondAxis)} $1/(N-1)$ ${beyondAxis === 1 ? 'estimate falls' : 'estimates fall'} beyond the axis.` : ''}`}
          />
        </p>
      </>
    ),
  }
}

function EstimatorRaceFigure() {
  const [task, setTask] = useState<Task>('mean')
  // Both races keep their settings while the other one is on screen.
  const meanRace = useMeanRace()
  const varianceRace = useVarianceRace()
  const view = task === 'mean' ? meanRace : varianceRace

  return (
    <FigureShell
      title={view.title}
      instruction={view.instruction}
      controls={view.controls}
      readout={view.readout}
    >
      <div className="mb-3 flex flex-wrap gap-2">
        {TASKS.map((option) => (
          <Button
            key={option.task}
            type="button"
            size="sm"
            variant={task === option.task ? 'secondary' : 'outline'}
            aria-pressed={task === option.task}
            onClick={() => {
              setTask(option.task)
            }}
          >
            {task === option.task ? (
              <Check className="size-4" aria-hidden="true" />
            ) : null}
            <MathText text={option.label} />
          </Button>
        ))}
      </div>
      {view.plot}
    </FigureShell>
  )
}

export { EstimatorRaceFigure }
