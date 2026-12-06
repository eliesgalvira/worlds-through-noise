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
import {
  formatNumber,
  formatPercentValue,
  niceTicks,
} from '@/components/figures/figure-utils.ts'
import { gaussianVector, makeRng } from '@/domain/math/kernel.ts'
import {
  ar1Denoiser,
  ar1DenoiserFloor,
  ar1FromUnitNoise,
  ar1InnovationPower,
  cosineSimilarity,
  equalizerMseParts,
  equalizerProblem,
  firFilter,
  matchedEqualizer,
  meanSquaredError,
  norm,
  powerResponse,
  solveWiener,
  zeroForcingEqualizer,
} from '@/domain/math/wiener.ts'

const W = 640
const H = 396
const LEFT = 40
const RIGHT = W - 28
/** Waveform strip on top. */
const WAVE_Y = 78
const WAVE_HALF = 62
/** The two panels under it share one baseline. */
const PANEL_TOP = 220
const PANEL_BOTTOM = 372
/** Tap stems on the left, a curve on the right. */
const STEMS_RIGHT = 300
const CURVE_LEFT = 372

/** Samples simulated, skipped as transient, and drawn. */
const SIMULATED = 2400
const SKIP = 40

/** r_s(0) of Exercise 4.1: σ_v² / (1 − a²) = 0.49 / 0.36. */
const SIGNAL_POWER = 49 / 36
const MAX_TAPS = 10
/** The reference of the equalizer is s(n − DELAY), as in the slides (L − 1). */
const DELAY = 1

type Mode = 'denoiser' | 'equalizer'

type DenoiserState = {
  readonly taps: number
  readonly pole: number
  readonly noisePower: number
  readonly seed: number
}

type EqualizerState = {
  readonly snrDb: number
  readonly echo: number
  readonly taps: number
  readonly seed: number
}

const EXERCISE: DenoiserState = { taps: 2, pole: 0.8, noisePower: 1, seed: 3 }

const signed = (value: number) =>
  value < 0 ? `−${String(-value)}` : String(value)

const clampTo = (value: number, limit: number) =>
  Math.max(-limit, Math.min(limit, value))

/** x of tap k when `count` stems share the left panel. */
function stemX(k: number, count: number): number {
  const slot = Math.min(60, (STEMS_RIGHT - LEFT - 30) / count)
  return LEFT + 34 + k * slot
}

function PanelAxes({
  left,
  right,
}: {
  readonly left: number
  readonly right: number
}) {
  return (
    <g className="stroke-muted-foreground">
      <line x1={left} y1={PANEL_TOP - 6} x2={left} y2={PANEL_BOTTOM} />
      <line x1={left} y1={PANEL_BOTTOM} x2={right} y2={PANEL_BOTTOM} />
    </g>
  )
}

function WaveAxes({
  centre,
  ticks,
  ampMax,
  count,
  unit,
}: {
  readonly centre: number
  readonly ticks: ReadonlyArray<number>
  readonly ampMax: number
  readonly count: number
  readonly unit: string
}) {
  const bottom = centre + WAVE_HALF
  return (
    <>
      <line
        x1={LEFT}
        y1={centre}
        x2={RIGHT}
        y2={centre}
        className="stroke-border"
        strokeWidth={1}
      />
      <g className="stroke-muted-foreground">
        <line x1={LEFT} y1={centre - WAVE_HALF} x2={LEFT} y2={bottom} />
        <line x1={LEFT} y1={bottom} x2={RIGHT} y2={bottom} />
      </g>
      <AxisTicksY
        x={LEFT}
        ticks={ticks.map((v) => ({
          y: centre - (v / ampMax) * WAVE_HALF,
          label: signed(v),
        }))}
      />
      <AxisTicks
        y={bottom}
        ticks={[0, 1, 2].map((i) => ({
          x: LEFT + ((i * count) / 3 / count) * (RIGHT - LEFT),
          label: String((i * count) / 3),
        }))}
      />
      <text
        x={RIGHT}
        y={bottom + 14}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {unit}
      </text>
    </>
  )
}

type ViewProps<State> = {
  readonly state: State
  readonly onChange: (next: State) => void
}

/* ───────────────────────── AR(1) denoiser ───────────────────────── */

