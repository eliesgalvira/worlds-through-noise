import { useId, useState } from 'react'
import { SliderControl } from '@/components/SliderControl.tsx'
import {
  COPIES,
  VOTE_NARROW,
  VOTE_WIDE,
  countX,
  cutAt,
  cutX,
  riskRise,
  weightRise,
} from '@/components/figures/bit-vote-layout.ts'
import type { VoteLayout } from '@/components/figures/bit-vote-layout.ts'
import {
  clamp,
  formatNumber,
  percentInMath,
} from '@/components/figures/figure-utils.ts'
import {
  around,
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
  CompareButton,
  NextStepButton,
  PredictionQuestion,
  PredictionResult,
} from '@/components/figures/scene.tsx'
import { FigureShell, Plot, ReadoutRow } from '@/components/figures/shared.tsx'
import {
  useCompactPlot,
  useSceneProgress,
} from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import {
  cheapestCut,
  voteLikelihoodRatio,
  voteRisks,
  voteThreshold,
  voteWeights,
} from '@/domain/math/vote.ts'
import type { VoteModel, VoteWeights } from '@/domain/math/vote.ts'
import type { PredictionRecord } from '@/domain/types.ts'

type Scene = 'majority' | 'rare' | 'costly'

const SCENES: ReadonlyArray<{ readonly id: Scene; readonly label: string }> = [
  { id: 'majority', label: 'Majority' },
  { id: 'rare', label: 'Rare ones' },
  { id: 'costly', label: 'Costly misses' },
]

/** The cut each step opens with: off the mark, then the rule under test. */
const OPENING_CUT: Readonly<Record<Scene, number>> = {
  majority: 1,
  rare: 3,
  costly: 4,
}

const TITLE = 'Where do you cut the count?'

const PROMPTS: Readonly<Record<Scene, Readonly<Record<Stage, string>>>> = {
  majority: {
    predict:
      'One bit is stored in five copies and each copy may flip. You read the five and count the ones. Over every count stand two bars: how often that count comes from a stored 0, in blue, and from a stored 1, in amber. Your rule reads a 1 from the cut on, so at each count it is wrong for one of the two bars, the solid one. Drag the cut and see what it pays.',
    compare:
      'The strip under the bars shows what every cut pays. The cheapest pays the shorter of the two bars at each count, the ones marked in green. With zeros and ones stored equally often the two sets of bars mirror each other, so the shorter bar changes colour in the middle, whatever the flip probability: the majority vote.',
  },
  rare: {
    predict:
      'Now zeros and ones are not stored equally often. Each bar is weighed by how often its bit is stored, so with rare ones the blue bars grew and the amber ones shrank. The cut opens at the majority. Check what it pays at each count, and move it if another cut pays less.',
    compare:
      'The cheapest cut still pays the shorter bar at every count, but the bars changed with the share of ones. A count that a frequent bit with more flips explains more often than a rare bit with fewer is read as the frequent bit. The rarer a bit, the louder the evidence it needs.',
  },
  costly: {
    predict:
      'The share of ones stays where you left it, but now the two mistakes have different prices. Reading a stored 1 as 0 costs more than the opposite mistake, so every amber bar is that many times taller. Check what your cut pays now.',
    compare:
      'A price acts like a prior: it multiplies one set of bars. The rule did not change, and at every count the cheapest cut still pays the shorter bar. Only the weights of the two sides changed, and with them the count where the shorter bar changes colour.',
  },
}

const MAJORITY_PREDICTION: PredictionRecord = {
  question:
    'Zeros and ones are stored equally often, and each copy flips 1 time in 5. From how many ones is it cheapest to read a 1?',
  options: [
    { label: 'From 2 ones', correct: false },
    { label: 'From 3 ones, the majority', correct: true },
    { label: 'From 4 ones, to be safe', correct: false },
  ],
  answer:
    'With equal shares the two sets of bars are mirror images, so the shorter bar changes colour in the middle, between two and three ones. Reading a 1 from three ones on is the majority vote. With copies that flip 1 time in 5 it is wrong 5.8% of the time, against 20% for a single copy.',
}

