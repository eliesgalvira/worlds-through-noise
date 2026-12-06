/**
 * The copy rules for everything already redesigned as step-by-step scenes,
 * and the list of what has been. Each batch adds its modules, its lessons
 * and its figure files here, so the rules only ever spread.
 */
import { parseInlineMath } from '@/components/math/render-math.ts'

/** Modules whose figure walks the learner through its steps. */
export const MIGRATED_MODULES: ReadonlyArray<string> = ['W1', 'W2']

/** Lessons whose introduction and workbook already follow the rules. */
export const MIGRATED_LESSONS: ReadonlyArray<string> = ['wiener']

/** Sources under `src/` whose every sentence a learner may read. */
export const MIGRATED_SOURCES: ReadonlyArray<string> = [
  'components/figures/ErrorBowlFigure.tsx',
  'components/figures/CancelKnobFigure.tsx',
  'components/figures/scene.tsx',
  'components/WorkedProblem.tsx',
]

/** Prose with its formulas taken out: a rule about copy is not about math. */
function proseOf(text: string): string {
  return parseInlineMath(text)
    .filter((segment) => segment.kind === 'text')
    .map((segment) => segment.content)
    .join(' ')
}

/**
 * What is wrong with a piece of visible copy, in words: a semicolon or a
 * middle dot used as punctuation, the name of the course or its
 * university, or a label of the lesson grammar printed as a heading.
 */
export function copyFaults(text: string): ReadonlyArray<string> {
  const plain = proseOf(text)
  return [
    ...(plain.includes(';') ? ['a semicolon'] : []),
    ...(plain.includes('·') ? ['a middle dot'] : []),
    ...(/\b[A-Z]{3,} exam\b|[Uu]niversit|[Uu]niversid/.test(plain)
      ? ['the name of the course or of its university']
      : []),
    ...(/\bcourse\b/i.test(plain) ? ['a mention of the course'] : []),
    ...(/^(?:The trap|The object|The unseen action|The payoff|Scenario)\s*[:(]/.test(
      plain.trim(),
    )
      ? ['a taxonomy label']
      : []),
  ]
}

/** One line per fault found in a list of texts. */
export function copyReport(texts: ReadonlyArray<string>): Array<string> {
  return texts.flatMap((text) =>
    copyFaults(text).map((fault) => `${fault}: «${text.slice(0, 70)}»`),
  )
}
