import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type * as SceneHooks from '@/components/figures/use-scene.ts'
import type { Stage } from '@/components/figures/use-scene.ts'
import { parseInlineMath } from '@/components/math/render-math.ts'
import {
  MIGRATED_LESSONS,
  MIGRATED_MODULES,
  copyReport,
  formulaReport,
} from '@/content/copy-rules.ts'
import { lessons } from '@/content/lessons.ts'
import { CourseFigure } from '@/course/CourseFigure.tsx'
import { courseLessonEntries } from '@/course/catalog.ts'
import { currentCourse } from '@/course/current-course.ts'
import { countMistakes, homeReadings } from '@/domain/math/screening.ts'
import type { LessonModuleRecord } from '@/domain/types.ts'
import { HomePage } from '@/pages/HomePage.tsx'
import { LessonPage } from '@/pages/LessonPage.tsx'

/**
 * Where the next render of a figure stands. A server render cannot press a
 * tab or Compare, so the tests put the figure there themselves: every step
 * of every migrated figure is rendered both ways and read as a learner
 * would read it.
 */
const stand = vi.hoisted(() => {
  const place: { scene: string | null; stage: 'predict' | 'compare' } = {
    scene: null,
    stage: 'predict',
  }
  return place
})

vi.mock('@/components/figures/use-scene.ts', async () => {
  const actual = await vi.importActual<typeof SceneHooks>(
    '@/components/figures/use-scene.ts',
  )
  return {
    ...actual,
    useSceneProgress: (first: string) => ({
      scene: stand.scene ?? first,
      setScene: () => undefined,
      stage: stand.stage,
      choice: null,
      choose: () => undefined,
      compare: () => undefined,
      retry: () => undefined,
    }),
  }
})

function figureAt(
  module: LessonModuleRecord,
  scene: string | null,
  stage: Stage,
): string {
  stand.scene = scene
  stand.stage = stage
  try {
    return renderToString(<CourseFigure module={module} />)
  } finally {
    stand.scene = null
    stand.stage = 'predict'
  }
}

/** The ids of the steps a figure offers, read from its tabs. */
function stepsOf(html: string): ReadonlyArray<string> {
  return Array.from(
    html.matchAll(/role="tab" id="[^"]*-step-([^"]+)"/g),
    (match) => match[1] ?? '',
  )
}

function decoded(text: string): string {
  return text
    .replaceAll(/&#x([0-9a-f]+);/gi, (_whole, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replaceAll(/&#(\d+);/g, (_whole, code: string) =>
      String.fromCodePoint(Number(code)),
    )
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
}

/** A render with every formula taken out: a rule about copy is not about math. */
function withoutMath(html: string): string {
  let kept = ''
  let from = 0
  for (;;) {
    const start = html.indexOf('<span class="katex', from)
    if (start < 0) {
      return kept + html.slice(from)
    }
    kept += `${html.slice(from, start)} `
    const tags = /<span\b|<\/span>/g
    tags.lastIndex = start
    let depth = 0
    let end = html.length
    for (let tag = tags.exec(html); tag !== null; tag = tags.exec(html)) {
      depth += tag[0] === '</span>' ? -1 : 1
      if (depth === 0) {
        end = tag.index + tag[0].length
        break
      }
    }
    from = end
  }
}

/**
 * Everything a learner can read in a render: each run of text between two
 * tags, in the page and inside its plots, and each accessible name. The
 * LaTeX source an equation carries as its name is math, not copy.
 */
function readable(html: string): ReadonlyArray<string> {
  const plain = withoutMath(html)
  const texts = plain
    .split(/<[^>]+>/)
    .map((piece) => decoded(piece).trim())
    .filter((piece) => piece !== '')
  const names = Array.from(
    plain.matchAll(/aria-(?:label|valuetext)="([^"]*)"/g),
    (match) => decoded(match[1] ?? ''),
  ).filter((name) => name !== '' && !name.includes('\\'))
  return [...texts, ...names]
}

/** The LaTeX of every formula in a render, as KaTeX carries it along. */
function formulasIn(html: string): ReadonlyArray<string> {
  return Array.from(
    html.matchAll(
      /<annotation encoding="application\/x-tex">([^<]*)<\/annotation>/g,
    ),
    (match) => decoded(match[1] ?? ''),
  )
}

/** The visible words of a render in one string, formulas taken out. */
function visibleText(html: string): string {
  return decoded(withoutMath(html).replaceAll(/<[^>]+>/g, ''))
}

/** A stretch of a sentence that holds no formula, to look for in a page. */
function plainSnippet(text: string): string {
  const longest = parseInlineMath(text)
    .filter((segment) => segment.kind === 'text')
    .map((segment) => segment.content.trim())
    .reduce((best, piece) => (piece.length > best.length ? piece : best), '')
  return longest.slice(0, 36)
}

/** Every element with the slider role, as its opening tag. */
function sliders(html: string): ReadonlyArray<string> {
  return html.match(/<[a-z]+[^>]*role="slider"[^>]*>/g) ?? []
}

