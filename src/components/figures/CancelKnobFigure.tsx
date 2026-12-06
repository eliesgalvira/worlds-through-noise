import { useMemo, useState } from 'react'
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
import { gaussian, makeRng } from '@/domain/math/kernel.ts'
import { dotProduct } from '@/domain/math/wiener.ts'

const N = 300
const W = 640
const H = 404
/** Left margin for the vertical-axis numbers. */
const LEFT = 40
const RIGHT = W - 12
/** Centre lines of the two waveform strips, and their half height. */
const MIC_Y = 53
const OUT_Y = 151
const STRIP_HALF = 45
/** Amplitude that fills half a strip. */
const AMP_MAX = 4.5
/** The parabola panel: P_z from 0 at CURVE_BOTTOM to P_MAX at CURVE_TOP. */
const CURVE_TOP = 240
const CURVE_BOTTOM = 372
const P_MAX = 3.2
const H_MIN = -0.2
const H_MAX = 1.8

/**
 * Music and jackhammer as the exam states them: zero mean, unit power and
 * uncorrelated. The jackhammer is made orthogonal to the music over these N
 * samples, so the measured powers obey the exam's algebra exactly.
 */
function makeScene(seed: number): {
  readonly music: ReadonlyArray<number>
  readonly noise: ReadonlyArray<number>
} {
  const rng = makeRng(seed)
  const music: Array<number> = []
  const noise: Array<number> = []
  for (let n = 0; n < N; n += 1) {
    music.push(
      0.9 * Math.sin(2 * Math.PI * 0.021 * n) +
        0.45 * Math.sin(2 * Math.PI * 0.053 * n + 1.2) +
        0.12 * gaussian(rng),
    )
    // Jackhammer: hard periodic bursts.
    const phase = (n % 46) / 46
    const burst = phase < 0.3 ? Math.sign(Math.sin(2 * Math.PI * 0.23 * n)) : 0
    noise.push(1.15 * burst + 0.1 * gaussian(rng))
  }
  const centred = (values: ReadonlyArray<number>) => {
    const mean = values.reduce((a, v) => a + v, 0) / values.length
    return values.map((v) => v - mean)
  }
  const unitPower = (values: ReadonlyArray<number>) => {
    const power = dotProduct(values, values) / values.length
    const scale = 1 / Math.sqrt(Math.max(power, 1e-12))
    return values.map((v) => v * scale)
  }
  const s = unitPower(centred(music))
  const raw = centred(noise)
  const leak = dotProduct(raw, s) / dotProduct(s, s)
  const w = unitPower(raw.map((v, n) => v - leak * (s[n] ?? 0)))
  return { music: s, noise: w }
}

const xOfN = (n: number) => LEFT + (n / (N - 1)) * (RIGHT - LEFT)
const yOfAmp = (centre: number, v: number) =>
  centre - (Math.max(-AMP_MAX, Math.min(AMP_MAX, v)) / AMP_MAX) * STRIP_HALF
const xOfH = (h: number) =>
  LEFT + ((h - H_MIN) / (H_MAX - H_MIN)) * (RIGHT - LEFT)
const yOfP = (p: number) =>
  CURVE_BOTTOM - (Math.min(p, P_MAX) / P_MAX) * (CURVE_BOTTOM - CURVE_TOP)

function tracePath(values: ReadonlyArray<number>, centre: number): string {
  return values
    .map(
      (v, n) =>
        `${n === 0 ? 'M' : 'L'} ${xOfN(n).toFixed(1)} ${yOfAmp(centre, v).toFixed(1)}`,
    )
    .join(' ')
}

function curvePath(f: (h: number) => number): string {
  return Array.from({ length: 121 }, (_, i) => {
    const h = H_MIN + (i / 120) * (H_MAX - H_MIN)
    return `${i === 0 ? 'M' : 'L'} ${xOfH(h).toFixed(1)} ${yOfP(f(h)).toFixed(1)}`
  }).join(' ')
}

function formatSnr(a: number, b: number): string {
  if (Math.abs(a) < 1e-6 && Math.abs(b) < 1e-6) {
    return 'silence: A = B = 0'
  }
  if (Math.abs(b) < 1e-6) {
    return '∞ (no jackhammer)'
  }
  return `${formatNumber(10 * Math.log10((a * a) / (b * b)), 1)} dB`
}

