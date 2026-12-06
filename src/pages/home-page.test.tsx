import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '@/App.tsx'
import { PLATE_WIDE } from '@/components/cover/scan-plate-layout.ts'
import { copyReport } from '@/content/copy-rules.ts'
import { courseLessonEntries } from '@/course/catalog.ts'
import { currentCourse } from '@/course/current-course.ts'
import {
  formulasIn,
  readable,
  sliders,
  visibleText,
} from '@/lib/read-render.ts'
import { HomePage } from '@/pages/HomePage.tsx'

const html = renderToString(
  <MemoryRouter>
    <HomePage />
  </MemoryRouter>,
)
const text = visibleText(html)
const routes = courseLessonEntries.map((entry) => `/${entry.lesson.route}`)

/** Where every link of a render leads, in the order a reader meets them. */
function hrefs(render: string): ReadonlyArray<string> {
  return Array.from(
    render.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g),
    (match) => match[1] ?? '',
  )
}

/** A stretch of a render, from one mark up to another. */
function between(render: string, from: string, to: string): string {
  const start = render.indexOf(from)
  const end = render.indexOf(to, start)
  expect(start).toBeGreaterThanOrEqual(0)
  expect(end).toBeGreaterThan(start)
  return render.slice(start, end)
}

describe('the cover as it opens', () => {
  it('is titled by the wordmark and says the slogan once', () => {
    expect(html.match(/<h1\b/g)).toHaveLength(1)
    expect(html).toMatch(/<h1[^>]*><svg[^>]*aria-label="Worlds Through Noise"/)
    expect(currentCourse.manifest.slogan.length).toBeGreaterThan(0)
    for (const clause of currentCourse.manifest.slogan) {
      expect(text.split(clause)).toHaveLength(2)
    }
  })

  it('introduces itself in one paragraph, read off its drawing', () => {
    expect(text.split(currentCourse.home.intro)).toHaveLength(2)
    // The words of the introduction that point at the drawing.
    for (const word of ['sphere', 'scan', 'On the left', 'To the right']) {
      expect(currentCourse.home.intro).toContain(word)
    }
  })

  it('shows one drawing, named and captioned by the count of its lines', () => {
    const figure = between(html, '<figure', '</figure>')
    const scans = String(PLATE_WIDE.scans)
    expect(html.match(/<figure\b/g)).toHaveLength(1)
    expect(figure).toMatch(
      new RegExp(
        `<svg[^>]*role="img"[^>]*aria-label="A drawing of ${scans} scan lines`,
      ),
    )
    expect(visibleText(figure)).toContain(
      `${scans} scans, each with noise of its own.`,
    )
    // One path for each scan, the amber one among them.
    expect(figure.match(/<path\b/g)).toHaveLength(PLATE_WIDE.scans)
    expect(figure.match(/data-scan="amber"/g)).toHaveLength(1)
    // It is a picture: no text is set inside it and nothing in it takes focus.
    expect(figure).not.toContain('<text')
    expect(figure).not.toContain('tabindex')
  })

  it('holds no exercise: nothing to predict, to move or to compare', () => {
    expect(sliders(html)).toEqual([])
    for (const mark of [
      '<button',
      '<input',
      '<select',
      '<textarea',
      '<form',
      'role="slider"',
      'role="radio',
      'role="tab',
      'role="checkbox"',
      'aria-live',
      'aria-valuenow',
      'data-drag-handle',
      'data-layer="comparison"',
      'draggable',
      'contenteditable',
    ]) {
      expect(html).not.toContain(mark)
    }
    expect(text).not.toMatch(
      /\b(?:Compare|Predict|Try again|Drag|Slide|Guess|Quiz)\b/i,
    )
    // Every control of the cover is a link, and each one leads somewhere.
    const links = hrefs(html)
    expect(links).toHaveLength(html.match(/<a\b/g)?.length ?? -1)
    expect(links.every((href) => href !== '')).toBe(true)
  })

  it('maps the five topics in order, each entry a way into its lesson', () => {
    const index = between(html, '<ol', '</ol>')
    expect(courseLessonEntries).toHaveLength(5)
    expect(hrefs(index)).toEqual(routes)
    const read = visibleText(index)
    let from = 0
    courseLessonEntries.forEach((entry, position) => {
      const { lesson } = entry
      // Number, name, question and what the lesson holds, in reading order.
      for (const piece of [
        String(position + 1).padStart(2, '0'),
        entry.navLabel,
        entry.question,
        `${String(lesson.modules.length)} figures`,
        `${String(lesson.workedProblems.length)} exam problems`,
      ]) {
        const at = read.indexOf(piece, from)
        expect(at).toBeGreaterThanOrEqual(from)
        from = at + piece.length
      }
    })
    expect(text).toContain(currentCourse.labels.lessonIndexTitle)
    expect(text).toContain(currentCourse.home.unifyingSentence)
    expect(text).toContain(currentCourse.home.workbookNote)
  })

  it('offers the first lesson and the way down to the index before the index', () => {
    const first = courseLessonEntries[0]
    const before = between(html, '<div', 'id="topics"')
    expect(hrefs(before)).toEqual([routes[0], '#topics'])
    expect(visibleText(before)).toContain(currentCourse.home.start)
    expect(visibleText(before)).toContain(currentCourse.home.toIndex)
    expect(currentCourse.home.start.toLowerCase()).toContain(
      first?.navLabel.toLowerCase(),
    )
    // The index is the section that link points at, and it has a name.
    expect(html).toMatch(/<section[^>]*id="topics"[^>]*aria-labelledby="/)
    expect(html.match(/id="topics"/g)).toHaveLength(1)
  })

  it('names no lesson by its module ids', () => {
    for (const entry of courseLessonEntries) {
      for (const module of entry.lesson.modules) {
        expect(text).not.toMatch(new RegExp(`\\b${module.id}\\b`))
      }
    }
  })

  it('reads within the copy rules, and sets no formula', () => {
    const pieces = readable(html)
    expect(pieces.length).toBeGreaterThan(20)
    expect(copyReport(pieces)).toEqual([])
    expect(formulasIn(html)).toEqual([])
    expect(html).not.toContain('katex')
  })
})

describe('the way from the cover into the lessons and back', () => {
  const at = (path: string) =>
    renderToString(
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>,
    )

  it('stands at the root of the site, inside its frame', () => {
    const page = at('/')
    expect(page).toContain(
      `A drawing of ${String(PLATE_WIDE.scans)} scan lines`,
    )
    expect(page).toContain('id="topics"')
    expect(page).toContain('<header')
    expect(page).toContain('<footer')
    expect(page).not.toContain('Lost in the noise')
  })

  it('leads nowhere but to the lessons and to its own index', () => {
    const known = new Set(['#topics', ...routes])
    for (const href of hrefs(html)) {
      expect(known.has(href)).toBe(true)
    }
  })

  it.each(courseLessonEntries)(
    'opens /$lesson.route from its entry, with the way back to the cover',
    (entry) => {
      const page = at(`/${entry.lesson.route}`)
      expect(page.match(/<h1\b/g)).toHaveLength(1)
      expect(page).toContain(`>${entry.lesson.title}</h1>`)
      expect(page).not.toContain('Lost in the noise')
      // The wordmark of the header and the link over the title lead back.
      expect(
        hrefs(page).filter((href) => href === '/').length,
      ).toBeGreaterThanOrEqual(2)
    },
  )

  it('answers an address it does not know with the way back', () => {
    const page = at('/nowhere')
    expect(page).toContain('Lost in the noise')
    expect(hrefs(page)).toContain('/')
  })
})
