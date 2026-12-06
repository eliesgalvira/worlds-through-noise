import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { clamp, formatNumber } from '@/components/figures/figure-utils.ts'
import {
  flankingNames,
  widestLabelMetrics,
} from '@/components/figures/label-layout.ts'
import { PatientMark } from '@/components/figures/patient-marks.tsx'
import {
  STRIP_NARROW,
  STRIP_RANGE,
  STRIP_WIDE,
  bestStretches,
  gapOf,
  mistakeStairs,
  stripCutoff,
  stripX,
} from '@/components/figures/screen-strip-layout.ts'
import { Plot } from '@/components/figures/shared.tsx'
import { useCompactPlot } from '@/components/figures/use-scene.ts'
import { Button } from '@/components/ui/button.tsx'
import {
  countMistakes,
  cutoffStops,
  homeReadings,
} from '@/domain/math/screening.ts'

/** Twelve fixed patients drawn once from the model of the detection lesson. */
const READINGS = homeReadings()
const VALUES = READINGS.map((reading) => reading.value)
/** Where a cutoff can stand: one place per gap between two patients. */
const STOPS = cutoffStops(VALUES, 6)
const LOW = STOPS[0] ?? STRIP_RANGE.min
const HIGH = STOPS.at(-1) ?? STRIP_RANGE.max
const STAIRS = mistakeStairs(READINGS, STOPS)
const BEST = bestStretches(STAIRS)
/** Halfway between the two groups, where a first guess would put it. */
const OPENING = 49.5
const EACH = READINGS.filter((reading) => reading.anemic).length

/** The two sides of the cutoff, and a short form for a small plot. */
const SIDE_ANEMIC = ['← called anemic', '← anemic'] as const
const SIDE_HEALTHY = ['called healthy →', 'healthy →'] as const
const TICKS = [20, 30, 40, 50, 60, 70, 80]

const plural = (count: number, one: string, many: string) =>
  count === 1 ? one : many

/**
 * The scene of the home page: twelve patients whose diagnosis is known, a
 * cutoff on their ferritin level, and the two counts of what it gets wrong.
 */
