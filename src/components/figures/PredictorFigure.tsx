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
import { formatNumber } from '@/components/figures/figure-utils.ts'
import { gaussianVector, makeRng } from '@/domain/math/kernel.ts'
import {
  linearPredictor,
  meanSquare,
  meanSquaredError,
  predictOneStep,
  predictionErrorResponse,
  realTones,
  tonesInNoiseAutocorrelation,
} from '@/domain/math/wiener.ts'

/** Tone frequencies, never told to the filter, and their fixed phases. */
const FREQUENCIES = [0.12, 0.31]
const PHASES = [0.7, 2.1]
/** Samples simulated, samples skipped as transient, samples drawn. */
const SIMULATED = 2400
const SKIP = 40
const SHOWN = 120

const W = 640
const H = 432
const LEFT = 40
const RIGHT = W - 12
/** Centre lines of the three waveform strips, and their half height. */
const X_Y = 44
const Y_Y = 122
const E_Y = 200
const STRIP_HALF = 34
const AMP_MAX = 3.2
/** Frequency panel: DB_MAX at F_TOP, DB_MIN at F_BOTTOM. */
const F_TOP = 272
const F_BOTTOM = 400
const DB_MAX = 18
const DB_MIN = -48

const xOfN = (n: number) => LEFT + (n / SHOWN) * (RIGHT - LEFT)
const yOfAmp = (centre: number, v: number) =>
  centre - (Math.max(-AMP_MAX, Math.min(AMP_MAX, v)) / AMP_MAX) * STRIP_HALF
const xOfF = (f: number) => LEFT + (f + 0.5) * (RIGHT - LEFT)
const yOfDb = (db: number) =>
  F_TOP +
  ((DB_MAX - Math.max(DB_MIN, Math.min(DB_MAX, db))) / (DB_MAX - DB_MIN)) *
    (F_BOTTOM - F_TOP)
const toDb = (power: number) => 10 * Math.log10(Math.max(power, 1e-12))

function tracePath(values: ReadonlyArray<number>, centre: number): string {
  return values
    .slice(SKIP, SKIP + SHOWN + 1)
    .map(
      (v, n) =>
        `${n === 0 ? 'M' : 'L'} ${xOfN(n).toFixed(1)} ${yOfAmp(centre, v).toFixed(1)}`,
    )
    .join(' ')
}

const signed = (value: number) =>
  value < 0 ? `−${String(-value)}` : String(value)

