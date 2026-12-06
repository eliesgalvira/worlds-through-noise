/**
 * The copy rules for everything already redesigned as step-by-step scenes,
 * and the list of what has been. Each batch adds its modules, its lessons
 * and its figure files here, so the rules only ever spread.
 */
import { parseInlineMath } from '@/components/math/render-math.ts'

/**
 * Modules whose figure walks the learner through its steps, in the order
 * the lessons list them.
 */
export const MIGRATED_MODULES: ReadonlyArray<string> = [
  'P1',
  'P2',
  'P3',
  'P4',
  'D1',
  'D2',
  'D3',
  'D4',
  'D5',
  'W1',
  'W2',
]

/** Lessons whose introduction and workbook already follow the rules. */
export const MIGRATED_LESSONS: ReadonlyArray<string> = [
  'processes',
  'detection',
  'wiener',
]

/** Sources under `src/` whose every sentence a learner may read. */
export const MIGRATED_SOURCES: ReadonlyArray<string> = [
  'components/figures/EnsembleFigure.tsx',
  'components/figures/AutocorrelationFigure.tsx',
  'components/figures/PowerTerrainFigure.tsx',
  'components/figures/ComplexVectorFigure.tsx',
  'components/figures/TwoWorldsFigure.tsx',
  'components/figures/BudgetRocFigure.tsx',
  'components/figures/WhitenMatchFigure.tsx',
  'components/figures/EnergyFigure.tsx',
  'components/figures/BitVoteFigure.tsx',
  'components/figures/ErrorBowlFigure.tsx',
  'components/figures/CancelKnobFigure.tsx',
  'components/figures/HomeScreenFigure.tsx',
  'components/figures/AnemiaRocFigure.tsx',
  'components/figures/scene.tsx',
  'components/WorkedProblem.tsx',
  'course/current-course.ts',
  'pages/HomePage.tsx',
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

/**
 * What is wrong with a formula as written. The thin space `\;` loses its
 * backslash easily in an edit, and what is left still renders: a semicolon
 * in the middle of the equation. A semicolon that separates the arguments
 * of a function follows a symbol, as in `f(x; \theta)`. One that opens the
 * formula, follows a space, a comma or a colon, or follows a command
 * outside every bracket is a thin space that lost its backslash.
 */
export function formulaFaults(latex: string): ReadonlyArray<string> {
  let depth = 0
  for (let at = 0; at < latex.length; at += 1) {
    const char = latex[at] ?? ''
    if (char === '\\') {
      // A command or an escaped character: `\;` and `\{` are not read.
      at += 1
    } else if ('([{'.includes(char)) {
      depth += 1
    } else if (')]}'.includes(char)) {
      depth -= 1
    } else if (char === ';') {
      const before = latex.slice(0, at)
      if (
        /(?:^|[\s,:])$/.test(before) ||
        (depth === 0 && /\\[a-zA-Z]+$/.test(before))
      ) {
        return ['a semicolon where a thin space was meant']
      }
    }
  }
  return []
}

/** The formulas a piece of prose holds between its `$…$`. */
export function inlineFormulas(text: string): ReadonlyArray<string> {
  return parseInlineMath(text)
    .filter((segment) => segment.kind === 'math')
    .map((segment) => segment.content)
}

/** One line per fault found in a list of formulas. */
export function formulaReport(formulas: ReadonlyArray<string>): Array<string> {
  return formulas.flatMap((latex) =>
    formulaFaults(latex).map((fault) => `${fault}: «${latex.slice(0, 70)}»`),
  )
}
