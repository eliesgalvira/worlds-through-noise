import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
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
  Sym,
} from '@/components/figures/shared.tsx'
import { formatNumber, niceTicks } from '@/components/figures/figure-utils.ts'
import {
  bernoulliPosterior,
  betaPdf,
  boundedLevelPosterior,
  posteriorSquaredError,
} from '@/domain/math/bayesian.ts'
import type { PosteriorSummary } from '@/domain/math/bayesian.ts'
import { linspace, normalPdf } from '@/domain/math/distributions.ts'
import { normalNormalPosterior } from '@/domain/math/estimation.ts'

type ModelKind = 'bernoulli' | 'bounded' | 'gaussian'

const MODELS: ReadonlyArray<{
  readonly kind: ModelKind
  readonly label: string
}> = [
  { kind: 'bernoulli', label: 'Yes/no trials' },
  { kind: 'bounded', label: 'Bounded voltage' },
  { kind: 'gaussian', label: 'Gaussian prior' },
]

const INSTRUCTION: Readonly<Record<ModelKind, string>> = {
  bernoulli:
    'Each of $N$ vaccinated people either falls ill (1) or not (0), and $\\theta$ is the probability of falling ill. Drag the rose marker to change how many ones you observed, then reshape the prior, and watch where the peak and the balance point of the posterior go.',
  bounded:
    'You average $N$ noisy readings of a DC voltage ($\\sigma = 2$ V each) in a circuit fed by $V_G = 5$ V, so the true value cannot leave $[0, V_G]$. Drag the measured mean $\\bar{x}$ past a wall and compare the two estimates.',
  gaussian:
    'The same voltmeter readings, but the prior is now a Gaussian bell centred at 2.5 V instead of a box with walls. Drag the measured mean $\\bar{x}$ anywhere and try to pull the peak and the balance point apart.',
}

const PRIORS: ReadonlyArray<{
  readonly label: string
  readonly alpha: number
  readonly beta: number
}> = [
  { label: 'Uniform Beta(1, 1)', alpha: 1, beta: 1 },
  { label: 'Decreasing Beta(1, 2)', alpha: 1, beta: 2 },
  { label: 'Skeptical Beta(2, 6)', alpha: 2, beta: 6 },
]

/** Supply voltage of the resistive circuit, and noise of one reading. */
const V_G = 5
const READING_STD = 2
const GAUSSIAN_PRIOR_MEAN = 2.5
/** Range of the measured mean, and of the voltage axis around it. */
const MEASURED_MIN = -1.5
const MEASURED_MAX = 6.5
const VOLT_AXIS = { min: -2, max: 7 }

const W = 600
const H = 334
const LEFT = 42
const RIGHT = W - 12
const TOP = 28
const AXIS_Y = 224
/**
 * One row per estimate under the axis, so their labels never meet. The
 * fulcrum comes first, closest to the curve it balances.
 */
const ROW_MMSE = AXIS_Y + 54
const ROW_MAP = AXIS_Y + 76
const ROW_ML = AXIS_Y + 98
/** Generous width of the longest row label at phone size, in viewBox units. */
const LABEL_W = 275

type Scene = {
  readonly axis: { readonly min: number; readonly max: number }
  readonly ticks: ReadonlyArray<number>
  readonly axisTitle: string
  /** Where the prior, and so the posterior, is not zero. */
  readonly support: { readonly min: number; readonly max: number }
  readonly prior: (theta: number) => number
  readonly priorPeak: number
  readonly likelihood: (theta: number) => number
  readonly posterior: (theta: number) => number
  readonly summary: PosteriorSummary
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), hi)

const VOLT_TICKS = [-1, 0, 1, 2, 3, 4, 5, 6]

