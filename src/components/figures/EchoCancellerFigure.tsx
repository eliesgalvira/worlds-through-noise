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
} from '@/components/figures/shared.tsx'
import { formatNumber } from '@/components/figures/figure-utils.ts'
import { ERLE_TARGET_DB, runEchoCanceller } from '@/domain/math/adaptive.ts'
import type {
  AdaptiveAlgorithm,
  AlgorithmKind,
} from '@/domain/math/adaptive.ts'

const STEPS = 2400
const HALF = STEPS / 2
/** Samples in the close-up. */
const ZOOM = 120

const ALGORITHMS: ReadonlyArray<{
  readonly kind: AlgorithmKind
  readonly label: string
}> = [
  { kind: 'lms', label: 'LMS' },
  { kind: 'nlms', label: 'NLMS' },
  { kind: 'rls', label: 'RLS' },
]

// Call panel: microphone and output above, ERLE below, one time axis.
const W = 600
const H = 310
const LEFT = 36
const RIGHT = W - 12
const WAVE_TOP = 24
const WAVE_BOTTOM = 118
const WAVE_MID = (WAVE_TOP + WAVE_BOTTOM) / 2
const ERLE_TOP = 150
const ERLE_BOTTOM = H - 28
const ERLE_MIN = -5
/** The ERLE axis reaches at least this far, so small changes keep their size. */
const ERLE_MAX = 35

// Close-up and taps
const S_W = 420
const S_H = 200
const S_LEFT = 36
const S_RIGHT = S_W - 10
const S_TOP = 26
const S_BOTTOM = S_H - 26
const S_MID = (S_TOP + S_BOTTOM) / 2

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), hi)
const xOf = (n: number) => LEFT + (n / STEPS) * (RIGHT - LEFT)

function linePath(
  points: ReadonlyArray<{ readonly x: number; readonly y: number }>,
): string {
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ')
}

function samplesOrNever(samples: number | null): string {
  return samples === null ? 'not reached' : `${String(samples)} samples`
}

