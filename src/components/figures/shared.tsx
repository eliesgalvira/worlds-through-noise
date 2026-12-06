import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { MathText } from '@/components/MathText.tsx'
import { SceneSteps } from '@/components/figures/scene.tsx'
import { scenePanelId, sceneTabId } from '@/components/figures/use-scene.ts'
import { cn } from '@/lib/utils.ts'

type FigureShellProps<Scene extends string> = {
  readonly title: string
  readonly instruction: string
  readonly children: ReactNode
  readonly controls: ReactNode
  readonly readout?: ReactNode
  /**
   * The steps of a figure that is walked one idea at a time. The tabs sit
   * under the title, and everything below them is the panel of the step.
   */
  readonly scenes?: {
    /** Base id of the figure, from `useId`. */
    readonly id: string
    readonly steps: ReadonlyArray<{
      readonly id: Scene
      readonly label: string
    }>
    readonly current: Scene
    readonly onChange: (scene: Scene) => void
  }
}

/** Controls follow the plot so adjustments stay close to the data. */
function FigureShell<Scene extends string = string>({
  title,
  instruction,
  children,
  controls,
  readout,
  scenes,
}: FigureShellProps<Scene>) {
  const body = (
    <>
      <p className="mt-1.5 max-w-3xl text-sm leading-6 text-muted-foreground">
        <MathText text={instruction} />
      </p>
      <div className="mt-4 min-w-0">{children}</div>
      <div className="mt-4 grid items-start justify-items-start gap-x-8 gap-y-5 border-t border-border pt-5 sm:grid-cols-2 lg:grid-cols-3">
        {controls}
      </div>
      {readout !== undefined ? (
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border pt-4 sm:grid-cols-3 lg:grid-cols-4">
          {readout}
        </div>
      ) : null}
    </>
  )
  return (
    <section
      className="rounded-lg border bg-card/80 p-4 sm:p-6"
      aria-label={title}
    >
      <h4 className="max-w-3xl font-serif text-xl font-semibold leading-snug text-foreground">
        <MathText text={title} />
      </h4>
      {scenes !== undefined ? (
        <>
          <SceneSteps {...scenes} />
          <div
            role="tabpanel"
            id={scenePanelId(scenes.id)}
            aria-labelledby={sceneTabId(scenes.id, scenes.current)}
            className="mt-2.5"
          >
            {body}
          </div>
        </>
      ) : (
        body
      )}
    </section>
  )
}

type PlotHandle = {
  /** Where the handle sits, in viewBox units. */
  readonly x: number
  readonly y: number
  /** What the student is moving, for assistive technology. */
  readonly label: string
  /** Its setting in words: both coordinates when it moves in the plane. */
  readonly valueText: string
  /** One number for the slider role, with its range. */
  readonly value: number
  readonly min: number
  readonly max: number
  /**
   * Arrow keys, in presses: right and up are +1 along x and y, and Shift or
   * the Page keys make it 10.
   */
  readonly onNudge: (dx: number, dy: number) => void
}

type PlotProps = {
  readonly viewW: number
  readonly viewH: number
  readonly ariaLabel: string
  readonly children: ReactNode
  readonly className?: string
  readonly dragArea?: { x: number; y: number; width: number; height: number }
  readonly onDragPoint?: (x: number, y: number) => void
  /**
   * The mark the student moves, as a handle of its own: a touch target of
   * 44 px that drags freely, and a keyboard stop that arrow keys nudge. With
   * a handle, a finger on the rest of the drag area scrolls the page and a
   * tap places the mark. A mouse still drags from anywhere in the area.
   */
  readonly handle?: PlotHandle
  /**
   * Told the viewBox units one CSS pixel spans, the `--plot-px` the plot
   * publishes, whenever it changes: for a figure that places its own labels
   * and must know how much room their text takes. Pass a stable function.
   */
  readonly onUnit?: (unit: number) => void
}

const NO_GRAB = { dx: 0, dy: 0 }

/** A plot fills its column until it is as tall as about half the window. */
const PLOT_SIZE =
  'mx-auto w-full max-w-[calc(var(--plot-max-h,55svh)*var(--plot-aspect))]'

/**
 * SVG plot surface with optional pointer dragging in viewBox coordinates. It
 * never grows taller than `--plot-max-h` (about half the window), and it publishes
 * `--plot-px` (viewBox units per CSS pixel) so the `plot-text-*` utilities
 * render at the same apparent size in every figure and at every width.
 */
