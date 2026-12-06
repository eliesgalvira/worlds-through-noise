import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  CALL_NARROW,
  CALL_WIDE,
  CLOSE_REACH,
  INSTANT_STEP,
  NOW_NARROW,
  NOW_WIDE,
  SENT_FULL,
  callScale,
  callX,
  closeX,
  closeY,
  erleY,
  heldInstant,
  instantAt,
  micY,
  sentY,
  tapSlot,
  tapX,
  tapY,
} from '@/components/figures/echo-layout.ts'
import type { CallLayout, NowLayout } from '@/components/figures/echo-layout.ts'
import {
  clamp,
  formatNumber,
  linePath,
  minusSign,
} from '@/components/figures/figure-utils.ts'
import {
  besideLine,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import {
  PredictionQuestion,
  SceneOutcome,
} from '@/components/figures/scene.tsx'
import {
  AxisTicks,
  AxisTicksY,
  FigureShell,
  Plot,
  ReadoutRow,
} from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import { powerToDb } from '@/domain/math/adaptive.ts'
import {
  ECHO_TAPS,
  ERLE_MEMORY,
  VOICE_RISE_DB,
  erleAround,
  runCall,
  stretchPower,
  tapMismatch,
} from '@/domain/math/echo.ts'
import type { Call, CallEvent } from '@/domain/math/echo.ts'
import type { PredictionRecord } from '@/domain/types.ts'
import { cn } from '@/lib/utils.ts'

type Scene = 'learn' | 'room' | 'voice'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'learn', label: 'One instant' },
  { id: 'room', label: 'The room changes' },
  { id: 'voice', label: 'A louder voice' },
]

/** One call of 2400 samples, the same far-end and near-end voices each time. */
const STEPS = 2400
const SEED = 1
const ALGORITHM = { kind: 'nlms', mu: 0.2, epsilon: 0.05 } as const
const ECHO_TO_VOICE_DB = 15
const EVENT: Readonly<Record<Scene, CallEvent>> = {
  learn: 'none',
  room: 'room',
  voice: 'voice',
}
/** Amplitude at the edge of the close-up. A louder voice needs a wider one. */
const CLOSE_FULL: Readonly<Record<Scene, number>> = {
  learn: 1.2,
  room: 1.2,
  voice: 2.4,
}
/** Samples at the end of the call over which two calls are compared. */
const TAIL = 600
const LAST = heldInstant(STEPS, STEPS)

const TITLE = 'What does the canceller hold at this instant?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  learn: {
    predict:
      'A hands-free call. The loudspeaker plays the far-end voice, the room returns it as an echo, and the microphone hears that echo with the near-end voice on top, 15 dB below it. A filter of six taps learns to subtract the echo, and what is left is sent to the far end. On the left is the whole call. On the right is the instant you choose: what is sent around it, and the six taps in use at that sample. Drag the instant from the start of the call.',
    compare:
      'On the right, the ink trace is the near-end voice, and the ink outlines are the room: the six taps that turn the far-end voice into the echo at that sample. Under the call, the green curve is how much of the echo the filter removes. The dot on it and everything on the right belong to the same sample.',
  },
  room: {
    predict:
      'One thing changes: at sample 1200 the room becomes another one, with an echo just as loud. The call up to there is the same. Drag the instant across the change and watch the taps.',
    compare:
      'The outlines are the room at the sample you chose, and they change all at once at sample 1200. The bars are the taps in use at that same sample, and they get there one update at a time. In between, the filter subtracts an echo that is no longer there.',
  },
  voice: {
    predict:
      'One thing changes: the room stays as it was, and from sample 1200 on the near-end speaker talks 10 dB louder. The call up to there is the same. Drag the instant across the change.',
    compare:
      'The outlines have not moved: the room is the same, and so are the best taps. The bars shake harder around them. Under the call, the dashed curve is the same call without the louder voice, sample for sample.',
  },
}

