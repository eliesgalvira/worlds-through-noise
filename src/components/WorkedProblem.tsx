import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button.tsx'
import { MathBlock, MathText } from '@/components/MathText.tsx'
import { StatementFigure } from '@/course/StatementFigure.tsx'
import type {
  ProblemBlock,
  ProblemPartRecord,
  WorkedProblemRecord,
} from '@/domain/types.ts'
import { earlierParts, statementExcerpt } from '@/domain/worked-problem.ts'
import { cn } from '@/lib/utils.ts'

/** The blocks of a statement, exactly as transcribed. */
function StatementBlocks({
  blocks,
  compact = false,
}: {
  readonly blocks: ReadonlyArray<ProblemBlock>
  /** Beside a step: the same words in the size of the solution text. */
  readonly compact?: boolean
}) {
  return blocks.map((block, index) =>
    block.kind === 'figure' ? (
      <StatementFigure
        key={`${String(index)}-${block.key}`}
        figureKey={block.key}
      />
    ) : block.kind === 'math' ? (
      <MathBlock
        key={`${String(index)}-${block.content.slice(0, 24)}`}
        latex={block.content}
      />
    ) : (
      <p
        key={`${String(index)}-${block.content.slice(0, 24)}`}
        className={cn(
          'text-foreground',
          compact ? 'text-sm leading-6' : 'text-base leading-7',
        )}
      >
        <MathText text={block.content} />
      </p>
    ),
  )
}

/**
 * The statement, open beside the step being read: the pieces this part
 * relies on, word for word, with the whole statement one press away, and
 * the results of the earlier parts it builds on. It sits in the flow, so on
 * a phone it never covers the derivation.
 */