function bernoulliScene(
  trials: number,
  ones: number,
  alpha: number,
  beta: number,
): Scene {
  const { a, b, ...summary } = bernoulliPosterior({ trials, ones, alpha, beta })
  const prior = (t: number) => betaPdf(t, alpha, beta)
  return {
    axis: { min: 0, max: 1 },
    ticks: [0, 0.25, 0.5, 0.75, 1],
    axisTitle: 'probability θ of a one',
    support: { min: 0, max: 1 },
    prior,
    priorPeak: Math.max(...linspace(0, 1, 101).map(prior)),
    // θᵏ(1−θ)ᴺ⁻ᵏ rescaled to unit area is a Beta density itself.
    likelihood: (t) => betaPdf(t, ones + 1, trials - ones + 1),
    posterior: (t) => betaPdf(t, a, b),
    summary,
  }
}

function boundedScene(measured: number, sd: number): Scene {
  const { density, ...summary } = boundedLevelPosterior({
    measured,
    sd,
    low: 0,
    high: V_G,
  })
  return {
    axis: VOLT_AXIS,
    ticks: VOLT_TICKS,
    axisTitle: 'voltage θ (V)',
    support: { min: 0, max: V_G },
    prior: () => 1 / V_G,
    priorPeak: 1 / V_G,
    likelihood: (t) => normalPdf(t, measured, sd),
    posterior: density,
    summary,
  }
}

function gaussianScene(measured: number, sd: number, priorSd: number): Scene {
  const post = normalNormalPosterior({
    priorMean: GAUSSIAN_PRIOR_MEAN,
    priorSd,
    likelihoodMean: measured,
    likelihoodSd: sd,
  })
  return {
    axis: VOLT_AXIS,
    ticks: VOLT_TICKS,
    axisTitle: 'voltage θ (V)',
    support: VOLT_AXIS,
    prior: (t) => normalPdf(t, GAUSSIAN_PRIOR_MEAN, priorSd),
    priorPeak: normalPdf(0, 0, priorSd),
    likelihood: (t) => normalPdf(t, measured, sd),
    posterior: (t) => normalPdf(t, post.mean, post.sd),
    summary: {
      ml: measured,
      map: post.mean,
      mmse: post.mean,
      variance: post.sd * post.sd,
    },
  }
}

