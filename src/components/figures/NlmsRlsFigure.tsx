import { useId, useMemo, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  formatNumber,
  formatPercentValue,
  linePath,
  minusSign,
} from '@/components/figures/figure-utils.ts'
import {
  around,
  besideLine,
  dotBox,
  firm,
  padded,
  pickSpot,
  segmentBoxes,
  spotCost,
  textBox,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import type { Box, Spot } from '@/components/figures/label-layout.ts'
import {
  DB_RANGE,
  FILTER_STEP,
  RACE_NARROW,
  RACE_WIDE,
  RULER_SHARES,
  dbY,
  filterAt,
  heldInPlane,
  inPlane,
  lastInPlane,
  planeFloor,
  planePoint,
  sampleX,
  weightY,
} from '@/components/figures/race-layout.ts'
import type { RaceLayout } from '@/components/figures/race-layout.ts'
import {
  PredictionQuestion,
  SceneOutcome,
} from '@/components/figures/scene.tsx'
import {
  AxisTicks,
  AxisTicksY,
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
  RACE_NOISE_POWER,
  RACE_SYSTEM,
  hopAt,
  makeRaceData,
  memoryWeight,
  raceCurve,
  samplesToFloor,
  stretchMean,
} from '@/domain/math/adaptive-race.ts'
import type { Hop, Pair, RaceCurve } from '@/domain/math/adaptive-race.ts'
import {
  ar1EigenvalueSpread,
  blockMeans,
  operationsPerSample,
  powerToDb,
} from '@/domain/math/adaptive.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'hop' | 'jump' | 'stretch' | 'forget'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'hop', label: 'One hop' },
  { id: 'jump', label: 'A louder input' },
  { id: 'stretch', label: 'A stretched bowl' },
  { id: 'forget', label: 'A new system' },
]

/** Every run: 400 samples, averaged over 40 realizations. */
const STEPS = 400
const RUNS = 40
const SEED = 3
const HALF = STEPS / 2
/** The curves are means of blocks of 5 samples. */
const BLOCK = 5
const BLOCKS = STEPS / BLOCK
const FLOOR_DB = powerToDb(RACE_NOISE_POWER)
const NLMS = { kind: 'nlms', mu: 0.5, epsilon: 0.05 } as const
const RLS_DELTA = 0.01
/** The LMS step the prediction of the module asks about, and a safe one. */
const ASKED_STEP = 0.25
const SAFE_STEP = 0.06
/** The sample of the first step: x(4) of the first realization. */
const HOP_SAMPLE = 4
const AMPLITUDE = { min: 0.5, max: 3, step: 0.1 }
const LMS_STEP = { min: 0.02, max: 0.3, step: 0.01 }
const POLE = { min: 0, max: 0.95, step: 0.05 }
const LAMBDA = { min: 0.8, max: 1, step: 0.01 }
/** Decibels at which the marks of the third step are named, left to right. */
const FLAG_ROWS = [5, -1, -7]

const TITLE = 'How far should one sample move the filter?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  hop: {
    predict:
      'Two taps are learning a system from its input $\\mathbf{x}(n)$ and its output $d(n)$. The rose dot is the filter so far. One sample cannot say which filter is right: every filter on the ink line would have given this output exactly. LMS and NLMS both move the filter straight toward that line, and the dashed ruler counts the way there: 1 on the line, 2 as far beyond it. Move the filter, and make the input louder.',
    compare:
      'The amber arrow is the hop of LMS and the blue one the hop of NLMS, each with the share of the way it covers. The green dot is the system: it lies on the line, like every filter that explains this sample, and neither hop aims at it. Change the amplitude again and watch the two arrows.',
  },
  jump: {
    predict:
      'One thing changes: the hops now follow one another, 400 samples of them, and the plot shows the error power they leave, averaged over 40 runs. Both algorithms settle a little above the floor, the noise that no filter can remove. From sample 200 on the input is four times as powerful, and the system is the same. Set the step of LMS.',
    compare:
      'After the jump every update of LMS covers four times the share of the way that it covered before, as in the first step. NLMS covers the share it always did, because it divides by the energy that grew.',
  },
  stretch: {
    predict:
      'One thing changes: the input power is steady again, and now each input sample resembles the one before it, by the amount $a$. The more it does, the more the error bowl is stretched. LMS runs with a step that is safe, $\\mu = 0.06$, and NLMS as before. Change $a$ and watch how long each takes to come down.',
    compare:
      'The ink curve is RLS, which keeps an estimate of the whole bowl and jumps to its bottom. The dots mark where each curve first comes within 3 dB of the floor, with the number of samples it took.',
  },
  forget: {
    predict:
      'One thing changes: at sample 200 the system becomes another one. The three algorithms run as in the step before, and RLS weighs a sample $k$ steps back by $\\lambda^k$. With $\\lambda = 1$ it forgets nothing. Set $\\lambda$.',
    compare:
      'The band on top is the weight that RLS, at the last sample, still gives to each earlier one: red before the change and ink after it. What it still weighs of the old system holds it back, and what it forgets it has to estimate again from fewer samples.',
  },
}

const HOP_PREDICTION: PredictionRecord = {
  question:
    'The input becomes twice as loud and nothing else changes. What happens to the hop of LMS, as a share of the way to the line?',
  options: [
    { label: 'The same share', correct: false },
    { label: 'Twice the share', correct: false },
    { label: 'Four times the share', correct: true },
  ],
  answer:
    'LMS moves the filter by $\\mu\\, e(n)\\, \\mathbf{x}(n)$. Twice the amplitude doubles the sample and doubles the error it leaves, so the hop is four times as long, while the line stays where it was. As a share of the way, the hop is $\\mu\\|\\mathbf{x}(n)\\|^2$: the step times the energy of the sample. NLMS divides its step by that energy, $\\tilde{\\mu}/(\\varepsilon + \\|\\mathbf{x}(n)\\|^2)$, so its share stays close to $\\tilde{\\mu}$ at every level.',
}

const STRETCH_PREDICTION: PredictionRecord = {
  question:
    'The input is now strongly correlated, so the error bowl is stretched. RLS keeps a running estimate of the whole bowl. Which of the three still comes down as fast as on a round bowl?',
  options: [
    { label: 'None: a stretched bowl slows every descent', correct: false },
    { label: 'NLMS and RLS: both normalize', correct: false },
    { label: 'Only RLS', correct: true },
  ],
  answer:
    'LMS and NLMS both hop along the newest sample $\\mathbf{x}(n)$. With a correlated input those directions keep to the steep axis of the bowl, so the error across the valley goes at once and the error along it crawls, as in steepest descent. NLMS only rescales the length of the hop. RLS multiplies the hop by the inverse of its estimate of $\\mathbf{R}_x$, which makes every bowl round, and it pays with about $3Q^2$ products per sample where LMS needs $2Q$.',
}