function PredictorFigure() {
  const [snrDb, setSnrDb] = useState(6)
  const [taps, setTaps] = useState(3)
  const [toneCount, setToneCount] = useState(1)
  const [seed, setSeed] = useState(4)

  const snr = 10 ** (snrDb / 10)
  // Total power is 1: each tone carries SNR·σ_w², the noise the rest.
  const noisePower = 1 / (1 + toneCount * snr)
  const tones = useMemo(
    () =>
      FREQUENCIES.slice(0, toneCount).map((frequency) => ({
        frequency,
        power: snr * noisePower,
      })),
    [toneCount, snr, noisePower],
  )

  // The design sees only the autocorrelation, never the frequencies.
  const solution = useMemo(
    () => linearPredictor(tonesInNoiseAutocorrelation(tones, noisePower), taps),
    [tones, noisePower, taps],
  )

  const unitNoise = useMemo(
    () => gaussianVector(makeRng(seed), SIMULATED),
    [seed],
  )
  const run = useMemo(() => {
    const tone = realTones(tones, PHASES, SIMULATED)
    const sigma = Math.sqrt(noisePower)
    const x = tone.map((t, n) => t + sigma * (unitNoise[n] ?? 0))
    const { prediction, error } = predictOneStep(solution.h, x)
    return {
      tone,
      x,
      prediction,
      error,
      errorPower: meanSquare(error, SKIP),
      toneError: meanSquaredError(prediction, tone, SKIP),
    }
  }, [tones, noisePower, unitNoise, solution])

  // Prediction-error filter on a grid that contains the tone lines exactly.
  const lines = tones.flatMap((tone) => [-tone.frequency, tone.frequency])
  const grid = [
    ...Array.from({ length: 401 }, (_, i) => -0.5 + i / 400),
    ...lines,
  ].sort((a, b) => a - b)
  const responsePath = grid
    .map(
      (f, i) =>
        `${i === 0 ? 'M' : 'L'} ${xOfF(f).toFixed(1)} ${yOfDb(toDb(predictionErrorResponse(solution.h, f))).toFixed(1)}`,
    )
    .join(' ')
  const notches = tones.map((tone) =>
    toDb(predictionErrorResponse(solution.h, tone.frequency)),
  )
  const short = lines.length - taps
  const verdict =
    short > 0
      ? `${String(short)} zero${short > 1 ? 's' : ''} short`
      : 'enough zeros'

  return (
    <FigureShell
      title="Watch the predictor split tone from noise"
      instruction="The filter is designed from the autocorrelation alone: nobody tells it a frequency. Top: the observed $x(n)$, its prediction $y(n)$ from the past $Q$ samples drawn over the hidden tone, and the error $e(n)$ that refused to be predicted. Bottom: the filter that turns $x$ into $e$. Raise the SNR and count the notches it digs. Then switch to two tones and find the smallest $Q$ that still digs them all."
      controls={
        <>
          <SliderControl
            label="Tone SNR"
            variable="SNR"
            value={snrDb}
            min={-10}
            max={40}
            step={1}
            meaning="Power of each tone over the noise power: how much memory survives."
            onValueChange={setSnrDb}
            format={(v) => `${v.toFixed(0)} dB`}
          />
          <SliderControl
            label="Predictor length"
            variable="Q"
            value={taps}
            min={1}
            max={10}
            step={1}
            meaning="Real taps, so $Q$ zeros to place. A real tone is two lines, $\pm f_0$."
            onValueChange={setTaps}
            format={(v) => `Q = ${v.toFixed(0)}`}
          />
          <div className="flex flex-wrap gap-2">
            {[1, 2].map((count) => (
              <Button
                key={count}
                type="button"
                size="sm"
                variant={toneCount === count ? 'secondary' : 'outline'}
                aria-pressed={toneCount === count}
                onClick={() => {
                  setToneCount(count)
                }}
              >
                {toneCount === count ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : null}
                {count === 1 ? 'One tone' : 'Two tones'}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setSeed((s) => s + 1)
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
            label="$\xi_{\min}$ (theory)"
            value={formatNumber(solution.xiMin, 4)}
            tone="h1"
          />
          <ReadoutRow
            label={`Power of $e(n)$, measured on ${String(SIMULATED - SKIP)} samples`}
            value={formatNumber(run.errorPower, 4)}
            tone="h1"
          />
          <ReadoutRow
            label="Noise floor $\sigma_w^2$"
            value={formatNumber(noisePower, 4)}
          />
          <ReadoutRow
            label="Tone missed, $E\{(y-t)^2\}$, measured"
            value={formatNumber(run.toneError, 4)}
            tone="estimate"
          />
          <ReadoutRow
            label={`$|H_{eq}|^2$ at the tone${toneCount > 1 ? 's' : ''}`}
            value={`${notches.map((db) => formatNumber(db, 1)).join(', ')} dB`}
          />
          <ReadoutRow
            label="Spectral lines to null against zeros $Q$"
            value={`${String(lines.length)} lines, ${String(taps)} zeros`}
            tone={short > 0 ? 'bad' : 'good'}
          />
          <ReadoutNote>
            <MathText text="$\xi_{\min} = \sigma_w^2 + E\{(y-t)^2\}$: the error is the noise no past can call, plus what the predictor still misses of the tone. Each real tone $A\cos(2\pi f_0 n + \varphi)$ is two spectral lines, at $\pm f_0$, so $M$ real tones need $Q \geq 2M$ real taps. The complex exponential $Ae^{j2\pi f_0 n}$ of the slides is one line: there $M$ tones need $Q \geq M$ complex taps." />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          {
            label: 'observed $x(n) = t(n) + w(n)$',
            swatchClass: 'stroke-muted-foreground',
          },
          { label: 'prediction $y(n)$', swatchClass: 'stroke-estimate' },
          {
            label: 'hidden tone $t(n)$ and its lines $\\pm f_k$',
            swatchClass: 'stroke-truth',
            dash: true,
          },
          {
            label: 'error $e(n)$ and its filter $|H_{eq}(f)|^2$',
            swatchClass: 'stroke-h1',
          },
        ]}
      />
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="Observed signal, its one-step prediction over the hidden tone, the prediction error, and the frequency response of the prediction-error filter with notches at the tone frequencies"
      >
        {[X_Y, Y_Y, E_Y].map((centre) => (
          <g key={centre}>
            <line
              x1={LEFT}
              y1={centre}
              x2={RIGHT}
              y2={centre}
              className="stroke-border"
              strokeWidth={1}
            />
            <AxisTicksY
              x={LEFT}
              ticks={[2, 0, -2].map((v) => ({
                y: yOfAmp(centre, v),
                label: signed(v),
              }))}
            />
          </g>
        ))}
        <path
          d={tracePath(run.x, X_Y)}
          fill="none"
          className="stroke-muted-foreground"
          strokeWidth={1.1}
        />
        <text
          x={LEFT + 8}
          y={X_Y - STRIP_HALF + 8}
          className="plot-halo fill-muted-foreground font-mono plot-text-xs"
        >
          observed x(n)
        </text>
        <path
          d={tracePath(run.tone, Y_Y)}
          fill="none"
          className="stroke-truth"
          strokeWidth={1}
          strokeDasharray="3 2"
          opacity={0.7}
        />
        <path
          d={tracePath(run.prediction, Y_Y)}
          fill="none"
          className="stroke-estimate"
          strokeWidth={1.5}
        />
        <text
          x={LEFT + 8}
          y={Y_Y - STRIP_HALF + 8}
          className="plot-halo fill-estimate font-mono plot-text-xs"
        >
          prediction y(n), over the hidden tone t(n)
        </text>
        <path
          d={tracePath(run.error, E_Y)}
          fill="none"
          className="stroke-h1"
          strokeWidth={1.2}
        />
        <text
          x={LEFT + 8}
          y={E_Y - STRIP_HALF + 8}
          className="plot-halo fill-h1-ink font-mono plot-text-xs"
        >
          error e(n) = x(n) − y(n)
        </text>
        <line
          x1={LEFT}
          y1={X_Y - STRIP_HALF}
          x2={LEFT}
          y2={E_Y + STRIP_HALF}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <line
          x1={LEFT}
          y1={E_Y + STRIP_HALF}
          x2={RIGHT}
          y2={E_Y + STRIP_HALF}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <AxisTicks
          y={E_Y + STRIP_HALF}
          ticks={[0, 40, 80].map((n) => ({ x: xOfN(n), label: String(n) }))}
        />
        <text
          x={RIGHT}
          y={E_Y + STRIP_HALF + 14}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          sample n
        </text>

        {/* Prediction-error filter, two-sided so both lines of a real tone show */}
        <text
          x={12}
          y={F_TOP - 10}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          |<Sym base="H" sub="eq" />
          (f)|², dB, against f
        </text>
        <text
          x={RIGHT}
          y={F_TOP - 10}
          textAnchor="end"
          className={
            short > 0
              ? 'fill-false-alarm font-mono plot-text-xs'
              : 'fill-detection font-mono plot-text-xs'
          }
        >
          {lines.length} lines, Q = {taps}: {verdict}
        </text>
        {[0, -20, -40].map((db) => (
          <line
            key={db}
            x1={LEFT}
            y1={yOfDb(db)}
            x2={RIGHT}
            y2={yOfDb(db)}
            className="stroke-border"
            strokeWidth={1}
            opacity={db === 0 ? 1 : 0.6}
          />
        ))}
        {lines.map((f) => (
          <line
            key={f}
            x1={xOfF(f)}
            y1={F_TOP + 12}
            x2={xOfF(f)}
            y2={F_BOTTOM}
            className="stroke-truth"
            strokeWidth={1.2}
            strokeDasharray="4 4"
            opacity={0.7}
          />
        ))}
        <path
          d={responsePath}
          fill="none"
          className="stroke-h1"
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        {tones.flatMap((tone, k) =>
          [-1, 1].map((sign) => (
            <text
              key={`${String(k)}:${String(sign)}`}
              x={xOfF(sign * tone.frequency)}
              y={F_TOP + 8}
              textAnchor="middle"
              className="plot-halo fill-truth font-mono plot-text-xs"
            >
              {sign < 0 ? '−' : '+'}
              {k === 0 ? 'f₀' : 'f₁'}
            </text>
          )),
        )}
        <line
          x1={LEFT}
          y1={F_TOP}
          x2={LEFT}
          y2={F_BOTTOM}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <line
          x1={LEFT}
          y1={F_BOTTOM}
          x2={RIGHT}
          y2={F_BOTTOM}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <AxisTicksY
          x={LEFT}
          ticks={[0, -20, -40].map((db) => ({
            y: yOfDb(db),
            label: signed(db),
          }))}
        />
        <AxisTicks
          y={F_BOTTOM}
          ticks={[-0.4, -0.2, 0, 0.2, 0.4].map((f) => ({
            x: xOfF(f),
            label: signed(f),
          }))}
        />
        <text
          x={RIGHT}
          y={F_BOTTOM + 28}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          f
        </text>
      </Plot>
    </FigureShell>
  )
}

export { PredictorFigure }