const COSTLY_PREDICTION: PredictionRecord = {
  question:
    'Ones are still stored 1 time in 10, but reading a stored 1 as 0 now costs ten times the opposite mistake. Where does the cheapest cut go?',
  options: [
    { label: 'It stays at four ones', correct: false },
    { label: 'Back to three ones', correct: true },
    { label: 'Down to one, never miss a one', correct: false },
  ],
  answer:
    'The cost multiplies the weight of a stored 1 by 10, and 10 times 1 in 10 is about as heavy as the 9 in 10 of the zeros. The evidence needed drops from 9 to 1 down to $0.9$ to 1, and with copies that flip 1 time in 5 three ones, at 4 to 1, are enough again. A price moves the threshold exactly as a prior does.',
}

/**
 * The settings each question is put with. Its reason quotes their numbers,
 * so once a slider has left them the reason says which settings it is about.
 */
const ASKED: Readonly<
  Record<Scene, { readonly model: VoteModel; readonly scope: string }>
> = {
  majority: {
    model: { copies: COPIES, flip: 0.2, priorOne: 0.5, costRatio: 1 },
    scope:
      'For the question as it was put, with equal shares and copies that flip 1 time in 5:',
  },
  rare: {
    model: { copies: COPIES, flip: 0.2, priorOne: 0.1, costRatio: 1 },
    scope:
      'For the question as it was put, with ones stored 1 time in 10 and copies that flip 1 time in 5:',
  },
  costly: {
    model: { copies: COPIES, flip: 0.2, priorOne: 0.1, costRatio: 10 },
    scope:
      'For the question as it was put, with ones stored 1 time in 10, copies that flip 1 time in 5 and a miss ten times as costly:',
  },
}

/** Two settings on the same notch of their slider. */
const sameNotch = (a: number, b: number) => Math.abs(a - b) < 1e-9

/** Two risks no arithmetic can tell apart: the two cuts pay the same. */
const samePay = (a: number, b: number) => Math.abs(a - b) < 1e-12

const NEXT: Readonly<Record<Scene, { scene: Scene; label: string } | null>> = {
  majority: { scene: 'rare', label: 'Next: make ones rare' },
  rare: { scene: 'costly', label: 'Next: put a price on a miss' },
  costly: null,
}

const three = (value: number) => formatNumber(value, 3)
/** A ratio of evidence, to three figures and without idle zeros. */
const ratioName = (value: number) =>
  value >= 100
    ? String(Math.round(value))
    : String(Number(value.toPrecision(3)))

/** A count of ones inside a sentence: 0 ones, 1 one, 2 ones. */
const onesWords = (count: number) =>
  `$${String(count)}$ ${count === 1 ? 'one' : 'ones'}`

const ruleWords = (cut: number) =>
  cut <= 0
    ? 'always reads a 1'
    : cut > COPIES
      ? 'never reads a 1'
      : cut === 1
        ? 'reads a 1 from $1$ one on'
        : `reads a 1 from ${onesWords(cut)} on`
const ruleName = (cut: number) =>
  cut <= 0
    ? 'always 1'
    : cut > COPIES
      ? 'never 1'
      : cut === 1
        ? 'from 1 one'
        : `from ${String(cut)} ones`

type VotePlotProps = {
  readonly layout: VoteLayout
  readonly weights: VoteWeights
  readonly risks: ReadonlyArray<number>
  readonly cut: number
  readonly best: number
  /** Cuts already tried with these settings. */
  readonly tried: ReadonlyArray<number>
  readonly comparing: boolean
  readonly onCut: (cut: number) => void
}

