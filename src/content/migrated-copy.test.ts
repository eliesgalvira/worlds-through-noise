import { describe, expect, it } from 'vitest'
import {
  MIGRATED_LESSONS,
  MIGRATED_MODULES,
  copyFaults,
  copyReport,
  formulaFaults,
  formulaReport,
  inlineFormulas,
} from '@/content/copy-rules.ts'
import { lessons } from '@/content/lessons.ts'
import type { LessonModuleRecord, WorkedProblemRecord } from '@/domain/types.ts'

function moduleCopy(module: LessonModuleRecord): ReadonlyArray<string> {
  return [
    module.title,
    module.question,
    module.trap,
    module.object,
    ...(module.action === undefined ? [] : [module.action]),
    module.payoff,
    ...module.equations.flatMap((equation) => [
      equation.sentence,
      ...(equation.caption === undefined ? [] : [equation.caption]),
    ]),
    module.prediction.question,
    module.prediction.answer,
    ...(module.prediction.options ?? []).map((option) => option.label),
    module.transfer,
    ...module.examRefs,
  ]
}

function problemCopy(problem: WorkedProblemRecord): ReadonlyArray<string> {
  return [
    problem.source,
    problem.title,
    problem.why,
    ...problem.statement.flatMap((block) =>
      block.kind === 'text' ? [block.content] : [],
    ),
    ...(problem.related === undefined ? [] : [problem.related.text]),
    ...problem.parts.flatMap((part) => [
      part.prompt,
      ...part.steps.flatMap((step) => [
        step.title,
        step.body,
        ...(step.note === undefined ? [] : [step.note]),
      ]),
      part.answer.sentence,
    ]),
  ]
}

/** Every formula a module prints: in its prose and as display math. */
function moduleFormulas(module: LessonModuleRecord): ReadonlyArray<string> {
  return [
    ...moduleCopy(module).flatMap(inlineFormulas),
    ...module.equations.map((equation) => equation.latex),
  ]
}

/** Every formula of a worked problem, the steps not yet revealed too. */
function problemFormulas(problem: WorkedProblemRecord): ReadonlyArray<string> {
  return [
    ...problemCopy(problem).flatMap(inlineFormulas),
    ...problem.statement.flatMap((block) =>
      block.kind === 'math' ? [block.content] : [],
    ),
    ...problem.parts.flatMap((part) => [
      ...(part.promptMath === undefined ? [] : [part.promptMath]),
      ...part.steps.flatMap((step) =>
        step.latex === undefined ? [] : [step.latex],
      ),
      ...(part.answer.latex === undefined ? [] : [part.answer.latex]),
    ]),
  ]
}

describe('copyFaults', () => {
  it('lets clean copy through, formulas included', () => {
    expect(copyFaults('Step along the arrow, or drag $\\mathbf{h}$.')).toEqual(
      [],
    )
    // A thin space or a product inside a formula is math, not punctuation.
    expect(copyFaults('Then $a\\;b = 2 \\cdot 3$ follows.')).toEqual([])
  })

  it('names each thing that breaks a rule', () => {
    expect(copyFaults('Too little; too much.')).toEqual(['a semicolon'])
    expect(copyFaults('Detection · Estimation')).toEqual(['a middle dot'])
    expect(copyFaults('A CAMPUS exam.')).toEqual([
      'the name of the course or of its university',
    ])
    expect(copyFaults('The favorite model of the course.')).toEqual([
      'a mention of the course',
    ])
    expect(copyFaults('Scenario (identification): find c.')).toEqual([
      'a taxonomy label',
    ])
  })

  it('does not mistake a sentence for a label', () => {
    expect(copyFaults('The object slides along the plane.')).toEqual([])
  })
})

describe('copy of the migrated modules', () => {
  const modules = lessons
    .flatMap((lesson) => lesson.modules)
    .filter((module) => MIGRATED_MODULES.includes(module.id))

  it('covers every module on the list', () => {
    expect(modules.map((module) => module.id)).toEqual(MIGRATED_MODULES)
  })

  it.each(modules)(
    '$id has no semicolon, middle dot, course name or label',
    (module) => {
      expect(copyReport(moduleCopy(module))).toEqual([])
    },
  )

  it.each(modules)(
    '$id stages its prediction in the figure, one option right',
    (module) => {
      const options = module.prediction.options ?? []
      expect(options.length).toBeGreaterThanOrEqual(2)
      expect(options.filter((option) => option.correct)).toHaveLength(1)
      // The steps of the figure carry the action: no paragraph spoils them.
      expect(module.action).toBeUndefined()
    },
  )
})

describe('copy of the migrated lessons', () => {
  const migrated = lessons.filter((lesson) =>
    MIGRATED_LESSONS.includes(lesson.route),
  )

  it('covers every lesson on the list', () => {
    expect(migrated.map((lesson) => lesson.route)).toEqual(MIGRATED_LESSONS)
  })

  it.each(migrated)('/$route introduces itself within the rules', (lesson) => {
    expect(copyReport([lesson.title, lesson.thesis, ...lesson.intro])).toEqual(
      [],
    )
  })

  it.each(migrated)(
    '/$route keeps closed forms out of its introduction',
    (lesson) => {
      // A formula before the first figure answers it in advance.
      for (const paragraph of lesson.intro) {
        expect(paragraph).not.toMatch(/\\xi|_\{opt\}|\^\{-1\}/)
      }
    },
  )

  it.each(migrated.flatMap((lesson) => lesson.workedProblems))(
    '$id is worked within the rules',
    (problem) => {
      expect(copyReport(problemCopy(problem))).toEqual([])
    },
  )
})

describe('formulaFaults', () => {
  const fault = ['a semicolon where a thin space was meant']

  it('lets a thin space and a separator of arguments through', () => {
    expect(formulaFaults('\\mathcal{H}_0: \\; x(n) = w(n)')).toEqual([])
    expect(formulaFaults('a \\;\\Longrightarrow\\; b')).toEqual([])
    expect(formulaFaults('f(\\mathbf{x}; \\theta)')).toEqual([])
    expect(formulaFaults('L(\\mathbf{h};\\gamma)')).toEqual([])
    expect(formulaFaults('f(x \\mid \\theta; \\phi)')).toEqual([])
    expect(formulaFaults('\\frac{\\sigma^2}{N}; \\qquad b')).toEqual([])
  })

  it('names a thin space that lost its backslash', () => {
    expect(formulaFaults('\\mathcal{H}_0: ; x(n) = w(n)')).toEqual(fault)
    expect(formulaFaults('N\\!\\left(a,; d_M^2\\right)')).toEqual(fault)
    expect(formulaFaults('[1, ; e^{j2\\pi f_0}]')).toEqual(fault)
    expect(formulaFaults('a;\\Longrightarrow; b')).toEqual(fault)
    expect(formulaFaults('; a')).toEqual(fault)
  })
})

describe('formulas of every lesson', () => {
  // Every lesson, migrated or not: a formula is not copy, and none of them
  // may print a semicolon where a space was meant.
  it.each(lessons)('/$route writes its thin spaces whole', (lesson) => {
    expect(
      formulaReport([
        ...[lesson.title, lesson.thesis, ...lesson.intro].flatMap(
          inlineFormulas,
        ),
        ...lesson.modules.flatMap(moduleFormulas),
        ...lesson.workedProblems.flatMap(problemFormulas),
      ]),
    ).toEqual([])
  })
})
