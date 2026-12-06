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
import {
  BENCHMARK_ORDER,
  BENCHMARK_XI_MIN,
  ar1Correlation,
  symmetricEigenvalues,
  benchmarkCurve,
  blockMeans,
  makeBenchmarkData,
  operationsPerSample,
  powerToDb,
  settlingTime,
} from '@/domain/math/adaptive.ts'
import type { AlgorithmKind, BenchmarkCurve } from '@/domain/math/adaptive.ts'

const STEPS = 800
const RUNS = 40
/** Samples averaged into each point of the learning curves. */
const BLOCK = 5

type ScenarioKind = 'correlated' | 'power' | 'switch'

type Scenario = {
  readonly label: string
  readonly pole: number
  readonly muLms: number
  readonly muNlms: number
  readonly lambda: number
  /** What happens at n = N/2, as written in the plot. */
  readonly event: string | null
}

const SCENARIOS: Readonly<Record<ScenarioKind, Scenario>> = {
  correlated: {
    label: 'Correlated input',
    pole: 0.9,
    muLms: 0.03,
    muNlms: 0.5,
    lambda: 0.98,
    event: null,
  },
  power: {
    label: 'Input power jumps ×4',
    pole: 0.3,
    muLms: 0.1,
    muNlms: 0.5,
    lambda: 0.98,
    event: 'input power ×4',
  },
  switch: {
    label: 'Channel switches',
    pole: 0.6,
    muLms: 0.03,
    muNlms: 0.5,
    lambda: 0.98,
    event: 'channel switches',
  },
}
const SCENARIO_KINDS: ReadonlyArray<ScenarioKind> = [
  'correlated',
  'power',
  'switch',
]

const W = 560
const H = 200
const LEFT = 40
/** The margin on the right holds the name of the floor. */
const RIGHT = W - 50
const TOP = 26
const BOTTOM = H - 26

const xOf = (n: number) => LEFT + (n / STEPS) * (RIGHT - LEFT)

/** Each algorithm keeps its color, width and dash in both panels. */
const STYLES: ReadonlyArray<{
  readonly kind: AlgorithmKind
  readonly name: string
  readonly stroke: string
  readonly width: number
  readonly dash?: string
}> = [
  { kind: 'lms', name: 'LMS', stroke: 'stroke-h1', width: 1.8 },
  {
    kind: 'nlms',
    name: 'NLMS',
    stroke: 'stroke-h0',
    width: 1.8,
    dash: '6 3',
  },
  { kind: 'rls', name: 'RLS', stroke: 'stroke-detection', width: 2.6 },
]

type DbPanelProps = {
  readonly title: string
  readonly ariaLabel: string
  readonly min: number
  readonly max: number
  readonly ticks: ReadonlyArray<number>
  readonly series: Readonly<Record<AlgorithmKind, ReadonlyArray<number>>>
  readonly block: number
  readonly event: string | null
  /** Level of the dashed floor, in dB. */
  readonly floor?: number
}