const FORGET_PREDICTION: PredictionRecord = {
  question:
    'At sample 200 the system changes. RLS with $\\lambda = 1$ weighs every past sample the same. What does it do after the change?',
  options: [
    { label: 'It relearns as fast as at the start', correct: false },
    { label: 'It relearns ever more slowly', correct: true },
    { label: 'It breaks down', correct: false },
  ],
  answer:
    'With $\\lambda = 1$ the filter at sample $n$ is the least-squares fit of every sample so far. After the change the 200 old samples still vote for the old system, and each new one is one more vote among them, so the fit drifts toward the new system ever more slowly. A $\\lambda$ below 1 makes a sample $k$ steps back weigh $\\lambda^k$: the memory is about $1/(1-\\lambda)$ samples, the old votes fade, and the price is a noisier filter, because fewer samples are averaged.',
}

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  hop: { scene: 'jump', label: 'Next: let the hops add up' },
  jump: { scene: 'stretch', label: 'Next: stretch the bowl' },
  stretch: { scene: 'forget', label: 'Next: change the system' },
  forget: null,
}

const two = (value: number) => minusSign(formatNumber(value, 2))
const decibels = (power: number) => minusSign(formatNumber(powerToDb(power), 1))

/** What a share of the way to the line does to the distance from it. */
function landing(share: number): string {
  if (share < 0.995) {
    return 'stops short of it'
  }
  if (share <= 1.005) {
    return 'lands on it'
  }
  if (share < 1.995) {
    return 'lands beyond it, closer than it started'
  }
  if (share <= 2.005) {
    return 'lands as far beyond it as it started'
  }
  return 'lands further from it than it started'
}

type PlanePlotProps = {
  readonly layout: RaceLayout
  readonly filter: Pair
  /** x(n) at the amplitude set. */
  readonly sample: Pair
  readonly hop: Hop
  readonly comparing: boolean
  readonly onFilter: (filter: Pair) => void
}