const DEN_SHOWN = 120
const DEN_AMP = 6
const denX = (n: number) => LEFT + (n / DEN_SHOWN) * (RIGHT - LEFT)
const denY = (v: number) => WAVE_Y - (clampTo(v, DEN_AMP) / DEN_AMP) * WAVE_HALF
const curveX = (m: number) =>
  CURVE_LEFT + 16 + ((m - 1) / (MAX_TAPS - 1)) * (RIGHT - CURVE_LEFT - 30)

function denPath(values: ReadonlyArray<number>): string {
  return values
    .slice(SKIP, SKIP + DEN_SHOWN + 1)
    .map(
      (v, n) =>
        `${n === 0 ? 'M' : 'L'} ${denX(n).toFixed(1)} ${denY(v).toFixed(1)}`,
    )
    .join(' ')
}

function DenoiserView({ state, onChange }: ViewProps<DenoiserState>) {
  const { taps, pole, noisePower, seed } = state
  const spec = { pole, signalPower: SIGNAL_POWER, noisePower }

  const solution = ar1Denoiser({ ...spec, taps })
  const floor = ar1DenoiserFloor(spec)
  // ξ_min for every length the slider allows.
  const byLength = Array.from(
    { length: MAX_TAPS },
    (_, i) => ar1Denoiser({ ...spec, taps: i + 1 }).xiMin,
  )

  const draws = useMemo(() => {
    const rng = makeRng(seed)
    return {
      signal: gaussianVector(rng, SIMULATED + 1),
      noise: gaussianVector(rng, SIMULATED),
    }
  }, [seed])
  const clean = ar1FromUnitNoise(pole, SIGNAL_POWER, draws.signal)
  const sigma = Math.sqrt(noisePower)
  const noisy = clean.map((s, n) => s + sigma * (draws.noise[n] ?? 0))
  const estimate = firFilter(solution.h, noisy)
  const measuredRaw = meanSquaredError(noisy, clean, SKIP)
  const measuredMse = meanSquaredError(estimate, clean, SKIP)

  const stemY = (v: number) =>
    PANEL_BOTTOM - Math.max(0, Math.min(1, v)) * (PANEL_BOTTOM - PANEL_TOP)
  const yTicks = niceTicks((byLength[0] ?? 1) * 1.15, 3)
  const yMax = Math.max((byLength[0] ?? 1) * 1.2, yTicks.at(-1) ?? 1)
  const curveY = (xi: number) =>
    PANEL_BOTTOM - (xi / yMax) * (PANEL_BOTTOM - PANEL_TOP)
  const currentX = curveX(taps)
  const currentY = curveY(solution.xiMin)

  return (
    <FigureShell
      title="Clean a signal with memory, tap by tap"
      instruction="The clean signal $s(n)$ remembers itself through its pole $a$; the noise $w(n)$ does not. The Wiener filter $\hat{s}(n) = \mathbf{h}_{opt}^T\mathbf{x}(n)$ averages along that memory. This opens on Exercise 4.1: read its two taps and its error off the figure. Then add taps and see how little each new one buys, and set $a = 0$ to meet taps with nothing to average."
      controls={
        <>
          <SliderControl
            label="Filter length"
            variable="M"
            value={taps}
            min={1}
            max={MAX_TAPS}
            step={1}
            meaning="Taps on $x(n), \dots, x(n-M+1)$. Or drag along the error curve."
            onValueChange={(v) => {
              onChange({ ...state, taps: v })
            }}
            format={(v) => `M = ${v.toFixed(0)}`}
          />
          <SliderControl
            label="Signal memory"
            variable="a"
            value={pole}
            min={0}
            max={0.95}
            step={0.05}
            meaning="Pole of $s(n) = a\,s(n-1) + v(n)$, at fixed power $r_s(0) = 49/36$."
            onValueChange={(v) => {
              onChange({ ...state, pole: v })
            }}
            format={(v) => v.toFixed(2)}
          />
          <SliderControl
            label="Noise power"
            variable="σ²_w"
            value={noisePower}
            min={0.1}
            max={3}
            step={0.1}
            meaning="White noise added to every sample."
            onValueChange={(v) => {
              onChange({ ...state, noisePower: v })
            }}
            format={(v) => v.toFixed(1)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                onChange({ ...EXERCISE, seed })
              }}
            >
              Load Ex. 4.1
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onChange({ ...state, seed: seed + 1 })
              }}
            >
              Draw fresh noise
            </Button>
          </div>
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Error of the raw $x(n)$: $\sigma_w^2$, measured"
            value={`${formatNumber(noisePower, 3)}, ${formatNumber(measuredRaw, 3)}`}
          />
          <ReadoutRow
            label="$\xi_{\min}(M)$ (theory)"
            value={formatNumber(solution.xiMin, 3)}
            tone="cursor"
          />
          <ReadoutRow
            label={`Error of $\\hat{s}(n)$, measured on ${String(SIMULATED - SKIP)} samples`}
            value={formatNumber(measuredMse, 3)}
            tone="estimate"
          />
          <ReadoutRow
            label="Error reduction $10\log_{10}(\sigma_w^2/\xi_{\min})$"
            value={`${formatNumber(10 * Math.log10(noisePower / solution.xiMin), 2)} dB`}
            tone="good"
          />
          <ReadoutRow
            label="Taps $h_0,\ h_1$"
            value={`${formatNumber(solution.h[0] ?? 0, 3)}, ${formatNumber(solution.h[1] ?? 0, 3)}`}
            tone="estimate"
          />
          <ReadoutRow
            label="Floor for $M \to \infty$ (theory)"
            value={formatNumber(floor, 3)}
            tone="good"
          />
          <ReadoutRow
            label="Innovation power $\sigma_v^2 = r_s(0)(1-a^2)$"
            value={formatNumber(ar1InnovationPower(pole, SIGNAL_POWER), 3)}
          />
          <ReadoutNote>
            <MathText text="Exercise 4.1 is $a = 0.8$, $\sigma_v^2 = 0.49$, $\sigma_w^2 = 1$, $M = 2$: taps $0.462$ and $0.248$, error $0.462$. The error equals the first tap because $\xi_{\min} = \sigma_w^2 h_0$ for any signal in white noise: the only part of $e$ that correlates with $s$ is the noise sample that $h_0$ lets through." />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          {
            label: 'noisy $x(n) = s(n) + w(n)$',
            swatchClass: 'stroke-muted-foreground',
          },
          { label: 'clean $s(n)$', swatchClass: 'stroke-truth' },
          {
            label: 'Wiener output $\\hat{s}(n)$ and its taps',
            swatchClass: 'stroke-estimate',
          },
          {
            label: 'your length $M$',
            swatchClass: 'fill-cursor',
            mark: 'dot',
          },
          {
            label: 'floor, $M \\to \\infty$',
            swatchClass: 'stroke-detection',
            dash: true,
          },
        ]}
      />
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="Clean, noisy and Wiener-filtered signal, the optimal taps, and the minimum error against the filter length"
        dragArea={{
          x: CURVE_LEFT - 20,
          y: PANEL_TOP - 16,
          width: RIGHT - CURVE_LEFT + 32,
          height: H - PANEL_TOP + 16,
        }}
        onDragPoint={(x, y) => {
          if (y < PANEL_TOP - 16 || x < CURVE_LEFT - 20) {
            return
          }
          const m =
            1 +
            Math.round(
              ((x - CURVE_LEFT - 16) / (RIGHT - CURVE_LEFT - 30)) *
                (MAX_TAPS - 1),
            )
          onChange({ ...state, taps: Math.max(1, Math.min(MAX_TAPS, m)) })
        }}
      >
        <WaveAxes
          centre={WAVE_Y}
          ticks={[4, 0, -4]}
          ampMax={DEN_AMP}
          count={DEN_SHOWN}
          unit="sample n"
        />
        <path
          d={denPath(noisy)}
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth={1}
          opacity={0.6}
        />
        <path
          d={denPath(clean)}
          fill="none"
          className="stroke-truth"
          strokeWidth={1.3}
        />
        <path
          d={denPath(estimate)}
          fill="none"
          className="stroke-estimate"
          strokeWidth={1.7}
        />

        {/* Optimal taps */}
        <text
          x={12}
          y={PANEL_TOP - 27}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          optimal taps <Sym base="h" sub="k" />, on x(n−k)
        </text>
        <PanelAxes left={LEFT} right={STEMS_RIGHT} />
        <AxisTicksY
          x={LEFT}
          ticks={[0, 0.5, 1].map((v) => ({ y: stemY(v), label: String(v) }))}
        />
        <AxisTicks
          y={PANEL_BOTTOM}
          ticks={solution.h.map((_, k) => ({
            x: stemX(k, taps),
            label: String(k),
          }))}
        />
        {solution.h.map((value, k) => (
          <g key={k}>
            <line
              x1={stemX(k, taps)}
              y1={stemY(0)}
              x2={stemX(k, taps)}
              y2={stemY(value)}
              className="stroke-estimate"
              strokeWidth={2.4}
            />
            <circle
              cx={stemX(k, taps)}
              cy={stemY(value)}
              r={4}
              className="fill-estimate"
            />
            {taps <= 4 ? (
              <text
                x={stemX(k, taps)}
                y={stemY(value) - 9}
                textAnchor="middle"
                className="fill-estimate font-mono plot-text-xs"
              >
                {formatNumber(value, 3)}
              </text>
            ) : null}
          </g>
        ))}

        {/* Minimum error against the length */}
        <text
          x={CURVE_LEFT - 30}
          y={PANEL_TOP - 27}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          <Sym base="ξ" sub="min" /> against M (drag)
        </text>
        <PanelAxes left={CURVE_LEFT} right={RIGHT} />
        <AxisTicksY
          x={CURVE_LEFT}
          ticks={yTicks.map((v) => ({
            y: curveY(v),
            label: String(Number(v.toFixed(3))),
          }))}
        />
        <AxisTicks
          y={PANEL_BOTTOM}
          ticks={byLength.map((_, i) => ({
            x: curveX(i + 1),
            label: String(i + 1),
          }))}
        />
        <line
          x1={CURVE_LEFT}
          y1={curveY(floor)}
          x2={RIGHT}
          y2={curveY(floor)}
          className="stroke-detection"
          strokeWidth={1.3}
          strokeDasharray="4 3"
        />
        <text
          x={RIGHT}
          y={curveY(floor) + 13}
          textAnchor="end"
          className="plot-halo fill-detection font-mono plot-text-xs"
        >
          M → ∞: {formatNumber(floor, 3)}
        </text>
        <path
          d={byLength
            .map(
              (xi, i) =>
                `${i === 0 ? 'M' : 'L'} ${curveX(i + 1).toFixed(1)} ${curveY(xi).toFixed(1)}`,
            )
            .join(' ')}
          fill="none"
          className="stroke-foreground"
          strokeWidth={1.4}
        />
        {byLength.map((xi, i) => (
          <circle
            key={i}
            cx={curveX(i + 1)}
            cy={curveY(xi)}
            r={2.6}
            className="fill-foreground"
          />
        ))}
        <circle
          cx={currentX}
          cy={currentY}
          r={5.5}
          className="fill-cursor stroke-card"
          strokeWidth={1.5}
        />
        <text
          x={currentX + (taps >= 9 ? 6 : 0)}
          y={currentY - 11}
          textAnchor={taps >= 9 ? 'end' : taps === 1 ? 'start' : 'middle'}
          className="plot-halo fill-cursor font-mono plot-text-sm"
        >
          {formatNumber(solution.xiMin, 3)}
        </text>
      </Plot>
    </FigureShell>
  )
}