function StatementBeside({
  problem,
  part,
}: {
  readonly problem: WorkedProblemRecord
  readonly part: ProblemPartRecord
}) {
  const [whole, setWhole] = useState(false)
  const picked = statementExcerpt(problem, part)
  const showsAll = picked === null || whole
  const earlier = earlierParts(problem, part)

  return (
    <aside
      aria-label="From the statement"
      className="mb-4 rounded-md border border-border bg-card px-3 py-3 sm:px-4"
    >
      {/* The size of the toggle is set here: a button inherits its font. */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent-ink">
          {showsAll ? 'Statement' : 'From the statement'}
        </p>
        {picked !== null ? (
          <button
            type="button"
            aria-expanded={whole}
            onClick={() => {
              setWhole((current) => !current)
            }}
            className="shrink-0 font-medium text-accent-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {whole ? 'Only what this part uses' : 'Full statement'}
          </button>
        ) : null}
      </div>
      {/* A formula too wide for a small phone scrolls inside the card. */}
      <div className="mt-1.5 space-y-2 overflow-x-auto">
        <StatementBlocks
          blocks={showsAll ? problem.statement : picked}
          compact
        />
      </div>
      {earlier.length > 0 ? (
        <div className="mt-3 space-y-2 border-t border-dashed border-border pt-2">
          {earlier.map((other) => (
            <div key={other.label}>
              <p className="text-sm leading-6 text-muted-foreground">
                From part {other.label}
              </p>
              {other.answer.latex !== undefined ? (
                <MathBlock latex={other.answer.latex} />
              ) : (
                <p className="text-sm leading-6 text-foreground">
                  <MathText text={other.answer.sentence} />
                </p>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </aside>
  )
}

function SolutionStep({
  index,
  step,
}: {
  readonly index: number
  readonly step: ProblemPartRecord['steps'][number]
}) {
  return (
    <div className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2">
      <span className="pt-0.5 font-mono text-xs text-accent-ink">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div>
        <p className="text-sm font-medium leading-6 text-foreground">
          {step.title}
        </p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          <MathText text={step.body} />
        </p>
        {step.latex !== undefined ? (
          <MathBlock latex={step.latex} className="mt-2" />
        ) : null}
        {step.note !== undefined ? (
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            <MathText text={step.note} />
          </p>
        ) : null}
      </div>
    </div>
  )
}

function ProblemPart({
  problem,
  part,
}: {
  readonly problem: WorkedProblemRecord
  readonly part: ProblemPartRecord
}) {
  const [revealed, setRevealed] = useState(0)
  const total = part.steps.length
  const done = revealed >= total
  // The button under the keyboard goes away with the last step, and again
  // on a retry: hand the focus to the button that takes its place.
  const walkRef = useRef<HTMLButtonElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  const focusNext = useRef<'walk' | 'retry' | null>(null)
  useEffect(() => {
    if (focusNext.current === 'walk') {
      walkRef.current?.focus()
    } else if (focusNext.current === 'retry') {
      retryRef.current?.focus()
    }
    focusNext.current = null
  }, [revealed])

  return (
    <li className="border-t border-border/70 py-5 first:border-t-0">
      <div className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2">
        <span className="pt-1 font-mono text-sm font-medium text-accent-ink">
          {part.label})
        </span>
        <div>
          <p className="text-base leading-7 text-foreground">
            <MathText text={part.prompt} />
          </p>
          {part.promptMath !== undefined ? (
            <MathBlock latex={part.promptMath} className="mt-2" />
          ) : null}

          {revealed > 0 ? (
            <ol className="mt-4 space-y-4 border-l-2 border-accent/30 pl-3 pt-1 sm:pl-4">
              {part.steps.slice(0, revealed).map((step, index) => {
                const current = index === revealed - 1
                return (
                  <li
                    key={step.title}
                    {...(current ? { 'aria-current': 'step' } : {})}
                  >
                    {/* The statement travels with the step being read. */}
                    {current ? (
                      <StatementBeside problem={problem} part={part} />
                    ) : null}
                    <SolutionStep index={index} step={step} />
                  </li>
                )
              })}
            </ol>
          ) : null}

          {done ? (
            <div className="mt-4 border-l-2 border-accent pl-4">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent-ink">
                Result
              </p>
              <p className="mt-1 text-sm leading-6 text-foreground">
                <MathText text={part.answer.sentence} />
              </p>
              {part.answer.latex !== undefined ? (
                <MathBlock latex={part.answer.latex} boxed className="mt-2" />
              ) : null}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-4">
            {!done ? (
              <Button
                ref={walkRef}
                type="button"
                variant="outline"
                size="sm"
                data-sonda="revelar"
                onClick={() => {
                  if (revealed + 1 >= total) {
                    focusNext.current = 'retry'
                  }
                  setRevealed((current) => current + 1)
                }}
              >
                <ChevronDown className="size-4" aria-hidden="true" />
                {revealed === 0
                  ? total === 1
                    ? 'Walk the solution in 1 step'
                    : `Walk the solution in ${String(total)} steps`
                  : `Next step (${String(revealed + 1)} of ${String(total)})`}
              </Button>
            ) : null}
            {revealed > 0 ? (
              <Button
                ref={retryRef}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  focusNext.current = 'walk'
                  setRevealed(0)
                }}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Hide and retry
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  )
}

type WorkedProblemProps = {
  readonly problem: WorkedProblemRecord
  readonly className?: string
}

function WorkedProblem({ problem, className }: WorkedProblemProps) {
  return (
    <article
      id={problem.id}
      className={cn(
        'scroll-mt-32 xl:scroll-mt-24 border-t border-border py-10',
        className,
      )}
    >
      <header>
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
          {problem.source}
        </p>
        <h3 className="mt-2 font-serif text-2xl font-semibold leading-snug text-foreground">
          {problem.title}
        </h3>
        <p className="mt-2 border-l border-accent pl-4 text-sm leading-6 text-muted-foreground">
          <MathText text={problem.why} />
        </p>
      </header>

      <div className="mt-6 rounded-md border border-border bg-card/40 px-5 py-4">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-accent-ink">
          Statement
        </p>
        <div className="mt-2 space-y-3">
          <StatementBlocks blocks={problem.statement} />
        </div>
      </div>

      <ol className="mt-2">
        {problem.parts.map((part) => (
          <ProblemPart key={part.label} problem={problem} part={part} />
        ))}
      </ol>

      {problem.related !== undefined ? (
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          <Link
            to={problem.related.href}
            className="inline-flex items-center gap-1.5 font-medium text-accent-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {problem.related.text}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </p>
      ) : null}
    </article>
  )
}

export { WorkedProblem }