/** The plane of the two taps: the filter, the line of one sample, the hops. */
function PlanePlot({
  layout,
  filter,
  sample,
  hop,
  comparing,
  onFilter,
}: PlanePlotProps) {
  const [unit, setUnit] = useState(1)
  const clipId = useId()
  const text = widestLabelMetrics(10, unit)
  const { left, right, bottom, planeTop } = layout
  const at = (h: Pair) => planePoint(layout, h)
  const here = at(filter)
  const foot = at(hop.foot)
  const system = at(RACE_SYSTEM.before)
  const energy = sample[0] ** 2 + sample[1] ** 2
  const size = Math.sqrt(energy)
  // The line of the sample runs across x(n), read from left to right.
  const turn = sample[1] > 0 ? -1 : 1
  const along: Pair = [(turn * -sample[1]) / size, (turn * sample[0]) / size]
  const lineFrom = at([
    RACE_SYSTEM.before[0] - 6 * along[0],
    RACE_SYSTEM.before[1] - 6 * along[1],
  ])
  const lineTo = at([
    RACE_SYSTEM.before[0] + 6 * along[0],
    RACE_SYSTEM.before[1] + 6 * along[1],
  ])
  const slope = (lineTo.y - lineFrom.y) / (lineTo.x - lineFrom.x)
  const lineY = (x: number) => lineFrom.y + slope * (x - lineFrom.x)
  const angle = (Math.atan(slope) * 180) / Math.PI
  // A filter on the line has no way to go: no ruler and no hop.
  const away = hop.distance > 0.02
  const way = Math.hypot(foot.x - here.x, foot.y - here.y)
  const dir = away
    ? { x: (foot.x - here.x) / way, y: (foot.y - here.y) / way }
    : { x: 0, y: 1 }
  const side = { x: -dir.y, y: dir.x }
  const share = (value: number) => ({
    x: here.x + (foot.x - here.x) * value,
    y: here.y + (foot.y - here.y) * value,
  })
  const shifted = (point: { x: number; y: number }, by: number) => ({
    x: point.x + side.x * by,
    y: point.y + side.y * by,
  })
  // The name of the line runs along it, over it, on the longer side of the
  // foot. It keeps to the stretch of the line that the plot holds with room
  // for a name over it: a line that leaves through the floor of the plot
  // before it reaches a side is not named out there.
  const reach = (level: number) => lineFrom.x + (level - lineFrom.y) / slope
  const ends =
    slope === 0
      ? [left, right]
      : [reach(bottom - 2), reach(planeTop + 2 + 6 * unit + text.height)].sort(
          (a, b) => a - b,
        )
  const stretch = {
    from: Math.max(left + 10 * unit, ends[0] ?? left),
    to: Math.min(right - 10 * unit, ends[1] ?? right),
  }
  const roomAfter = stretch.to - (foot.x + 16 * unit)
  const roomBefore = foot.x - 16 * unit - stretch.from
  const onRight = roomAfter >= roomBefore
  const room = onRight ? roomAfter : roomBefore
  // Where neither of its names fits between the foot and the edge the line
  // goes unnamed: the prompt says what it is, and a name there would run
  // over the ruler.
  const lineName =
    ['filters that explain this sample', 'explain this sample'].find(
      (name) => name.length * text.charWidth <= room,
    ) ?? null
  const nameX = onRight ? stretch.to : stretch.from
  // The name runs along the line, so the room it takes is a chain of small
  // boxes along it, not one box around its two ends.
  const lineBoxes: ReadonlyArray<Box> = (() => {
    if (lineName === null) {
      return []
    }
    const width = lineName.length * text.charWidth
    const from = onRight ? nameX - width : nameX
    const lift = 6 * unit + 0.4 * text.height
    return segmentBoxes(
      from,
      lineY(from) - lift,
      from + width,
      lineY(from + width) - lift,
      0.6 * text.height,
    ).map(firm)
  })()

  const frame: Box = {
    left: left + 2,
    top: planeTop + 2,
    right: right - 2,
    bottom: bottom - 2,
  }
  const tip = (landed: Pair, by: number) => {
    const inside = lastInPlane(layout, filter, landed)
    const point = at(inside)
    // An arrow cut by the edge of the plot is named a little inside it.
    const cut = !inPlane(layout, landed)
    return {
      cut,
      point: shifted(
        cut
          ? { x: point.x - dir.x * 8 * unit, y: point.y - dir.y * 8 * unit }
          : point,
        by,
      ),
    }
  }
  const lmsTip = tip(hop.lmsLanding, -4.5 * unit)
  const nlmsTip = tip(hop.nlmsLanding, 4.5 * unit)
  // The numbers of the ruler stand beside its ticks. The 1 is on the line of
  // the sample itself, so its number steps back toward the filter.
  const marks = away
    ? ([1, 2] as const).map((value) => {
        const beside = shifted(share(value), 13 * unit)
        const back = value === 1 ? 10 * unit : 0
        return {
          value,
          point: { x: beside.x - dir.x * back, y: beside.y - dir.y * back },
        }
      })
    : []
  const taken: Array<Box> = [
    firm(dotBox(here.x, here.y, 9 * unit)),
    ...lineBoxes,
    ...marks.map((mark) => firm(dotBox(mark.point.x, mark.point.y, 6 * unit))),
    ...segmentBoxes(lineFrom.x, lineFrom.y, lineTo.x, lineTo.y, 3 * unit),
    ...(away
      ? segmentBoxes(here.x, here.y, share(2.2).x, share(2.2).y, 7 * unit)
      : []),
    ...(comparing
      ? [
          firm(dotBox(system.x, system.y, 7 * unit)),
          firm(dotBox(lmsTip.point.x, lmsTip.point.y, 4 * unit)),
          firm(dotBox(nlmsTip.point.x, nlmsTip.point.y, 4 * unit)),
        ]
      : []),
  ]
  /**
   * A name beside its mark: the first of `names`, long to short, that finds
   * a clear place, beside the mark or further out where marks crowd. When
   * none does, the place that covers least, or nothing at all for a name
   * the drawing can do without.
   */
  const place = (
    x: number,
    y: number,
    names: ReadonlyArray<string>,
    gap: number,
    needed: boolean,
  ): { readonly name: string; readonly spot: Spot } | null => {
    const tries = names.map((name) => {
      const spot = pickSpot(
        [0, 14, 28].flatMap((more) => around(x, y, gap + more * unit, text)),
        name.length,
        taken,
        frame,
        text,
        { x, y: y - gap, anchor: 'middle' },
      )
      return {
        name,
        spot,
        cost: spotCost(spot, name.length, taken, frame, text),
      }
    })
    const clear = tries.find((one) => one.cost === 0)
    const chosen =
      clear ??
      (needed ? [...tries].sort((a, b) => a.cost - b.cost)[0] : undefined)
    if (chosen === undefined) {
      return null
    }
    // A whole line of air: two names one above the other must not touch.
    taken.push(
      firm(padded(textBox(chosen.spot, chosen.name.length, text), 4 * unit)),
    )
    return { name: chosen.name, spot: chosen.spot }
  }
  // The hops are what a comparison is about, so their names are placed
  // first, each giving way to its number alone in a crowded corner. The name
  // of the filter comes last and steps aside when no place is left for it.
  const shareNames = (name: string, share: number, cut: boolean) => [
    `${name} ${formatNumber(share, 2)}${cut ? ', cut' : ''}`,
    `${formatNumber(share, 2)}${cut ? ', cut' : ''}`,
    formatNumber(share, 2),
  ]
  const showHops = comparing && away
  const lmsLabel = showHops
    ? place(
        lmsTip.point.x,
        lmsTip.point.y,
        shareNames('LMS', hop.lmsShare, lmsTip.cut),
        9 * unit,
        true,
      )
    : null
  const nlmsLabel = showHops
    ? place(
        nlmsTip.point.x,
        nlmsTip.point.y,
        shareNames('NLMS', hop.nlmsShare, nlmsTip.cut),
        9 * unit,
        true,
      )
    : null
  const systemLabel = comparing
    ? place(system.x, system.y, ['the system'], 10 * unit, true)
    : null
  const filterLabel = place(
    here.x,
    here.y,
    ['your filter', 'yours'],
    12 * unit,
    !comparing,
  )
  const floor = planeFloor(layout)
  const ticksAcross = [-1, -0.5, 0, 0.5, 1, 1.5].filter(
    (value) => value > layout.plane.xMin && value < layout.plane.xMax,
  )
  const ticksUp = [-1, -0.5, 0].filter(
    (value) => value > floor && value < layout.plane.yMax,
  )

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The plane of the two taps. The filter stands at ${minusSign(formatNumber(filter[0], 2))}, ${minusSign(formatNumber(filter[1], 2))}, ${formatNumber(hop.distance, 2)} away from the line of the filters that explain this sample.`}
      dragArea={{
        x: left,
        y: planeTop,
        width: right - left,
        height: bottom - planeTop,
      }}
      onDragPoint={(px, py) => {
        onFilter(filterAt(layout, px, py))
      }}
      handle={{
        x: here.x,
        y: here.y,
        label: 'The filter so far, two taps. Arrow keys move it.',
        valueText: `taps ${minusSign(formatNumber(filter[0], 2))} and ${minusSign(formatNumber(filter[1], 2))}`,
        value: filter[0],
        min: layout.plane.xMin,
        max: layout.plane.xMax,
        onNudge: (dx, dy) => {
          onFilter(
            heldInPlane(layout, [
              filter[0] + dx * FILTER_STEP,
              filter[1] + dy * FILTER_STEP,
            ]),
          )
        },
      }}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={left}
            y={planeTop}
            width={right - left}
            height={bottom - planeTop}
          />
        </clipPath>
      </defs>
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {`sample: (${two(sample[0])}, ${two(sample[1])}), energy ${formatNumber(energy, 2)}`}
      </text>
      <g clipPath={`url(#${clipId})`}>
        <line
          x1={lineFrom.x}
          y1={lineFrom.y}
          x2={lineTo.x}
          y2={lineTo.y}
          className="stroke-truth"
          strokeWidth={2}
        />
        {away ? (
          <>
            <line
              x1={here.x}
              y1={here.y}
              x2={share(2.2).x}
              y2={share(2.2).y}
              className="stroke-muted-foreground"
              strokeWidth={1}
              strokeDasharray="4 3"
            />
            {RULER_SHARES.map((value) => {
              const point = share(value)
              const reach = (Number.isInteger(value) ? 5 : 3) * unit
              return (
                <line
                  key={value}
                  x1={point.x - side.x * reach}
                  y1={point.y - side.y * reach}
                  x2={point.x + side.x * reach}
                  y2={point.y + side.y * reach}
                  className="stroke-muted-foreground"
                  strokeWidth={1}
                />
              )
            })}
          </>
        ) : null}
        {comparing && away ? (
          <g data-layer="comparison">
            <PlotArrow
              x1={shifted(here, -4.5 * unit).x}
              y1={shifted(here, -4.5 * unit).y}
              x2={shifted(at(hop.lmsLanding), -4.5 * unit).x}
              y2={shifted(at(hop.lmsLanding), -4.5 * unit).y}
              stroke="stroke-h1"
              fill="fill-h1"
              width={2.6}
              head={8 * unit}
            />
            <PlotArrow
              x1={shifted(here, 4.5 * unit).x}
              y1={shifted(here, 4.5 * unit).y}
              x2={shifted(at(hop.nlmsLanding), 4.5 * unit).x}
              y2={shifted(at(hop.nlmsLanding), 4.5 * unit).y}
              stroke="stroke-estimate"
              fill="fill-estimate"
              width={2.6}
              head={8 * unit}
            />
          </g>
        ) : null}
      </g>
      {lineName === null ? null : (
        <text
          x={nameX}
          y={lineY(nameX) - 6 * unit}
          textAnchor={onRight ? 'end' : 'start'}
          transform={`rotate(${angle.toFixed(2)} ${nameX.toFixed(1)} ${lineY(nameX).toFixed(1)})`}
          className="plot-halo fill-truth font-mono plot-text-xs"
        >
          {lineName}
        </text>
      )}
      {marks
        // A number of the ruler is printed only where the plot holds it.
        .filter(
          (mark) =>
            mark.point.x > left + 6 * unit &&
            mark.point.x < right - 6 * unit &&
            mark.point.y > planeTop + 8 * unit &&
            mark.point.y < bottom - 4 * unit,
        )
        .map((mark) => (
          <text
            key={mark.value}
            x={mark.point.x}
            y={mark.point.y + 3.5 * unit}
            textAnchor="middle"
            className="plot-halo fill-muted-foreground font-mono plot-text-xs"
          >
            {mark.value}
          </text>
        ))}
      <line
        x1={left}
        y1={planeTop}
        x2={left}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={bottom}
        x2={right}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicks
        y={bottom}
        ticks={ticksAcross.map((value) => ({
          x: at([value, 0]).x,
          label: minusSign(String(value)),
        }))}
      />
      <AxisTicksY
        x={left}
        ticks={ticksUp.map((value) => ({
          y: at([0, value]).y,
          label: minusSign(String(value)),
        }))}
      />
      <text
        x={right}
        y={bottom + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        tap h₀ across, tap h₁ up
      </text>
      {comparing ? (
        <g data-layer="comparison">
          <circle
            cx={system.x}
            cy={system.y}
            r={4.5}
            className="fill-detection stroke-card [r:calc(4.5px*var(--plot-px,1))]"
            strokeWidth={1.2}
          />
          {systemLabel === null ? null : (
            <text
              x={systemLabel.spot.x}
              y={systemLabel.spot.y}
              textAnchor={systemLabel.spot.anchor}
              className="plot-halo fill-detection font-mono plot-text-xs"
            >
              {systemLabel.name}
            </text>
          )}
          {lmsLabel === null ? null : (
            <text
              x={lmsLabel.spot.x}
              y={lmsLabel.spot.y}
              textAnchor={lmsLabel.spot.anchor}
              className="plot-halo fill-h1-ink font-mono plot-text-xs"
            >
              {lmsLabel.name}
            </text>
          )}
          {nlmsLabel === null ? null : (
            <text
              x={nlmsLabel.spot.x}
              y={nlmsLabel.spot.y}
              textAnchor={nlmsLabel.spot.anchor}
              className="plot-halo fill-estimate font-mono plot-text-xs"
            >
              {nlmsLabel.name}
            </text>
          )}
        </g>
      ) : null}
      <circle
        data-mark="filter"
        cx={here.x}
        cy={here.y}
        r={6}
        className="fill-cursor stroke-card [r:calc(6px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
      {filterLabel === null ? null : (
        <text
          x={filterLabel.spot.x}
          y={filterLabel.spot.y}
          textAnchor={filterLabel.spot.anchor}
          className="plot-halo fill-cursor font-mono plot-text-xs"
        >
          {filterLabel.name}
        </text>
      )}
    </Plot>
  )
}

type CurveId = 'lms' | 'nlms' | 'rls'

type Curve = {
  readonly id: CurveId
  readonly name: string
  /** Error power of each block of samples, in decibels. */
  readonly db: ReadonlyArray<number>
  /** Samples it took to come within 3 dB of the floor, where that is marked. */
  readonly settled: number | null
  /** A curve that belongs to the comparison from its first sample. */
  readonly late: boolean
}

const TONE: Readonly<
  Record<
    CurveId,
    { readonly stroke: string; readonly text: string; readonly dash: string }
  >
> = {
  lms: { stroke: 'stroke-h1', text: 'fill-h1-ink', dash: 'none' },
  nlms: { stroke: 'stroke-estimate', text: 'fill-estimate', dash: '6 3' },
  rls: { stroke: 'stroke-truth', text: 'fill-truth', dash: 'none' },
}

type CurvesPlotProps = {
  readonly layout: RaceLayout
  readonly scene: 'jump' | 'stretch' | 'forget'
  readonly curves: ReadonlyArray<Curve>
  /** The share of its weight RLS still gives to samples before the change. */
  readonly memory: { readonly lambda: number; readonly old: number } | null
  readonly comparing: boolean
}

/** The error power each algorithm leaves along the run, in decibels. */
function CurvesPlot({
  layout,
  scene,
  curves,
  memory,
  comparing,
}: CurvesPlotProps) {
  const [unit, setUnit] = useState(1)
  const clipId = useId()
  const text = widestLabelMetrics(10, unit)
  const { left, right, top, bottom } = layout
  const x = (n: number) => sampleX(layout, n, STEPS)
  // A curve is not held at the top edge: it leaves through it.
  const y = (db: number) =>
    Math.max(
      top - 60,
      bottom -
        ((Math.max(db, DB_RANGE.min) - DB_RANGE.min) /
          (DB_RANGE.max - DB_RANGE.min)) *
          (bottom - top),
    )
  const split = scene !== 'stretch'
  // Blocks drawn before comparing, and blocks drawn at all.
  const early = split ? BLOCKS / 2 : BLOCKS
  const shown = comparing ? BLOCKS : early
  const points = (curve: Curve) =>
    curve.db.map((db, index): readonly [number, number] => [
      x((index + 0.5) * BLOCK),
      y(db),
    ])
  const drawn = curves.filter((curve) => comparing || !curve.late)
  const middle = x(HALF)
  const floorY = dbY(layout, FLOOR_DB)
  const nearY = dbY(layout, FLOOR_DB + 3)
  // The band over the curves names the jump of power. The plot names the
  // change of system, which the band cannot draw.
  const regionName = scene === 'forget' ? 'a new system' : null

  const frame: Box = {
    left: left + 2,
    top: top + 2,
    right: right - 2,
    bottom: bottom - 2,
  }
  // The floor is named at the foot of the plot, under its line: the scale
  // goes on for a few decibels there, and no curve comes down that far.
  const floorSpot: Spot = { x: right - 4, y: bottom - 4 * unit, anchor: 'end' }
  const floorName = `floor ${minusSign(formatNumber(FLOOR_DB, 0))} dB`
  const regionSpot: Spot = {
    x: middle + 6 * unit,
    y: top + 13 * unit,
    anchor: 'start',
  }
  const nearName = 'within 3 dB of the floor'
  const nearSpot: Spot = { x: right - 4, y: nearY - 5 * unit, anchor: 'end' }
  const nearLine =
    scene === 'stretch' && comparing
      ? segmentBoxes(left, nearY, right, nearY, 3 * unit)
      : []
  const taken: Array<Box> = [
    firm(padded(textBox(floorSpot, floorName.length, text), 2)),
    ...(regionName === null
      ? []
      : [firm(padded(textBox(regionSpot, regionName.length, text), 2))]),
    ...nearLine,
    ...segmentBoxes(left, floorY, right, floorY, 3 * unit),
    ...drawn.flatMap((curve) => {
      const path = points(curve).slice(0, shown)
      return path.slice(1).flatMap((point, index) => {
        const before = path[index] ?? point
        return segmentBoxes(before[0], before[1], point[0], point[1], 3 * unit)
      })
    }),
  ]
  // A curve that passes the top of the plot says so where it leaves.
  const exits = drawn.flatMap((curve) => {
    const index = curve.db.findIndex(
      (db, at) => at < shown && db > DB_RANGE.max,
    )
    if (index < 0) {
      return []
    }
    const name = `${curve.name} off the plot`
    const exitX = x((index + 0.5) * BLOCK)
    // Beside the place it leaves through, on the side and the row that the
    // curves leave clear. A curve that thrashes about before it leaves has
    // no such place nearby, and then the top of the plot before the change
    // says it, where every curve has long come down.
    const spot = pickSpot(
      [
        ...[8, 22, 36].flatMap((gap) =>
          [27, 13, 41].flatMap(
            (drop): ReadonlyArray<Spot> => [
              { x: exitX + gap * unit, y: top + drop * unit, anchor: 'start' },
              { x: exitX - gap * unit, y: top + drop * unit, anchor: 'end' },
            ],
          ),
        ),
        ...[13, 27].flatMap(
          (drop): ReadonlyArray<Spot> => [
            { x: middle - 6 * unit, y: top + drop * unit, anchor: 'end' },
            { x: left + 6 * unit, y: top + drop * unit, anchor: 'start' },
          ],
        ),
      ],
      name.length,
      taken,
      frame,
      text,
      { x: exitX + 8 * unit, y: top + 27 * unit, anchor: 'start' },
    )
    taken.push(firm(padded(textBox(spot, name.length, text), 2)))
    return [{ curve, name, spot }]
  })
  const marking = scene === 'stretch' && comparing
  // Where a curve first comes within 3 dB of the floor, left to right. Each
  // mark is named over the curves, at the end of a line of its own colour.
  const marks = (marking ? drawn : [])
    .flatMap((curve) => {
      const point =
        curve.settled === null
          ? undefined
          : points(curve)[Math.floor(curve.settled / BLOCK)]
      return point === undefined ? [] : [{ curve, point }]
    })
    .sort((a, b) => a.point[0] - b.point[0])
    .map(({ curve, point }, order) => {
      const name = `${curve.name}: ${String(curve.settled ?? 0)}`
      const row = dbY(layout, FLAG_ROWS[order % FLAG_ROWS.length] ?? 0)
      const spot = besideLine(
        point[0],
        row,
        name.length,
        4 * unit,
        { left: left + 2, right: right - 2 },
        text,
      )
      taken.push(
        firm(padded(textBox(spot, name.length, text), 2)),
        firm(dotBox(point[0], point[1], 4 * unit)),
      )
      return { curve, name, spot, point, row }
    })
  const names = drawn
    .filter((curve) => !marks.some((mark) => mark.curve.id === curve.id))
    .map((curve, order) => {
      const path = points(curve).slice(0, shown)
      const name = marking
        ? `${curve.name}: not in ${String(STEPS)}`
        : curve.name
      const shares = [0.35, 0.6, 0.8, 0.2, 0.5, 0.7, 0.9, 0.1]
      // Over the curve, under it, or higher over it where curves run close.
      const candidates = [8, -8, 22].flatMap((lift) =>
        shares.flatMap((_, index): Array<Spot> => {
          const at = shares[(index + order * 2) % shares.length] ?? 0.5
          const point = path[Math.floor(at * (path.length - 1))]
          return point === undefined
            ? []
            : [
                {
                  x: point[0],
                  y:
                    lift > 0
                      ? point[1] - lift * unit
                      : point[1] - lift * unit + 0.75 * text.height,
                  anchor: 'middle',
                },
              ]
        }),
      )
      const spot = pickSpot(candidates, name.length, taken, frame, text, {
        x: (left + right) / 2,
        y: top + 40 * unit,
        anchor: 'middle',
      })
      taken.push(firm(padded(textBox(spot, name.length, text), 2)))
      return { curve, name, spot }
    })
  // The dotted line is named only where its name stands clear of every
  // curve, flag and leader: the prompt already says what the dots mark.
  const nearClear =
    marking &&
    spotCost(
      nearSpot,
      nearName.length,
      [
        ...taken.filter((box) => !nearLine.includes(box)),
        ...marks.map(
          (mark): Box =>
            firm({
              left: mark.point[0] - 2 * unit,
              top: mark.row,
              right: mark.point[0] + 2 * unit,
              bottom: mark.point[1],
            }),
        ),
      ],
      frame,
      text,
    ) === 0
  const band =
    memory === null
      ? null
      : Array.from({ length: STEPS / 2 + 1 }, (_, index) => {
          const n = index * 2
          return [
            x(n),
            weightY(layout, memoryWeight(memory.lambda, STEPS - 1 - n)),
          ] as const
        })
  // The two shares of the weight are named on either side of the change:
  // at the top of the band where the curve of the weights is still low
  // there, and at its foot, inside the area, where the curve runs high. A
  // share whose name the curve would run through on both rows keeps less
  // of it, and the readout under the figure has the number in any case.
  const bandCurve: ReadonlyArray<Box> =
    band === null
      ? []
      : band.slice(1).flatMap((point, index) => {
          const before = band[index] ?? point
          return segmentBoxes(
            before[0],
            before[1],
            point[0],
            point[1],
            2 * unit,
          ).map(firm)
        })
  const bandFrame: Box = {
    left: left + 2,
    top: layout.bandTop - 2 * unit,
    right: right - 2,
    bottom: layout.bandBottom,
  }
  const share = (
    word: string,
    value: number,
    x: number,
    anchor: 'start' | 'end',
  ): { readonly name: string; readonly spot: Spot } | null => {
    const percent = formatPercentValue(value)
    const rows = [layout.bandTop + 9 * unit, layout.bandBottom - 5 * unit]
    return (
      [`${word}: ${percent}`, `${word} ${percent}`, percent]
        .flatMap((name) =>
          rows.map((y) => ({ name, spot: { x, y, anchor } satisfies Spot })),
        )
        .find(
          ({ name, spot }) =>
            spotCost(spot, name.length, bandCurve, bandFrame, text) === 0,
        ) ?? null
    )
  }
  const beforeShare =
    memory === null
      ? null
      : share('before', memory.old, middle - 6 * unit, 'end')
  const afterShare =
    memory === null
      ? null
      : share('after', 1 - memory.old, middle + 6 * unit, 'start')
  const area = (from: number, to: number) =>
    band === null
      ? ''
      : `${linePath(band.slice(from, to + 1))} L ${(band[to]?.[0] ?? right).toFixed(1)} ${layout.bandBottom.toFixed(1)} L ${(band[from]?.[0] ?? left).toFixed(1)} ${layout.bandBottom.toFixed(1)} Z`
  const piece = (curve: Curve, from: number, to: number) => (
    <path
      d={linePath(points(curve).slice(from, to))}
      fill="none"
      className={TONE[curve.id].stroke}
      strokeWidth={2}
      strokeLinejoin="round"
      {...(TONE[curve.id].dash === 'none'
        ? {}
        : { strokeDasharray: TONE[curve.id].dash })}
    />
  )

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`The error power along ${String(STEPS)} samples, in decibels and averaged over ${String(RUNS)} runs, for ${drawn.map((curve) => curve.name).join(', ')}.`}
      onUnit={setUnit}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={left} y={top} width={right - left} height={bottom - top} />
        </clipPath>
      </defs>
      <text
        x={left + 6 * unit}
        y={layout.names}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        error power, dB, mean of 40 runs
      </text>
      {split ? (
        <rect
          x={middle}
          y={top}
          width={right - middle}
          height={bottom - top}
          className="fill-muted"
          opacity={0.55}
        />
      ) : null}
      {regionName === null ? null : (
        <text
          x={regionSpot.x}
          y={regionSpot.y}
          className="fill-foreground font-mono plot-text-xs"
        >
          {regionName}
        </text>
      )}
      {scene === 'forget' ? null : (
        <>
          <path
            d={`M ${left.toFixed(1)} ${layout.bandBottom.toFixed(1)} V ${weightY(layout, 0.25).toFixed(1)} H ${middle.toFixed(1)} V ${weightY(layout, scene === 'jump' ? 1 : 0.25).toFixed(1)} H ${right.toFixed(1)} V ${layout.bandBottom.toFixed(1)} Z`}
            className="fill-muted-foreground"
            opacity={0.25}
          />
          <text
            x={left + 6 * unit}
            y={weightY(layout, 0.25) - 5 * unit}
            className="fill-muted-foreground font-mono plot-text-xs"
          >
            input power
          </text>
          {scene === 'jump' ? (
            <text
              x={right - 6 * unit}
              y={layout.bandBottom - 5 * unit}
              textAnchor="end"
              className="plot-halo fill-foreground font-mono plot-text-xs"
            >
              ×4 from here
            </text>
          ) : null}
        </>
      )}
      <line
        x1={left}
        y1={floorY}
        x2={right}
        y2={floorY}
        className="stroke-detection"
        strokeWidth={1.2}
        strokeDasharray="4 3"
      />
      <text
        x={floorSpot.x}
        y={floorSpot.y}
        textAnchor="end"
        className="fill-detection font-mono plot-text-xs"
      >
        {floorName}
      </text>
      {comparing && memory !== null ? (
        <g data-layer="comparison">
          <path
            d={area(0, HALF / 2)}
            className="fill-false-alarm"
            opacity={0.3}
          />
          <path
            d={area(HALF / 2, STEPS / 2)}
            className="fill-truth"
            opacity={0.2}
          />
          <path
            d={linePath(band ?? [])}
            fill="none"
            className="stroke-truth"
            strokeWidth={1.2}
          />
          <line
            x1={left}
            y1={layout.bandBottom}
            x2={right}
            y2={layout.bandBottom}
            className="stroke-border"
            strokeWidth={1}
          />
          {beforeShare === null ? null : (
            <text
              x={beforeShare.spot.x}
              y={beforeShare.spot.y}
              textAnchor="end"
              className="plot-halo fill-false-alarm font-mono plot-text-xs"
            >
              {beforeShare.name}
            </text>
          )}
          {afterShare === null ? null : (
            <text
              x={afterShare.spot.x}
              y={afterShare.spot.y}
              className="plot-halo fill-truth font-mono plot-text-xs"
            >
              {afterShare.name}
            </text>
          )}
        </g>
      ) : null}
      {marking ? (
        <g data-layer="comparison">
          <line
            x1={left}
            y1={nearY}
            x2={right}
            y2={nearY}
            className="stroke-threshold"
            strokeWidth={1}
            strokeDasharray="2 3"
          />
          {nearClear ? (
            <text
              x={nearSpot.x}
              y={nearSpot.y}
              textAnchor="end"
              className="plot-halo fill-threshold font-mono plot-text-xs"
            >
              {nearName}
            </text>
          ) : null}
        </g>
      ) : null}
      <g clipPath={`url(#${clipId})`}>
        {drawn
          .filter((curve) => !curve.late)
          .map((curve) => (
            <g key={curve.id}>{piece(curve, 0, early)}</g>
          ))}
        {comparing ? (
          <g data-layer="comparison">
            {drawn.map((curve) => (
              <g key={curve.id}>
                {curve.late
                  ? piece(curve, 0, BLOCKS)
                  : split
                    ? piece(curve, early - 1, BLOCKS)
                    : null}
              </g>
            ))}
          </g>
        ) : null}
      </g>
      {marks.map(({ curve, name, spot, point, row }) => (
        <g key={curve.id} data-layer="comparison">
          <line
            x1={point[0]}
            y1={point[1]}
            x2={point[0]}
            y2={row - 0.6 * text.height}
            className={TONE[curve.id].stroke}
            strokeWidth={1}
          />
          <circle
            cx={point[0]}
            cy={point[1]}
            r={3.4}
            className={`fill-card ${TONE[curve.id].stroke} [r:calc(3.4px*var(--plot-px,1))]`}
            strokeWidth={1.8}
          />
          <text
            x={spot.x}
            y={spot.y}
            textAnchor={spot.anchor}
            className={`plot-halo ${TONE[curve.id].text} font-mono plot-text-xs`}
          >
            {name}
          </text>
        </g>
      ))}
      {names.map(({ curve, name, spot }) => {
        const label = (
          <text
            x={spot.x}
            y={spot.y}
            textAnchor={spot.anchor}
            className={`plot-halo ${TONE[curve.id].text} font-mono plot-text-xs`}
          >
            {name}
          </text>
        )
        return curve.late || marking ? (
          <g key={curve.id} data-layer="comparison">
            {label}
          </g>
        ) : (
          <g key={curve.id}>{label}</g>
        )
      })}
      {exits.map(({ curve, name, spot }) => (
        <text
          key={curve.id}
          x={spot.x}
          y={spot.y}
          textAnchor={spot.anchor}
          className={`plot-halo ${TONE[curve.id].text} font-mono plot-text-xs`}
        >
          {name}
        </text>
      ))}
      <line
        x1={left}
        y1={top}
        x2={left}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <line
        x1={left}
        y1={bottom}
        x2={right}
        y2={bottom}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <AxisTicksY
        x={left}
        ticks={[-20, -10, 0, 10].map((db) => ({
          y: dbY(layout, db),
          label: minusSign(String(db)),
        }))}
      />
      <AxisTicks
        y={bottom}
        ticks={[0, 100, 200, 300, 400].map((n) => ({
          x: x(n),
          label: String(n),
          // The last number ends at the edge of the plot, not past it.
          ...(n === STEPS ? { anchor: 'end' as const } : {}),
        }))}
      />
      <text
        x={right}
        y={bottom + 16 + 12 * unit}
        textAnchor="end"
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        sample n
      </text>
    </Plot>
  )
}