/* ───────────────────────── Channel equalizer ───────────────────────── */

const EQ_SHOWN = 60
const EQ_AMP = 2.5
const eqX = (n: number) => LEFT + ((n + 0.5) / EQ_SHOWN) * (RIGHT - LEFT)
const eqY = (v: number) => WAVE_Y - (clampTo(v, EQ_AMP) / EQ_AMP) * WAVE_HALF
const DB_MAX = 20
const DB_MIN = -40
const freqX = (f: number) => CURVE_LEFT + (f / 0.5) * (RIGHT - CURVE_LEFT)
const dbY = (power: number) => {
  const db = 10 * Math.log10(Math.max(power, 1e-12))
  return (
    PANEL_TOP +
    ((DB_MAX - Math.max(DB_MIN, Math.min(DB_MAX, db))) / (DB_MAX - DB_MIN)) *
      (PANEL_BOTTOM - PANEL_TOP)
  )
}
const FREQUENCIES = Array.from({ length: 101 }, (_, i) => i / 200)

function responsePath(h: ReadonlyArray<number>): string {
  return FREQUENCIES.map(
    (f, i) =>
      `${i === 0 ? 'M' : 'L'} ${freqX(f).toFixed(1)} ${dbY(powerResponse(h, f)).toFixed(1)}`,
  ).join(' ')
}