function Plot({
  viewW,
  viewH,
  ariaLabel,
  children,
  className,
  dragArea,
  onDragPoint,
  handle,
  onUnit,
}: PlotProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  // Offset between the pointer and the handle it grabbed, so the mark does
  // not jump under the finger.
  const grab = useRef(NO_GRAB)
  // A finger went down on the drag area: if it ends as a tap, place the mark.
  const tapPending = useRef(false)
  // The pointer that is dragging over the plot. A finger is captured by
  // whatever it touches first, the bare plot included, so the capture alone
  // would take a scroll that starts outside the drag area for a drag.
  const dragging = useRef<number | null>(null)

  // With a handle the plot stands inside a frame, without one it stands
  // alone: the browser draws another element when a step gives or takes the
  // handle, and that one has to be measured and watched in its turn.
  const framed = handle !== undefined
  // Before paint, so the first frame already has the right text size.
  useLayoutEffect(() => {
    const svg = svgRef.current
    if (svg === null) {
      return
    }
    const aspect = String(viewW / viewH)
    svg.style.setProperty('--plot-aspect', aspect)
    // With a handle the frame around the plot carries the size cap.
    if (framed) {
      frameRef.current?.style.setProperty('--plot-aspect', aspect)
    }
    const publish = () => {
      const width = svg.getBoundingClientRect().width
      if (width > 0) {
        svg.style.setProperty('--plot-px', String(viewW / width))
        // Two decimals: a sub-pixel resize must not redraw the figure.
        onUnit?.(Math.round((viewW / width) * 100) / 100)
      }
    }
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(svg)
    return () => {
      observer.disconnect()
    }
  }, [viewW, viewH, onUnit, framed])

  const pointAt = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (rect === undefined || rect.width === 0 || rect.height === 0) {
      return null
    }
    return {
      x: ((clientX - rect.left) / rect.width) * viewW,
      y: ((clientY - rect.top) / rect.height) * viewH,
    }
  }
  const emit = (clientX: number, clientY: number) => {
    const point = pointAt(clientX, clientY)
    if (onDragPoint !== undefined && point !== null) {
      onDragPoint(point.x - grab.current.dx, point.y - grab.current.dy)
    }
  }

  const svg = (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label={ariaLabel}
      className={cn(
        'block select-none rounded-md border border-border bg-card',
        handle === undefined ? PLOT_SIZE : 'w-full',
        onDragPoint !== undefined &&
          dragArea === undefined &&
          'cursor-crosshair touch-none',
        className,
      )}
      onPointerDown={(event) => {
        if (onDragPoint === undefined) {
          return
        }
        tapPending.current = false
        dragging.current = null
        if (
          dragArea !== undefined &&
          !(
            event.target instanceof SVGRectElement &&
            event.target.hasAttribute('data-drag-area')
          )
        ) {
          return
        }
        if (handle !== undefined && event.pointerType === 'touch') {
          // The finger may be starting a scroll: wait for the tap.
          tapPending.current = true
          return
        }
        grab.current = NO_GRAB
        dragging.current = event.pointerId
        event.currentTarget.setPointerCapture(event.pointerId)
        emit(event.clientX, event.clientY)
      }}
      onPointerMove={(event) => {
        if (
          dragging.current === event.pointerId &&
          event.currentTarget.hasPointerCapture(event.pointerId)
        ) {
          emit(event.clientX, event.clientY)
        }
      }}
      onPointerUp={(event) => {
        if (dragging.current === event.pointerId) {
          dragging.current = null
        }
      }}
      onPointerCancel={(event) => {
        if (dragging.current === event.pointerId) {
          dragging.current = null
        }
      }}
      onClick={(event) => {
        if (tapPending.current) {
          tapPending.current = false
          grab.current = NO_GRAB
          emit(event.clientX, event.clientY)
        }
      }}
    >
      {children}
      {dragArea && (
        <rect
          {...dragArea}
          data-drag-area=""
          fill="transparent"
          className={cn(
            'cursor-crosshair',
            handle === undefined && 'touch-none',
          )}
        />
      )}
    </svg>
  )
  if (handle === undefined) {
    return svg
  }
  return (
    <div ref={frameRef} className={cn('relative', PLOT_SIZE)}>
      {svg}
      {/* An HTML control over the mark: browsers honour touch-action on a
          box, not on a shape inside an SVG. */}
      <div
        role="slider"
        tabIndex={0}
        aria-label={handle.label}
        aria-valuenow={handle.value}
        aria-valuemin={handle.min}
        aria-valuemax={handle.max}
        aria-valuetext={handle.valueText}
        data-drag-handle=""
        className="group absolute size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full outline-none active:cursor-grabbing"
        style={{
          left: `${String((handle.x / viewW) * 100)}%`,
          top: `${String((handle.y / viewH) * 100)}%`,
        }}
        onPointerDown={(event) => {
          const point = pointAt(event.clientX, event.clientY)
          if (point === null) {
            return
          }
          grab.current = { dx: point.x - handle.x, dy: point.y - handle.y }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            emit(event.clientX, event.clientY)
          }
        }}
        onKeyDown={(event) => {
          const big = event.shiftKey ? 10 : 1
          const move: readonly [number, number] | null =
            event.key === 'ArrowRight'
              ? [big, 0]
              : event.key === 'ArrowLeft'
                ? [-big, 0]
                : event.key === 'ArrowUp'
                  ? [0, big]
                  : event.key === 'ArrowDown'
                    ? [0, -big]
                    : event.key === 'PageUp'
                      ? [0, 10]
                      : event.key === 'PageDown'
                        ? [0, -10]
                        : null
          if (move !== null) {
            event.preventDefault()
            handle.onNudge(move[0], move[1])
          }
        }}
      >
        <span
          aria-hidden="true"
          className="absolute inset-2.5 rounded-full opacity-0 ring-2 ring-ring group-focus-visible:opacity-100"
        />
      </div>
    </div>
  )
}