type NlmsRlsFigureProps = {
  /** The module's prediction, staged in the step of the louder input. */
  readonly prediction: PredictionRecord
}

const inDb = (curve: RaceCurve) =>
  blockMeans(curve.errorPower, BLOCK).map(powerToDb)
const settle = (curve: RaceCurve, from: number) =>
  samplesToFloor(curve.errorPower, from, STEPS, BLOCK)
const before = (curve: ReadonlyArray<number>) => stretchMean(curve, 120, HALF)
const after = (curve: ReadonlyArray<number>) =>
  stretchMean(curve, STEPS - 80, STEPS)
const took = (samples: number | null) =>
  samples === null ? `more than ${String(STEPS)}` : String(samples)
const ranAway = (runs: number) =>
  runs === 0
    ? 'no LMS run runs away'
    : runs === 1
      ? `1 of the ${String(RUNS)} LMS runs runs away`
      : `${String(runs)} of the ${String(RUNS)} LMS runs run away`

/** Share of the weight RLS gives, at the last sample, to those before the change. */
function oldShare(lambda: number): number {
  let old = 0
  let all = 0
  for (let n = 0; n < STEPS; n += 1) {
    const weight = memoryWeight(lambda, STEPS - 1 - n)
    all += weight
    old += n < HALF ? weight : 0
  }
  return old / all
}

