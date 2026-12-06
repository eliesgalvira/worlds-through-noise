import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

/**
 * Where a learner stands in one step of a figure: still predicting, with
 * the answer layer absent from the drawing, or comparing against it.
 */
export type Stage = 'predict' | 'compare'

type Progress = {
  readonly stage: Stage
  /** Index of the option the learner committed to, if any. */
  readonly choice: number | null
}

const UNTOUCHED: Progress = { stage: 'predict', choice: null }

export type SceneProgress<Id extends string> = {
  readonly scene: Id
  readonly setScene: (scene: Id) => void
  readonly stage: Stage
  readonly choice: number | null
  readonly choose: (index: number) => void
  /** Reveals the comparison. It needs no prediction, so review is one step away. */
  readonly compare: () => void
  /** Hides the comparison again. Everything the learner set stays as it is. */
  readonly retry: () => void
}

/**
 * The steps of a figure and, for each, its predict or compare stage. Each
 * step remembers its own stage and choice, so going back to a step finds
 * it as it was left.
 */
export function useSceneProgress<Id extends string>(
  first: Id,
): SceneProgress<Id> {
  const [scene, setScene] = useState<Id>(first)
  const [progress, setProgress] = useState<Readonly<Record<string, Progress>>>(
    {},
  )
  const now = progress[scene] ?? UNTOUCHED
  const update = (next: Progress) => {
    setProgress((current) => ({ ...current, [scene]: next }))
  }
  return {
    scene,
    setScene,
    stage: now.stage,
    choice: now.choice,
    choose: (index) => {
      update({ ...now, choice: index })
    },
    compare: () => {
      update({ ...now, stage: 'compare' })
    },
    retry: () => {
      update({ ...now, stage: 'predict' })
    },
  }
}

/** DOM id of the tab of one step, for a figure that moves focus to it. */
export function sceneTabId(figureId: string, scene: string): string {
  return `${figureId}-step-${scene}`
}

/** DOM id of the panel the step tabs control. */
export function scenePanelId(figureId: string): string {
  return `${figureId}-panel`
}

const GLIDE_MS = 320

/**
 * Glides a point to a target over a few frames, so a step is seen as a
 * movement, not a jump. With reduced motion it lands at once, and no timer
 * ever advances by itself.
 */
export function useGlide(): {
  readonly glide: (
    from: ReadonlyArray<number>,
    to: ReadonlyArray<number>,
    apply: (point: ReadonlyArray<number>) => void,
  ) => void
  readonly stop: () => void
} {
  const frame = useRef(0)
  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current)
    frame.current = 0
  }, [])
  useEffect(() => stop, [stop])
  const glide = useCallback(
    (
      from: ReadonlyArray<number>,
      to: ReadonlyArray<number>,
      apply: (point: ReadonlyArray<number>) => void,
    ) => {
      stop()
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        apply(to)
        return
      }
      const started = performance.now()
      const tick = (time: number) => {
        const t = Math.min(1, Math.max(0, (time - started) / GLIDE_MS))
        const eased = 1 - (1 - t) ** 3
        apply(
          t >= 1
            ? to
            : from.map(
                (value, i) => value + ((to[i] ?? value) - value) * eased,
              ),
        )
        frame.current = t >= 1 ? 0 : requestAnimationFrame(tick)
      }
      frame.current = requestAnimationFrame(tick)
    },
    [stop],
  )
  return { glide, stop }
}

/**
 * A window this narrow or this short leaves a panel of a two-panel figure
 * too small for its wide drawing, whether the figure stacks its panels or
 * pairs them. Short counts because a plot is never taller than about half
 * the window.
 */
const COMPACT_PLOT = '(max-width: 767px), (max-height: 619px)'

function subscribeCompact(onChange: () => void): () => void {
  const query = window.matchMedia(COMPACT_PLOT)
  query.addEventListener('change', onChange)
  return () => {
    query.removeEventListener('change', onChange)
  }
}

/**
 * Whether the window leaves each panel of a two-panel figure little room: a
 * phone, where the panels stack, or a narrow or short window, where they
 * pair at phone size. The figure then draws its compact layouts, made for
 * that size, and keeps its plots from shrinking under it with
 * `[--plot-max-h:max(55svh,16rem)]` on their grid.
 */
export function useCompactPlot(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia(COMPACT_PLOT).matches,
    () => false,
  )
}