const migrated = lessons
  .flatMap((lesson) => lesson.modules)
  .filter((module) => MIGRATED_MODULES.includes(module.id))

/**
 * Steps that ask nothing and so hold nothing back. The last step of W2
 * frees the leak of the comparison just made: the figure turns the knob to
 * the least power by itself, and the learner watches where that leads.
 */
const OPEN_STEPS: Readonly<Record<string, ReadonlyArray<string>>> = {
  W2: ['move'],
}

const everyStep = migrated.flatMap((module) =>
  stepsOf(figureAt(module, null, 'predict')).map((scene, index) => ({
    id: module.id,
    step: index + 1,
    scene,
    module,
  })),
)
const stepCases = everyStep.filter(
  (step) => !(OPEN_STEPS[step.id] ?? []).includes(step.scene),
)

describe('the steps of the migrated figures', () => {
  it('covers every migrated module', () => {
    expect(migrated.map((module) => module.id)).toEqual(MIGRATED_MODULES)
  })

  it.each(migrated)(
    '$id offers its steps as tabs, the first one selected',
    (module) => {
      const html = figureAt(module, null, 'predict')
      const steps = stepsOf(html)
      expect(html).toContain('role="tablist"')
      expect(steps.length).toBeGreaterThanOrEqual(3)
      expect(new Set(steps).size).toBe(steps.length)
      expect(html.match(/aria-selected="true"/g)).toHaveLength(1)
      expect(html).toMatch(
        new RegExp(`-step-${steps[0] ?? ''}" aria-selected="true"`),
      )
      expect(html).toContain('role="tabpanel"')
    },
  )

  it.each(stepCases)(
    '$id step $step opens without its answer',
    ({ module, scene }) => {
      const html = figureAt(module, scene, 'predict')
      expect(html).toMatch(new RegExp(`-step-${scene}" aria-selected="true"`))
      // The comparison is not hidden: it is not in the document at all.
      expect(html).not.toContain('data-layer="comparison"')
      expect(html).toContain('>Compare</button>')
      expect(html).not.toContain('Try again')
      expect(html).toMatch(/aria-live="polite"[^>]*><\/div>/)
      // The reason of the module's own prediction waits for the comparison.
      const reason = plainSnippet(module.prediction.answer)
      expect(reason.length).toBeGreaterThan(20)
      expect(visibleText(html)).not.toContain(reason)
    },
  )

  it.each(stepCases)(
    '$id step $step compares on request and says what it measured',
    ({ module, scene }) => {
      const html = figureAt(module, scene, 'compare')
      expect(html).toContain('data-layer="comparison"')
      expect(html).toContain('Try again')
      expect(html).not.toContain('>Compare</button>')
      expect(html).not.toMatch(/aria-live="polite"[^>]*><\/div>/)
    },
  )

  it('leaves open only the steps that ask nothing', () => {
    const open = everyStep.filter((step) => !stepCases.includes(step))
    expect(open.map((step) => `${step.id} ${step.scene}`)).toEqual(['W2 move'])
    for (const { module, scene } of open) {
      const html = figureAt(module, scene, 'predict')
      expect(html).not.toContain('Predict first')
      expect(html).not.toContain('>Compare</button>')
    }
  })

  it.each(everyStep)(
    '$id step $step gives the learner a named thing to move',
    ({ module, scene }) => {
      for (const stage of ['predict', 'compare'] as const) {
        const found = sliders(figureAt(module, scene, stage))
        expect(found.length).toBeGreaterThan(0)
        for (const slider of found) {
          // A slider without a name is a mystery knob to a screen reader.
          expect(slider).toMatch(/aria-label="[^"]{3,}"/)
          expect(slider).toMatch(/aria-valuetext="[^"]+"/)
        }
      }
    },
  )

  it.each(everyStep)(
    '$id step $step reads within the copy rules, before and after comparing',
    ({ module, scene }) => {
      for (const stage of ['predict', 'compare'] as const) {
        const html = figureAt(module, scene, stage)
        const pieces = readable(html)
        expect(pieces.length).toBeGreaterThan(10)
        expect(copyReport(pieces)).toEqual([])
        // A formula is not copy, and it is still read: none may print a
        // semicolon where a thin space lost its backslash.
        expect(formulaReport(formulasIn(html))).toEqual([])
      }
    },
  )

  it.each(migrated)(
    '$id puts a handle on the plot of its first step',
    (module) => {
      expect(figureAt(module, null, 'predict')).toContain('data-drag-handle')
    },
  )

  it.each(migrated)(
    '$id asks its prediction in one step and explains it only there',
    (module) => {
      const steps = stepsOf(figureAt(module, null, 'predict'))
      const question = plainSnippet(module.prediction.question)
      const reason = plainSnippet(module.prediction.answer)
      expect(question.length).toBeGreaterThan(12)
      const asked = steps.filter((scene) =>
        visibleText(figureAt(module, scene, 'predict')).includes(question),
      )
      const explained = steps.filter((scene) =>
        visibleText(figureAt(module, scene, 'compare')).includes(reason),
      )
      expect(asked).toHaveLength(1)
      expect(explained).toEqual(asked)
    },
  )
})