type Tone = 'default' | 'h0' | 'h1' | 'good' | 'bad' | 'estimate' | 'cursor'

const TONE_CLASS: Readonly<Record<Tone, string>> = {
  default: 'text-foreground',
  h0: 'text-h0',
  h1: 'text-h1-ink',
  good: 'text-detection',
  bad: 'text-false-alarm',
  estimate: 'text-estimate',
  cursor: 'text-cursor',
}

type ReadoutRowProps = {
  readonly label: string
  readonly value: string
  readonly tone?: Tone
}

/** One computed number with what it measures: the value leads. */
function ReadoutRow({ label, value, tone = 'default' }: ReadoutRowProps) {
  return (
    <div className="min-w-0">
      <p className="text-xs leading-5 text-muted-foreground">
        <MathText text={label} />
      </p>
      <p
        className={cn(
          'font-mono text-base tabular-nums leading-6',
          TONE_CLASS[tone],
        )}
      >
        {value}
      </p>
    </div>
  )
}

/** A group of controls that keeps a whole row of the control grid to itself. */
function ControlRow({ children }: { readonly children: ReactNode }) {
  return (
    <div className="col-span-full flex w-full flex-wrap items-start gap-x-8 gap-y-4">
      {children}
    </div>
  )
}

/** A sentence about the readouts, spanning the whole readout row. */
function ReadoutNote({ children }: { readonly children: ReactNode }) {
  return (
    <p className="col-span-full max-w-3xl text-xs leading-5 text-muted-foreground">
      {children}
    </p>
  )
}

type LegendItem = {
  readonly label: string
  readonly swatchClass: string
  readonly dash?: boolean
  /** The swatch takes the shape of its mark: bars, points or a pointer. Default: a line. */
  readonly mark?: 'square' | 'dot' | 'triangle'
}

type LegendProps = {
  readonly items: ReadonlyArray<LegendItem>
}

function Legend({ items }: LegendProps) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          {item.mark === undefined ? (
            <svg viewBox="0 0 20 6" className="h-1.5 w-5" aria-hidden="true">
              <line
                x1="1"
                y1="3"
                x2="19"
                y2="3"
                strokeWidth="2.5"
                strokeDasharray={item.dash === true ? '5 3' : undefined}
                className={item.swatchClass}
              />
            </svg>
          ) : (
            <svg viewBox="0 0 10 10" className="size-2.5" aria-hidden="true">
              {item.mark === 'square' ? (
                <rect width="10" height="10" className={item.swatchClass} />
              ) : item.mark === 'dot' ? (
                <circle cx="5" cy="5" r="4.5" className={item.swatchClass} />
              ) : (
                <path d="M 0 1 H 10 L 5 9 Z" className={item.swatchClass} />
              )}
            </svg>
          )}
          <MathText text={item.label} />
        </span>
      ))}
    </div>
  )
}

type AxisTicksProps = {
  /** Baseline y of the axis, in viewBox units. */
  readonly y: number
  /**
   * How far under the axis the numbers are written. A plot whose handle
   * rests on the axis writes them a little lower, clear of the handle.
   */
  readonly labelY?: number
  readonly ticks: ReadonlyArray<{
    readonly x: number
    readonly label: string
    /**
     * Where the number sits on its mark: centred, or ending on it when the
     * mark stands at the right edge of the plot and the number would leave.
     */
    readonly anchor?: 'middle' | 'end'
  }>
}

/** Small tick marks with their numbers under a horizontal plot axis. */
function AxisTicks({ y, labelY = 14, ticks }: AxisTicksProps) {
  return (
    <g className="fill-muted-foreground stroke-muted-foreground">
      {ticks.map((tick) => (
        <g key={tick.label}>
          <line x1={tick.x} y1={y} x2={tick.x} y2={y + 4} strokeWidth={1} />
          <text
            x={tick.anchor === 'end' ? tick.x + 2 : tick.x}
            y={y + labelY}
            textAnchor={tick.anchor ?? 'middle'}
            stroke="none"
            className="font-mono plot-text-xs"
          >
            {tick.label}
          </text>
        </g>
      ))}
    </g>
  )
}