function EchoCancellerFigure() {
  const clipId = useId()
  const [kind, setKind] = useState<AlgorithmKind>('nlms')
  const [muLms, setMuLms] = useState(0.02)
  const [muNlms, setMuNlms] = useState(0.2)
  const [lambda, setLambda] = useState(0.99)
  const [echoToVoiceDb, setEchoToVoiceDb] = useState(15)
  const [pathChange, setPathChange] = useState(false)
  const [seed, setSeed] = useState(1)
  const [zoomAt, setZoomAt] = useState(1000)

  const run = useMemo(() => {
    const algorithm: AdaptiveAlgorithm =
      kind === 'lms'
        ? { kind, mu: muLms }
        : kind === 'nlms'
          ? { kind, mu: muNlms, epsilon: 0.05 }
          : { kind, lambda, delta: 0.01 }
    return runEchoCanceller({
      algorithm,
      echoToVoiceDb,
      pathChange,
      steps: STEPS,
      seed,
    })
  }, [kind, muLms, muNlms, lambda, echoToVoiceDb, pathChange, seed])
  const { lockTime, relockTime, divergedAt } = run
  const diverged = divergedAt !== null

  // The vertical scale follows the microphone, so an output that blows up is
  // cut at the frame instead of flattening everything else.
  const micPeak = Math.max(...run.mic.map(Math.abs), 1e-6)
  const waveY = (v: number) =>
    WAVE_MID - (clamp(v / micPeak, -1.3, 1.3) * (WAVE_BOTTOM - WAVE_TOP)) / 2
  const wavePath = (signal: ReadonlyArray<number>) =>
    linePath(signal.map((v, n) => ({ x: xOf(n), y: waveY(v) })))

  const erleTop = Math.max(ERLE_MAX, Math.max(...run.erleDb) + 3)
  const erleY = (db: number) =>
    ERLE_BOTTOM -
    ((clamp(db, ERLE_MIN - 10, erleTop) - ERLE_MIN) / (erleTop - ERLE_MIN)) *
      (ERLE_BOTTOM - ERLE_TOP)
  const erleTicks = [0, 15, 30, 45, 60, 75].filter((db) => db < erleTop)

  // Close-up
  const zoomStart = clamp(Math.round(zoomAt - ZOOM / 2), 0, STEPS - ZOOM)
  const zoomed = (signal: ReadonlyArray<number>) =>
    signal.slice(zoomStart, zoomStart + ZOOM)
  const zoomPeak = Math.max(
    ...zoomed(run.mic).map(Math.abs),
    ...zoomed(run.voice).map(Math.abs),
    1e-6,
  )
  const zoomX = (i: number) => S_LEFT + (i / (ZOOM - 1)) * (S_RIGHT - S_LEFT)
  const zoomPath = (signal: ReadonlyArray<number>) =>
    linePath(
      zoomed(signal).map((v, i) => ({
        x: zoomX(i),
        y: S_MID - (clamp(v / zoomPeak, -1.3, 1.3) * (S_BOTTOM - S_TOP)) / 2,
      })),
    )

  // Taps
  const tapPeak = 1.35 * Math.max(...run.path.map(Math.abs))
  const tapY = (v: number) =>
    S_MID - (clamp(v / tapPeak, -1, 1) * (S_BOTTOM - S_TOP)) / 2
  const slot = (S_RIGHT - S_LEFT) / run.path.length
  const tapX = (i: number) => S_LEFT + (i + 0.5) * slot
  const bar = (v: number) => ({
    y: Math.min(tapY(v), S_MID),
    height: Math.abs(tapY(v) - S_MID),
  })

  const locks = [
    ...(lockTime !== null ? [lockTime] : []),
    ...(relockTime !== null ? [HALF + relockTime] : []),
  ]

  return (
    <FigureShell
      title="Take the echo out of the call"
      instruction="The loudspeaker plays the far-end voice $x(n)$. The room returns it as an echo, and the microphone hears $d(n) = \mathbf{c}^T\mathbf{x}(n) + v(n)$. The six-tap filter learns $\mathbf{c}$ while the call runs and sends $e(n)$. Change the room mid-call, and drag along the call to move the close-up."
      controls={
        <>
          <ControlRow>
            <div className="flex flex-wrap gap-2">
              {ALGORITHMS.map((option) => (
                <Button
                  key={option.kind}
                  type="button"
                  size="sm"
                  variant={kind === option.kind ? 'secondary' : 'outline'}
                  aria-pressed={kind === option.kind}
                  onClick={() => {
                    setKind(option.kind)
                  }}
                >
                  {kind === option.kind ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : null}
                  {option.label}
                </Button>
              ))}
            </div>
            <Button
              type="button"
              size="sm"
              variant={pathChange ? 'secondary' : 'outline'}
              aria-pressed={pathChange}
              onClick={() => {
                setPathChange((on) => !on)
              }}
            >
              {pathChange ? (
                <Check className="size-4" aria-hidden="true" />
              ) : null}
              Room echo changes mid-call
            </Button>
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
          {kind === 'lms' ? (
            <SliderControl
              label="LMS step"
              variable="μ"
              value={muLms}
              min={0.002}
              max={0.12}
              step={0.002}
              meaning="Fixed: the loud syllables decide how large it may be."
              onValueChange={setMuLms}
              format={(v) => `μ = ${v.toFixed(3)}`}
            />
          ) : kind === 'nlms' ? (
            <SliderControl
              label="NLMS step"
              variable="μ̃"
              value={muNlms}
              min={0.05}
              max={1.8}
              step={0.05}
              meaning="Divided by $\|\mathbf{x}(n)\|^2$, so loud and quiet syllables count alike."
              onValueChange={setMuNlms}
              format={(v) => `μ̃ = ${v.toFixed(2)}`}
            />
          ) : (
            <SliderControl
              label="RLS forgetting factor"
              variable="λ"
              value={lambda}
              min={0.95}
              max={1}
              step={0.005}
              meaning="At 1 the filter never forgets the old room."
              onValueChange={setLambda}
              format={(v) => `λ = ${v.toFixed(3)}`}
            />
          )}
          <SliderControl
            label="Echo-to-voice ratio"
            value={echoToVoiceDb}
            min={0}
            max={30}
            step={1}
            meaning="Echo power over the near-end voice power $P_v$ at the microphone."
            onValueChange={setEchoToVoiceDb}
            format={(v) => `${v.toFixed(0)} dB`}
          />
          <SliderControl
            label="Close-up position"
            variable="n"
            value={zoomAt}
            min={0}
            max={STEPS}
            step={20}
            meaning="The 120 samples drawn large under the call."
            onValueChange={setZoomAt}
            format={(v) => `n = ${v.toFixed(0)}`}
          />
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="ERLE over the last 20%"
            value={
              diverged ? 'diverged' : `${formatNumber(run.steadyErleDb, 1)} dB`
            }
            tone={diverged ? 'bad' : 'good'}
          />
          <ReadoutRow
            label={`Time to ${String(ERLE_TARGET_DB)} dB ERLE`}
            value={samplesOrNever(lockTime)}
          />
          <ReadoutRow
            label="The same after the room changes"
            value={pathChange ? samplesOrNever(relockTime) : '—'}
          />
          <ReadoutRow
            label="Tap mismatch $\|\mathbf{h}(N)-\mathbf{c}\|$"
            value={diverged ? 'diverged' : formatNumber(run.tapMismatch, 3)}
            tone={diverged ? 'bad' : 'estimate'}
          />
          <ReadoutRow
            label="Residual echo power"
            value={
              diverged ? 'diverged' : formatNumber(run.residualEchoPower, 4)
            }
            tone={diverged ? 'bad' : 'default'}
          />
          <ReadoutRow
            label="Nominal voice power $P_v = \xi_{\min}$"
            value={formatNumber(run.voicePower, 4)}
          />
          <ReadoutNote>
            <MathText text="ERLE (echo return loss enhancement) is the echo power at the microphone over the echo power left in $e(n)$. It leaves the near-end voice out, which only a simulation can do exactly." />
          </ReadoutNote>
        </>
      }
    >
      <Legend
        items={[
          {
            label: 'microphone $d(n)$: voice plus echo',
            swatchClass: 'stroke-muted-foreground/60',
          },
          { label: 'output $e(n)$', swatchClass: 'stroke-estimate' },
          {
            label: 'near-end voice $v(n)$',
            swatchClass: 'stroke-h1',
          },
          { label: 'ERLE', swatchClass: 'stroke-detection' },
        ]}
      />
      <Plot
        viewW={W}
        viewH={H}
        ariaLabel="Microphone signal and canceller output over the call, with the running ERLE below"
        onDragPoint={(x) => {
          setZoomAt(
            clamp(
              20 * Math.round((((x - LEFT) / (RIGHT - LEFT)) * STEPS) / 20),
              0,
              STEPS,
            ),
          )
        }}
      >
        <clipPath id={`${clipId}-wave`}>
          <rect
            x={LEFT}
            y={WAVE_TOP}
            width={RIGHT - LEFT}
            height={WAVE_BOTTOM - WAVE_TOP}
          />
        </clipPath>
        <clipPath id={`${clipId}-erle`}>
          <rect
            x={LEFT}
            y={ERLE_TOP}
            width={RIGHT - LEFT}
            height={ERLE_BOTTOM - ERLE_TOP}
          />
        </clipPath>
        <text
          x={LEFT}
          y={16}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          d(n) and e(n)
        </text>
        <g clipPath={`url(#${clipId}-wave)`} fill="none">
          <path
            d={wavePath(run.mic)}
            className="stroke-muted-foreground"
            strokeWidth={0.8}
            opacity={0.55}
          />
          <path
            d={wavePath(run.cleaned)}
            className="stroke-estimate"
            strokeWidth={0.9}
          />
        </g>
        <rect
          x={xOf(zoomStart)}
          y={WAVE_TOP}
          width={xOf(zoomStart + ZOOM) - xOf(zoomStart)}
          height={WAVE_BOTTOM - WAVE_TOP}
          className="fill-cursor/10 stroke-cursor"
          strokeWidth={1.6}
        />
        {diverged ? (
          <text
            x={RIGHT - 6}
            y={16}
            textAnchor="end"
            className="fill-false-alarm font-mono plot-text-sm"
          >
            the filter blows up at n = {divergedAt}
          </text>
        ) : null}

        <text
          x={LEFT}
          y={ERLE_TOP - 8}
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          running ERLE, dB
        </text>
        {erleTicks.map((db) => (
          <line
            key={db}
            x1={LEFT}
            y1={erleY(db)}
            x2={RIGHT}
            y2={erleY(db)}
            className="stroke-border"
          />
        ))}
        <line
          x1={LEFT}
          y1={erleY(ERLE_TARGET_DB)}
          x2={RIGHT}
          y2={erleY(ERLE_TARGET_DB)}
          className="stroke-threshold"
          strokeWidth={1.2}
          strokeDasharray="5 4"
        />
        {pathChange ? (
          <>
            <line
              x1={xOf(HALF)}
              y1={WAVE_TOP}
              x2={xOf(HALF)}
              y2={ERLE_BOTTOM}
              className="stroke-threshold"
              strokeWidth={1.4}
              strokeDasharray="5 4"
            />
            <text
              x={xOf(HALF) + 6}
              y={ERLE_TOP - 8}
              className="plot-halo fill-threshold font-mono plot-text-xs"
            >
              the room changes
            </text>
          </>
        ) : null}
        <g clipPath={`url(#${clipId}-erle)`} fill="none">
          <path
            d={linePath(run.erleDb.map((v, n) => ({ x: xOf(n), y: erleY(v) })))}
            className="stroke-detection"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </g>
        {locks.map((n) => (
          <circle
            key={n}
            cx={xOf(n)}
            cy={erleY(ERLE_TARGET_DB)}
            r={4.5}
            className="fill-detection stroke-card"
            strokeWidth={1.5}
          />
        ))}
        <line
          x1={LEFT}
          y1={ERLE_BOTTOM}
          x2={RIGHT}
          y2={ERLE_BOTTOM}
          className="stroke-muted-foreground"
        />
        <AxisTicksY
          x={LEFT}
          ticks={erleTicks.map((db) => ({
            y: erleY(db),
            label: String(db),
          }))}
        />
        <AxisTicks
          y={ERLE_BOTTOM}
          ticks={[0, 600, 1200, 1800].map((n) => ({
            x: xOf(n),
            label: String(n),
          }))}
        />
        <text
          x={RIGHT}
          y={ERLE_BOTTOM + 14}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          sample n
        </text>
      </Plot>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Plot
          viewW={S_W}
          viewH={S_H}
          ariaLabel="Close-up: microphone, output and near-end voice over 120 samples"
        >
          <clipPath id={`${clipId}-zoom`}>
            <rect
              x={S_LEFT}
              y={S_TOP}
              width={S_RIGHT - S_LEFT}
              height={S_BOTTOM - S_TOP}
            />
          </clipPath>
          <text x={12} y={16} className="fill-cursor font-mono plot-text-xs">
            close-up: is e(n) the voice v(n)?
          </text>
          <line
            x1={S_LEFT}
            y1={S_MID}
            x2={S_RIGHT}
            y2={S_MID}
            className="stroke-border"
          />
          <g clipPath={`url(#${clipId}-zoom)`} fill="none">
            <path
              d={zoomPath(run.mic)}
              className="stroke-muted-foreground"
              strokeWidth={1.2}
              opacity={0.55}
            />
            <path
              d={zoomPath(run.voice)}
              className="stroke-h1"
              strokeWidth={4}
              opacity={0.5}
              strokeLinejoin="round"
            />
            <path
              d={zoomPath(run.cleaned)}
              className="stroke-estimate"
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          </g>
          {divergedAt !== null && divergedAt < zoomStart + ZOOM ? (
            <text
              x={S_RIGHT}
              y={S_BOTTOM - 6}
              textAnchor="end"
              className="plot-halo fill-false-alarm font-mono plot-text-xs"
            >
              e(n) off scale
            </text>
          ) : null}
          <AxisTicksY x={S_LEFT} ticks={[{ y: S_MID, label: '0' }]} />
          <AxisTicks
            y={S_BOTTOM}
            ticks={[0, 40, 80].map((i) => ({
              x: zoomX(i) + (i === 0 ? 4 : 0),
              label: String(zoomStart + i),
            }))}
          />
          <text
            x={S_RIGHT}
            y={S_BOTTOM + 14}
            textAnchor="end"
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            sample n
          </text>
        </Plot>

        <Plot
          viewW={S_W}
          viewH={S_H}
          ariaLabel="Learned taps at the end of the call against the true echo path"
        >
          <rect x={12} y={7} width={9} height={10} className="fill-estimate" />
          <text x={26} y={16} className="fill-estimate font-mono plot-text-xs">
            learned taps h(N)
          </text>
          <rect
            x={S_W / 2 + 10}
            y={7}
            width={9}
            height={10}
            fill="none"
            className="stroke-truth"
            strokeWidth={1.8}
          />
          <text
            x={S_W / 2 + 25}
            y={16}
            className="fill-truth font-mono plot-text-xs"
          >
            echo path c
          </text>
          {run.path.map((c, i) => {
            const learned = run.finalWeights[i] ?? 0
            return (
              <g key={i}>
                <rect
                  x={tapX(i) - 9}
                  {...bar(learned)}
                  width={18}
                  className="fill-estimate/80"
                />
                <rect
                  x={tapX(i) - 16}
                  {...bar(c)}
                  width={32}
                  fill="none"
                  className="stroke-truth"
                  strokeWidth={1.8}
                />
              </g>
            )
          })}
          <line
            x1={S_LEFT}
            y1={S_MID}
            x2={S_RIGHT}
            y2={S_MID}
            className="stroke-muted-foreground"
          />
          {diverged ? (
            <text
              x={S_RIGHT}
              y={S_BOTTOM - 6}
              textAnchor="end"
              className="plot-halo fill-false-alarm font-mono plot-text-xs"
            >
              learned taps off scale
            </text>
          ) : null}
          <AxisTicksY
            x={S_LEFT}
            ticks={[-0.5, 0, 0.5].map((v) => ({
              y: tapY(v),
              label: v < 0 ? `−${String(-v)}` : String(v),
            }))}
          />
          <AxisTicks
            y={S_BOTTOM}
            ticks={run.path.map((_, i) => ({ x: tapX(i), label: String(i) }))}
          />
        </Plot>
      </div>
    </FigureShell>
  )
}

export { EchoCancellerFigure }