describe.each(
  lessons.filter((lesson) => MIGRATED_LESSONS.includes(lesson.route)),
)('the /$route page as it opens', (lesson) => {
  const html = renderToString(
    <MemoryRouter>
      <LessonPage lesson={lesson} />
    </MemoryRouter>,
  )
  const text = visibleText(html)
  const staged = lesson.modules.filter(
    (module) => module.prediction.options !== undefined,
  )

  it('stages the prediction of every migrated module inside its figure', () => {
    expect(staged.map((module) => module.id)).toEqual(
      lesson.modules
        .map((module) => module.id)
        .filter((id) => MIGRATED_MODULES.includes(id)),
    )
    expect(html.match(/I have a prediction\. Show me\./g) ?? []).toHaveLength(
      lesson.modules.length - staged.length,
    )
  })

  it.each(staged)(
    'asks the prediction of $id nowhere outside its figure',
    (module) => {
      const question = plainSnippet(module.prediction.question)
      const inFigure = visibleText(figureAt(module, null, 'predict')).includes(
        question,
      )
      // Once if its first step asks it, and not at all if a later step does.
      expect(text.split(question)).toHaveLength(inFigure ? 2 : 1)
    },
  )

  it.each(staged)(
    'gives the reason of $id nowhere before its figure',
    (module) => {
      const start = html.indexOf(`<section id="${module.id}"`)
      const figure = html.indexOf(`id="${module.id}-figure"`, start)
      expect(start).toBeGreaterThanOrEqual(0)
      expect(figure).toBeGreaterThan(start)
      const before = visibleText(html.slice(start, figure))
      // Question, trap and object are read before the experiment.
      expect(before).toContain(module.title)
      expect(before).not.toContain(plainSnippet(module.prediction.answer))
    },
  )

  it('opens with no comparison layer in any figure', () => {
    expect(html).not.toContain('data-layer="comparison"')
  })

  it('reads within the copy rules wherever every module is migrated', () => {
    const whole = lesson.modules.every((module) =>
      MIGRATED_MODULES.includes(module.id),
    )
    // A lesson with modules still to migrate is held to its introduction.
    const pieces = whole
      ? readable(html)
      : [lesson.title, lesson.thesis, ...lesson.intro]
    expect(pieces.length).toBeGreaterThan(2)
    expect(copyReport(pieces)).toEqual([])
  })

  it('writes whole every formula it opens with', () => {
    const formulas = formulasIn(html)
    expect(formulas.length).toBeGreaterThan(20)
    expect(formulaReport(formulas)).toEqual([])
  })
})

describe('the home page as it opens', () => {
  const html = renderToString(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
  const text = visibleText(html)

  it('asks one question and hands over the cutoff to answer it', () => {
    expect(text.split(currentCourse.home.question)).toHaveLength(2)
    const handle = sliders(html).find((slider) =>
      slider.includes('data-drag-handle'),
    )
    expect(handle).toBeDefined()
    expect(handle).toMatch(/aria-label="[^"]{4,}"/)
  })

  it('shows the two counts its own patients give at the opening cutoff', () => {
    const cutoff = Number(/aria-valuenow="([\d.]+)"/.exec(html)?.[1])
    const counts = countMistakes(homeReadings(), cutoff)
    expect(counts.anemic).toBe(6)
    expect(counts.healthy).toBe(6)
    expect(text).toContain(`${String(counts.misses)} of 6 missed`)
    expect(text).toContain(`${String(counts.alarms)} of 6 alarmed`)
    expect(text).toContain(
      `It misses ${String(counts.misses)} of the 6 anemic patients and alarms ${String(counts.alarms)} of the 6 healthy ones.`,
    )
    // One mark per patient, and as many crossed out as the counts say.
    expect(html.match(/data-patient="anemic"/g)).toHaveLength(6)
    expect(html.match(/data-patient="healthy"/g)).toHaveLength(6)
    expect(html.match(/data-mistaken="true"/g) ?? []).toHaveLength(
      counts.misses + counts.alarms,
    )
  })

  it('keeps the verdict on every cutoff for after the visitor has tried', () => {
    expect(html).not.toContain('data-layer="comparison"')
    expect(html).toContain('Check every cutoff')
    expect(text).not.toContain('No cutoff sorts')
  })

  it('links every lesson, and names none by its module ids', () => {
    for (const entry of courseLessonEntries) {
      expect(html).toContain(`href="/${entry.lesson.route}"`)
      expect(text).toContain(entry.question)
      for (const module of entry.lesson.modules) {
        expect(text).not.toMatch(new RegExp(`\\b${module.id}\\b`))
      }
    }
  })

  it('reads within the copy rules', () => {
    const pieces = readable(html)
    expect(pieces.length).toBeGreaterThan(20)
    expect(copyReport(pieces)).toEqual([])
    expect(formulaReport(formulasIn(html))).toEqual([])
  })
})