const LEARN_PREDICTION: PredictionRecord = {
  question:
    'The microphone hears the echo and the near-end speaker at once, and the filter is told to make what is sent as small as it can. Once it has settled, what is left in what is sent?',
  options: [
    { label: 'Almost nothing: it cancels both', correct: false },
    { label: 'The near-end voice, and little echo', correct: true },
    { label: 'Mostly echo: the voice confuses the filter', correct: false },
  ],
  answer:
    'The filter can only build combinations of the far-end samples $\\mathbf{x}(n)$, the ones the loudspeaker played. The echo is such a combination, $\\mathbf{c}^T\\mathbf{x}(n)$, so the taps can imitate it, and the error is least at $\\mathbf{h} = \\mathbf{c}$: the taps become the room. The near-end voice $v(n)$ is uncorrelated with $\\mathbf{x}(n)$, so no choice of taps removes any of it. What is sent is $e(n) = v(n) + (\\mathbf{c} - \\mathbf{h}(n))^T\\mathbf{x}(n)$: the voice, plus the echo that the taps still miss.',
}

const ROOM_PREDICTION: PredictionRecord = {
  question:
    'At sample 1200 someone moves in the room and the echo path changes. Just after that, which taps does the filter hold?',
  options: [
    { label: 'The new room, at once', correct: false },
    { label: 'The old room, until it relearns', correct: true },
    { label: 'Zeros: it starts again', correct: false },
  ],
  answer:
    'The taps only change through their updates, one small hop per sample. At the sample of the change they are still the old room, so the filter subtracts an echo that is no longer there, and what is sent is mostly echo again. From there it learns as it did at the start of the call, while both people talk: the echo removed falls to a few decibels and climbs back as the taps close in on the new room.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  learn: { scene: 'room', label: 'Next: change the room' },
  room: { scene: 'voice', label: 'Next: raise the voice' },
  voice: null,
}

const two = (value: number) => minusSign(formatNumber(value, 2))
const decibels = (power: number) => minusSign(formatNumber(powerToDb(power), 1))

function distance(a: ReadonlyArray<number>, b: ReadonlyArray<number>): number {
  return Math.sqrt(
    a.reduce((total, value, i) => total + (value - (b[i] ?? 0)) ** 2, 0),
  )
}

/** Mean of ‖h(n) − c(n)‖ over the last `TAIL` samples of a call. */
function tailMismatch(call: Call): number {
  let total = 0
  for (let n = STEPS - TAIL; n < STEPS; n += 1) {
    total += tapMismatch(call, n) / TAIL
  }
  return total
}

type CallPlotProps = {
  readonly layout: CallLayout
  readonly scene: Scene
  readonly call: Call
  /** Echo removed at every sample of this call, in decibels. */
  readonly erle: ReadonlyArray<number>
  /** The same for the call without its event, where a step compares the two. */
  readonly calm: ReadonlyArray<number> | null
  readonly instant: number
  readonly comparing: boolean
  readonly onInstant: (n: number) => void
}