function NlmsRlsFigure({ prediction }: NlmsRlsFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('hop')
  const [held, setHeld] = useState<Pair>([0, 0])
  const [amplitude, setAmplitude] = useState(1)
  const [lmsStep, setLmsStep] = useState(ASKED_STEP)
  const [pole, setPole] = useState(0.9)
  const [lambda, setLambda] = useState(1)
  const comparing = stage === 'compare'
  const layout = compact ? RACE_NARROW : RACE_WIDE
  const filter = heldInPlane(layout, held)

  // The sample of the first step, taken from the first run of the next one.
  const first = useMemo(() => {
    const input =
      makeRaceData({
        pole: 0,
        powerJump: false,
        systemSwitch: false,
        steps: STEPS,
        runs: 1,
        seed: SEED,
      }).realizations[0]?.input ?? []
    const sample: Pair = [input[HOP_SAMPLE + 1] ?? 0, input[HOP_SAMPLE] ?? 1]
    return sample
  }, [])
  const hopOf = (h: Pair, gain: number) => {
    const sample: Pair = [gain * first[0], gain * first[1]]
    // The output of the system for this input, with no noise on it.
    const desired =
      RACE_SYSTEM.before[0] * sample[0] + RACE_SYSTEM.before[1] * sample[1]
    return {
      sample,
      hop: hopAt(h, sample, desired, ASKED_STEP, NLMS.mu, NLMS.epsilon),
    }
  }
  const now = hopOf(filter, amplitude)

  const walking = scene !== 'hop'
  const race = useMemo(() => {
    if (!walking) {
      return null
    }
    const data = makeRaceData({
      pole: scene === 'jump' ? 0 : pole,
      powerJump: scene === 'jump',
      systemSwitch: scene === 'forget',
      steps: STEPS,
      runs: RUNS,
      seed: SEED,
    })
    return { data, nlms: raceCurve(data, NLMS) }
  }, [walking, scene, pole])
  const lms = useMemo(
    () =>
      race === null
        ? null
        : raceCurve(race.data, {
            kind: 'lms',
            mu: scene === 'jump' ? lmsStep : SAFE_STEP,
          }),
    [race, scene, lmsStep],
  )
  const rls = useMemo(
    () =>
      race === null || scene === 'jump'
        ? null
        : raceCurve(race.data, {
            kind: 'rls',
            lambda: scene === 'forget' ? lambda : 1,
            delta: RLS_DELTA,
          }),
    [race, scene, lambda],
  )
  // What the prediction of a step asks about, at the setting it names.
  const asked = useMemo(() => {
    if (race === null || !comparing) {
      return null
    }
    if (scene === 'jump') {
      return raceCurve(race.data, { kind: 'lms', mu: ASKED_STEP })
    }
    if (scene === 'forget') {
      return raceCurve(race.data, { kind: 'rls', lambda: 1, delta: RLS_DELTA })
    }
    return null
  }, [race, scene, comparing])
  // The same three algorithms on the round bowl, for the stretched one.
  const round = useMemo(() => {
    if (scene !== 'stretch' || !comparing) {
      return null
    }
    const data = makeRaceData({
      pole: 0,
      powerJump: false,
      systemSwitch: false,
      steps: STEPS,
      runs: RUNS,
      seed: SEED,
    })
    return {
      lms: settle(raceCurve(data, { kind: 'lms', mu: SAFE_STEP }), 0),
      nlms: settle(raceCurve(data, NLMS), 0),
      rls: settle(
        raceCurve(data, { kind: 'rls', lambda: 1, delta: RLS_DELTA }),
        0,
      ),
    }
  }, [scene, comparing])

  const curves: ReadonlyArray<Curve> = [
    ...(lms === null
      ? []
      : [
          {
            id: 'lms' as const,
            name: 'LMS',
            db: inDb(lms),
            settled: settle(lms, 0),
            late: false,
          },
        ]),
    ...(race === null
      ? []
      : [
          {
            id: 'nlms' as const,
            name: 'NLMS',
            db: inDb(race.nlms),
            settled: settle(race.nlms, 0),
            late: false,
          },
        ]),
    ...(rls === null
      ? []
      : [
          {
            id: 'rls' as const,
            name: 'RLS',
            db: inDb(rls),
            settled: settle(rls, 0),
            late: scene === 'stretch',
          },
        ]),
  ]
  const old = oldShare(lambda)

  const gate =
    scene === 'hop'
      ? HOP_PREDICTION
      : scene === 'jump'
        ? prediction
        : scene === 'stretch'
          ? STRETCH_PREDICTION
          : FORGET_PREDICTION
  const options = gate.options ?? []
  const once = hopOf(filter, 1).hop
  const twice = hopOf(filter, 2).hop
  const measured = (() => {
    if (scene === 'hop') {
      const energy = now.sample[0] ** 2 + now.sample[1] ** 2
      return `At ${amplitude === 1 ? 'the first amplitude' : `${formatNumber(amplitude, 1)} times the first amplitude`} the energy of this sample is $\\|\\mathbf{x}(n)\\|^2 = ${formatNumber(energy, 2)}$. ${
        now.hop.distance < 1e-9
          ? 'Your filter already explains this sample, so neither algorithm moves it.'
          : `LMS covers $${formatNumber(now.hop.lmsShare, 2)}$ of the way to the line and ${landing(now.hop.lmsShare)}. NLMS covers $${formatNumber(now.hop.nlmsShare, 2)}$.`
      } At the first amplitude LMS covers $${formatNumber(once.lmsShare, 2)}$ and at twice that $${formatNumber(twice.lmsShare, 2)}$, four times as much, while NLMS covers $${formatNumber(once.nlmsShare, 2)}$ and $${formatNumber(twice.nlmsShare, 2)}$.`
    }
    if (race === null || lms === null) {
      return ''
    }
    if (scene === 'jump') {
      const named = asked ?? lms
      return `With $\\mu = ${String(ASKED_STEP)}$, ${ranAway(named.divergedRuns)} after the jump${named.divergedRuns > 0 ? ', and their average leaves the plot' : ''}. NLMS goes on: its error power moves from $${decibels(before(race.nlms.errorPower))}$ dB to $${decibels(after(race.nlms.errorPower))}$ dB, and the distance of its taps from the system falls by $${formatNumber(powerToDb(before(race.nlms.tapError)) - powerToDb(after(race.nlms.tapError)), 1)}$ dB.${
        lmsStep === ASKED_STEP
          ? ''
          : ` With the step on the slider, $\\mu = ${String(lmsStep)}$, ${ranAway(lms.divergedRuns)}, and the error power of LMS moves from $${decibels(before(lms.errorPower))}$ dB to $${decibels(after(lms.errorPower))}$ dB.`
      }`
    }
    if (rls === null) {
      return ''
    }
    if (scene === 'stretch') {
      return `With $a = ${String(pole)}$ the spread of the bowl, $\\lambda_{\\max}/\\lambda_{\\min}$, is $${formatNumber(ar1EigenvalueSpread(pole, 2), 1)}$. LMS first comes within 3 dB of the floor after ${took(settle(lms, 0))} samples, NLMS after ${took(settle(race.nlms, 0))} and RLS after ${took(settle(rls, 0))}.${
        pole === 0 || round === null
          ? ''
          : ` On the round bowl, $a = 0$, they take ${took(round.lms)}, ${took(round.nlms)} and ${took(round.rls)}.`
      } One sample costs them ${String(operationsPerSample('lms', 2))}, ${String(operationsPerSample('nlms', 2))} and ${String(operationsPerSample('rls', 2))} products.`
    }
    const back = settle(rls, HALF)
    const lmsBack = settle(lms, HALF)
    return `With $\\lambda = ${String(lambda)}$, RLS ${
      back === null
        ? `is not back within 3 dB of the floor by the last sample: over the last 50 its error power is $${decibels(stretchMean(rls.errorPower, STEPS - 50, STEPS))}$ dB`
        : `is back within 3 dB of the floor ${String(back)} samples after the change`
    }. Of all the weight it gives to the past at the last sample, ${formatPercentValue(old)} lies before the change. NLMS is back after ${took(settle(race.nlms, HALF))} samples${lmsBack === null ? ', and LMS is not back by the last one' : ` and LMS after ${String(lmsBack)}`}.${
      lambda === 1 || asked === null
        ? ''
        : ` With $\\lambda = 1$ the error power of RLS over the last 50 samples is $${decibels(stretchMean(asked.errorPower, STEPS - 50, STEPS))}$ dB, with ${formatPercentValue(oldShare(1))} of the weight before the change.`
    }`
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
          {scene === 'hop' ? (
            <SliderControl
              label="Input amplitude"
              variable="×"
              value={amplitude}
              min={AMPLITUDE.min}
              max={AMPLITUDE.max}
              step={AMPLITUDE.step}
              meaning="The same sample, louder or quieter. The line does not move."
              onValueChange={setAmplitude}
              format={(value) => `× ${value.toFixed(1)}`}
            />
          ) : scene === 'jump' ? (
            <SliderControl
              label="LMS step"
              variable="μ"
              value={lmsStep}
              min={LMS_STEP.min}
              max={LMS_STEP.max}
              step={LMS_STEP.step}
              meaning="The step of LMS, the same before and after the jump."
              onValueChange={setLmsStep}
              format={(value) => `μ = ${value.toFixed(2)}`}
            />
          ) : scene === 'stretch' ? (
            <SliderControl
              label="Input correlation"
              variable="a"
              value={pole}
              min={POLE.min}
              max={POLE.max}
              step={POLE.step}
              meaning="How much an input sample resembles the one before it. At 0 the bowl is round."
              onValueChange={setPole}
              format={(value) => `a = ${value.toFixed(2)}`}
            />
          ) : (
            <SliderControl
              label="RLS memory"
              variable="λ"
              value={lambda}
              min={LAMBDA.min}
              max={LAMBDA.max}
              step={LAMBDA.step}
              meaning="A sample $k$ steps back weighs $\lambda^k$. At 1 nothing is forgotten."
              onValueChange={setLambda}
              format={(value) => `λ = ${value.toFixed(2)}`}
            />
          )}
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
        scene === 'hop' ? (
          <>
            <ReadoutRow
              label="Energy of the sample, $\|\mathbf{x}(n)\|^2$"
              value={formatNumber(now.sample[0] ** 2 + now.sample[1] ** 2, 2)}
            />
            <ReadoutRow
              label="From your filter to the line"
              value={formatNumber(now.hop.distance, 2)}
              tone="cursor"
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="Share LMS covers, $\mu\|\mathbf{x}(n)\|^2$"
                  value={formatNumber(now.hop.lmsShare, 2)}
                  tone="h1"
                />
                <ReadoutRow
                  label="Share NLMS covers"
                  value={formatNumber(now.hop.nlmsShare, 2)}
                  tone="estimate"
                />
              </>
            ) : null}
          </>
        ) : scene === 'jump' ? (
          <>
            <ReadoutRow
              label="LMS before the jump"
              value={`${lms === null ? '—' : decibels(before(lms.errorPower))} dB`}
              tone="h1"
            />
            <ReadoutRow
              label="NLMS before the jump"
              value={`${race === null ? '—' : decibels(before(race.nlms.errorPower))} dB`}
              tone="estimate"
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="LMS runs that ran away"
                  value={`${String(lms?.divergedRuns ?? 0)} of ${String(RUNS)}`}
                  tone="h1"
                />
                <ReadoutRow
                  label="NLMS after the jump"
                  value={`${race === null ? '—' : decibels(after(race.nlms.errorPower))} dB`}
                  tone="estimate"
                />
              </>
            ) : null}
          </>
        ) : scene === 'stretch' ? (
          <>
            <ReadoutRow
              label="Spread of the bowl, $\lambda_{\max}/\lambda_{\min}$"
              value={formatNumber(ar1EigenvalueSpread(pole, 2), 1)}
            />
            <ReadoutRow
              label="LMS, samples to the floor"
              value={took(lms === null ? null : settle(lms, 0))}
              tone="h1"
            />
            <ReadoutRow
              label="NLMS, samples to the floor"
              value={took(race === null ? null : settle(race.nlms, 0))}
              tone="estimate"
            />
            {comparing ? (
              <ReadoutRow
                label="RLS, samples to the floor"
                value={took(rls === null ? null : settle(rls, 0))}
              />
            ) : null}
          </>
        ) : (
          <>
            <ReadoutRow
              label="Memory of RLS, about $1/(1-\lambda)$ samples"
              value={
                lambda === 1 ? 'all of them' : formatNumber(1 / (1 - lambda), 0)
              }
            />
            <ReadoutRow
              label="RLS before the change"
              value={`${rls === null ? '—' : decibels(before(rls.errorPower))} dB`}
            />
            {comparing ? (
              <>
                <ReadoutRow
                  label="RLS over the last 50 samples"
                  value={`${rls === null ? '—' : decibels(stretchMean(rls.errorPower, STEPS - 50, STEPS))} dB`}
                />
                <ReadoutRow
                  label="Weight left before the change"
                  value={formatPercentValue(old)}
                  tone="bad"
                />
              </>
            ) : null}
          </>
        )
      }
    >
      <PredictionQuestion
        question={gate.question}
        options={options}
        choice={choice}
        settled={comparing}
        onChoose={choose}
      />
      {/* In a short window the plot keeps the size its compact layout is drawn for. */}
      <div className="[--plot-max-h:max(55svh,17rem)]">
        {scene === 'hop' ? (
          <PlanePlot
            layout={layout}
            filter={filter}
            sample={now.sample}
            hop={now.hop}
            comparing={comparing}
            onFilter={setHeld}
          />
        ) : (
          <CurvesPlot
            layout={layout}
            scene={scene}
            curves={curves}
            memory={scene === 'forget' && comparing ? { lambda, old } : null}
            comparing={comparing}
          />
        )}
      </div>
    </FigureShell>
  )
}

export { NlmsRlsFigure }
