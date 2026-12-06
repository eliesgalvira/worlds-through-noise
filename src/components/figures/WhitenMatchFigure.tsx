import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  clamp,
  formatNumber,
  linePath,
} from '@/components/figures/figure-utils.ts'
import {
  around,
  dotBox,
  firm,
  padded,
  pickSpot,
  segmentBoxes,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box, Spot } from '@/components/figures/label-layout.ts'
import {
  CompareButton,
  NextStepButton,
  PredictionQuestion,
  PredictionResult,
} from '@/components/figures/scene.tsx'
import {
  FigureShell,
  Plot,
  PlotArrow,
  ReadoutRow,
} from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import {
  DETECTOR_REACH,
  PLANE_NARROW,
  PLANE_WIDE,
  SCORES_NARROW,
  SCORES_WIDE,
  SCORE_RANGE,
  TRIALS_EACH,
  TRIALS_SEED,
  gripAt,
  lawHeight,
  planePoint,
  planeVector,
  scoreX,
  shareUnder,
  stackTrials,
} from '@/components/figures/whiten-layout.ts'
import type {
  PlaneLayout,
  ScoresLayout,
} from '@/components/figures/whiten-layout.ts'
import { Button } from '@/components/ui/button.tsx'
import { linspace, normalPdf } from '@/domain/math/distributions.ts'
import type { Vector2 } from '@/domain/math/linear-algebra.ts'
import {
  COLORED_NOISE,
  PULSE_SHIFT,
  bestDetector,
  carry,
  carryBack,
  drawTrials,
  gap,
  measuredGap,
  noiseWidth,
  normalized,
  scoreInWidths,
  whiten,
} from '@/domain/math/whitening.ts'
import type { Trials } from '@/domain/math/whitening.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'aim' | 'round' | 'again' | 'back'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'aim', label: 'Aim' },
  { id: 'round', label: 'Make the noise round' },
  { id: 'again', label: 'Aim again' },
  { id: 'back', label: 'Carry it back' },
]

const NOISE = COLORED_NOISE
const SHIFT = PULSE_SHIFT
/** The detector opens along the pulse, at 75°. */
const PULSE_DEGREES = 75
const LOUD_DEGREES = 30
const QUIET_DEGREES = 120

const TITLE = 'Which direction separates the two clouds?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  aim: {
    predict:
      'Each dot is one trial of two samples: blue with noise alone, amber with the pulse added. The rose line is your detector. It scores a trial by where the trial falls along it, and the faint lines across it are one noise width apart, the spread of the blue dots in that direction. So the amber shadow reads the gap between the two piles of scores, drawn beside the plane. The detector starts along the pulse. Turn it and look for the widest gap.',
    compare:
      'The green line is the direction with the widest gap, and it is not the pulse direction. Along the pulse the shadow is longest, but the detector also collects the loud noise. Leaning toward the quiet axis shortens the shadow a little and the noise width much more. The next steps reach that direction without a search.',
  },
  round: {
    predict:
      'Now change the coordinates, not the detector. Drag the grip on the long axis of the noise inward until the noise is round. Every trial moves, and the detector is carried along with them: its lines travel with the dots.',
    compare:
      'Every trial kept its score, so the piles beside the plane never moved: a change of coordinates cannot improve a detector. What changed is the picture. In round noise every direction is one width wide, so the gap is just the length of the shadow of the pulse.',
  },
  again: {
    predict:
      'The noise is round, so the lines of every detector are the same distance apart. Turn the detector and make the shadow of the pulse as long as you can.',
    compare:
      'In round noise the gap is the length of the pulse times the cosine of the angle to your detector. The longest shadow is the pulse itself, so the best detector points straight at the whitened pulse. This is the matched filter: in white noise, match the pulse.',
  },
  back: {
    predict:
      'This detector points straight at the pulse in the round view. Now undo the change of coordinates: drag the grip back out until the noise has its original shape. The detector is carried along, so every trial keeps its score.',
    compare:
      'The gap did not change on the way back. In the original plane the detector does not lie along the pulse. It is the pulse squeezed twice, once to whiten the pulse and once more to carry the detector back, which is $\\mathbf{C}^{-1}\\mathbf{p}$: each part of the pulse divided by the noise power along its axis.',
  },
}

const ROUND_PREDICTION: PredictionRecord = {
  question:
    'Whitening makes the noise round. With the detector carried along, does whitening by itself widen the gap?',
  options: [
    { label: 'Yes, round noise is easier to separate', correct: false },
    { label: 'No, every trial keeps its score', correct: true },
    { label: 'It narrows it, the pulse gets distorted', correct: false },
  ],
  answer:
    'Whitening is a change of coordinates, $\\tilde{\\mathbf{x}} = \\mathbf{C}^{-1/2}\\mathbf{x}$. The same detector written in the new coordinates is $\\tilde{\\mathbf{h}} = \\mathbf{C}^{1/2}\\mathbf{h}$, and then $\\tilde{\\mathbf{h}}^T\\tilde{\\mathbf{x}} = \\mathbf{h}^T\\mathbf{x}$ for every trial. Same scores, same piles, same gap. Whitening detects nothing. It makes the best direction easy to see.',
}