/** The two bars of every count, the cut, and what each cut pays. */
function VotePlot({
  layout,
  weights,
  risks,
  cut,
  best,
  tried,
  comparing,
  onCut,
}: VotePlotProps) {
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)
  const { left, right, top, base, bar, riskBase } = layout
  const cx = cutX(layout, cut)
  const counts = Array.from({ length: COPIES + 1 }, (_, k) => k)
  const cuts = Array.from({ length: COPIES + 2 }, (_, c) => c)

  const bars = counts.flatMap((k) => {
    const zero = weights.zero[k] ?? 0
    const one = weights.one[k] ?? 0
    const readsOne = k >= cut
    const centre = countX(layout, k)
    return [
      {
        key: `zero-${String(k)}`,
        x: centre - bar - 1.5,
        weight: zero,
        rise: weightRise(layout, zero),
        ink: 'fill-h0',
        paid: readsOne,
        shorter: zero < one,
      },
      {
        key: `one-${String(k)}`,
        x: centre + 1.5,
        weight: one,
        rise: weightRise(layout, one),
        ink: 'fill-h1',
        paid: !readsOne,
        shorter: one < zero,
      },
    ]
  })

  // The two sides of the cut are named over the region each one covers.
  const sides = [
    { name: 'read 0', from: left, to: cx },
    { name: 'read 1', from: cx, to: right },
  ].filter(
    (side) => side.to - side.from >= (side.name.length + 1) * text.charWidth,
  )

  // The two sets of bars are named over their tallest bar.
  const frame: Box = {
    left: 2,
    top: layout.sides + 6 * unit,
    right: layout.width - 2,
    bottom: base - 2,
  }
  const marks: ReadonlyArray<Box> = [
    ...segmentBoxes(cx, top - 10, cx, base, 4 * unit).map(firm),
    // The line of the cheapest cut is crossed only when no place is free.
    ...(comparing
      ? segmentBoxes(
          cutX(layout, best),
          top - 10,
          cutX(layout, best),
          base,
          4 * unit,
        )
      : []),
    ...bars.map((entry) =>
      firm({
        left: entry.x - 2 * unit,
        top: base - entry.rise.height - (comparing ? 12 : 4) * unit,
        right: entry.x + bar + 2 * unit,
        bottom: base,
      }),
    ),
    ...bars
      .filter((entry) => entry.rise.cutOff)
      .map((entry) =>
        firm(
          padded(
            textBox(
              { x: entry.x + bar / 2, y: top - 5 * unit, anchor: 'middle' },
              4,
              text,
            ),
            2 * unit,
          ),
        ),
      ),
  ]
  const tallest = (values: ReadonlyArray<number>) =>
    values.reduce((at, value, k) => (value > (values[at] ?? 0) ? k : at), 0)
  // Beside the top of the tallest bar first, then anywhere free, nearest first.
  const over = (k: number, side: -1 | 1, weight: number) => {
    const x = countX(layout, k) + side * (bar / 2 + 1.5)
    const y = base - weightRise(layout, weight).height
    const rows = Math.floor((base - top - 10) / (14 * unit))
    const anywhere = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: 2 * (COPIES + 1) + 1 }, (_, column): Spot => {
        const at = left + (column * (right - left)) / (2 * (COPIES + 1))
        return {
          x: at,
          y: top + (8 + 14 * row) * unit,
          anchor: at < layout.width / 2 ? 'start' : 'end',
        }
      }),
    )
      .flat()
      .sort(
        (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
      )
    return [
      ...[1, 2, 3.2, 4.6].flatMap((r) => around(x, y, r * 11 * unit, text)),
      ...anywhere,
    ]
  }
  const zeroAt = tallest(weights.zero)
  const oneAt = tallest(weights.one)
  // Each set of bars is named beside its tallest bar. Where a name has no
  // clear place, as on a small plot with tall bars, shorter ones take the
  // place of both.
  const nameBars = (zeroName: string, oneName: string) => {
    const taken = [...marks]
    let crowded = false
    const place = (candidates: ReadonlyArray<Spot>, name: string): Spot => {
      const spot = pickSpot(candidates, name.length, taken, frame, text, {
        x: frame.left + 2 * unit,
        y: frame.top + 12 * unit,
        anchor: 'start',
      })
      crowded ||= spotCost(spot, name.length, taken, frame, text) > 0
      taken.push(firm(padded(textBox(spot, name.length, text), 3 * unit)))
      return spot
    }
    const zeroSpot = place(
      over(zeroAt, -1, weights.zero[zeroAt] ?? 0),
      zeroName,
    )
    const oneSpot = place(over(oneAt, 1, weights.one[oneAt] ?? 0), oneName)
    return { zeroName, oneName, zeroSpot, oneSpot, crowded }
  }
  const long = nameBars('a 0 was stored', 'a 1 was stored')
  const { zeroName, oneName, zeroSpot, oneSpot } = long.crowded
    ? nameBars('stored 0', 'stored 1')
    : long

  // The strip: what a cut pays, drawn under the place where the cut stands.
  const shown = cuts.filter((c) => comparing || c === cut || tried.includes(c))
  const stripTitle = 'what each cut pays'
  const yoursCheapest = comparing && samePay(risks[cut] ?? 0, risks[best] ?? 0)

  return (
    <Plot
      viewW={layout.width}
      viewH={layout.height}
      ariaLabel={`Five copies of one bit. Your rule ${ruleName(cut)} pays ${three(risks[cut] ?? 0)}.`}
      dragArea={{
        x: 0,
        y: top - 20,
        width: layout.width,
        height: base + 26 - (top - 20),
      }}
      onDragPoint={(px) => {
        onCut(cutAt(layout, px))
      }}
      handle={{
        x: cx,
        y: base,
        label: 'The cut. Arrow keys move it by one count.',
        valueText: `${ruleName(cut)}, paying ${three(risks[cut] ?? 0)}`,
        value: cut,
        min: 0,
        max: COPIES + 1,
        onNudge: (dx, dy) => {
          onCut(clamp(cut + dx + dy, 0, COPIES + 1))
        },
      }}
      onUnit={setUnit}
    >
      {/* The counts read as 1 stand on a tinted ground. */}
      <rect
        x={cx}
        y={top - 10}
        width={Math.max(right - cx, 0)}
        height={base - top + 10}
        className="fill-foreground"
        opacity={0.045}
      />
      {sides.map((side) => (
        <text
          key={side.name}
          x={(side.from + side.to) / 2}
          y={layout.sides}
          textAnchor="middle"
          className="fill-foreground font-mono plot-text-sm"
        >
          {side.name}
        </text>
      ))}
      {bars.map((entry) => (
        <g key={entry.key}>
          <rect
            x={entry.x}
            y={base - entry.rise.height}
            width={bar}
            height={entry.rise.height}
            className={
              entry.paid ? `${entry.ink} stroke-foreground` : entry.ink
            }
            strokeWidth={entry.paid ? 1.4 : 0}
            opacity={entry.paid ? 1 : 0.24}
          />
          {entry.rise.cutOff ? (
            <>
              <path
                d={`M ${(entry.x - 3).toFixed(1)} ${String(top + 9)} l ${String(bar + 6)} -6 M ${(entry.x - 3).toFixed(1)} ${String(top + 15)} l ${String(bar + 6)} -6`}
                fill="none"
                className="stroke-card"
                strokeWidth={2.4}
              />
              <text
                x={entry.x + bar / 2}
                y={top - 5 * unit}
                textAnchor="middle"
                className="fill-foreground font-mono plot-text-xs"
              >
                {formatNumber(entry.weight, 2)}
              </text>
            </>
          ) : null}
          {comparing && entry.shorter ? (
            <path
              data-layer="comparison"
              d={`M ${(entry.x + bar / 2 - 4.5).toFixed(1)} ${(base - entry.rise.height - 9).toFixed(1)} h 9 l -4.5 6 Z`}
              className="fill-detection"
            />
          ) : null}
        </g>
      ))}
      <line
        x1={left - 10}
        y1={base}
        x2={right + 10}
        y2={base}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      <g className="fill-muted-foreground font-mono plot-text-xs">
        {counts.map((k) => (
          <text
            key={k}
            x={countX(layout, k)}
            y={layout.counts}
            textAnchor="middle"
          >
            {k}
          </text>
        ))}
        <text
          x={(left + right) / 2}
          y={layout.counts + 15 * unit}
          textAnchor="middle"
        >
          copies that read 1, out of 5
        </text>
      </g>
      <text
        x={zeroSpot.x}
        y={zeroSpot.y}
        textAnchor={zeroSpot.anchor}
        className="plot-halo fill-h0 font-mono plot-text-sm"
      >
        {zeroName}
      </text>
      <text
        x={oneSpot.x}
        y={oneSpot.y}
        textAnchor={oneSpot.anchor}
        className="plot-halo fill-h1-ink font-mono plot-text-sm"
      >
        {oneName}
      </text>
      {/* The cheapest cut, in the bars and again over its place in the strip. */}
      {comparing ? (
        <g
          data-layer="comparison"
          className="stroke-detection"
          strokeWidth={1.6}
          strokeDasharray="2 4"
        >
          <line
            x1={cutX(layout, best)}
            y1={top - 10}
            x2={cutX(layout, best)}
            y2={base}
          />
          <line
            x1={cutX(layout, best)}
            y1={layout.riskTop - 4}
            x2={cutX(layout, best)}
            y2={riskBase}
          />
        </g>
      ) : null}
      <line
        x1={cx}
        y1={top - 10}
        x2={cx}
        y2={base}
        className="stroke-threshold"
        strokeWidth={2}
        strokeDasharray="5 3"
      />

      <text
        x={left - 10}
        y={layout.riskTop - 12 * unit}
        className="fill-muted-foreground font-mono plot-text-xs"
      >
        {comparing
          ? yoursCheapest
            ? `${stripTitle}, yours the cheapest`
            : stripTitle
          : 'what the cuts you tried pay'}
      </text>
      <line
        x1={left - 10}
        y1={riskBase}
        x2={right + 10}
        y2={riskBase}
        className="stroke-muted-foreground"
        strokeWidth={1}
      />
      {shown.map((c) => {
        const risk = risks[c] ?? 0
        const rise = riskRise(layout, risk)
        const x = cutX(layout, c)
        const mine = c === cut
        const least = comparing && c === best
        const ink = least
          ? 'fill-detection'
          : mine
            ? 'fill-cursor'
            : 'fill-muted-foreground'
        return (
          <g
            key={c}
            {...(mine || tried.includes(c)
              ? {}
              : { 'data-layer': 'comparison' })}
          >
            <rect
              x={x - 6}
              y={riskBase - rise.height}
              width={12}
              height={rise.height}
              className={least && mine ? 'fill-detection stroke-cursor' : ink}
              strokeWidth={least && mine ? 2 : 0}
              opacity={mine || least ? 1 : 0.5}
            />
            {rise.cutOff ? (
              <path
                d={`M ${(x - 9).toFixed(1)} ${String(layout.riskTop + 9)} l 18 -6 M ${(x - 9).toFixed(1)} ${String(layout.riskTop + 15)} l 18 -6`}
                fill="none"
                className="stroke-card"
                strokeWidth={2.2}
              />
            ) : null}
            <text
              x={x}
              y={layout.riskNumbers}
              textAnchor="middle"
              className={`${ink} font-mono plot-text-xs`}
            >
              {three(risk)}
            </text>
          </g>
        )
      })}
      <circle
        data-mark="cut"
        cx={cx}
        cy={base}
        r={7}
        className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
        strokeWidth={1.5}
      />
    </Plot>
  )
}

