import type { PointerEvent as ReactPointerEvent } from 'react'

/** Convert a pointer event into viewBox coordinates of the target SVG. */
export function svgPoint(
  event: ReactPointerEvent<SVGSVGElement>,
  viewW: number,
  viewH: number,
): { readonly x: number; readonly y: number } {
  const rect = event.currentTarget.getBoundingClientRect()
  const x = ((event.clientX - rect.left) / rect.width) * viewW
  const y = ((event.clientY - rect.top) / rect.height) * viewH
  return { x, y }
}

/**
 * Opacity of context a figure keeps in view without asking it to be read:
 * the full-size source behind what survives of it, the step just left. Dim
 * it, never delete it.
 */
export const CONTEXT_OPACITY = 0.18

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** The SVG path that joins the points in order. */
export function linePath(
  points: ReadonlyArray<readonly [number, number]>,
): string {
  return points
    .map(
      ([x, y], index) =>
        `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`,
    )
    .join(' ')
}

/** A number as it is printed in a figure: with a true minus sign. */
export function minusSign(text: string): string {
  return text.replace('-', '−')
}

/** A number with its sign always written: a plus, or a true minus. */
export function signedNumber(value: number, digits: number): string {
  if (!Number.isFinite(value)) {
    return '—'
  }
  const text = Math.abs(value).toFixed(digits)
  // A value that rounds to zero carries no sign.
  if (Number(text) === 0) {
    return text
  }
  return `${value < 0 ? '−' : '+'}${text}`
}

export function formatNumber(value: number, digits: number): string {
  if (!Number.isFinite(value)) {
    return '—'
  }
  return value.toFixed(digits)
}

export function formatPercentValue(value: number): string {
  if (!Number.isFinite(value)) {
    return '—'
  }
  if (value > 0 && value < 0.001) {
    return '<0.1%'
  }
  // The mirror of that bound: nearly all of it is not all of it.
  if (value < 1 && value > 0.999) {
    return '>99.9%'
  }
  return `${(value * 100).toFixed(1)}%`
}

/**
 * The percentage of a value that is itself an approximation: marked with ≈,
 * unless it prints as a bound, which claims no digit.
 */
export function approximatePercent(value: number): string {
  const text = formatPercentValue(value)
  return text.startsWith('<') || text.startsWith('>') ? text : `≈${text}`
}

/**
 * A percentage for use inside a formula: KaTeX reads a bare % as the start
 * of a comment, so the sign is escaped.
 */
export function percentInMath(value: number): string {
  return formatPercentValue(value).replace('%', '\\%')
}

/** Round tick values from 0 up to max, with a 1, 2 or 5 step and about `count` ticks. */
export function niceTicks(max: number, count: number): Array<number> {
  if (!(max > 0)) {
    return [0]
  }
  const raw = max / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step =
    [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power
  const ticks: Array<number> = []
  for (let k = 0; k * step <= max * (1 + 1e-9); k += 1) {
    ticks.push(k * step)
  }
  return ticks
}
