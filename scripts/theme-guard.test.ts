import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SMALL_PLATE } from '../src/components/cover/use-plate-layout.ts'
import {
  MIGRATED_SOURCES,
  copyReport,
  delimiterFaults,
  formulaReport,
  inlineFormulas,
  templateSkeletons,
} from '../src/content/copy-rules.ts'

const SRC = new URL('../src/', import.meta.url).pathname

function sources(dir: string): ReadonlyArray<string> {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      return sources(path)
    }
    return /\.tsx?$/.test(name) && !name.endsWith('.test.ts') ? [path] : []
  })
}

describe('theme guard', () => {
  it('never paints text in the stroke-only ambers (2.9:1 on paper)', () => {
    const offenders = sources(SRC).flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .flatMap((line, index) =>
          /\b(?:text|fill)-(?:accent|h1)\b(?!-)/.test(line) &&
          (line.includes('text-') || /plot-text|<text/.test(line))
            ? [`${path.slice(SRC.length)}:${String(index + 1)}`]
            : [],
        ),
    )
    expect(offenders).toEqual([])
  })
})

describe('plot guard', () => {
  it('measures a plot again when a step gives or takes its handle', () => {
    // With a handle the plot is drawn inside a frame, without one it is
    // not: another element, which publishes no scale until it is measured.
    // A plot left unmeasured draws every label at the wrong size, and
    // nothing a server render can show tells.
    const shared = readFileSync(
      join(SRC, 'components/figures/shared.tsx'),
      'utf8',
    )
    expect(shared).toContain('const framed = handle !== undefined')
    expect(shared).toContain('}, [viewW, viewH, onUnit, framed])')
  })
})

describe('cover guard', () => {
  it('draws the small plate in the very windows that pair it with the text', () => {
    // The stylesheet pairs plate and text in a window that is wide enough
    // and short. The plate must be the small one there, and on any phone
    // narrower than that.
    const css = readFileSync(join(SRC, 'index.css'), 'utf8')
    const squat =
      /@custom-variant squat \(@media \(width >= (\w+)\) and \(width < (\w+)\) and \(height <= (\w+)\)\);/.exec(
        css,
      )
    expect(squat).not.toBeNull()
    const [, from, to, tall] = squat ?? []
    expect(SMALL_PLATE).toBe(
      `(width < ${String(from)}), (width < ${String(to)}) and (height <= ${String(tall)})`,
    )
  })
})

describe('copy guard', () => {
  it('never uses a middle dot as a separator in UI text', () => {
    const offenders = sources(SRC).flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .flatMap((line, index) => {
          const code = line.trim()
          const comment =
            code.startsWith('//') ||
            code.startsWith('*') ||
            code.startsWith('/*') ||
            code.startsWith('{/*')
          return !comment && / · /.test(code)
            ? [`${path.slice(SRC.length)}:${String(index + 1)}`]
            : []
        }),
    )
    expect(offenders).toEqual([])
  })
})

describe('KaTeX guard', () => {
  it('uses single backslashes in double-quoted JSX attributes', () => {
    // JSX attributes do no escape processing: "\\mathbf" renders as text.
    const offenders = sources(SRC)
      .filter((path) => path.endsWith('.tsx'))
      .flatMap((path) =>
        readFileSync(path, 'utf8')
          .split('\n')
          .flatMap((line, index) =>
            /\w="[^"]*\\\\[a-zA-Z]/.test(line)
              ? [`${path.slice(SRC.length)}:${String(index + 1)}`]
              : [],
          ),
      )
    expect(offenders).toEqual([])
  })
})

describe('copy of the migrated figures', () => {
  // Every quoted string of a migrated source that reads as a sentence.
  const QUOTED = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g

  it.each(MIGRATED_SOURCES)('%s holds no forbidden copy', (path) => {
    const sentences = (
      readFileSync(join(SRC, path), 'utf8').match(QUOTED) ?? []
    )
      .map((quoted) => quoted.slice(1, -1).replaceAll('\\\\', '\\'))
      // Interpolations are code, and a string without a space is not copy.
      .map((text) => text.replaceAll(/\$\{[^}]*\}/g, '0'))
      .filter((text) => text.includes(' '))
    expect(sentences.length).toBeGreaterThan(5)
    expect(copyReport(sentences)).toEqual([])
  })

  // A sentence built in code is read in every branch, rendered or not: an
  // edit that drops one `$` leaves the rest of it set as a formula.
  it.each(MIGRATED_SOURCES)('%s pairs the $ of every sentence', (path) => {
    const source = readFileSync(join(SRC, path), 'utf8')
    const plain = (
      source.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g) ?? []
    ).map((quoted) => quoted.slice(1, -1).replaceAll('\\\\', '\\'))
    const sentences = [...templateSkeletons(source), ...plain].filter(
      (text) => text.includes('$') && text.includes(' '),
    )
    expect(
      sentences.flatMap((text) =>
        delimiterFaults(text).map(
          (fault) => `${fault}: «${text.slice(0, 70)}»`,
        ),
      ),
    ).toEqual([])
    expect(formulaReport(sentences.flatMap(inlineFormulas))).toEqual([])
  })
})