type AxisTicksYProps = {
  /** x of the vertical axis, in viewBox units. */
  readonly x: number
  /**
   * How far left of the axis the numbers end. A plot whose handle can rest
   * in the corner of its two axes writes them a little further, clear of it.
   */
  readonly gap?: number
  readonly ticks: ReadonlyArray<{ readonly y: number; readonly label: string }>
}

/** Small tick marks with their numbers left of a vertical plot axis. */
function AxisTicksY({ x, gap = 6, ticks }: AxisTicksYProps) {
  return (
    <g className="fill-muted-foreground stroke-muted-foreground">
      {ticks.map((tick) => (
        <g key={tick.label}>
          <line x1={x - 4} y1={tick.y} x2={x} y2={tick.y} strokeWidth={1} />
          <text
            x={x - gap}
            y={tick.y + 3}
            textAnchor="end"
            stroke="none"
            className="font-mono plot-text-xs"
          >
            {tick.label}
          </text>
        </g>
      ))}
    </g>
  )
}

/** A symbol with a subscript inside SVG text, e.g. P with FA. */
function Sym({ base, sub }: { readonly base: string; readonly sub: string }) {
  return (
    <>
      {base}
      <tspan baselineShift="sub" fontSize="0.75em">
        {sub}
      </tspan>
    </>
  )
}

/**
 * Diagonal hatching for an area drawn over another one (α over P_D): the
 * lower fill stays visible between the lines instead of mixing into brown.
 */
function Hatch({
  id,
  className,
}: {
  readonly id: string
  readonly className: string
}) {
  return (
    <defs>
      <pattern
        id={id}
        width="5"
        height="5"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <line
          x1="2.5"
          y1="0"
          x2="2.5"
          y2="5"
          strokeWidth="2.2"
          className={className}
        />
      </pattern>
    </defs>
  )
}

type PlotArrowProps = {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
  /** Stroke class of the shaft and fill class of the head: one color. */
  readonly stroke: string
  readonly fill: string
  readonly width?: number
  /** Length of the head, in viewBox units. */
  readonly head: number
}

/**
 * An arrow from one point of a plot to another, its tip exactly on the
 * second. Nothing is drawn for an arrow too short to have a direction.
 */
function PlotArrow({
  x1,
  y1,
  x2,
  y2,
  stroke,
  fill,
  width = 2,
  head,
}: PlotArrowProps) {
  const length = Math.hypot(x2 - x1, y2 - y1)
  if (length < 0.5) {
    return null
  }
  const ux = (x2 - x1) / length
  const uy = (y2 - y1) / length
  const tip = Math.min(head, length)
  const half = tip * 0.5
  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2 - ux * tip * 0.7}
        y2={y2 - uy * tip * 0.7}
        className={stroke}
        strokeWidth={width}
      />
      <path
        d={`M ${x2.toFixed(1)} ${y2.toFixed(1)} L ${(x2 - ux * tip - uy * half).toFixed(1)} ${(y2 - uy * tip + ux * half).toFixed(1)} L ${(x2 - ux * tip + uy * half).toFixed(1)} ${(y2 - uy * tip - ux * half).toFixed(1)} Z`}
        className={fill}
      />
    </g>
  )
}

type SpreadBracketProps = {
  /** The two ends and, when it has one, the centre, in viewBox units. */
  readonly from: number
  readonly to: number
  readonly centre?: number
  readonly y: number
  /** Stroke class of the bracket. */
  readonly className: string
  /** Half height of the end ticks, in viewBox units. */
  readonly tick?: number
}

/** A spread drawn to scale: a bar between two end ticks, its centre marked. */
function SpreadBracket({
  from,
  to,
  centre,
  y,
  className,
  tick = 4,
}: SpreadBracketProps) {
  const mark = (x: number, half: number) =>
    `M ${x.toFixed(1)} ${(y - half).toFixed(1)} V ${(y + half).toFixed(1)}`
  return (
    <path
      d={`${mark(from, tick)} M ${from.toFixed(1)} ${y.toFixed(1)} H ${to.toFixed(1)} ${mark(to, tick)}${centre === undefined ? '' : ` ${mark(centre, tick * 1.5)}`}`}
      fill="none"
      className={className}
      strokeWidth={1.6}
    />
  )
}

export type { LegendItem }

export {
  AxisTicks,
  AxisTicksY,
  ControlRow,
  FigureShell,
  Hatch,
  Legend,
  Plot,
  PlotArrow,
  ReadoutNote,
  ReadoutRow,
  SpreadBracket,
  Sym,
}
