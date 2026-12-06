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
  'E1',
  'E2',
  'E3',
  'E4',
  'E5',
  'W1',
  'W2',
  'W3',
  'W4',
  'A1',
  'A2',
  'A3',
  'A4',
]

/** Lessons whose introduction and workbook already follow the rules. */
export const MIGRATED_LESSONS: ReadonlyArray<string> = [
  'processes',
  'detection',
  'estimation',
  'wiener',
  'adaptive',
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
  'components/figures/EstimatorRaceFigure.tsx',
  'components/figures/CurvatureFigure.tsx',
  'components/figures/FusionSpringsFigure.tsx',
  'components/figures/PeriodogramFigure.tsx',
  'components/figures/BayesianPosteriorFigure.tsx',
  'components/figures/ErrorBowlFigure.tsx',
  'components/figures/CancelKnobFigure.tsx',
  'components/figures/PredictorFigure.tsx',
  'components/figures/WienerFirFigure.tsx',
  'components/figures/DescentFigure.tsx',
  'components/figures/LmsFigure.tsx',
  'components/figures/NlmsRlsFigure.tsx',
  'components/figures/EchoCancellerFigure.tsx',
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
  // Three plain words in a row are a sentence: prose whose `$` went missing
  // and that KaTeX would set as one unbreakable line of italic letters.
  const bare = latex.replaceAll(
    /\\(?:text|textbf|textit|mathrm|operatorname)\s*\{[^{}]*\}/g,
    ' ',
  )
  if (
    /(?<![\\a-zA-Z])[A-Za-z]{2,} [A-Za-z]{2,} [A-Za-z]{2,}(?![A-Za-z])/.test(
      bare,
    )
  ) {
    return ['prose inside a formula']
  }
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

/**
 * The template literals of a source, the ones nested in an interpolation
 * included, each with its interpolations replaced by a `0`: what a sentence
 * built in code reads like, whatever numbers it prints. A branch that no
 * test happens to render is read all the same.
 */
export function templateSkeletons(source: string): Array<string> {
  type Reading =
    | { readonly kind: 'template'; text: string }
    | { readonly kind: 'code'; depth: number }
  const found: Array<string> = []
  const stack: Array<Reading> = [{ kind: 'code', depth: 0 }]
  let at = 0
  while (at < source.length) {
    const reading = stack[stack.length - 1]
    if (reading === undefined) {
      break
    }
    const char = source[at] ?? ''
    const next = source[at + 1] ?? ''
    if (reading.kind === 'template') {
      if (char === '\\') {
        reading.text += char + next
        at += 2
      } else if (char === '`') {
        found.push(reading.text.replaceAll('\\\\', '\\'))
        stack.pop()
        at += 1
      } else if (char === '$' && next === '{') {
        reading.text += '0'
        stack.push({ kind: 'code', depth: 0 })
        at += 2
      } else {
        reading.text += char
        at += 1
      }
    } else if (char === '`') {
      stack.push({ kind: 'template', text: '' })
      at += 1
    } else if (char === '{') {
      reading.depth += 1
      at += 1
    } else if (char === '}') {
      if (reading.depth === 0 && stack.length > 1) {
        stack.pop()
      } else {
        reading.depth = Math.max(0, reading.depth - 1)
      }
      at += 1
    } else if (char === "'" || char === '"') {
      // A quoted string ends on its line: skip it, escapes included.
      at += 1
      while (at < source.length && source[at] !== char && source[at] !== '\n') {
        at += source[at] === '\\' ? 2 : 1
      }
      at += 1
    } else if (char === '/' && next === '/') {
      const end = source.indexOf('\n', at)
      at = end < 0 ? source.length : end
    } else if (char === '/' && next === '*') {
      const end = source.indexOf('*/', at + 2)
      at = end < 0 ? source.length : end + 2
    } else {
      at += 1
    }
  }
  return found
}

/**
 * What is wrong with the `$` of a sentence written in a source: a formula
 * left open, which sets the words after it as one long formula.
 */
export function delimiterFaults(text: string): ReadonlyArray<string> {
  const dollars = (text.match(/(?<!\\)\$/g) ?? []).length
  return dollars % 2 === 1 ? ['a formula that is opened and never closed'] : []
}
