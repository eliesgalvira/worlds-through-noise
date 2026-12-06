import { useId } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { ArrowRight, Check, RotateCcw, X } from 'lucide-react'
import { MathText } from '@/components/MathText.tsx'
import { Button } from '@/components/ui/button.tsx'
import { scenePanelId, sceneTabId } from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import type { PredictionOption } from '@/domain/types.ts'
import { cn } from '@/lib/utils.ts'

type SceneStepsProps<Id extends string> = {
  /** Base id of the figure. Tabs and panel derive their own from it. */
  readonly id: string
  readonly steps: ReadonlyArray<{ readonly id: Id; readonly label: string }>
  readonly current: Id
  readonly onChange: (scene: Id) => void
}

/**
 * The steps of a figure, as tabs: one idea each, every one reachable at any
 * time. Arrow keys move between them and the focus stays on the tabs.
 */
function SceneSteps<Id extends string>({
  id,
  steps,
  current,
  onChange,
}: SceneStepsProps<Id>) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = steps.findIndex((step) => step.id === current)
    const last = steps.length - 1
    const next =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null
    const target = next === null ? undefined : steps[next]
    if (target === undefined) {
      return
    }
    event.preventDefault()
    onChange(target.id)
    document.getElementById(sceneTabId(id, target.id))?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label="Steps of this figure"
      // The size is set here: buttons inherit their font from their parent.
      className="mt-3 flex flex-wrap gap-1.5 text-[0.8125rem] sm:gap-2 sm:text-sm"
      onKeyDown={onKeyDown}
    >
      {steps.map((step, index) => {
        const selected = step.id === current
        return (
          <button
            key={step.id}
            type="button"
            role="tab"
            id={sceneTabId(id, step.id)}
            aria-selected={selected}
            aria-controls={scenePanelId(id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => {
              onChange(step.id)
            }}
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full border bg-card py-1 pl-1 pr-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:gap-2 sm:pl-1.5 sm:pr-3',
              selected
                ? 'border-foreground text-foreground'
                : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid size-5 place-items-center rounded-full font-mono text-xs sm:size-6',
                selected
                  ? 'bg-foreground text-background'
                  : 'bg-muted text-foreground',
              )}
            >
              {index + 1}
            </span>
            {step.label}
          </button>
        )
      })}
    </div>
  )
}

type PredictionQuestionProps = {
  readonly question: string
  readonly options: ReadonlyArray<PredictionOption>
  readonly choice: number | null
  /** Comparing: the choice is settled until the learner tries again. */
  readonly settled: boolean
  readonly onChoose: (index: number) => void
}

/**
 * The prediction a step asks for, placed over the drawing it is about. The
 * learner commits to one option before acting on the figure.
 */
function PredictionQuestion({
  question,
  options,
  choice,
  settled,
  onChoose,
}: PredictionQuestionProps) {
  const id = useId()
  return (
    <div className="mb-4 border-y border-accent/40 bg-accent/5 px-3 py-3 sm:px-4">
      <p className="text-xs font-medium uppercase tracking-wide text-accent-ink">
        Predict first
      </p>
      <p id={id} className="mt-0.5 text-base leading-7 text-foreground">
        <MathText text={question} />
      </p>
      {options.length > 0 ? (
        <div
          role="radiogroup"
          aria-labelledby={id}
          className="mt-2.5 flex flex-wrap gap-2"
        >
          {options.map((option, index) => (
            <label
              key={option.label}
              className={cn(
                'inline-flex min-h-9 items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm leading-5 text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2',
                choice === index ? 'border-foreground' : 'border-border',
                settled ? 'cursor-default' : 'cursor-pointer',
              )}
            >
              <input
                type="radio"
                name={id}
                checked={choice === index}
                disabled={settled}
                onChange={() => {
                  onChoose(index)
                }}
                className="size-3.5 shrink-0 accent-foreground focus-visible:outline-none"
              />
              <MathText text={option.label} />
            </label>
          ))}
        </div>
      ) : null}
    </div>
  )
}

type CompareButtonProps = {
  readonly stage: Stage
  readonly onCompare: () => void
  readonly onRetry: () => void
}

/**
 * One button for both directions, so the focus never moves: it reveals the
 * comparison, then takes it away again. Comparing needs no prediction,
 * which makes it the shortcut for a learner who is reviewing.
 */
function CompareButton({ stage, onCompare, onRetry }: CompareButtonProps) {
  if (stage === 'compare') {
    return (
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>
        <RotateCcw className="size-3.5" aria-hidden="true" />
        Try again
      </Button>
    )
  }
  return (
    <Button type="button" size="sm" data-sonda="revelar" onClick={onCompare}>
      Compare
    </Button>
  )
}