function HomeScreenFigure() {
  const compact = useCompactPlot()
  const layout = compact ? STRIP_NARROW : STRIP_WIDE
  const [cutoff, setCutoff] = useState(OPENING)
  const [checked, setChecked] = useState(false)
  const [unit, setUnit] = useState(1)
  const text = widestLabelMetrics(11, unit)

  const counts = countMistakes(READINGS, cutoff)
  const x = stripX(layout, cutoff)
  const gap = gapOf(VALUES, cutoff)
  const here = STAIRS[gap]?.mistakes ?? counts.alarms + counts.misses

  // The names of the two sides flank the cutoff. Near an end of the axis the
  // one without room drops to a second row on the other side.
  const sideGap = 8 * unit
  const secondRow = layout.sides + 1.15 * text.height
  const sides = flankingNames(
    x,
    [layout.sides, secondRow],
    sideGap,
    { left: 2, right: layout.width - 2 },
    text,
    SIDE_ANEMIC,
    SIDE_HEALTHY,
  )

  // On a phone each count sits over its row, on the side the cutoff leaves
  // free.
  const countsLeft = x > (layout.left + layout.right) / 2
  const countX = countsLeft ? layout.left : layout.right
  const countAnchor = countsLeft ? 'start' : 'end'
  const missed = `${String(counts.misses)} missed`
  const alarmed = `${String(counts.alarms)} alarmed`

  const stairY = (mistakes: number) =>
    layout.stairBase - mistakes * layout.stairStep
  const stairPath = STAIRS.map((stair, index) => {
    const from = stripX(layout, stair.from).toFixed(1)
    const to = stripX(layout, stair.to).toFixed(1)
    const y = stairY(stair.mistakes).toFixed(1)
    return `${index === 0 ? `M ${from} ${y}` : `L ${from} ${y}`} L ${to} ${y}`
  }).join(' ')
  const firstBest = BEST.stretches[0]
  const bestLabelX =
    firstBest === undefined
      ? layout.left
      : (stripX(layout, firstBest.from) + stripX(layout, firstBest.to)) / 2

  const sentence = `Cutoff at ${formatNumber(cutoff, 1)}. It misses ${String(counts.misses)} of the ${String(EACH)} anemic ${plural(counts.misses, 'patient', 'patients')} and alarms ${String(counts.alarms)} of the ${String(EACH)} healthy ones.`
  const stretches = BEST.stretches
    .map(
      (stretch) => `between ${String(stretch.from)} and ${String(stretch.to)}`,
    )
    .join(' or ')
  const verdict = `No cutoff sorts these twelve patients. The fewest mistakes is ${String(BEST.fewest)}, with the cutoff ${stretches}. The two groups overlap, so moving the cutoff only trades one mistake for the other.`

  const moveTo = (value: number) => {
    setCutoff(clamp(value, LOW, HIGH))
  }

  return (
    <div>
      <Plot
        viewW={layout.width}
        viewH={checked ? layout.heightCompared : layout.height}
        ariaLabel={`Twelve patients on a ferritin scale, six anemic and six healthy, with a cutoff at ${formatNumber(cutoff, 1)}. Patients below the cutoff are called anemic.`}
        dragArea={{
          x: 0,
          y: 0,
          width: layout.width,
          height: layout.axis + 26,
        }}
        onDragPoint={(px) => {
          moveTo(stripCutoff(layout, px, LOW, HIGH))
        }}
        handle={{
          x,
          y: layout.axis,
          label:
            'Cutoff on the ferritin level. Each arrow key press moves it past one patient.',
          valueText: `cutoff ${formatNumber(cutoff, 1)}, ${String(counts.misses)} of ${String(EACH)} anemic patients missed, ${String(counts.alarms)} of ${String(EACH)} healthy patients alarmed`,
          value: cutoff,
          min: LOW,
          max: HIGH,
          onNudge: (dx, dy) => {
            const next = clamp(gap + dx + dy, 0, STOPS.length - 1)
            moveTo(STOPS[next] ?? cutoff)
          },
        }}
        onUnit={setUnit}
      >
        <rect
          x={layout.left}
          y={layout.top}
          width={Math.max(x - layout.left, 0)}
          height={layout.axis - layout.top}
          className="fill-foreground"
          opacity={0.045}
        />
        <line
          x1={layout.left}
          y1={layout.axis}
          x2={layout.right}
          y2={layout.axis}
          className="stroke-muted-foreground"
          strokeWidth={1}
        />
        {/* The numbers sit a little lower than usual: the knob rests on the axis. */}
        <g className="fill-muted-foreground stroke-muted-foreground">
          {TICKS.map((tick) => (
            <g key={tick}>
              <line
                x1={stripX(layout, tick)}
                y1={layout.axis}
                x2={stripX(layout, tick)}
                y2={layout.axis + 4}
                strokeWidth={1}
              />
              <text
                x={stripX(layout, tick)}
                y={layout.axis + 12 + 9 * unit}
                textAnchor="middle"
                stroke="none"
                className="font-mono plot-text-xs"
              >
                {String(tick)}
              </text>
            </g>
          ))}
        </g>
        <text
          x={layout.right}
          y={layout.axis + 14 + 22 * unit}
          textAnchor="end"
          className="fill-muted-foreground font-mono plot-text-xs"
        >
          ferritin level
        </text>

        {READINGS.map((reading) => (
          <PatientMark
            key={`${reading.anemic ? 'a' : 'h'}${String(reading.value)}`}
            x={stripX(layout, reading.value)}
            y={reading.anemic ? layout.rowAnemic : layout.rowHealthy}
            size={layout.mark}
            anemic={reading.anemic}
            mistaken={
              reading.anemic ? reading.value > cutoff : reading.value < cutoff
            }
          />
        ))}

        {layout.beside ? (
          <>
            <text
              x={layout.left - 14}
              y={layout.countAnemic}
              textAnchor="end"
              className="fill-h1-ink font-mono plot-text-sm"
            >
              anemic
            </text>
            <text
              x={layout.left - 14}
              y={layout.countHealthy}
              textAnchor="end"
              className="fill-h0 font-mono plot-text-sm"
            >
              healthy
            </text>
            <text
              data-count="misses"
              x={layout.right + 14}
              y={layout.countAnemic}
              className="fill-h1-ink font-mono plot-text-sm"
            >
              {String(counts.misses)} of {String(EACH)} missed
            </text>
            <text
              data-count="alarms"
              x={layout.right + 14}
              y={layout.countHealthy}
              className="fill-false-alarm font-mono plot-text-sm"
            >
              {String(counts.alarms)} of {String(EACH)} alarmed
            </text>
          </>
        ) : (
          <>
            <text
              data-count="misses"
              x={countX}
              y={layout.countAnemic}
              textAnchor={countAnchor}
              className="plot-halo fill-h1-ink font-mono plot-text-sm"
            >
              anemic, {missed}
            </text>
            <text
              data-count="alarms"
              x={countX}
              y={layout.countHealthy}
              textAnchor={countAnchor}
              className="plot-halo fill-false-alarm font-mono plot-text-sm"
            >
              healthy, {alarmed}
            </text>
          </>
        )}

        <line
          x1={x}
          y1={layout.top}
          x2={x}
          y2={layout.axis}
          className="stroke-threshold"
          strokeWidth={2}
          strokeDasharray="5 3"
        />
        {[sides.before, sides.after].map((side) => (
          <text
            key={side.text}
            x={side.spot.x}
            y={side.spot.y}
            textAnchor={side.spot.anchor}
            className="fill-foreground font-mono plot-text-sm"
          >
            {side.text}
          </text>
        ))}

        {checked ? (
          <g data-layer="comparison">
            <line
              x1={layout.left}
              y1={layout.stairBase}
              x2={layout.right}
              y2={layout.stairBase}
              className="stroke-border"
              strokeWidth={1}
            />
            {/* Behind the title, which keeps its letters whole. */}
            <line
              x1={x}
              y1={layout.axis}
              x2={x}
              y2={stairY(here)}
              className="stroke-cursor"
              strokeWidth={1}
              opacity={0.5}
            />
            <text
              x={layout.left}
              y={stairY(6) - 5 * unit}
              className="plot-halo fill-muted-foreground font-mono plot-text-xs"
            >
              mistakes of every cutoff, never 0
            </text>
            <path
              d={stairPath}
              fill="none"
              className="stroke-foreground"
              strokeWidth={1.6}
            />
            {BEST.stretches.map((stretch) => (
              <line
                key={stretch.from}
                x1={stripX(layout, stretch.from)}
                y1={stairY(BEST.fewest)}
                x2={stripX(layout, stretch.to)}
                y2={stairY(BEST.fewest)}
                className="stroke-detection"
                strokeWidth={4}
              />
            ))}
            <text
              x={bestLabelX}
              y={layout.stairBase + 4 + 9 * unit}
              textAnchor="middle"
              className="fill-detection font-mono plot-text-sm"
            >
              fewest: {String(BEST.fewest)}
            </text>
            <circle
              cx={x}
              cy={stairY(here)}
              r={4}
              className="fill-cursor stroke-card [r:calc(4px*var(--plot-px,1))]"
              strokeWidth={1.2}
            />
          </g>
        ) : null}

        <circle
          data-mark="cutoff"
          cx={x}
          cy={layout.axis}
          r={7}
          className="fill-cursor stroke-card [r:calc(7px*var(--plot-px,1))]"
          strokeWidth={1.5}
        />
      </Plot>
      <div className="mt-3 flex flex-wrap items-start gap-x-4 gap-y-3">
        <div
          aria-live="polite"
          className="min-w-0 flex-1 basis-72 border-l-2 border-accent pl-4"
        >
          <p className="text-base leading-7 text-foreground">{sentence}</p>
          {checked ? (
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {verdict}
            </p>
          ) : null}
        </div>
        {checked ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setChecked(false)
            }}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Try again
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setChecked(true)
            }}
          >
            Check every cutoff
          </Button>
        )}
      </div>
    </div>
  )
}

export { HomeScreenFigure }