const AGAIN_PREDICTION: PredictionRecord = {
  question: 'The noise is round now. Which direction gives the widest gap?',
  options: [
    { label: 'Straight at the whitened pulse', correct: true },
    { label: 'Still leaning toward the old quiet axis', correct: false },
    { label: 'Any direction, round noise treats all alike', correct: false },
  ],
  answer:
    'Round noise is one width wide in every direction, so only the shadow of the pulse matters, and a shadow is longest along the thing itself. The widest gap is the length of the whitened pulse, $\\sqrt{\\mathbf{p}^T\\mathbf{C}^{-1}\\mathbf{p}}$.',
}

const BACK_PREDICTION: PredictionRecord = {
  question:
    'Undo the squeeze with the detector carried along. Where does it end up pointing?',
  options: [
    { label: 'Back along the pulse', correct: false },
    { label: 'Between the pulse and the quiet axis', correct: true },
    { label: 'Along the loud axis', correct: false },
  ],
  answer:
    'The whitened pulse is $\\mathbf{C}^{-1/2}\\mathbf{p}$. Carrying a detector back multiplies it by $\\mathbf{C}^{-1/2}$ once more, so in the original plane it is $\\mathbf{h} = \\mathbf{C}^{-1}\\mathbf{p}$. The part of the pulse along the loud axis shrinks and the part along the quiet axis grows, so the detector swings toward the quiet axis. Its gap is the one found in the round view.',
}

/** The squeeze counts as done, or as undone, within half a percent. */
const DONE = 0.995
const UNDONE = 0.005

/**
 * What a comparison shows, said for the view it is read in: the two steps
 * that change the coordinates may be compared before the squeeze is
 * finished, or before it has started.
 */
function comparedPrompt(scene: Scene, share: number, apart: number): string {
  if (scene === 'round') {
    if (share < UNDONE) {
      return 'Nothing is squeezed yet: this is still the original plane. Drag the grip inward and keep an eye on the piles beside the plane, the scores of the trials.'
    }
    if (share <= DONE) {
      return 'Every trial has kept its score so far, so the piles beside the plane have not moved: a change of coordinates cannot improve a detector. Squeeze all the way to see what the round view makes easy.'
    }
    return `${PROMPTS.round.compare} ${
      apart < 0.5
        ? 'Your detector, carried here, points straight at the pulse: you had already found the widest gap by hand.'
        : 'And your detector, carried here, does not point at the pulse.'
    }`
  }
  if (scene === 'back') {
    if (share > DONE) {
      return 'The detector is still in the round view, where it points straight at the whitened pulse. Drag the grip back out and follow its gap on the way.'
    }
    if (share >= UNDONE) {
      return 'The gap has not changed so far: the detector is carried along, so every trial keeps its score. Undo the squeeze all the way to read where the detector points in the original plane.'
    }
  }
  return PROMPTS[scene].compare
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  aim: { scene: 'round', label: 'Next: make the noise round' },
  round: { scene: 'again', label: 'Next: aim in the round view' },
  again: { scene: 'back', label: 'Next: carry the detector back' },
  back: null,
}

const RADIANS = Math.PI / 180
const direction = (degrees: number): Vector2 => [
  Math.cos(degrees * RADIANS),
  Math.sin(degrees * RADIANS),
]
/** Angle of a vector in degrees, in [0, 360). */
const turnOf = (v: Vector2) =>
  (((Math.atan2(v[1], v[0]) / RADIANS) % 360) + 360) % 360
const dot2 = (a: Vector2, b: Vector2) => a[0] * b[0] + a[1] * b[1]
const scaled = (v: Vector2, k: number): Vector2 => [k * v[0], k * v[1]]
/** The angle between two lines through the origin, from 0° to 90°. */
const apartDegrees = (a: Vector2, b: Vector2) => {
  const cosine =
    Math.abs(dot2(a, b)) /
    Math.max(Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]), 1e-12)
  return Math.acos(clamp(cosine, 0, 1)) / RADIANS
}

type PlanePlotProps = {
  readonly layout: PlaneLayout
  readonly scene: Scene
  readonly trials: Trials
  /** Share of whitening of the view. */
  readonly t: number
  /** The detector, in the original plane. */
  readonly detector: Vector2
  readonly comparing: boolean
  /** Aims the detector along a direction of the view. */
  readonly onAim: (viewDirection: Vector2) => void
  readonly onShare: (t: number) => void
}