/** The three algorithms against n, in dB, with the event at N/2. */
function DbPanel({
  title,
  ariaLabel,
  min,
  max,
  ticks,
  series,
  block,
  event,
  floor,
}: DbPanelProps) {
  const clipId = useId()
  const yOf = (db: number) =>
    BOTTOM -
    ((Math.min(Math.max(db, min - 10), max + 10) - min) / (max - min)) *
      (BOTTOM - TOP)
  return (
    <Plot viewW={W} viewH={H} ariaLabel={ariaLabel}>
      <clipPath id={clipId}>
        <rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} />
      </clipPath>
      <text
        x={LEFT}
        y={16}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {title}
      </text>
      {ticks.map((t) => (
        <line
          key={t}
          x1={LEFT}
          y1={yOf(t)}
          x2={RIGHT}
          y2={yOf(t)}
          className="stroke-border"
        />
      ))}
      {event !== null ? (
        <line
          x1={xOf(STEPS / 2)}
          y1={TOP}
          x2={xOf(STEPS / 2)}
          y2={BOTTOM}
          className="stroke-threshold"
          strokeWidth={1.4}
          strokeDasharray="5 4"
        />
      ) : null}
      <g clipPath={`url(#${clipId})`} fill="none">
        {STYLES.map((style) => (
          <path
            key={style.kind}
            d={series[style.kind]
              .map(
                (power, i) =>
                  `${i === 0 ? 'M' : 'L'} ${xOf((i + 0.5) * block).toFixed(1)} ${yOf(powerToDb(power)).toFixed(1)}`,
              )
              .join(' ')}
            className={style.stroke}
            strokeWidth={style.width}
            strokeLinejoin="round"
            {...(style.dash !== undefined
              ? { strokeDasharray: style.dash }
              : {})}
          />
        ))}
      </g>
      {floor !== undefined ? (
        <>
          <line
            x1={LEFT}
            y1={yOf(floor)}
            x2={RIGHT}
            y2={yOf(floor)}
            className="stroke-truth"
            strokeWidth={1.3}
          />
          <text
            x={RIGHT + 5}
            y={yOf(floor) + 4}
            className="fill-truth font-mono plot-text-xs"
          >
            <Sym base="ξ" sub="min" />
          </text>
        </>
      ) : null}
      {event !== null ? (
        <text
          x={xOf(STEPS / 2) - 6}
          y={TOP + 12}
          textAnchor="end"
          className="plot-halo fill-threshold font-mono plot-text-xs"
        >
          {event}
        </text>
      ) : null}
      <line
        x1={LEFT}
        y1={BOTTOM}
        x2={RIGHT}
        y2={BOTTOM}
        className="stroke-muted-foreground"
      />
      <AxisTicksY
        x={LEFT}
        ticks={ticks.map((t) => ({
          y: yOf(t),
          label: t < 0 ? `−${String(-t)}` : String(t),
        }))}
      />
      <AxisTicks
        y={BOTTOM}
        ticks={[0, 200, 400, 600].map((n) => ({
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
    </Plot>
  )
}

function finalMse(curve: BenchmarkCurve): string {
  return curve.divergedRuns > 0
    ? `${String(curve.divergedRuns)} of ${String(RUNS)} blew up`
    : `${formatNumber(powerToDb(curve.finalMse), 1)} dB`
}

function settling(curve: BenchmarkCurve, afterEvent: boolean): string {
  const samples = settlingTime(
    curve.mse,
    BENCHMARK_XI_MIN,
    afterEvent ? STEPS / 2 : 0,
    BLOCK,
  )
  return samples === null ? 'never' : String(samples)
}

function NlmsRlsFigure() {
  const [kind, setKind] = useState<ScenarioKind>('correlated')
  const [pole, setPole] = useState(SCENARIOS.correlated.pole)
  const [muLms, setMuLms] = useState(SCENARIOS.correlated.muLms)
  const [muNlms, setMuNlms] = useState(SCENARIOS.correlated.muNlms)
  const [lambda, setLambda] = useState(SCENARIOS.correlated.lambda)

  const scenario = SCENARIOS[kind]
  // One memo per algorithm: moving a slider reruns only the one it belongs to.
  const data = useMemo(
    () =>
      makeBenchmarkData({
        pole,
        powerJump: kind === 'power',
        channelSwitch: kind === 'switch',
        steps: STEPS,
        runs: RUNS,
        seed: 3,
      }),
    [pole, kind],
  )
  const lms = useMemo(
    () => benchmarkCurve(data, { kind: 'lms', mu: muLms }),
    [data, muLms],
  )
  const nlms = useMemo(
    () => benchmarkCurve(data, { kind: 'nlms', mu: muNlms, epsilon: 0.01 }),
    [data, muNlms],
  )
  const rls = useMemo(
    () => benchmarkCurve(data, { kind: 'rls', lambda, delta: 0.01 }),
    [data, lambda],
  )
  const eigenvalues = symmetricEigenvalues(
    ar1Correlation(pole, BENCHMARK_ORDER),
  )
  const largest = eigenvalues[0] ?? 1
  const spread = largest / (eigenvalues[BENCHMARK_ORDER - 1] ?? 1)

  const choose = (next: ScenarioKind) => {
    const preset = SCENARIOS[next]
    setKind(next)
    setPole(preset.pole)
    setMuLms(preset.muLms)
    setMuNlms(preset.muNlms)
    setLambda(preset.lambda)
  }

  const memory =
    lambda < 1 ? `${formatNumber(1 / (1 - lambda), 0)} samples` : 'everything'

  return (
    <FigureShell
      title="Three algorithms, the same data"
      instruction="All three identify the same unknown four-tap channel $\mathbf{c}$ from $d(n) = \mathbf{c}^T\mathbf{x}(n) + v(n)$, with $P_v = \xi_{\min} = 0.01$ ($-20$ dB). Pick a scenario, see which algorithm suffers, then try to rescue it with its own slider."
      controls={
        <>
          <ControlRow>
            <div className="flex flex-wrap gap-2">
              {SCENARIO_KINDS.map((option) => (
                <Button
                  key={option}
                  type="button"
                  size="sm"
                  variant={kind === option ? 'secondary' : 'outline'}
                  aria-pressed={kind === option}
                  onClick={() => {
                    choose(option)
                  }}
                >
                  {kind === option ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : null}
                  {SCENARIOS[option].label}
                </Button>
              ))}
            </div>
          </ControlRow>
          <SliderControl
            label="Input correlation"
            variable="a"
            value={pole}
            min={0}
            max={0.95}
            step={0.05}
            meaning="$r_x(m) = a^{|m|}$: the closer to 1, the more stretched the bowl."
            onValueChange={setPole}
            format={(v) => `a = ${v.toFixed(2)}`}
          />
          <SliderControl
            label="LMS step"
            variable="μ"
            value={muLms}
            min={0.005}
            max={0.2}
            step={0.005}
            meaning="Fixed, whatever the input power does."
            onValueChange={setMuLms}
            format={(v) => `μ = ${v.toFixed(3)}`}
          />
          <SliderControl
            label="NLMS step"
            variable="μ̃"
            value={muNlms}
            min={0.05}
            max={1.8}
            step={0.05}
            meaning="Divided by $\|\mathbf{x}(n)\|^2$ at every sample. Stable below 2."
            onValueChange={setMuNlms}
            format={(v) => `μ̃ = ${v.toFixed(2)}`}
          />
          <SliderControl
            label="RLS forgetting factor"
            variable="λ"
            value={lambda}
            min={0.9}
            max={1}
            step={0.005}
            meaning={`Weight $\\lambda^m$ for data $m$ samples old. Memory $1/(1-\\lambda)$: ${memory}.`}
            onValueChange={setLambda}
            format={(v) => `λ = ${v.toFixed(3)}`}
          />
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="LMS: final $\xi$, last 20%"
            value={finalMse(lms)}
            tone={lms.divergedRuns > 0 ? 'bad' : 'h1'}
          />
          <ReadoutRow
            label="NLMS: final $\xi$, last 20%"
            value={finalMse(nlms)}
            tone={nlms.divergedRuns > 0 ? 'bad' : 'h0'}
          />
          <ReadoutRow
            label="RLS: final $\xi$, last 20%"
            value={finalMse(rls)}
            tone={rls.divergedRuns > 0 ? 'bad' : 'good'}
          />
          <ReadoutRow
            label="Floor $\xi_{\min} = P_v$"
            value={`${formatNumber(powerToDb(BENCHMARK_XI_MIN), 1)} dB`}
          />
          {kind === 'power' && (
            <ReadoutRow
              label="After jump: mean bound $2/\lambda_{\max}$ and trace bound $2/\operatorname{tr}(\mathbf R_x)$"
              value={[2 / (4 * largest), 2 / (4 * BENCHMARK_ORDER)]
                .map((bound) => formatNumber(bound, 3))
                .join(', ')}
            />
          )}
          <ReadoutRow
            label="Eigenvalue spread $\lambda_{\max}/\lambda_{\min}$"
            value={formatNumber(spread, 1)}
          />
          <ReadoutRow
            label={`Samples until $\\xi < 2\\xi_{\\min}$${scenario.event === null ? '' : ' after the event'}: LMS, NLMS, RLS`}
            value={[lms, nlms, rls]
              .map((curve) => settling(curve, scenario.event !== null))
              .join(', ')}
          />
          <ReadoutRow
            label="Products and divisions per sample: LMS, NLMS, RLS"
            value={STYLES.map((style) =>
              String(operationsPerSample(style.kind, BENCHMARK_ORDER)),
            ).join(', ')}
          />
          <ReadoutNote>
            <MathText text="Products and divisions in the textbook recursions: $2Q+1$, $3Q+2$ and $3Q^2+4Q$ with $Q = 4$. With $Q = 100$ taps that is 201, 302 and 30,400." />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          { label: 'LMS', swatchClass: 'stroke-h1' },
          { label: 'NLMS', swatchClass: 'stroke-h0', dash: true },
          { label: 'RLS', swatchClass: 'stroke-detection' },
        ]}
      />
      <DbPanel
        title={`error power ξ(n) in dB, average of ${String(RUNS)} runs`}
        ariaLabel="Learning curves of LMS, NLMS and RLS in dB"
        min={-24}
        max={8}
        ticks={[-20, -10, 0]}
        series={{
          lms: blockMeans(lms.mse, BLOCK),
          nlms: blockMeans(nlms.mse, BLOCK),
          rls: blockMeans(rls.mse, BLOCK),
        }}
        block={BLOCK}
        event={scenario.event}
        floor={powerToDb(BENCHMARK_XI_MIN)}
      />
      <div className="mt-4" />
      <DbPanel
        title={`‖h(n) − c(n)‖² in dB, average of ${String(RUNS)} runs`}
        ariaLabel="Squared distance between the coefficients and the true channel in dB"
        min={-45}
        max={10}
        ticks={[-40, -30, -20, -10, 0]}
        series={{
          lms: lms.misalignment,
          nlms: nlms.misalignment,
          rls: rls.misalignment,
        }}
        block={1}
        event={scenario.event}
      />
    </FigureShell>
  )
}

export { NlmsRlsFigure }