type BitVoteFigureProps = {
  /** The module's prediction, staged in the step of the rare ones. */
  readonly prediction: PredictionRecord
}

function BitVoteFigure({ prediction }: BitVoteFigureProps) {
  const figureId = useId()
  const compact = useCompactPlot()
  const { scene, setScene, stage, choice, choose, compare, retry } =
    useSceneProgress<Scene>('majority')
  const [cutsSet, setCutsSet] =
    useState<Readonly<Record<Scene, number>>>(OPENING_CUT)
  // Every step opens on the settings its question is put with.
  const [flip, setFlip] = useState(ASKED.majority.model.flip)
  const [priorSet, setPriorSet] = useState(ASKED.rare.model.priorOne)
  const [costSet, setCostSet] = useState(ASKED.costly.model.costRatio)
  const [trails, setTrails] = useState<
    Readonly<Record<string, ReadonlyArray<number>>>
  >({})
  const comparing = stage === 'compare'

  // Each step changes one weight: the share of ones, then the price of a miss.
  const model: VoteModel = {
    copies: COPIES,
    flip,
    priorOne: scene === 'majority' ? ASKED.majority.model.priorOne : priorSet,
    costRatio: scene === 'costly' ? costSet : 1,
  }
  const weights = voteWeights(model)
  const risks = voteRisks(weights)
  const best = cheapestCut(weights)
  const cut = cutsSet[scene]
  const paid = risks[cut] ?? 0
  const least = risks[best] ?? 0
  const falseOnes = weights.zero.reduce(
    (total, weight, k) => total + (k >= cut ? weight : 0),
    0,
  )
  const missedOnes = weights.one.reduce(
    (total, weight, k) => total + (k < cut ? weight : 0),
    0,
  )

  const trailKey = `${scene} ${String(flip)} ${String(model.priorOne)} ${String(model.costRatio)}`
  const moveCut = (next: number) => {
    setTrails((current) => {
      const list = current[trailKey] ?? []
      return list.includes(cut)
        ? current
        : { ...current, [trailKey]: [...list, cut] }
    })
    setCutsSet((current) => ({ ...current, [scene]: next }))
  }
  const pct = percentInMath

  const gate =
    scene === 'majority'
      ? MAJORITY_PREDICTION
      : scene === 'rare'
        ? prediction
        : COSTLY_PREDICTION
  const options = gate.options ?? []
  const needed = voteThreshold(model)
  const evidence = (k: number) => ratioName(voteLikelihoodRatio(model, k))
  // Evidence that only just reaches what the weights ask for is a tie.
  const reaches = (k: number) =>
    Math.abs(voteLikelihoodRatio(model, k) - needed) < 1e-9 * needed
      ? 'exactly'
      : 'above'
  // The lowest count where the two rules read differently.
  const apart = Math.min(cut, best)
  const zeroThere = three(weights.zero[apart] ?? 0)
  const oneThere = three(weights.one[apart] ?? 0)
  const verdict =
    cut === best
      ? 'No cut pays less: at every count it pays the shorter bar.'
      : samePay(paid, least)
        ? `No cut pays less. The rule that ${ruleWords(best)} pays the same, because at ${onesWords(apart)} the two bars are equally tall.`
        : `The cheapest rule ${ruleWords(best)} and pays $${three(least)}$. ${
            cut < best
              ? `At ${onesWords(apart)} your rule pays the blue bar, $${zeroThere}$, where the amber one is only $${oneThere}$.`
              : `At ${onesWords(apart)} your rule pays the amber bar, $${oneThere}$, where the blue one is only $${zeroThere}$.`
          }`
  const why =
    best <= 0
      ? `Even with no ones at all the evidence, $${evidence(0)}$ to 1, is ${reaches(0)} the $${ratioName(needed)}$ to 1 that the weights ask for.`
      : best > COPIES
        ? `Even five ones, at $${evidence(COPIES)}$ to 1 for a stored 1, stay below the $${ratioName(needed)}$ to 1 that the weights ask for.`
        : `With ${onesWords(best)} the evidence is $${evidence(best)}$ to 1 for a stored 1, ${reaches(best)} the $${ratioName(needed)}$ to 1 that the weights ask for. With ${onesWords(best - 1)} it is $${evidence(best - 1)}$ to 1.`
  const measured = `Your rule ${ruleWords(cut)} and pays $${three(paid)}$. ${verdict} ${why}${
    scene === 'majority'
      ? ` One copy alone is wrong $${pct(flip)}$ of the time.`
      : ''
  }`
  // The reason quotes the numbers of the question: say so once a slider
  // has left them.
  const put = ASKED[scene]
  const asPut =
    sameNotch(model.flip, put.model.flip) &&
    sameNotch(model.priorOne, put.model.priorOne) &&
    sameNotch(model.costRatio, put.model.costRatio)
  const reason = asPut ? gate.answer : `${put.scope} ${gate.answer}`
  const next = NEXT[scene]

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
            label="Cut"
            variable="k"
            value={cut}
            min={0}
            max={COPIES + 1}
            step={1}
            meaning="Read a 1 from this many ones on. Or drag the cut."
            onValueChange={moveCut}
            format={(value) => ruleName(value)}
          />
          <SliderControl
            label="Flip probability"
            variable="ε"
            value={flip}
            min={0.05}
            max={0.45}
            step={0.05}
            meaning="How often one copy reads the wrong bit."
            onValueChange={setFlip}
            format={(value) => `${(value * 100).toFixed(0)}%`}
          />
          {scene === 'majority' ? null : (
            <SliderControl
              label="Share of ones stored"
              variable="P₁"
              value={priorSet}
              min={0.05}
              max={0.95}
              step={0.05}
              meaning="How often the stored bit is a 1."
              onValueChange={setPriorSet}
              format={(value) => `${(value * 100).toFixed(0)}%`}
            />
          )}
          {scene === 'costly' ? (
            <SliderControl
              label="Price of a missed one"
              variable="C"
              value={costSet}
              min={1}
              max={10}
              step={1}
              meaning="Cost of reading a stored 1 as 0, in units of the opposite mistake."
              onValueChange={setCostSet}
              format={(value) => `${value.toFixed(0)} to 1`}
            />
          ) : null}
          <div className="flex w-full flex-wrap items-center gap-2 lg:justify-end">
            <CompareButton stage={stage} onCompare={compare} onRetry={retry} />
          </div>
          <PredictionResult
            stage={stage}
            options={options}
            choice={choice}
            measured={measured}
            answer={reason}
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
            label={
              model.costRatio === 1
                ? 'What your rule pays, here its error probability'
                : 'What your rule pays, its risk'
            }
            value={three(paid)}
            tone="cursor"
          />
          <ReadoutRow
            label="Stored 0 read as 1, the solid blue bars"
            value={three(falseOnes)}
            tone="h0"
          />
          <ReadoutRow
            label="Stored 1 read as 0, the solid amber bars"
            value={three(missedOnes)}
            tone="h1"
          />
          {comparing ? (
            <ReadoutRow
              label="The cheapest cut, and what it pays"
              value={`${ruleName(best)}, ${three(least)}`}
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
      {/* One drawing: the strip stands under the cuts it prices. */}
      <div className="[--plot-max-h:max(60svh,25rem)]">
        <VotePlot
          layout={compact ? VOTE_NARROW : VOTE_WIDE}
          weights={weights}
          risks={risks}
          cut={cut}
          best={best}
          tried={trails[trailKey] ?? []}
          comparing={comparing}
          onCut={moveCut}
        />
      </div>
    </FigureShell>
  )
}

export { BitVoteFigure }