/** The plane of two samples: trials, noise, pulse, detector and its ruler. */
function PlanePlot({
  layout,
  scene,
  trials,
  t,
  detector,
  comparing,
  onAim,
  onShare,
}: PlanePlotProps) {
  const clipId = `clip-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const tiny = widestLabelMetrics(10, unit)
  const P = (v: Vector2) => planePoint(layout, v)
  const turning = scene === 'aim' || scene === 'again'

  // The detector written in this view, and what it measures there.
  const u = normalized(carry(NOISE, detector, t))
  const across: Vector2 = [-u[1], u[0]]
  const width = noiseWidth(NOISE, u, t)
  const pulse = whiten(NOISE, SHIFT, t)
  const along = dot2(u, pulse)
  const side = along < 0 ? -1 : 1
  const reading = Math.abs(along) / width
  const foot = scaled(u, along)
  const end = scaled(u, DETECTOR_REACH)
  const grip = gripAt(NOISE, t)
  const origin = P([0, 0])
  const tip = P(pulse)
  const footAt = P(foot)
  const endAt = P(end)
  const gripPoint = P(grip)

  // One faint line per noise width, across the detector.
  const marks = Math.ceil(16 / width)
  const lines = Array.from({ length: 2 * marks + 1 }, (_, index) => {
    const centre = scaled(u, (index - marks) * width)
    const a = P([centre[0] + 16 * across[0], centre[1] + 16 * across[1]])
    const b = P([centre[0] - 16 * across[0], centre[1] - 16 * across[1]])
    return { key: index - marks, a, b }
  })
  // The numbers of the ruler stand on the side away from the pulse.
  const away = dot2(across, pulse) >= 0 ? -1 : 1
  const held = turning ? endAt : gripPoint
  const numbers = [1, 2, 3]
    .filter((k) => k * width <= DETECTOR_REACH - 0.6)
    .map((k) => {
      const at = P(scaled(u, side * k * width))
      return {
        k,
        x: at.x + away * across[0] * 10 * unit,
        y: at.y - away * across[1] * 10 * unit + 3 * unit,
      }
    })
    // A number gives way to the mark the student holds.
    .filter((n) => Math.hypot(n.x - held.x, n.y - held.y) > 20 * unit)

  // The noise, one spread out: an ellipse that turns into a circle.
  const loud = NOISE.loud ** (1 - t)
  const quiet = NOISE.quiet ** (1 - t)
  const tilt = -NOISE.angle / RADIANS
  const loudAxis = direction(LOUD_DEGREES)
  const quietAxis = direction(QUIET_DEGREES)
  const contour = (centre: Vector2) =>
    Array.from({ length: 24 }, (_, index) => {
      const a = (index / 24) * 2 * Math.PI
      return P([
        centre[0] +
          loud * Math.cos(a) * loudAxis[0] +
          quiet * Math.sin(a) * quietAxis[0],
        centre[1] +
          loud * Math.cos(a) * loudAxis[1] +
          quiet * Math.sin(a) * quietAxis[1],
      ])
    })

  // The widest gap any direction reaches, drawn only when comparing.
  const best = normalized(carry(NOISE, bestDetector(NOISE, SHIFT), t))
  const showBest = comparing && turning
  const bestEnd = P(scaled(best, DETECTOR_REACH))
  const bestStart = P(scaled(best, -DETECTOR_REACH))
  // The angle between the detector and the pulse, as an arc.
  const showArc = comparing && scene !== 'aim'
  const toward = scaled(u, side)
  const from = turnOf(toward)
  const to = turnOf(pulse)
  const sweep = ((to - from + 540) % 360) - 180
  const apart = Math.abs(sweep)
  const arc = linePath(
    Array.from({ length: 25 }, (_, index) => {
      const at = P(scaled(direction(from + (sweep * index) / 24), 1.5))
      return [at.x, at.y]
    }),
  )
  const arcMiddle = P(scaled(direction(from + sweep / 2), 2.2))

  // Names are placed around their marks, clear of everything else.
  const frame: Box = {
    left: 4,
    top: 4,
    right: layout.width - 4,
    bottom: layout.height - 4,
  }
  const startAt = P(scaled(u, -DETECTOR_REACH))
  const taken: Array<Box> = [
    firm(
      turning
        ? dotBox(endAt.x, endAt.y, 10 * unit)
        : dotBox(gripPoint.x, gripPoint.y, 10 * unit),
    ),
    firm(dotBox(tip.x, tip.y, 6 * unit)),
    firm(dotBox(footAt.x, footAt.y, 5 * unit)),
    ...segmentBoxes(startAt.x, startAt.y, endAt.x, endAt.y, 4 * unit).map(firm),
    ...segmentBoxes(origin.x, origin.y, tip.x, tip.y, 4 * unit).map(firm),
    ...segmentBoxes(tip.x, tip.y, footAt.x, footAt.y, 3 * unit),
    ...numbers.map((n) =>
      firm(
        padded(
          textBox({ x: n.x, y: n.y, anchor: 'middle' }, 1, tiny),
          2 * unit,
        ),
      ),
    ),
    ...contour([0, 0]).map((p) => dotBox(p.x, p.y, 3 * unit)),
    ...contour(pulse).map((p) => dotBox(p.x, p.y, 3 * unit)),
    ...(showBest
      ? segmentBoxes(bestStart.x, bestStart.y, bestEnd.x, bestEnd.y, 4 * unit)
      : []),
    ...(showArc ? [firm(dotBox(arcMiddle.x, arcMiddle.y, 4 * unit))] : []),
    ...(turning
      ? []
      : segmentBoxes(origin.x, origin.y, gripPoint.x, gripPoint.y, 3 * unit)),
  ]
  const place = (candidates: ReadonlyArray<Spot>, chars: number): Spot => {
    const spot = pickSpot(candidates, chars, taken, frame, text, {
      x: frame.left + 2 * unit,
      y: frame.bottom - 4 * unit,
      anchor: 'start',
    })
    taken.push(firm(padded(textBox(spot, chars, text), 3 * unit)))
    return spot
  }
  const beside = (p: { readonly x: number; readonly y: number }, gap: number) =>
    [1, 1.8, 2.8, 4, 5.4, 7].flatMap((r) =>
      around(p.x, p.y, r * gap * unit, text),
    )
  // The axes are the two samples only while nothing is squeezed.
  const named = t < 0.005
  if (named) {
    taken.push(
      firm(
        textBox(
          { x: layout.width - 8, y: origin.y - 6 * unit, anchor: 'end' },
          4,
          tiny,
        ),
      ),
      firm(
        textBox({ x: origin.x + 6 * unit, y: 16, anchor: 'start' }, 4, tiny),
      ),
    )
  }
  const detectorName =
    scene === 'back'
      ? comparing && named
        ? 'detector C⁻¹p'
        : 'detector, carried'
      : scene === 'round'
        ? 'your detector, carried'
        : 'your detector'
  const detectorSpot = place(beside(endAt, 12), detectorName.length)
  const pulseName = t > 0.995 ? 'whitened pulse' : 'pulse'
  const pulseSpot = place(beside(tip, 10), pulseName.length)
  const readingName = `${formatNumber(reading, 2)} widths`
  const readingSpot = place(beside(footAt, 10), readingName.length)
  const noiseName = t > 0.995 ? 'noise, now round' : 'noise'
  const noiseSpot = place(
    [200, 230, 260, 290, 320, 170, 140, 350, 20].flatMap((degrees) =>
      [1.25, 1.7, 2.3].map((reach): Spot => {
        const d = direction(degrees)
        const at = P([
          reach * (loud * d[0] * loudAxis[0] + quiet * d[1] * quietAxis[0]) +
            0.5 * d[0],
          reach * (loud * d[0] * loudAxis[1] + quiet * d[1] * quietAxis[1]) +
            0.5 * d[1],
        ])
        return {
          x: at.x,
          y: at.y + 4 * unit,
          anchor: d[0] > 0.3 ? 'start' : d[0] < -0.3 ? 'end' : 'middle',
        }
      }),
    ),
    noiseName.length,
  )
  const bestName = 'widest gap'
  const bestSpot = showBest
    ? place([...beside(bestEnd, 10), ...beside(bestStart, 10)], bestName.length)
    : null
  const arcName = `${formatNumber(apart, 1)}°`
  const arcSpot = showArc ? place(beside(arcMiddle, 8), arcName.length) : null

  const viewDegrees = turnOf(u)
  const aimWords = `detector at ${formatNumber(viewDegrees, 0)} degrees, gap ${formatNumber(reading, 2)} noise widths`
  const handle = turning
    ? {
        x: endAt.x,
        y: endAt.y,
        label:
          'The direction of your detector. Arrow keys turn it by a degree.',
        valueText: aimWords,
        value: viewDegrees,
        min: 0,
        max: 360,
        onNudge: (dx: number, dy: number) => {
          onAim(direction(viewDegrees + dx + dy))
        },
      }
    : {
        x: gripPoint.x,
        y: gripPoint.y,
        label:
          'The grip on the long axis of the noise. Arrow keys squeeze or release by two parts in a hundred.',
        valueText: `${formatNumber(100 * t, 0)} percent of the way to round noise, gap ${formatNumber(reading, 2)} noise widths`,
        value: t,
        min: 0,
        max: 1,
        onNudge: (dx: number, dy: number) => {
          onShare(clamp(t - (dx + dy) * 0.02, 0, 1))
        },
      }

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The plane of two samples with ${String(trials.alone.length)} trials of noise alone and ${String(trials.pulse.length)} with the pulse. ${aimWords}.`}
      dragArea={{ x: 0, y: 0, width: layout.width, height: layout.height }}
      onDragPoint={(x, y) => {
        const v = planeVector(layout, { x, y })
        if (turning) {
          if (Math.hypot(v[0], v[1]) > 0.4) {
            onAim(v)
          }
        } else {
          onShare(shareUnder(NOISE, v))
        }
      }}
      handle={handle}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={1}
            y={1}
            width={layout.width - 2}
            height={layout.height - 2}
          />
        </clipPath>
      </defs>
      <line
        x1={8}
        y1={origin.y}
        x2={layout.width - 8}
        y2={origin.y}
        className="stroke-border"
        strokeWidth={1}
      />
      <line
        x1={origin.x}
        y1={8}
        x2={origin.x}
        y2={layout.height - 8}
        className="stroke-border"
        strokeWidth={1}
      />
      {named ? (
        <g className="fill-muted-foreground font-mono plot-text-xs">
          <text x={layout.width - 8} y={origin.y - 6 * unit} textAnchor="end">
            x[0]
          </text>
          <text x={origin.x + 6 * unit} y={16}>
            x[1]
          </text>
        </g>
      ) : null}
      <g clipPath={`url(#${clipId})`}>
        {lines.map((line) => (
          <line
            key={line.key}
            x1={line.a.x}
            y1={line.a.y}
            x2={line.b.x}
            y2={line.b.y}
            className="stroke-cursor"
            strokeWidth={1}
            opacity={line.key === 0 ? 0.45 : 0.2}
          />
        ))}
        {trials.alone.map((x, index) => {
          const p = P(whiten(NOISE, x, t))
          return (
            <circle
              key={`a${String(index)}`}
              cx={p.x}
              cy={p.y}
              r={2.1}
              className="fill-h0 [r:calc(2.1px*var(--plot-px,1))]"
              opacity={0.5}
            />
          )
        })}
        {trials.pulse.map((x, index) => {
          const p = P(whiten(NOISE, x, t))
          return (
            <circle
              key={`p${String(index)}`}
              cx={p.x}
              cy={p.y}
              r={2.1}
              className="fill-h1 [r:calc(2.1px*var(--plot-px,1))]"
              opacity={0.55}
            />
          )
        })}
      </g>
      <ellipse
        cx={origin.x}
        cy={origin.y}
        rx={loud * layout.scale}
        ry={quiet * layout.scale}
        transform={`rotate(${tilt.toFixed(3)} ${origin.x.toFixed(2)} ${origin.y.toFixed(2)})`}
        fill="none"
        className="stroke-h0"
        strokeWidth={1.3}
        strokeDasharray="3 3"
      />
      <ellipse
        cx={tip.x}
        cy={tip.y}
        rx={loud * layout.scale}
        ry={quiet * layout.scale}
        transform={`rotate(${tilt.toFixed(3)} ${tip.x.toFixed(2)} ${tip.y.toFixed(2)})`}
        fill="none"
        className="stroke-h1"
        strokeWidth={1.3}
        strokeDasharray="3 3"
      />
      {turning ? null : (
        <line
          x1={origin.x}
          y1={origin.y}
          x2={gripPoint.x}
          y2={gripPoint.y}
          className="stroke-h0"
          strokeWidth={1.4}
        />
      )}
      {showBest ? (
        <line
          data-layer="comparison"
          x1={bestStart.x}
          y1={bestStart.y}
          x2={bestEnd.x}
          y2={bestEnd.y}
          className="stroke-detection"
          strokeWidth={2}
          strokeDasharray="6 4"
        />
      ) : null}
      <line
        x1={startAt.x}
        y1={startAt.y}
        x2={endAt.x}
        y2={endAt.y}
        className="stroke-cursor"
        strokeWidth={2}
      />
      <g className="plot-halo fill-cursor font-mono plot-text-xs">
        {numbers.map((n) => (
          <text key={n.k} x={n.x} y={n.y} textAnchor="middle">
            {n.k}
          </text>
        ))}
      </g>
      {/* The shadow of the pulse on the detector, and the line that drops it. */}
      <line
        x1={tip.x}
        y1={tip.y}
        x2={footAt.x}
        y2={footAt.y}
        className="stroke-h1"
        strokeWidth={1.2}
        strokeDasharray="3 3"
      />
      <line
        x1={origin.x}
        y1={origin.y}
        x2={footAt.x}
        y2={footAt.y}
        className="stroke-h1"
        strokeWidth={4.5}
        strokeLinecap="round"
        opacity={0.85}
      />
      <PlotArrow
        x1={origin.x}
        y1={origin.y}
        x2={tip.x}
        y2={tip.y}
        stroke="stroke-h1-ink"
        fill="fill-h1-ink"
        width={1.8}
        head={9 * unit}
      />
      {showArc ? (
        <path
          data-layer="comparison"
          d={arc}
          fill="none"
          className="stroke-detection"
          strokeWidth={1.6}
        />
      ) : null}
      <circle
        data-mark="foot"
        cx={footAt.x}
        cy={footAt.y}
        r={3.2}
        className="fill-h1-ink stroke-card [r:calc(3.2px*var(--plot-px,1))]"
        strokeWidth={1}
      />
      {turning ? (
        <circle
          data-mark="detector"
          cx={endAt.x}
          cy={endAt.y}
          r={7}
          className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
          strokeWidth={1.5}
        />
      ) : (
        <circle
          data-mark="grip"
          cx={gripPoint.x}
          cy={gripPoint.y}
          r={7}
          className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
          strokeWidth={1.5}
        />
      )}
      <text
        x={noiseSpot.x}
        y={noiseSpot.y}
        textAnchor={noiseSpot.anchor}
        className="plot-halo fill-h0 font-mono plot-text-sm"
      >
        {noiseName}
      </text>
      <text
        x={pulseSpot.x}
        y={pulseSpot.y}
        textAnchor={pulseSpot.anchor}
        className="plot-halo fill-h1-ink font-mono plot-text-sm"
      >
        {pulseName}
      </text>
      <text
        x={readingSpot.x}
        y={readingSpot.y}
        textAnchor={readingSpot.anchor}
        className="plot-halo fill-h1-ink font-mono plot-text-sm"
      >
        {readingName}
      </text>
      <text
        x={detectorSpot.x}
        y={detectorSpot.y}
        textAnchor={detectorSpot.anchor}
        className="plot-halo fill-cursor font-mono plot-text-sm"
      >
        {detectorName}
      </text>
      {bestSpot === null ? null : (
        <text
          data-layer="comparison"
          x={bestSpot.x}
          y={bestSpot.y}
          textAnchor={bestSpot.anchor}
          className="plot-halo fill-detection font-mono plot-text-sm"
        >
          {bestName}
        </text>
      )}
      {arcSpot === null ? null : (
        <text
          data-layer="comparison"
          x={arcSpot.x}
          y={arcSpot.y}
          textAnchor={arcSpot.anchor}
          className="plot-halo fill-detection font-mono plot-text-sm"
        >
          {arcName}
        </text>
      )}
    </Plot>
  )
}