function BayesianPosteriorFigure() {
  const [kind, setKind] = useState<ModelKind>('bernoulli')
  const [trials, setTrials] = useState(6)
  const [chosenOnes, setChosenOnes] = useState(5)
  const [alpha, setAlpha] = useState(1)
  const [beta, setBeta] = useState(2)
  const [measured, setMeasured] = useState(4.2)
  const [readings, setReadings] = useState(4)
  const [priorSd, setPriorSd] = useState(1)

  const ones = Math.min(chosenOnes, trials)
  const sd = READING_STD / Math.sqrt(readings)
  const scene = useMemo(
    () =>
      kind === 'bernoulli'
        ? bernoulliScene(trials, ones, alpha, beta)
        : kind === 'bounded'
          ? boundedScene(measured, sd)
          : gaussianScene(measured, sd, priorSd),
    [kind, trials, ones, alpha, beta, measured, sd, priorSd],
  )
  const { axis, support, summary } = scene
  const { ml, map, mmse } = summary

  const peak =
    Math.max(
      scene.priorPeak,
      scene.likelihood(clamp(ml, axis.min, axis.max)),
      scene.posterior(map),
    ) * 1.04
  const xOf = (theta: number) =>
    LEFT + ((theta - axis.min) / (axis.max - axis.min)) * (RIGHT - LEFT)
  const yOf = (density: number) => AXIS_Y - (density / peak) * (AXIS_Y - TOP)

  const curve = (
    f: (theta: number) => number,
    from: number,
    to: number,
  ): string =>
    linspace(from, to, 260)
      .map((t) => `L ${xOf(t).toFixed(1)} ${yOf(f(t)).toFixed(1)}`)
      .join(' ')
  /** A density with its walls: from the axis, along the curve, back down. */
  const walled = (f: (theta: number) => number) =>
    `M ${xOf(support.min)} ${AXIS_Y} ${curve(f, support.min, support.max)} L ${xOf(support.max)} ${AXIS_Y}`
  const posteriorPath = walled(scene.posterior)

  const bernoulli = kind === 'bernoulli'
  const digits = bernoulli ? 3 : 2
  const unit = bernoulli ? '' : ' V'
  const show = (v: number) => `${formatNumber(v, digits)}${unit}`
  const together = Math.abs(map - mmse) < 0.0005

  const rows = [
    {
      sub: 'ML',
      at: ml,
      y: ROW_ML,
      top: yOf(scene.likelihood(ml)),
      text: 'data alone',
      stroke: 'stroke-cursor',
      fill: 'fill-cursor',
      dash: '2 3',
    },
    {
      sub: 'MAP',
      at: map,
      y: ROW_MAP,
      top: yOf(scene.posterior(map)),
      text: 'peak',
      stroke: 'stroke-estimate',
      fill: 'fill-estimate',
      dash: undefined,
    },
    {
      sub: 'MMSE',
      at: mmse,
      y: ROW_MMSE,
      top: yOf(scene.posterior(mmse)),
      text: 'balance',
      stroke: 'stroke-estimate',
      fill: 'fill-estimate',
      dash: '6 3',
    },
  ]

  const note =
    kind === 'bernoulli'
      ? alpha + ones === beta + trials - ones
        ? `The posterior is $\\text{Beta}(${String(alpha + ones)}, ${String(beta + trials - ones)})$, symmetric: its peak and its balance point coincide.`
        : `The posterior is $\\text{Beta}(\\alpha_0 + k, \\beta_0 + N - k) = \\text{Beta}(${String(alpha + ones)}, ${String(beta + trials - ones)})$. Its longer tail pulls the balance point away from the peak.`
      : kind === 'bounded'
        ? measured < 0 || measured > V_G
          ? 'The data alone claim an impossible voltage. MAP stops exactly on the wall. MMSE averages over every voltage still possible, so it stays strictly inside.'
          : together
            ? 'The likelihood sits far from both walls, so nothing is cut off and the three estimates agree.'
            : 'The wall cuts one tail of the likelihood. The peak has not moved, but the balance point has.'
        : 'The product of two Gaussians is a Gaussian. It is symmetric, so $\\hat{\\theta}_{MAP} = \\hat{\\theta}_{MMSE}$ for every setting: this is the spring balance of E3.'

  return (
    <FigureShell
      title="Prior times likelihood: where is the peak, where is the balance point?"
      instruction={INSTRUCTION[kind]}
      controls={
        bernoulli ? (
          <>
            <SliderControl
              label="Trials"
              variable="N"
              value={trials}
              min={1}
              max={30}
              step={1}
              meaning="More data make the likelihood narrower, and the prior matters less."
              onValueChange={setTrials}
              format={(v) => `N = ${v.toFixed(0)}`}
            />
            <SliderControl
              label="Ones observed"
              variable="k"
              value={ones}
              min={0}
              max={trials}
              step={1}
              meaning="How many of the $N$ trials came out 1."
              onValueChange={setChosenOnes}
              format={(v) => `k = ${v.toFixed(0)}`}
            />
            <div className="flex flex-wrap gap-2">
              {PRIORS.map((preset) => {
                const active = preset.alpha === alpha && preset.beta === beta
                return (
                  <Button
                    key={preset.label}
                    type="button"
                    size="sm"
                    variant={active ? 'secondary' : 'outline'}
                    aria-pressed={active}
                    onClick={() => {
                      setAlpha(preset.alpha)
                      setBeta(preset.beta)
                    }}
                  >
                    {active ? (
                      <Check className="size-4" aria-hidden="true" />
                    ) : null}
                    {preset.label}
                  </Button>
                )
              })}
            </div>
            <SliderControl
              label="Prior weight on ones"
              variable="α₀"
              value={alpha}
              min={1}
              max={10}
              step={0.5}
              meaning="The prior counts like $\alpha_0 - 1$ ones seen beforehand."
              onValueChange={setAlpha}
              format={(v) => v.toFixed(1)}
            />
            <SliderControl
              label="Prior weight on zeros"
              variable="β₀"
              value={beta}
              min={1}
              max={10}
              step={0.5}
              meaning="The prior counts like $\beta_0 - 1$ zeros seen beforehand."
              onValueChange={setBeta}
              format={(v) => v.toFixed(1)}
            />
          </>
        ) : (
          <>
            <SliderControl
              label="Measured mean"
              variable="x̄"
              value={measured}
              min={MEASURED_MIN}
              max={MEASURED_MAX}
              step={0.1}
              meaning="Average of the $N$ readings. You can also drag it on the plot."
              onValueChange={setMeasured}
              format={(v) => `${v.toFixed(1)} V`}
            />
            <SliderControl
              label="Readings averaged"
              variable="N"
              value={readings}
              min={1}
              max={25}
              step={1}
              meaning="The likelihood has standard deviation $\sigma/\sqrt{N}$."
              onValueChange={setReadings}
              format={(v) => `N = ${v.toFixed(0)}`}
            />
            {kind === 'gaussian' ? (
              <SliderControl
                label="Prior spread"
                variable="σ_θ"
                value={priorSd}
                min={0.3}
                max={3}
                step={0.1}
                meaning="How far from 2.5 V you expected the voltage to be."
                onValueChange={setPriorSd}
                format={(v) => `${v.toFixed(1)} V`}
              />
            ) : null}
          </>
        )
      }
      readout={
        <>
          <ReadoutRow
            label="$\hat{\theta}_{ML}$, peak of the likelihood"
            value={show(ml)}
            tone="cursor"
          />
          <ReadoutRow
            label="$\hat{\theta}_{MAP}$, peak of the posterior"
            value={show(map)}
            tone="estimate"
          />
          <ReadoutRow
            label="$\hat{\theta}_{MMSE} = E\{\theta|\mathbf{x}\}$, its mean"
            value={show(mmse)}
            tone="estimate"
          />
          <ReadoutRow
            label="Expected squared error of MAP, of MMSE"
            value={`${formatNumber(posteriorSquaredError(summary, map), 4)}, ${formatNumber(summary.variance, 4)}`}
          />
          <ReadoutNote>
            <MathText text={note} />
          </ReadoutNote>
        </>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2">
        {MODELS.map((model) => (
          <Button
            key={model.kind}
            type="button"
            size="sm"
            variant={kind === model.kind ? 'secondary' : 'outline'}
            aria-pressed={kind === model.kind}
            onClick={() => {
              setKind(model.kind)
            }}
          >
            {kind === model.kind ? (
              <Check className="size-4" aria-hidden="true" />
            ) : null}
            {model.label}
          </Button>
        ))}
      </div>
      <Legend
        items={[
          {
            label: 'prior $f_\\theta(\\theta)$',
            swatchClass: 'stroke-prior',
            dash: true,
          },
          {
            label:
              'likelihood $f_{\\mathbf{x}|\\theta}(\\mathbf{x}|\\theta)$, rescaled to unit area',
            swatchClass: 'stroke-muted-foreground',
          },
          {
            label: 'posterior $f_{\\theta|\\mathbf{x}}(\\theta|\\mathbf{x})$',
            swatchClass: 'stroke-foreground',
          },
        ]}
      />
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="Prior, likelihood and posterior densities of the parameter, with the ML, MAP and MMSE estimates marked under the axis"
        onDragPoint={(x) => {
          const theta =
            axis.min + ((x - LEFT) / (RIGHT - LEFT)) * (axis.max - axis.min)
          if (bernoulli) {
            setChosenOnes(clamp(Math.round(theta * trials), 0, trials))
          } else {
            setMeasured(
              clamp(Math.round(theta * 10) / 10, MEASURED_MIN, MEASURED_MAX),
            )
          }
        }}
      >
        {kind === 'bounded'
          ? [
              { from: axis.min, to: 0 },
              { from: V_G, to: axis.max },
            ].map(({ from, to }) => (
              <rect
                key={from}
                x={xOf(from)}
                y={TOP - 8}
                width={xOf(to) - xOf(from)}
                height={AXIS_Y - TOP + 8}
                className="fill-muted"
                opacity={0.45}
              />
            ))
          : null}
        <text
          x={12}
          y={16}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          density
        </text>
        <AxisTicksY
          x={LEFT}
          ticks={niceTicks(peak, 4).map((tick) => ({
            y: yOf(tick),
            label: String(Number(tick.toFixed(2))),
          }))}
        />
        <path d={posteriorPath} className="fill-foreground" opacity={0.07} />
        <path
          d={walled(scene.prior)}
          fill="none"
          className="stroke-prior"
          strokeWidth={1.6}
          strokeDasharray="6 4"
        />
        <path
          d={posteriorPath}
          fill="none"
          className="stroke-foreground"
          strokeWidth={2.4}
        />
        {/* Over the posterior: with a flat prior they are the same curve, and
            the thinner line still shows on top. */}
        <path
          d={curve(scene.likelihood, axis.min, axis.max).replace('L', 'M')}
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth={1.4}
        />
        <line
          x1={LEFT}
          y1={AXIS_Y}
          x2={RIGHT}
          y2={AXIS_Y}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        {rows.map((row) => (
          <line
            key={row.sub}
            x1={xOf(row.at)}
            y1={row.top}
            x2={xOf(row.at)}
            y2={AXIS_Y}
            className={row.stroke}
            strokeWidth={1.4}
            strokeDasharray={row.dash}
          />
        ))}
        <AxisTicks
          y={AXIS_Y}
          ticks={scene.ticks.map((tick) => ({
            x: xOf(tick),
            label: String(tick),
          }))}
        />
        <text
          x={RIGHT}
          y={AXIS_Y + 34}
          textAnchor="end"
          className="plot-halo fill-muted-foreground font-mono plot-text-xs"
        >
          {scene.axisTitle}
        </text>
        {kind === 'bounded' ? (
          <text
            x={xOf(V_G) + 10}
            y={TOP + 4}
            className="plot-halo fill-prior font-mono plot-text-xs"
          >
            <Sym base="V" sub="G" /> = {V_G} V
          </text>
        ) : null}
        <circle
          cx={xOf(ml)}
          cy={yOf(scene.likelihood(ml))}
          r={4.5}
          className="fill-card stroke-cursor"
          strokeWidth={2}
        />
        <circle
          cx={xOf(map)}
          cy={yOf(scene.posterior(map))}
          r={4.5}
          className="fill-estimate stroke-card"
          strokeWidth={1.5}
        />
        {rows.map((row) => {
          const x = xOf(row.at)
          const value = show(row.at)
          const onRight = x + LABEL_W <= W
          return (
            <g key={row.sub}>
              {row.sub === 'MMSE' ? (
                // The fulcrum the posterior would balance on.
                <path
                  d={`M ${x} ${row.y - 6} l 6 10 h -12 Z`}
                  className="fill-estimate stroke-card"
                  strokeWidth={1}
                />
              ) : (
                <circle
                  cx={x}
                  cy={row.y}
                  r={4.5}
                  className={
                    row.sub === 'ML'
                      ? 'fill-card stroke-cursor'
                      : 'fill-estimate stroke-card'
                  }
                  strokeWidth={row.sub === 'ML' ? 2 : 1.5}
                />
              )}
              <text
                x={onRight ? x + 10 : x - 10}
                y={row.y + 4}
                textAnchor={onRight ? 'start' : 'end'}
                className={`plot-halo font-mono plot-text-xs ${row.fill}`}
              >
                <Sym base="θ̂" sub={row.sub} /> = {value}, {row.text}
              </text>
            </g>
          )
        })}
      </Plot>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        <MathText text="The triangle is where the posterior, cut out of cardboard, would balance: its mean. The posterior always has unit area, so a taller curve is a narrower one." />
      </p>
    </FigureShell>
  )
}

export { BayesianPosteriorFigure }