/** The whole call: the microphone, what is sent, and the instant chosen. */
function CallPlot({
  layout,
  scene,
  call,
  erle,
  calm,
  instant,
  comparing,
  onInstant,
}: CallPlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(10, unit)
  const { left, right, axis } = layout
  const steps = call.microphone.length
  const micPath = useMemo(
    () =>
      linePath(
        call.microphone.map((value, n): readonly [number, number] => [
          callX(layout, n, steps),
          micY(layout, value),
        ]),
      ),
    [call, layout, steps],
  )
  const sentPath = useMemo(
    () =>
      linePath(
        call.output.map((value, n): readonly [number, number] => [
          callX(layout, n, steps),
          sentY(layout, value),
        ]),
      ),
    [call, layout, steps],
  )
  const erlePath = useMemo(
    () =>
      linePath(
        erle.map((db, n): readonly [number, number] => [
          callX(layout, n, steps),
          erleY(layout, db),
        ]),
      ),
    [erle, layout, steps],
  )
  const calmPath = useMemo(
    () =>
      calm === null
        ? null
        : linePath(
            calm.map((db, n): readonly [number, number] => [
              callX(layout, n, steps),
              erleY(layout, db),
            ]),
          ),
    [calm, layout, steps],
  )
  const cursor = callX(layout, instant, steps)
  const top = layout.mic - layout.micHalf
  // An upright line is drawn over the rows of signal only, never across
  // the names between them.
  const rows = [
    [top, layout.mic + layout.micHalf],
    [layout.sent - SENT_FULL * callScale(layout), axis],
  ] as const
  const upright = (
    at: number,
    spans: ReadonlyArray<readonly [number, number]>,
  ) =>
    spans
      .map(
        ([from, to]) =>
          `M ${at.toFixed(1)} ${from.toFixed(1)} V ${to.toFixed(1)}`,
      )
      .join(' ')
  const frame = { left: left + 2, right: right - 2 }
  const eventX = callX(layout, call.eventAt, steps)
  const eventName = scene === 'room' ? 'the room changes' : 'the voice rises'
  const eventSpot = besideLine(
    eventX,
    layout.names,
    eventName.length,
    5 * unit,
    frame,
    text,
  )
  const instantName = `n = ${String(instant)}`
  const half = (instantName.length * text.charWidth) / 2
  // The echo removed at the instant is read in the title of its strip, a
  // row no curve enters. The dashed curve of the last step is named at the
  // other end of that row, and the title shortens to leave it room.
  const removed = erle[instant] ?? 0
  const removedName = `${minusSign(formatNumber(removed, 1))} dB`
  const calmName = calmPath === null ? null : 'dashed: no rise'
  const room = Math.floor((right - left - 6 * unit) / text.charWidth)
  const stripLong = `echo removed at n: ${removedName}`
  const stripName =
    calmName === null || stripLong.length + 2 + calmName.length <= room
      ? stripLong
      : `removed: ${removedName}`

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The call along ${String(steps)} samples: what the microphone hears and what is sent to the far end. The instant chosen is sample ${String(instant)}.`}
      dragArea={{
        x: left,
        y: top,
        width: right - left,
        height: layout.erleBottom - top,
      }}
      onDragPoint={(px) => {
        onInstant(instantAt(layout, px, steps))
      }}
      handle={{
        x: cursor,
        y: axis,
        label: 'The instant of the call that is inspected. Arrow keys move it.',
        valueText: `sample ${String(instant)}`,
        value: instant,
        min: 0,
        max: heldInstant(steps, steps),
        onNudge: (dx, dy) => {
          onInstant(heldInstant(instant + (dx + dy) * INSTANT_STEP, steps))
        },
      }}
      onUnit={setUnit}
    >
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        microphone d(n)
      </text>
      <path
        d={micPath}
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth={1}
        strokeLinejoin="round"
      />
      <text
        x={left + 6 * unit}
        y={layout.sentName}
        className="fill-h1-ink font-mono plot-text-xs"
      >
        sent to the far end, e(n)
      </text>
      <path
        d={sentPath}
        fill="none"
        className="stroke-h1"
        strokeWidth={1}
        strokeLinejoin="round"
      />
      {scene === 'learn' ? null : (
        <>
          <path
            d={upright(eventX, rows)}
            fill="none"
            className="stroke-truth"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
          <text
            x={eventSpot.x}
            y={eventSpot.y}
            textAnchor={eventSpot.anchor}
            className="fill-truth font-mono plot-text-xs"
          >
            {eventName}
          </text>
        </>
      )}
      {comparing ? (
        <g data-layer="comparison">
          <text
            x={left + 6 * unit}
            y={layout.erleName}
            className="fill-detection font-mono plot-text-xs"
          >
            {stripName}
          </text>
          {calmName === null ? null : (
            <text
              x={right - 2}
              y={layout.erleName}
              textAnchor="end"
              className="fill-threshold font-mono plot-text-xs"
            >
              {calmName}
            </text>
          )}
          <line
            x1={left}
            y1={layout.erleTop}
            x2={left}
            y2={layout.erleBottom}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <line
            x1={left}
            y1={layout.erleBottom}
            x2={right}
            y2={layout.erleBottom}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
          <AxisTicksY
            x={left}
            ticks={[0, 15, 30].map((db) => ({
              y: erleY(layout, db),
              label: String(db),
            }))}
          />
          {calmPath !== null ? (
            <path
              d={calmPath}
              fill="none"
              className="stroke-threshold"
              strokeWidth={1.2}
              strokeDasharray="4 3"
              strokeLinejoin="round"
            />
          ) : null}
          <path
            d={erlePath}
            fill="none"
            className="stroke-detection"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </g>
      ) : null}
      <path
        d={upright(
          cursor,
          comparing
            ? [...rows, [layout.erleTop, layout.erleBottom] as const]
            : rows,
        )}
        fill="none"
        className="stroke-cursor"
        strokeWidth={1.4}
      />
      {comparing ? (
        <g data-layer="comparison">
          <circle
            cx={cursor}
            cy={erleY(layout, removed)}
            r={3.6}
            className="fill-detection stroke-card [r:calc(3.6px*var(--plot-px,1))]"
            strokeWidth={1.2}
          />
        </g>
      ) : null}
      <line
        x1={left}
        y1={axis}
        x2={right}
        y2={axis}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={axis}
        labelY={12 + 9 * unit}
        ticks={[0, 600, 1200, 1800, 2400].map((n) => ({
          x: callX(layout, Math.min(n, steps - 1), steps),
          label: String(n),
          // The last number ends at the edge of the plot, not past it.
          ...(n >= steps ? { anchor: 'end' as const } : {}),
        }))}
      />
      <text
        x={clamp(cursor, left + half, right - half)}
        y={axis + 12 + 24 * unit}
        textAnchor="middle"
        className="plot-halo fill-cursor font-mono plot-text-xs"
      >
        {instantName}
      </text>
      <circle
        data-mark="instant"
        cx={cursor}
        cy={axis}
        r={6}
        className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type NowPlotProps = {
  readonly layout: NowLayout
  readonly call: Call
  readonly instant: number
  /** Amplitude at the edge of the close-up. */
  readonly full: number
  readonly comparing: boolean
}

/** One instant: what is sent around it, and the taps in use at that sample. */
function NowPlot({ layout, call, instant, full, comparing }: NowPlotProps) {
  const [unit, setUnit] = useState(1)
  const { left, right } = layout
  const steps = call.output.length
  const offsets = Array.from(
    { length: 2 * CLOSE_REACH + 1 },
    (_, index) => index - CLOSE_REACH,
  ).filter((offset) => instant + offset >= 0 && instant + offset < steps)
  const trace = (signal: ReadonlyArray<number>) =>
    linePath(
      offsets.map((offset): readonly [number, number] => [
        closeX(layout, offset),
        closeY(layout, signal[instant + offset] ?? 0, full),
      ]),
    )
  const cut = offsets.some(
    (offset) =>
      Math.abs(call.output[instant + offset] ?? 0) > full ||
      (comparing && Math.abs(call.voice[instant + offset] ?? 0) > full),
  )
  const taps = call.taps[instant] ?? []
  const room = call.room[instant] ?? []
  const slot = tapSlot(layout, ECHO_TAPS)
  const zero = tapY(layout, 0)
  const bar = (value: number, width: number, k: number) => ({
    x: tapX(layout, k, ECHO_TAPS) - width / 2,
    y: Math.min(zero, tapY(layout, value)),
    width,
    height: Math.abs(tapY(layout, value) - zero),
  })

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Sample ${String(instant)} of the call: what is sent over the ${String(CLOSE_REACH)} samples on each side of it, and the six taps in use at that sample${comparing ? ', beside the near-end voice and the room at that sample' : ''}.`}
      onUnit={setUnit}
    >
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-h1-ink font-mono plot-text-xs"
      >
        {cut
          ? `e(n) around n, cut at ±${String(full)}`
          : `e(n) around n, full scale ±${String(full)}`}
      </text>
      <line
        x1={left}
        y1={layout.close}
        x2={right}
        y2={layout.close}
        className="stroke-border"
        strokeWidth={1}
      />
      <line
        x1={closeX(layout, 0)}
        y1={layout.close - layout.closeHalf}
        x2={closeX(layout, 0)}
        y2={layout.close + layout.closeHalf}
        className="stroke-cursor"
        strokeWidth={1.4}
      />
      <path
        d={trace(call.output)}
        fill="none"
        className="stroke-h1"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      {comparing ? (
        <g data-layer="comparison">
          <text
            x={left + 6 * unit}
            y={layout.second}
            className="fill-truth font-mono plot-text-xs"
          >
            in ink: the near-end voice v(n)
          </text>
          <path
            d={trace(call.voice)}
            fill="none"
            className="stroke-truth"
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
        </g>
      ) : null}
      <text
        x={left + 6 * unit}
        y={layout.tapsName}
        className="fill-estimate font-mono plot-text-xs"
      >
        taps in use at this sample
      </text>
      {taps.map((value, k) => (
        <rect
          key={k}
          {...bar(value, 0.5 * slot, k)}
          className="fill-estimate"
          opacity={0.75}
        />
      ))}
      {comparing ? (
        <g data-layer="comparison">
          <text
            x={left + 6 * unit}
            y={layout.tapsSecond}
            className="fill-truth font-mono plot-text-xs"
          >
            {`outlined: the room, ${formatNumber(tapMismatch(call, instant), 2)} away`}
          </text>
          {room.map((value, k) => (
            <rect
              key={k}
              {...bar(value, 0.72 * slot, k)}
              fill="none"
              className="stroke-truth"
              strokeWidth={1.8}
            />
          ))}
        </g>
      ) : null}
      <line
        x1={left}
        y1={zero}
        x2={right}
        y2={zero}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={layout.tapsTop}
        x2={left}
        y2={layout.tapsBottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={[-1, 0, 1].map((value) => ({
          y: tapY(layout, value),
          label: minusSign(String(value)),
        }))}
      />
      {Array.from({ length: ECHO_TAPS }, (_, k) => (
        <text
          key={k}
          x={tapX(layout, k, ECHO_TAPS)}
          y={layout.tapsBottom + 14}
          textAnchor="middle"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          {k}
        </text>
      ))}
      <text
        x={right}
        y={layout.tapsBottom + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        tap k, on x(n − k)
      </text>
    </Plot>
  )
}