type ScoresPlotProps = {
  readonly layout: ScoresLayout
  readonly alone: ReadonlyArray<number>
  readonly pulse: ReadonlyArray<number>
  /** The gap of the model, in noise widths, and the widest any aim gives. */
  readonly reading: number
  readonly widest: number
  readonly comparing: boolean
  readonly showWidest: boolean
}

/** The ruler of the detector laid flat: every trial at its score. */
function ScoresPlot({
  layout,
  alone,
  pulse,
  reading,
  widest,
  comparing,
  showWidest,
}: ScoresPlotProps) {
  const [unit, setUnit] = useState(1)
  const small = widestLabelMetrics(10, unit)
  const x = (score: number) => scoreX(layout, score)
  const { left, right, rowPulse, rowNoise, axis, measure, dot, pitch } = layout
  const stacksAlone = stackTrials(alone)
  const stacksPulse = stackTrials(pulse)
  const hidden =
    stacksAlone.offAxis +
    stacksAlone.overflow +
    stacksPulse.offAxis +
    stacksPulse.overflow
  const grid = useMemo(
    () => linspace(SCORE_RANGE.min, SCORE_RANGE.max, 161),
    [],
  )
  const law = (row: number, mean: number, count: number) =>
    linePath(
      grid.map((s) => [
        x(s),
        row - lawHeight(layout, count, normalPdf(s, mean, 1)),
      ]),
    )
  const bar = measure - 14
  const gapName = `gap ${formatNumber(reading, 2)}`
  const gapHalf = ((gapName.length + 1) * small.charWidth) / 2
  const gapX = clamp((x(0) + x(reading)) / 2, left + gapHalf, right - gapHalf)
  const widestName = `widest ${formatNumber(widest, 2)}`

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The scores of the trials along your detector, in noise widths. The pile with the pulse sits ${formatNumber(reading, 2)} widths from the pile of noise alone.`}
      onUnit={setUnit}
    >
      <text
        x={left}
        y={18}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        the detector laid flat
      </text>
      <text
        x={left}
        y={rowPulse - 14 * pitch}
        className="fill-h1-ink font-mono plot-text-sm"
      >
        with the pulse
      </text>
      <text
        x={left}
        y={rowNoise - 14 * pitch}
        className="fill-h0 font-mono plot-text-sm"
      >
        noise alone
      </text>
      <line
        x1={left}
        y1={rowPulse}
        x2={right}
        y2={rowPulse}
        className="stroke-border"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={rowNoise}
        x2={right}
        y2={rowNoise}
        className="stroke-border"
        strokeWidth={1}
      />
      {/* The centres of the two piles, which the gap is measured between. */}
      <line
        x1={x(reading)}
        y1={rowPulse}
        x2={x(reading)}
        y2={axis}
        className="stroke-h1"
        strokeWidth={1}
        strokeDasharray="2 3"
      />
      {stacksPulse.placed.map((trial, index) => (
        <circle
          key={`p${String(index)}`}
          cx={x(trial.at)}
          cy={rowPulse - dot - 1 - trial.level * pitch}
          r={dot}
          className="fill-h1"
          opacity={0.8}
        />
      ))}
      {stacksAlone.placed.map((trial, index) => (
        <circle
          key={`a${String(index)}`}
          cx={x(trial.at)}
          cy={rowNoise - dot - 1 - trial.level * pitch}
          r={dot}
          className="fill-h0"
          opacity={0.75}
        />
      ))}
      {comparing ? (
        <g data-layer="comparison">
          <path
            d={law(rowPulse, reading, pulse.length)}
            fill="none"
            className="stroke-h1-ink"
            strokeWidth={1.6}
          />
          <path
            d={law(rowNoise, 0, alone.length)}
            fill="none"
            className="stroke-h0"
            strokeWidth={1.6}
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
      <g className="fill-muted-foreground stroke-muted-foreground">
        {[-2, 0, 2, 4, 6].map((tick) => (
          <g key={tick}>
            <line
              x1={x(tick)}
              y1={axis}
              x2={x(tick)}
              y2={axis + 4}
              strokeWidth={1}
            />
            <text
              x={x(tick)}
              y={axis + 5 + 9 * unit}
              textAnchor="middle"
              stroke="none"
              className="font-mono plot-text-xs"
            >
              {tick < 0 ? `−${String(-tick)}` : String(tick)}
            </text>
          </g>
        ))}
      </g>
      <path
        d={`M ${x(0).toFixed(1)} ${String(bar - 4)} v 8 M ${x(0).toFixed(1)} ${String(bar)} H ${x(reading).toFixed(1)} M ${x(reading).toFixed(1)} ${String(bar - 4)} v 8`}
        fill="none"
        className="stroke-h1-ink"
        strokeWidth={1.6}
      />
      <text
        x={gapX}
        y={measure + 2 * unit}
        textAnchor="middle"
        className="fill-h1-ink font-mono plot-text-xs"
      >
        {gapName}
      </text>
      {showWidest ? (
        <g data-layer="comparison">
          <line
            x1={x(widest)}
            y1={bar - 7}
            x2={x(widest)}
            y2={bar + 7}
            className="stroke-detection"
            strokeWidth={2}
          />
          <text
            x={x(widest) + 6 * unit}
            y={bar + 3 * unit}
            className="fill-detection font-mono plot-text-xs"
          >
            {widestName}
          </text>
        </g>
      ) : null}
      <text
        x={right}
        y={layout.height - 8}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {hidden > 0
          ? `score in noise widths, ${String(hidden)} trials not drawn`
          : 'score, in noise widths'}
      </text>
    </Plot>
  )
}

type WhitenMatchFigureProps = {
  /** The module's prediction, staged in the first step. */
  readonly prediction: PredictionRecord
}

function WhitenMatchFigure({ prediction }: WhitenMatchFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('aim')
  // The detector the learner aims, as its angle in the original plane.
  const [aim, setAim] = useState(PULSE_DEGREES)
  const [roundShare, setRoundShare] = useState(0)
  const [backShare, setBackShare] = useState(1)
  const comparing = stage === 'compare'
  const trials = useMemo(
    () => drawTrials(TRIALS_SEED, TRIALS_EACH, NOISE, SHIFT),
    [],
  )

  // Each step changes one condition: the aim, the view, the aim, the view.
  const t =
    scene === 'aim'
      ? 0
      : scene === 'round'
        ? roundShare
        : scene === 'again'
          ? 1
          : backShare
  const matched = normalized(bestDetector(NOISE, SHIFT))
  const detector = scene === 'back' ? matched : direction(aim)
  const setShare = scene === 'back' ? setBackShare : setRoundShare
  const aimInView = (viewDirection: Vector2) => {
    setAim(turnOf(carryBack(NOISE, normalized(viewDirection), t)))
  }

  const view = normalized(carry(NOISE, detector, t))
  const viewDegrees = turnOf(view)
  const pulseInView = whiten(NOISE, SHIFT, t)
  const pulseLength = Math.hypot(pulseInView[0], pulseInView[1])
  const reading = gap(NOISE, SHIFT, detector)
  const readingInView =
    Math.abs(dot2(view, pulseInView)) / noiseWidth(NOISE, view, t)
  const widest = gap(NOISE, SHIFT, matched)
  const alongPulse = gap(NOISE, SHIFT, direction(PULSE_DEGREES))
  const apart = apartDegrees(view, pulseInView)
  const scores = {
    alone: trials.alone.map((x) => scoreInWidths(NOISE, SHIFT, detector, x)),
    pulse: trials.pulse.map((x) => scoreInWidths(NOISE, SHIFT, detector, x)),
  }
  const measuredOnTrials = measuredGap(scores.alone, scores.pulse)
  const matchedDegrees = turnOf(matched) % 180
  const unmoved = Math.abs((aim % 180) - PULSE_DEGREES) < 0.5

  const gate =
    scene === 'aim'
      ? prediction
      : scene === 'round'
        ? ROUND_PREDICTION
        : scene === 'again'
          ? AGAIN_PREDICTION
          : BACK_PREDICTION
  const options = gate.options ?? []
  const two = (value: number) => formatNumber(value, 2)
  const one = (value: number) => formatNumber(value, 1)
  const share = `$${formatNumber(100 * t, 0)}\\%$`
  const measured =
    scene === 'aim'
      ? `Along the pulse the gap is $${two(alongPulse)}$ noise widths. ${unmoved ? 'Your detector is still there.' : `Your detector, at $${one(viewDegrees % 180)}^\\circ$, gives $${two(reading)}$.`} The widest any direction reaches is $${two(widest)}$, at $${one(matchedDegrees)}^\\circ$, between the pulse at $${String(PULSE_DEGREES)}^\\circ$ and the quiet axis at $${String(QUIET_DEGREES)}^\\circ$.`
      : scene === 'round'
        ? `Before the squeeze the gap was $${two(reading)}$ noise widths. At ${share} of the squeeze the shadow of the pulse over the noise width reads $${two(readingInView)}$. ${t > DONE ? `In the round view the pulse is $${two(pulseLength)}$ long and your detector stands $${one(apart)}^\\circ$ away from it: $${two(pulseLength)} \\cos ${one(apart)}^\\circ = ${two(pulseLength * Math.cos(apart * RADIANS))}$.` : 'Squeeze all the way and compare again to read the round view.'}`
        : scene === 'again'
          ? `Your detector stands $${one(apart)}^\\circ$ from the whitened pulse, so the shadow is $${two(pulseLength)} \\cos ${one(apart)}^\\circ = ${two(readingInView)}$ noise widths. Straight at the pulse it is $${two(widest)}$. Along the original pulse direction it was $${two(alongPulse)}$.`
          : `At ${share} of the squeeze the gap reads $${two(readingInView)}$, the $${two(widest)}$ it had in the round view. ${t < UNDONE ? `In the original plane the detector points at $${one(viewDegrees % 180)}^\\circ$. That is $${one((viewDegrees % 180) - PULSE_DEGREES)}^\\circ$ past the pulse and $${one(QUIET_DEGREES - (viewDegrees % 180))}^\\circ$ short of the quiet axis.` : 'Undo the squeeze all the way and compare again to read the original plane.'}`
  const next = NEXT[scene]
  const turning = scene === 'aim' || scene === 'again'

  return (
    <FigureShell
      title={TITLE}
      instruction={
        comparing ? comparedPrompt(scene, t, apart) : PROMPTS[scene].predict
      }
      scenes={{
        id: figureId,
        steps: SCENES,
        current: scene,
        onChange: setScene,
      }}
      controls={
        <>
          {turning ? (
            <SliderControl
              label="Direction of the detector"
              variable="θ"
              value={Math.round(viewDegrees) % 360}
              min={0}
              max={359}
              step={1}
              meaning="Its angle in the plane as drawn. Or drag its end."
              onValueChange={(value) => {
                aimInView(direction(value))
              }}
              format={(value) => `${value.toFixed(0)}°`}
            />
          ) : (
            <SliderControl
              label="Squeeze"
              variable="t"
              value={Math.round(100 * t)}
              min={0}
              max={100}
              step={2}
              meaning="0% is the original plane and 100% makes the noise round. Or drag the grip."
              onValueChange={(value) => {
                setShare(value / 100)
              }}
              format={(value) => `${value.toFixed(0)}%`}
            />
          )}
          <div className="flex w-full flex-wrap items-center gap-2 lg:justify-end">
            {scene === 'aim' || scene === 'round' ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={unmoved}
                onClick={() => {
                  setAim(PULSE_DEGREES)
                }}
              >
                Aim along the pulse
              </Button>
            ) : null}
            <CompareButton stage={stage} onCompare={compare} onRetry={retry} />
          </div>
          <PredictionResult
            stage={stage}
            options={options}
            choice={choice}
            measured={measured}
            answer={gate.answer}
          />
          {comparing && next !== null ? (
            <NextStepButton
              figureId={figureId}
              scene={next.scene}
              label={next.label}
              onGo={setScene}
            />
          ) : null}
        </>
      }
      readout={
        <>
          <ReadoutRow
            label="Gap between the piles, in noise widths"
            value={two(reading)}
            tone="h1"
          />
          <ReadoutRow
            label={`Gap measured on these ${String(2 * TRIALS_EACH)} trials`}
            value={two(measuredOnTrials)}
          />
          <ReadoutRow
            label="Output SNR, the gap squared"
            value={two(reading * reading)}
            tone="cursor"
          />
          {comparing ? (
            <ReadoutRow
              label="Widest gap, $\sqrt{\mathbf{p}^T\mathbf{C}^{-1}\mathbf{p}}$"
              value={two(widest)}
              tone="good"
            />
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
      <div className="grid gap-2 [--plot-max-h:max(55svh,16rem)] sm:grid-cols-2 sm:gap-3 md:grid-cols-[380fr_300fr]">
        <PlanePlot
          layout={compact ? PLANE_NARROW : PLANE_WIDE}
          scene={scene}
          trials={trials}
          t={t}
          detector={detector}
          comparing={comparing}
          onAim={aimInView}
          onShare={setShare}
        />
        <ScoresPlot
          layout={compact ? SCORES_NARROW : SCORES_WIDE}
          alone={scores.alone}
          pulse={scores.pulse}
          reading={reading}
          widest={widest}
          comparing={comparing}
          showWidest={comparing && turning}
        />
      </div>
    </FigureShell>
  )
}

export { WhitenMatchFigure }