function unit(h: ReadonlyArray<number>): Array<number> {
  const length = norm(h)
  return h.map((value) => (length > 0 ? value / length : 0))
}

function EqualizerView({ state, onChange }: ViewProps<EqualizerState>) {
  const { snrDb, echo, taps, seed } = state
  const snr = 10 ** (snrDb / 10)
  const channel = useMemo(() => [1, echo], [echo])
  const spec = { channel, taps, delay: DELAY, snr }

  const problem = equalizerProblem(spec)
  const solution = solveWiener(problem)
  const matched = matchedEqualizer(channel, taps, DELAY)
  const zeroForcer = zeroForcingEqualizer(channel, taps, DELAY)
  const parts = equalizerMseParts(spec, solution.h)
  const zfParts = equalizerMseParts(spec, zeroForcer)

  const draws = useMemo(() => {
    const rng = makeRng(seed)
    return {
      symbols: Array.from({ length: SIMULATED }, () => (rng() < 0.5 ? -1 : 1)),
      noise: gaussianVector(rng, SIMULATED),
    }
  }, [seed])
  const sigma = Math.sqrt(1 / snr)
  const received = firFilter(channel, draws.symbols).map(
    (v, n) => v + sigma * (draws.noise[n] ?? 0),
  )
  const output = firFilter(solution.h, received)
  // d(n) = s(n − 1): what the equalizer must give back.
  const reference = draws.symbols.map((_, n) => draws.symbols[n - DELAY] ?? 0)
  const measuredMse = meanSquaredError(output, reference, SKIP)
  let wrong = 0
  for (let n = SKIP; n < SIMULATED; n += 1) {
    if ((output[n] ?? 0) * (reference[n] ?? 0) <= 0) {
      wrong += 1
    }
  }
  const errorRate = wrong / (SIMULATED - SKIP)

  const shape = unit(solution.h)
  const matchedShape = unit(matched)
  const zeroForcerShape = unit(zeroForcer)
  const stemY = (v: number) =>
    (PANEL_TOP + PANEL_BOTTOM) / 2 -
    (clampTo(v, 1) * (PANEL_BOTTOM - PANEL_TOP)) / 2
  const shown = Array.from({ length: EQ_SHOWN }, (_, i) => SKIP + i)

  return (
    <FigureShell
      title="Undo a channel: from matched filter to zero-forcer"
      instruction="A channel smears each symbol into the next, $x(n) = s(n) + c_1 s(n-1) + w(n)$, and the equalizer has to give $s(n-1)$ back. Slide the SNR from low to high and watch the taps travel from the matched filter, which only collects the symbol's energy, to the zero-forcer, which inverts the channel and amplifies the noise where the channel is weak."
      controls={
        <>
          <SliderControl
            label="Channel SNR"
            variable="SNR"
            value={snrDb}
            min={-10}
            max={40}
            step={1}
            meaning="$P_s/\sigma_w^2$ at the equalizer input."
            onValueChange={(v) => {
              onChange({ ...state, snrDb: v })
            }}
            format={(v) => `${v.toFixed(0)} dB`}
          />
          <SliderControl
            label="Echo strength"
            variable="c₁"
            value={echo}
            min={-0.9}
            max={0.9}
            step={0.05}
            meaning="Channel $\mathbf{c} = [1,\ c_1]^T$: how much of the previous symbol leaks in."
            onValueChange={(v) => {
              onChange({ ...state, echo: v })
            }}
            format={(v) => v.toFixed(2)}
          />
          <SliderControl
            label="Equalizer length"
            variable="Q"
            value={taps}
            min={2}
            max={8}
            step={1}
            meaning="A finite filter can only approximate the inverse of the channel."
            onValueChange={(v) => {
              onChange({ ...state, taps: v })
            }}
            format={(v) => `Q = ${v.toFixed(0)}`}
          />
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onChange({ ...state, seed: seed + 1 })
            }}
          >
            Draw fresh symbols
          </Button>
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="$\xi_{\min}$ (theory)"
            value={formatNumber(solution.xiMin, 4)}
            tone="estimate"
          />
          <ReadoutRow
            label={`Error of $y(n)$, measured on ${String(SIMULATED - SKIP)} symbols`}
            value={formatNumber(measuredMse, 4)}
            tone="estimate"
          />
          <ReadoutRow
            label="Residual ISI $\|\mathbf{c} * \mathbf{h} - \boldsymbol{\delta}\|^2$"
            value={formatNumber(parts.isi, 4)}
          />
          <ReadoutRow
            label="Noise let through $\sigma_w^2\|\mathbf{h}\|^2$"
            value={formatNumber(parts.noise, 4)}
          />
          <ReadoutRow
            label="Zero-forcer: residual ISI + noise"
            value={[zfParts.isi, zfParts.noise]
              .map((v) => formatNumber(v, 4))
              .join(' + ')}
            tone="good"
          />
          <ReadoutRow
            label="Alignment with the matched filter, $\cos$"
            value={formatNumber(cosineSimilarity(solution.h, matched), 3)}
            tone="h1"
          />
          <ReadoutRow
            label="Alignment with the zero-forcer, $\cos$"
            value={formatNumber(cosineSimilarity(solution.h, zeroForcer), 3)}
            tone="good"
          />
          <ReadoutRow
            label="Symbols decided wrong, measured"
            value={formatPercentValue(errorRate)}
          />
          <ReadoutNote>
            <MathText text="$\mathbf{h}_{opt} = (\mathbf{C}^T\mathbf{C} + \tfrac{1}{SNR}\mathbf{I})^{-1}\mathbf{C}^T\boldsymbol{\delta}$. At high SNR the identity drops out and the zero-forcer is left; at low SNR it swamps $\mathbf{C}^T\mathbf{C}$ and $\mathbf{h}_{opt} \to SNR\cdot\mathbf{C}^T\boldsymbol{\delta}$, the time-reversed channel. The taps are drawn at unit norm so that only their shape moves; $\xi_{\min}$ is always the ISI left plus the noise let through." />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          {
            label: 'received $x(n)$, channel $|C(f)|^2$',
            swatchClass: 'stroke-muted-foreground',
            dash: true,
          },
          {
            label: 'sent $s(n-1)$, end to end $|C(f)H(f)|^2$',
            swatchClass: 'stroke-truth',
          },
          {
            label: 'equalizer output $y(n)$, taps and $|H(f)|^2$',
            swatchClass: 'stroke-estimate',
          },
          {
            label: 'matched filter',
            swatchClass: 'fill-h1',
            mark: 'triangle',
          },
          {
            label: 'zero-forcer',
            swatchClass: 'fill-detection',
            mark: 'square',
          },
        ]}
      />
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="Sent symbols against the equalizer output, the equalizer taps between matched filter and zero-forcer, and the channel, equalizer and end-to-end frequency responses"
      >
        <WaveAxes
          centre={WAVE_Y}
          ticks={[1, 0, -1]}
          ampMax={EQ_AMP}
          count={EQ_SHOWN}
          unit="symbol n"
        />
        <path
          d={shown
            .map(
              (n, i) =>
                `${i === 0 ? 'M' : 'L'} ${eqX(i).toFixed(1)} ${eqY(received[n] ?? 0).toFixed(1)}`,
            )
            .join(' ')}
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth={1}
          strokeDasharray="3 2"
          opacity={0.7}
        />
        {shown.map((n, i) => (
          <g key={n}>
            <line
              x1={eqX(i)}
              y1={eqY(0)}
              x2={eqX(i)}
              y2={eqY(output[n] ?? 0)}
              className="stroke-estimate"
              strokeWidth={1.4}
            />
            <circle
              cx={eqX(i)}
              cy={eqY(reference[n] ?? 0)}
              r={4}
              className="fill-card stroke-truth"
              strokeWidth={1.3}
            />
            <circle
              cx={eqX(i)}
              cy={eqY(output[n] ?? 0)}
              r={2.4}
              className="fill-estimate"
            />
          </g>
        ))}

        {/* Shape of the equalizer */}
        <text
          x={12}
          y={PANEL_TOP - 27}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          taps <Sym base="h" sub="k" />, unit norm
        </text>
        <PanelAxes left={LEFT} right={STEMS_RIGHT} />
        <line
          x1={LEFT}
          y1={stemY(0)}
          x2={STEMS_RIGHT}
          y2={stemY(0)}
          className="stroke-border"
          strokeWidth={1}
        />
        <AxisTicksY
          x={LEFT}
          ticks={[1, 0, -1].map((v) => ({ y: stemY(v), label: signed(v) }))}
        />
        <AxisTicks
          y={PANEL_BOTTOM}
          ticks={shape.map((_, k) => ({
            x: stemX(k, taps),
            label: String(k),
          }))}
        />
        {shape.map((value, k) => {
          const x = stemX(k, taps)
          const m = stemY(matchedShape[k] ?? 0)
          const z = stemY(zeroForcerShape[k] ?? 0)
          return (
            <g key={k}>
              <line
                x1={x}
                y1={stemY(0)}
                x2={x}
                y2={stemY(value)}
                className="stroke-estimate"
                strokeWidth={2.4}
              />
              <circle
                cx={x}
                cy={stemY(value)}
                r={4}
                className="fill-estimate"
              />
              <path
                d={`M ${x - 13} ${m - 4} h 8 l -4 8 Z`}
                className="fill-h1 stroke-card"
                strokeWidth={0.8}
              />
              <rect
                x={x + 6}
                y={z - 3.5}
                width={7}
                height={7}
                className="fill-detection stroke-card"
                strokeWidth={0.8}
              />
            </g>
          )
        })}

        {/* Frequency responses */}
        <text
          x={CURVE_LEFT - 30}
          y={PANEL_TOP - 27}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          power, dB, against f
        </text>
        {[0, -20].map((db) => (
          <line
            key={db}
            x1={CURVE_LEFT}
            y1={dbY(10 ** (db / 10))}
            x2={RIGHT}
            y2={dbY(10 ** (db / 10))}
            className="stroke-border"
            strokeWidth={1}
          />
        ))}
        <path
          d={responsePath(channel)}
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth={1.4}
          strokeDasharray="5 3"
        />
        <path
          d={responsePath(solution.h)}
          fill="none"
          className="stroke-estimate"
          strokeWidth={1.8}
        />
        <path
          d={FREQUENCIES.map(
            (f, i) =>
              `${i === 0 ? 'M' : 'L'} ${freqX(f).toFixed(1)} ${dbY(powerResponse(channel, f) * powerResponse(solution.h, f)).toFixed(1)}`,
          ).join(' ')}
          fill="none"
          className="stroke-truth"
          strokeWidth={2}
        />
        <PanelAxes left={CURVE_LEFT} right={RIGHT} />
        <AxisTicksY
          x={CURVE_LEFT}
          ticks={[20, 0, -20, -40].map((db) => ({
            y: dbY(10 ** (db / 10)),
            label: signed(db),
          }))}
        />
        <AxisTicks
          y={PANEL_BOTTOM}
          ticks={[0, 0.25, 0.5].map((f) => ({
            x: freqX(f),
            label: String(f),
          }))}
        />
      </Plot>
    </FigureShell>
  )
}