function CancelKnobFigure() {
  const [gain, setGain] = useState(0.3)
  const [alpha, setAlpha] = useState(0)

  const { music, noise } = useMemo(() => makeScene(9), [])

  // x = s + w (main mic), y = αs + w (reference mic), z = x − h·y.
  const x = music.map((s, n) => s + (noise[n] ?? 0))
  const z = music.map((s, n) => {
    const w = noise[n] ?? 0
    return s + w - gain * (alpha * s + w)
  })

  // Everything below is measured on the waveform z(n).
  const measuredPz = dotProduct(z, z) / N
  const measuredA = dotProduct(z, music) / N
  const measuredB = dotProduct(z, noise) / N

  const theoryPz = (h: number) => (1 - h * alpha) ** 2 + (1 - h) ** 2
  const hOpt = (alpha + 1) / (alpha * alpha + 1)
  const aOpt = (1 - alpha) / (alpha * alpha + 1)
  const bOpt = (alpha * (alpha - 1)) / (alpha * alpha + 1)
  const atOptimum = Math.abs(gain - hOpt) < 0.006

  const cursorX = xOfH(gain)
  const optX = xOfH(hOpt)

  return (
    <FigureShell
      title="Turn the knob until the jackhammer disappears"
      instruction="Mic 1 hears music plus jackhammer (top trace). Mic 2 hears the jackhammer plus a leak $\alpha$ of the music. The knob subtracts $h$ times mic 2, and the amber trace is what is left, drawn over the clean music. Find the quietest $h$ on the parabola. Then raise the leak $\alpha$ and look at what the quietest output has lost."
      controls={
        <>
          <SliderControl
            label="Cancellation gain"
            variable="h"
            value={gain}
            min={H_MIN}
            max={H_MAX}
            step={0.01}
            meaning="How much of mic 2 you subtract. Or drag the point on the parabola."
            onValueChange={setGain}
            format={(v) => v.toFixed(2)}
          />
          <SliderControl
            label="Music leak into mic 2"
            variable="α"
            value={alpha}
            min={0}
            max={1}
            step={0.01}
            meaning="0: mic 2 hears only the jackhammer. 1: both mics hear the same."
            onValueChange={setAlpha}
            format={(v) => v.toFixed(2)}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setGain(hOpt)
            }}
          >
            <MathText text="Snap to $h_{opt}$" />
          </Button>
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Power of $z(n)$, measured"
            value={formatNumber(measuredPz, 3)}
            tone="h1"
          />
          <ReadoutRow
            label="Theory $P_z = A^2 + B^2$"
            value={formatNumber(theoryPz(gain), 3)}
          />
          <ReadoutRow
            label="Music gain $A = 1 - h\alpha$, measured $E\{zs\}$"
            value={formatNumber(measuredA, 3)}
          />
          <ReadoutRow
            label="Jackhammer gain $B = 1 - h$, measured $E\{zw\}$"
            value={formatNumber(measuredB, 3)}
            tone="bad"
          />
          <ReadoutRow
            label="SNR of $z(n)$, $A^2/B^2$"
            value={formatSnr(measuredA, measuredB)}
            tone={atOptimum ? 'good' : 'default'}
          />
          <ReadoutRow
            label="Optimum $h_{opt} = \frac{\alpha+1}{\alpha^2+1}$"
            value={formatNumber(hOpt, 3)}
            tone="good"
          />
          <ReadoutRow
            label="At $h_{opt}$: $A = \frac{1-\alpha}{\alpha^2+1}$, $B = \frac{\alpha(\alpha-1)}{\alpha^2+1}$"
            value={`${formatNumber(aOpt, 3)}, ${formatNumber(bOpt, 3)}`}
            tone="good"
          />
          <ReadoutRow
            label="At $h_{opt}$: SNR $= 1/\alpha^2$"
            value={
              alpha === 0
                ? '∞ (no jackhammer)'
                : alpha === 1
                  ? 'silence: A = B = 0'
                  : `${formatNumber(-20 * Math.log10(alpha), 1)} dB`
            }
            tone="good"
          />
          <ReadoutNote>
            <MathText text="The scene has exactly unit-power, uncorrelated music and jackhammer over these 300 samples, as the exam assumes, so the measured power lands on the theoretical parabola to the last digit. At $\alpha = 1$ the quietest output is silence: the knob that kills the jackhammer kills the music with it." />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          { label: 'mic 1: $x = s + w$', swatchClass: 'stroke-h0' },
          {
            label: 'output $z = x - h\\,y$ and its power $P_z$',
            swatchClass: 'stroke-h1',
          },
          { label: 'clean music $s$', swatchClass: 'stroke-truth' },
          {
            label: 'music left, $A^2$',
            swatchClass: 'stroke-truth',
            dash: true,
          },
          {
            label: 'jackhammer left, $B^2$',
            swatchClass: 'stroke-false-alarm',
            dash: true,
          },
          {
            label: 'your gain $h$',
            swatchClass: 'fill-cursor',
            mark: 'dot',
          },
        ]}
      />
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="Microphone signal, cleaned output over the clean music, and the output power as a parabola in the gain"
        onDragPoint={(px, py) => {
          if (py < CURVE_TOP - 24) {
            return
          }
          const h = H_MIN + ((px - LEFT) / (RIGHT - LEFT)) * (H_MAX - H_MIN)
          setGain(Math.min(H_MAX, Math.max(H_MIN, h)))
        }}
      >
        {/* Mic 1 */}
        <line
          x1={LEFT}
          y1={MIC_Y}
          x2={RIGHT}
          y2={MIC_Y}
          className="stroke-border"
          strokeWidth={1}
        />
        <path
          d={tracePath(x, MIC_Y)}
          fill="none"
          className="stroke-h0"
          strokeWidth={1.1}
          opacity={0.85}
        />
        <AxisTicksY
          x={LEFT}
          ticks={[3, 0, -3].map((v) => ({
            y: yOfAmp(MIC_Y, v),
            label: v < 0 ? `−${String(-v)}` : String(v),
          }))}
        />
        <text
          x={LEFT + 8}
          y={MIC_Y - STRIP_HALF + 10}
          className="plot-halo fill-h0 font-mono plot-text-xs"
        >
          mic 1: x(n) = s(n) + w(n)
        </text>
        {/* Output over the clean music */}
        <line
          x1={LEFT}
          y1={OUT_Y}
          x2={RIGHT}
          y2={OUT_Y}
          className="stroke-border"
          strokeWidth={1}
        />
        <path
          d={tracePath(music, OUT_Y)}
          fill="none"
          className="stroke-truth"
          strokeWidth={1}
          opacity={0.45}
        />
        <path
          d={tracePath(z, OUT_Y)}
          fill="none"
          className="stroke-h1"
          strokeWidth={1.3}
        />
        <AxisTicksY
          x={LEFT}
          ticks={[3, 0, -3].map((v) => ({
            y: yOfAmp(OUT_Y, v),
            label: v < 0 ? `−${String(-v)}` : String(v),
          }))}
        />
        <line
          x1={LEFT}
          y1={MIC_Y - STRIP_HALF}
          x2={LEFT}
          y2={OUT_Y + STRIP_HALF}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <line
          x1={LEFT}
          y1={OUT_Y + STRIP_HALF}
          x2={RIGHT}
          y2={OUT_Y + STRIP_HALF}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <AxisTicks
          y={OUT_Y + STRIP_HALF}
          ticks={[0, 100, 200].map((n) => ({
            x: xOfN(n),
            label: String(n),
          }))}
        />
        <text
          x={RIGHT}
          y={OUT_Y + STRIP_HALF + 14}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          sample n
        </text>
        <text
          x={LEFT + 8}
          y={OUT_Y - STRIP_HALF + 10}
          className="plot-halo fill-h1-ink font-mono plot-text-xs"
        >
          output z(n) = x(n) − h·y(n), over the music s(n)
        </text>

        {/* The one-dimensional bowl */}
        <text
          x={12}
          y={CURVE_TOP - 10}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          power of z(n): a one-dimensional slice of the bowl
        </text>
        <path
          d={curvePath((h) => (1 - h * alpha) ** 2)}
          fill="none"
          className="stroke-truth"
          strokeWidth={1.1}
          strokeDasharray="5 3"
          opacity={0.7}
        />
        <path
          d={curvePath((h) => (1 - h) ** 2)}
          fill="none"
          className="stroke-false-alarm"
          strokeWidth={1.1}
          strokeDasharray="5 3"
          opacity={0.8}
        />
        <path
          d={curvePath(theoryPz)}
          fill="none"
          className="stroke-h1"
          strokeWidth={2}
        />
        <line
          x1={optX}
          y1={CURVE_TOP - 4}
          x2={optX}
          y2={CURVE_BOTTOM}
          className="stroke-detection"
          strokeWidth={1.4}
          strokeDasharray="4 3"
        />
        <circle
          cx={optX}
          cy={yOfP(theoryPz(hOpt))}
          r={3.5}
          className="fill-detection"
        />
        <text
          x={optX + 6}
          y={CURVE_TOP + 6}
          className="plot-halo fill-detection font-mono plot-text-sm"
        >
          <Sym base="h" sub="opt" /> = {formatNumber(hOpt, 2)}
        </text>
        <line
          x1={cursorX}
          y1={yOfP(measuredPz)}
          x2={cursorX}
          y2={CURVE_BOTTOM}
          className="stroke-cursor"
          strokeWidth={1}
          opacity={0.5}
        />
        <circle
          cx={cursorX}
          cy={yOfP(measuredPz)}
          r={6}
          className="fill-cursor stroke-card"
          strokeWidth={1.5}
        />
        <line
          x1={LEFT}
          y1={CURVE_TOP - 4}
          x2={LEFT}
          y2={CURVE_BOTTOM}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <line
          x1={LEFT}
          y1={CURVE_BOTTOM}
          x2={RIGHT}
          y2={CURVE_BOTTOM}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        <AxisTicksY
          x={LEFT}
          ticks={[0, 1, 2, 3].map((p) => ({ y: yOfP(p), label: String(p) }))}
        />
        <AxisTicks
          y={CURVE_BOTTOM}
          ticks={[0, 0.5, 1, 1.5].map((h) => ({
            x: xOfH(h),
            label: String(h),
          }))}
        />
        <text
          x={RIGHT}
          y={CURVE_BOTTOM + 28}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          gain h
        </text>
      </Plot>
    </FigureShell>
  )
}

export { CancelKnobFigure }
