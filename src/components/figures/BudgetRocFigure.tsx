import { useId, useMemo, useState } from 'react'
import { MathText } from '@/components/MathText.tsx'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  FigureShell,
  Legend,
  Plot,
  ReadoutNote,
  ReadoutRow,
  AxisTicks,
  Hatch,
  Sym,
} from '@/components/figures/shared.tsx'
import {
  formatNumber,
  formatPercentValue,
} from '@/components/figures/figure-utils.ts'
import { errorProbability } from '@/domain/math/bayesian.ts'
import { linspace, normalPdf } from '@/domain/math/distributions.ts'
import { qFunc, qInv } from '@/domain/math/kernel.ts'

const W = 250
const H = 236
/** Baseline of both plots, leaving room for tick numbers and a subscripted title. */
const AXIS = H - 44

function BudgetRocFigure() {
  const [alphaPct, setAlphaPct] = useState(10)
  const [enrDb, setEnrDb] = useState(6)
  const [priorH1, setPriorH1] = useState(0.5)

  const hatchId = `hatch-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const alpha = alphaPct / 100
  const enr = 10 ** (enrDb / 10)
  const separation = Math.sqrt(enr)
  const gamma = qInv(alpha)
  const pd = qFunc(gamma - separation)
  const errors = errorProbability({ alpha, distance: separation, priorH1 })

  const xs = useMemo(() => linspace(-4, 8, 180), [])
  const xOf = (v: number) => 10 + ((v + 4) / 12) * (W - 20)
  const peak = normalPdf(0, 0, 1)
  const yOf = (p: number) => AXIS - (p / peak) * (AXIS - 20)

  const density = (mean: number) =>
    xs
      .map(
        (v, i) =>
          `${i === 0 ? 'M' : 'L'} ${xOf(v).toFixed(1)} ${yOf(normalPdf(v, mean, 1)).toFixed(1)}`,
      )
      .join(' ')
  const tail = (mean: number, from: number) => {
    const grid = linspace(from, 8, 60)
    const inner = grid
      .map(
        (v, i) =>
          `${i === 0 ? 'M' : 'L'} ${xOf(v).toFixed(1)} ${yOf(normalPdf(v, mean, 1)).toFixed(1)}`,
      )
      .join(' ')
    return `${inner} L ${xOf(8).toFixed(1)} ${AXIS} L ${xOf(from).toFixed(1)} ${AXIS} Z`
  }

  const rocPoints = linspace(-4, 7, 140).map((t) => ({
    pfa: qFunc(t),
    pd: qFunc(t - separation),
  }))
  const rocX = (pfa: number) => 26 + pfa * (W - 36)
  const rocY = (p: number) => AXIS - p * (AXIS - 16)

  return (
    <FigureShell
      title="Neyman-Pearson: fix $P_{FA}$, read $P_D$"
      instruction="Set the false-alarm probability $\alpha$. The threshold moves until the red area under $\mathcal{H}_0$ equals $\alpha$. The green area under $\mathcal{H}_1$ beyond $\gamma$ is $P_D$. Each $\alpha$ is one point of the ROC, and the energy-to-noise ratio moves the whole curve."
      controls={
        <>
          <SliderControl
            label="False-alarm budget"
            variable="α"
            value={alphaPct}
            min={0.5}
            max={40}
            step={0.5}
            meaning="Probability of deciding $\mathcal{H}_1$ when $\mathcal{H}_0$ is true."
            onValueChange={setAlphaPct}
            format={(v) => `${v.toFixed(1)}%`}
          />
          <SliderControl
            label="Energy-to-noise ratio"
            variable="ENR"
            value={enrDb}
            min={0}
            max={14}
            step={0.5}
            meaning="$NA^2/\sigma^2$ — grows with more samples or less noise."
            onValueChange={setEnrDb}
            format={(v) => `${v.toFixed(1)} dB`}
          />
          <SliderControl
            label="Prior of the signal"
            variable="p"
            value={priorH1}
            min={0.05}
            max={0.95}
            step={0.05}
            meaning="$p = \Pr\{\mathcal{H}_1\}$ weighs the two mistakes in $P_e$. It moves neither the threshold nor the ROC."
            onValueChange={setPriorH1}
            format={(v) => v.toFixed(2)}
          />
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Threshold $\gamma$"
            value={formatNumber(gamma, 2)}
          />
          <ReadoutRow
            label="Separation $\sqrt{ENR}$"
            value={formatNumber(separation, 2)}
          />
          <ReadoutRow
            label="Detection probability $P_D$"
            value={formatPercentValue(pd)}
            tone="good"
          />
          <ReadoutRow
            label="Error probability $P_e = (1-p)\alpha + p(1-P_D)$"
            value={formatPercentValue(errors.total)}
            tone="bad"
          />
          <ReadoutNote>
            <MathText
              text={`Of that $P_e$, ${formatPercentValue(errors.falseAlarms)} are false alarms, $(1-p)\\alpha$, and ${formatPercentValue(errors.misses)} are misses, $p(1-P_D)$. More ENR only lowers the misses.`}
            />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          { label: '$\\mathcal{H}_0$ (noise only)', swatchClass: 'stroke-h0' },
          {
            label: '$\\mathcal{H}_1$ (signal present)',
            swatchClass: 'stroke-h1',
          },
          {
            label: 'false alarm $\\alpha$',
            swatchClass: 'stroke-false-alarm',
          },
          { label: 'detection $P_D$', swatchClass: 'stroke-detection' },
          { label: 'ROC: every threshold', swatchClass: 'stroke-foreground' },
        ]}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        <Plot
          viewW={W}
          viewH={H}
          ariaLabel="Test statistic densities with threshold set by the false-alarm budget"
        >
          <line
            x1={10}
            y1={AXIS}
            x2={W - 10}
            y2={AXIS}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <path
            d={tail(separation, gamma)}
            className="fill-detection"
            opacity={0.22}
          />
          <Hatch id={hatchId} className="stroke-false-alarm" />
          <path d={tail(0, gamma)} fill={`url(#${hatchId})`} />
          <path
            d={density(0)}
            fill="none"
            className="stroke-h0"
            strokeWidth={1.8}
          />
          <path
            d={density(separation)}
            fill="none"
            className="stroke-h1"
            strokeWidth={1.8}
          />
          <line
            x1={xOf(gamma)}
            y1={12}
            x2={xOf(gamma)}
            y2={AXIS + 4}
            className="stroke-threshold"
            strokeWidth={2}
            strokeDasharray="5 3"
          />
          <text
            x={xOf(gamma) + 4}
            y={20}
            className="fill-threshold font-mono plot-text-sm"
          >
            <tspan className="font-serif italic">γ</tspan> threshold{' '}
            {formatNumber(gamma, 2)}
          </text>
          <text
            x={xOf(0)}
            y={yOf(peak) + 16}
            textAnchor="middle"
            className="fill-h0 plot-halo font-mono plot-text-sm"
          >
            H0
          </text>
          <text
            x={xOf(separation)}
            y={yOf(peak) + 16}
            textAnchor="middle"
            className="fill-h1-ink plot-halo font-mono plot-text-sm"
          >
            H1
          </text>
          <AxisTicks
            y={AXIS}
            ticks={[
              { x: xOf(0), label: '0' },
              { x: xOf(separation), label: '√ENR' },
            ]}
          />
          <text
            x={xOf(gamma) + 4}
            y={AXIS - 6}
            className="fill-false-alarm plot-halo font-mono plot-text-sm"
          >
            α {formatPercentValue(alpha)}
          </text>
          <text
            x={xOf(separation) + 10}
            y={(AXIS + 12) / 2}
            className="fill-detection font-mono plot-text-sm"
          >
            <Sym base="P" sub="D" /> {formatPercentValue(pd)}
          </text>
          <text
            x={W / 2}
            y={H - 6}
            textAnchor="middle"
            className="fill-muted-foreground font-mono plot-text-sm"
          >
            test statistic y (σ<tspan baselineShift="sub">y</tspan> = 1)
          </text>
        </Plot>
        <Plot
          viewW={W}
          viewH={H}
          ariaLabel="ROC curve with the current operating point"
        >
          <line
            x1={26}
            y1={AXIS}
            x2={W - 10}
            y2={AXIS}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <line
            x1={26}
            y1={AXIS}
            x2={26}
            y2={16}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <line
            x1={26}
            y1={AXIS}
            x2={W - 10}
            y2={rocY(1)}
            className="stroke-border"
            strokeWidth={1}
            strokeDasharray="3 4"
          />
          <path
            d={rocPoints
              .map(
                (p, i) =>
                  `${i === 0 ? 'M' : 'L'} ${rocX(p.pfa).toFixed(1)} ${rocY(p.pd).toFixed(1)}`,
              )
              .join(' ')}
            fill="none"
            className="stroke-foreground"
            strokeWidth={2}
          />
          <circle
            cx={rocX(alpha)}
            cy={rocY(pd)}
            r={5}
            className="fill-cursor stroke-card"
            strokeWidth={1.5}
          />
          <text
            x={rocX(alpha) + 8}
            y={rocY(pd) + 14}
            className="fill-cursor plot-halo font-mono plot-text-sm"
          >
            ({formatNumber(alpha, 2)}, {formatNumber(pd, 2)})
          </text>
          <AxisTicks
            y={AXIS}
            ticks={[
              { x: rocX(0), label: '0' },
              { x: rocX(1), label: '1' },
            ]}
          />
          <text
            x={22}
            y={rocY(1) + 4}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            1
          </text>
          <text
            x={(W + 16) / 2}
            y={H - 6}
            textAnchor="middle"
            className="fill-muted-foreground font-mono plot-text-sm"
          >
            false-alarm rate <Sym base="P" sub="FA" /> →
          </text>
          <text
            x={14}
            y={H / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${H / 2})`}
            className="fill-muted-foreground font-mono plot-text-sm"
          >
            detection rate <Sym base="P" sub="D" /> →
          </text>
        </Plot>
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        The dashed diagonal is a coin-flip detector. No threshold moves you off
        the curve; only ENR bends the curve itself.
      </p>
    </FigureShell>
  )
}

export { BudgetRocFigure }