function WienerFirFigure() {
  const [mode, setMode] = useState<Mode>('denoiser')
  const [denoiser, setDenoiser] = useState<DenoiserState>(EXERCISE)
  const [equalizer, setEqualizer] = useState<EqualizerState>({
    snrDb: 10,
    echo: 0.6,
    taps: 8,
    seed: 7,
  })

  const modeToggle = (
    <div className="col-span-full flex flex-wrap gap-2">
      {(['denoiser', 'equalizer'] satisfies ReadonlyArray<Mode>).map(
        (option) => (
          <Button
            key={option}
            type="button"
            size="sm"
            variant={mode === option ? 'secondary' : 'outline'}
            aria-pressed={mode === option}
            onClick={() => {
              setMode(option)
            }}
          >
            {mode === option ? (
              <Check className="size-4" aria-hidden="true" />
            ) : null}
            {option === 'denoiser' ? 'AR(1) denoiser' : 'Channel equalizer'}
          </Button>
        ),
      )}
    </div>
  )

  return (
    <section aria-label="Wiener FIR filter" className="space-y-3">
      {modeToggle}
      {mode === 'denoiser' ? (
        <DenoiserView state={denoiser} onChange={setDenoiser} />
      ) : (
        <EqualizerView state={equalizer} onChange={setEqualizer} />
      )}
    </section>
  )
}

export { WienerFirFigure }