type PredictionResultProps = {
  readonly stage: Stage
  readonly options: ReadonlyArray<PredictionOption>
  readonly choice: number | null
  /** What the figure measured, in sentences built from its own numbers. */
  readonly measured: string
  /** Why the measurement comes out that way. */
  readonly answer: string
}

/**
 * The outcome of a comparison, announced to assistive technology when it
 * appears: whether the prediction held, what was measured, and why.
 */
function PredictionResult({
  stage,
  options,
  choice,
  measured,
  answer,
}: PredictionResultProps) {
  const picked = choice === null ? undefined : options[choice]
  return (
    <div aria-live="polite" className="col-span-full w-full">
      {stage === 'compare' ? (
        <div className="max-w-3xl border-l-2 border-accent pl-4">
          {picked !== undefined ? (
            <p className="flex items-center gap-1.5 text-sm font-medium leading-6 text-foreground">
              {picked.correct ? (
                <Check className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <X className="size-4 shrink-0" aria-hidden="true" />
              )}
              {picked.correct
                ? 'Your prediction holds.'
                : 'Your prediction does not hold.'}
            </p>
          ) : null}
          <p className="text-sm leading-6 text-foreground">
            <MathText text={measured} />
          </p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            <MathText text={answer} />
          </p>
        </div>
      ) : null}
    </div>
  )
}

type NextStepButtonProps<Id extends string> = {
  /** Base id of the figure, the one its step tabs derive theirs from. */
  readonly figureId: string
  readonly scene: Id
  readonly label: string
  readonly onGo: (scene: Id) => void
}

/**
 * Moves on to another step of the figure and hands the focus to its tab,
 * so a keyboard keeps its place in the steps.
 */
function NextStepButton<Id extends string>({
  figureId,
  scene,
  label,
  onGo,
}: NextStepButtonProps<Id>) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="col-span-full"
      onClick={() => {
        onGo(scene)
        document.getElementById(sceneTabId(figureId, scene))?.focus()
      }}
    >
      {label}
      <ArrowRight className="size-4" aria-hidden="true" />
    </Button>
  )
}

type ChoiceButtonsProps<Id extends string> = {
  /** What is being chosen, for assistive technology. */
  readonly label: string
  readonly options: ReadonlyArray<{ readonly id: Id; readonly label: string }>
  readonly current: Id
  readonly onChange: (id: Id) => void
}

/**
 * A choice among a few settings, as buttons that stay where they are: the
 * one pressed keeps the focus, so a keyboard can try each in turn.
 */
function ChoiceButtons<Id extends string>({
  label,
  options,
  current,
  onChange,
}: ChoiceButtonsProps<Id>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Button
          key={option.id}
          type="button"
          size="sm"
          variant={option.id === current ? 'secondary' : 'outline'}
          aria-pressed={option.id === current}
          onClick={() => {
            onChange(option.id)
          }}
        >
          <MathText text={option.label} />
        </Button>
      ))}
    </div>
  )
}

type SceneOutcomeProps<Id extends string> = PredictionResultProps &
  CompareButtonProps & {
    /** Base id of the figure, the one its step tabs derive theirs from. */
    readonly figureId: string
    /** The step to offer once this one has been compared, if any. */
    readonly next: { readonly scene: Id; readonly label: string } | null
    readonly onGo: (scene: Id) => void
    /** Buttons that belong beside Compare, such as a jump to a marked value. */
    readonly children?: ReactNode
  }

/**
 * What closes the controls of a step: the Compare button with anything that
 * goes beside it, the outcome once compared, and the way on to the next
 * step.
 */
function SceneOutcome<Id extends string>({
  stage,
  options,
  choice,
  measured,
  answer,
  onCompare,
  onRetry,
  figureId,
  next,
  onGo,
  children,
}: SceneOutcomeProps<Id>) {
  return (
    <>
      <div className="flex w-full flex-wrap items-center gap-2 lg:justify-end">
        {children}
        <CompareButton stage={stage} onCompare={onCompare} onRetry={onRetry} />
      </div>
      <PredictionResult
        stage={stage}
        options={options}
        choice={choice}
        measured={measured}
        answer={answer}
      />
      {stage === 'compare' && next !== null ? (
        <NextStepButton
          figureId={figureId}
          scene={next.scene}
          label={next.label}
          onGo={onGo}
        />
      ) : null}
    </>
  )
}

export {
  ChoiceButtons,
  CompareButton,
  NextStepButton,
  PredictionQuestion,
  PredictionResult,
  SceneOutcome,
  SceneSteps,
}
