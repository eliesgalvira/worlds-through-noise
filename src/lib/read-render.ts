/**
 * A server render read as a visitor would read it: the words between the
 * tags, the accessible names and the formulas. The tests of the figures and
 * of the cover hold what they find here to the copy rules.
 */

/** The text of a render with its character references resolved. */
export function decoded(text: string): string {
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
export function withoutMath(html: string): string {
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
export function readable(html: string): ReadonlyArray<string> {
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
export function formulasIn(html: string): ReadonlyArray<string> {
  return Array.from(
    html.matchAll(
      /<annotation encoding="application\/x-tex">([^<]*)<\/annotation>/g,
    ),
    (match) => decoded(match[1] ?? ''),
  )
}

/** The visible words of a render in one string, formulas taken out. */
export function visibleText(html: string): string {
  return decoded(withoutMath(html).replaceAll(/<[^>]+>/g, ''))
}

/** Every element with the slider role, as its opening tag. */
export function sliders(html: string): ReadonlyArray<string> {
  return html.match(/<[a-z]+[^>]*role="slider"[^>]*>/g) ?? []
}
