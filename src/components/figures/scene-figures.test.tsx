import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { CancelKnobFigure } from '@/components/figures/CancelKnobFigure.tsx'
import { ErrorBowlFigure } from '@/components/figures/ErrorBowlFigure.tsx'
import { parseInlineMath } from '@/components/math/render-math.ts'
import { lessons } from '@/content/lessons.ts'
import type { LessonModuleRecord } from '@/domain/types.ts'
import { LessonPage } from '@/pages/LessonPage.tsx'

function moduleOf(id: string): LessonModuleRecord {
  const found = lessons
    .flatMap((lesson) => lesson.modules)
    .find((module) => module.id === id)
  if (found === undefined) {
    throw new Error(`No module ${id}`)
  }
  return found
}

const w1 = moduleOf('W1')
const w2 = moduleOf('W2')

/** The visible words of a render: its tags taken out. */
function visibleText(html: string): string {
  return html.replaceAll(/<[^>]+>/g, '')
}

/** A stretch of a sentence that holds no formula, to look for in a page. */
function plainSnippet(text: string): string {
  const longest = parseInlineMath(text)
    .filter((segment) => segment.kind === 'text')
    .map((segment) => segment.content.trim())
    .reduce((best, piece) => (piece.length > best.length ? piece : best), '')
  return longest.slice(0, 36)
}

describe.each([
  ['W1', w1, <ErrorBowlFigure key="w1" prediction={w1.prediction} />],
  ['W2', w2, <CancelKnobFigure key="w2" prediction={w2.prediction} />],
])('the %s scene as it opens', (_id, module, figure) => {
  const html = renderToString(figure)

  it('offers its steps as tabs, the first one selected', () => {
    expect(html).toContain('role="tablist"')
    expect(html.match(/role="tab"/g)).toHaveLength(3)
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1)
    expect(html).toContain('role="tabpanel"')
  })

  it('draws no answer layer before the learner compares', () => {
    expect(html).not.toContain('data-layer="comparison"')
    expect(html).toContain('Compare')
    expect(html).not.toContain('Try again')
  })

  it('keeps the reason of the outcome for after the experiment', () => {
    const snippet = plainSnippet(module.prediction.answer)
    expect(snippet.length).toBeGreaterThan(20)
    expect(visibleText(html)).not.toContain(snippet)
  })

  it('names what the student moves, for keyboard and screen reader', () => {
    expect(html).toContain('role="slider"')
    expect(html).toContain('data-drag-handle')
  })
})

describe('the Wiener lesson page', () => {
  const lesson = lessons.find((candidate) => candidate.route === 'wiener')
  const html =
    lesson === undefined
      ? ''
      : renderToString(
          <MemoryRouter>
            <LessonPage lesson={lesson} />
          </MemoryRouter>,
        )

  it('prints a separate prediction box only for modules not yet staged', () => {
    const staged = (lesson?.modules ?? []).filter(
      (module) => module.prediction.options !== undefined,
    )
    expect(staged.map((module) => module.id)).toEqual(['W1', 'W2'])
    expect(html.match(/I have a prediction\. Show me\./g)).toHaveLength(
      (lesson?.modules.length ?? 0) - staged.length,
    )
  })

  it('never asks a staged prediction outside its figure', () => {
    // W1 asks its own in the first step, so it is on the page exactly once.
    const first = plainSnippet(w1.prediction.question)
    expect(first.length).toBeGreaterThan(12)
    expect(visibleText(html).split(first)).toHaveLength(2)
    // W2 keeps its own for the step where the reference leaks.
    const later = plainSnippet(w2.prediction.question)
    expect(later.length).toBeGreaterThan(12)
    expect(visibleText(html)).not.toContain(later)
  })
})