type EchoCancellerFigureProps = {
  /** The module's prediction, staged in the step of the louder voice. */
  readonly prediction: PredictionRecord
}

function EchoCancellerFigure({ prediction }: EchoCancellerFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('learn')
  const [instant, setInstant] = useState(1000)
  const comparing = stage === 'compare'

  const call = useMemo(
    () =>
      runCall({
        algorithm: ALGORITHM,
        echoToVoiceDb: ECHO_TO_VOICE_DB,
        event: EVENT[scene],
        steps: STEPS,
        seed: SEED,
      }),
    [scene],
  )
  const erle = useMemo(
    () =>
      Array.from({ length: STEPS }, (_, n) => erleAround(call, n, ERLE_MEMORY)),
    [call],
  )
  // The same call with nothing happening halfway, for the louder voice.
  const paired = scene === 'voice' && comparing
  const calm = useMemo(() => {
    if (!paired) {
      return null
    }
    const quiet = runCall({
      algorithm: ALGORITHM,
      echoToVoiceDb: ECHO_TO_VOICE_DB,
      event: 'none',
      steps: STEPS,
      seed: SEED,
    })
    return {
      call: quiet,
      erle: Array.from({ length: STEPS }, (_, n) =>
        erleAround(quiet, n, ERLE_MEMORY),
      ),
    }
  }, [paired])

  // Everything read at the instant is read over the 60 samples up to it.
  const from = instant + 1 - ERLE_MEMORY
  const level = (signal: ReadonlyArray<number>) =>
    stretchPower(signal, from, instant + 1)
  const mismatch = tapMismatch(call, instant)
  const removed = erle[instant] ?? 0
  const since = instant - call.eventAt
  const when =
    since < 0
      ? `before the change`
      : since === 0
        ? 'the sample of the change'
        : `${String(since)} samples after the change`
  const here = `At $n = ${String(instant)}$${scene === 'learn' ? '' : `, ${when},`} the taps stand $${two(mismatch)}$ from the room${scene === 'room' ? ' as it is at that sample' : ''} and the filter removes $${formatNumber(removed, 1)}$ dB of the echo.`

  const gate =
    scene === 'learn'
      ? LEARN_PREDICTION
      : scene === 'room'
        ? ROOM_PREDICTION
        : prediction
  const options = gate.options ?? []
  const measured = (() => {
    if (scene === 'learn') {
      return `${here} Over the 60 samples up to there the microphone holds $${decibels(level(call.echo))}$ dB of echo and $${decibels(level(call.voice))}$ dB of near-end voice. What is sent holds that same voice and $${decibels(level(call.leftover))}$ dB of echo.`
    }
    if (scene === 'room') {
      const at = call.eventAt
      const then = call.taps[at] ?? []
      return `${here} At the sample of the change, $n = ${String(at)}$, the taps stand $${two(distance(then, call.room[at] ?? []))}$ from the new room and $${two(distance(then, call.room[at - 1] ?? []))}$ from the old one. The filter removed $${formatNumber(erle[at - 1] ?? 0, 1)}$ dB of echo just before the change, and it removes $${formatNumber(erle[STEPS - 1] ?? 0, 1)}$ dB at the last sample of the call.`
    }
    if (calm === null) {
      return here
    }
    const loud = stretchPower(call.leftover, STEPS - TAIL, STEPS)
    const quiet = stretchPower(calm.call.leftover, STEPS - TAIL, STEPS)
    return `${here} Over the last ${String(TAIL)} samples the echo left in what is sent has a power of $${decibels(loud)}$ dB, against $${decibels(quiet)}$ dB in the same call without the louder voice: $${formatNumber(powerToDb(loud) - powerToDb(quiet), 1)}$ dB more for a voice ${String(VOICE_RISE_DB)} dB louder. The taps stand $${two(tailMismatch(call))}$ from the room on average there, against $${two(tailMismatch(calm.call))}$, and the room is the same in both calls.`
  })()

  return (
    <FigureShell
      title={TITLE}
      instruction={PROMPTS[scene][stage]}
      scenes={{
        id: figureId,
        steps: SCENES,
        current: scene,
        onChange: setScene,
      }}
      controls={
        <>
          <SliderControl
            label="Instant"
            variable="n"
            value={instant}
            min={0}
            max={LAST}
            step={INSTANT_STEP}
            meaning="The sample of the call that the right panel shows."
            onValueChange={setInstant}
            format={(value) => `n = ${String(value)}`}
          />
          <SceneOutcome
            stage={stage}
            options={options}
            choice={choice}
            measured={measured}
            answer={gate.answer}
            onCompare={compare}
            onRetry={retry}
            figureId={figureId}
            next={NEXT[scene]}
            onGo={setScene}
          />
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Instant, $n$"
            value={String(instant)}
            tone="cursor"
          />
          <ReadoutRow
            label="Sent over the 60 samples up to $n$"
            value={`${decibels(level(call.output))} dB`}
            tone="h1"
          />
          {comparing ? (
            <>
              <ReadoutRow
                label="Near-end voice in it"
                value={`${decibels(level(call.voice))} dB`}
              />
              <ReadoutRow
                label="Echo left in it"
                value={`${decibels(level(call.leftover))} dB`}
                tone="bad"
              />
              <ReadoutRow
                label="Echo removed, ERLE"
                value={`${formatNumber(removed, 1)} dB`}
                tone="good"
              />
              <ReadoutRow
                label="Taps to the room, $\|\mathbf{h}(n) - \mathbf{c}(n)\|$"
                value={formatNumber(mismatch, 2)}
                tone="estimate"
              />
            </>
          ) : null}
        </>
      }
    >
      <PredictionQuestion
        question={gate.question}
        options={options}
        choice={choice}
        settled={comparing}
        onChoose={choose}
      />
      {/* In a short window the plots keep the size the compact layouts are drawn for. */}
      <div
        className={cn(
          'grid gap-2 [--plot-max-h:max(55svh,16rem)] sm:gap-3',
          compact ? 'sm:grid-cols-2' : 'sm:grid-cols-[4fr_3fr]',
        )}
      >
        <CallPlot
          layout={compact ? CALL_NARROW : CALL_WIDE}
          scene={scene}
          call={call}
          erle={erle}
          calm={calm?.erle ?? null}
          instant={instant}
          comparing={comparing}
          onInstant={setInstant}
        />
        <NowPlot
          layout={compact ? NOW_NARROW : NOW_WIDE}
          call={call}
          instant={instant}
          full={CLOSE_FULL[scene]}
          comparing={comparing}
        />
      </div>
    </FigureShell>
  )
}

export { EchoCancellerFigure }
