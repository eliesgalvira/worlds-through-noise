/**
 * A library of books for the first figure of the processes lesson: each
 * book is one realization x(n, S_k) of a zero-mean Gaussian process, a row
 * of numbers indexed by the page n. Three processes are built from the same
 * draws, so that changing the process changes one condition and nothing
 * else:
 *   white   x = w(n)                 the same law on every page,
 *   burst   x = a(n) w(n)            a spread that swells with the page,
 *   offset  x = 0.8 B_S + 0.6 w(n)   the same law on every page, but every
 *                                    book keeps a level B_S of its own.
 */
import { chi2TailInv, gaussian, makeRng } from '@/domain/math/kernel.ts'

export type ProcessKind = 'white' | 'burst' | 'offset'

export type Library = ReadonlyArray<ReadonlyArray<number>>

export type LibraryDraws = {
  /** Unit white Gaussian noise, one row per book. */
  readonly white: Library
  /** One unit Gaussian per book: the level it keeps in the offset process. */
  readonly levels: ReadonlyArray<number>
}

export function drawLibrary(
  seed: number,
  books: number,
  pages: number,
): LibraryDraws {
  const rng = makeRng(seed)
  const white = Array.from({ length: books }, () =>
    Array.from({ length: pages }, () => gaussian(rng)),
  )
  const levels = Array.from({ length: books }, () => gaussian(rng))
  return { white, levels }
}

/** Share of the offset process that is the book's own level, and the rest. */
const LEVEL_GAIN = 0.8
const NOISE_GAIN = 0.6

/** The loudness of the burst on page n: quiet edges, a swell near page 62. */
export function burstEnvelope(page: number): number {
  return 0.35 + 1.9 * Math.exp(-(((page - 62) / 16) ** 2))
}

/** The books of one process, built from the shared draws. */
export function libraryOf(kind: ProcessKind, draws: LibraryDraws): Library {
  if (kind === 'white') {
    return draws.white
  }
  if (kind === 'burst') {
    return draws.white.map((book) =>
      book.map((value, page) => value * burstEnvelope(page)),
    )
  }
  return draws.white.map((book, index) =>
    book.map(
      (value) => LEVEL_GAIN * (draws.levels[index] ?? 0) + NOISE_GAIN * value,
    ),
  )
}

/** The law: the standard deviation the rule gives page n. Its mean is 0. */
export function lawSpread(kind: ProcessKind, page: number): number {
  return kind === 'burst' ? burstEnvelope(page) : 1
}

/**
 * The law of a time average: the standard deviation of the average of one
 * book over its `pages` pages. For the offset process it does not shrink
 * with the length of the book, because the level of the book never averages
 * out.
 */
export function lawRowAverageSpread(kind: ProcessKind, pages: number): number {
  if (kind === 'offset') {
    return Math.sqrt(LEVEL_GAIN ** 2 + NOISE_GAIN ** 2 / pages)
  }
  let total = 0
  for (let page = 0; page < pages; page += 1) {
    total += lawSpread(kind, page) ** 2
  }
  return Math.sqrt(total) / pages
}

export type ColumnStats = {
  readonly mean: number
  /** Sample standard deviation, with the divisor K − 1. */
  readonly spread: number
}

function statsOf(values: ReadonlyArray<number>): ColumnStats {
  const count = values.length
  const mean = values.reduce((total, value) => total + value, 0) / count
  const squares = values.reduce(
    (total, value) => total + (value - mean) ** 2,
    0,
  )
  return { mean, spread: Math.sqrt(squares / Math.max(count - 1, 1)) }
}

/** What the books say on one page: a cut down the column. */
export function column(library: Library, page: number): Array<number> {
  return library.map((book) => book[page] ?? 0)
}

export function columnStats(library: Library, page: number): ColumnStats {
  return statsOf(column(library, page))
}

/** The average of one book along its pages. */
export function rowAverage(library: Library, book: number): number {
  const row = library[book] ?? []
  return (
    row.reduce((total, value) => total + value, 0) / Math.max(row.length, 1)
  )
}

/** The spread of the time averages of all the books. */
export function rowAverageStats(library: Library): ColumnStats {
  return statsOf(library.map((_, book) => rowAverage(library, book)))
}

/**
 * Where the spread measured across `books` Gaussian values lands, as
 * factors of the true spread: (K − 1) s²/σ² is chi-squared with K − 1
 * degrees of freedom, so s/σ stays between these two factors with
 * probability `coverage`.
 */
export function spreadBand(
  books: number,
  coverage: number,
): { readonly low: number; readonly high: number } {
  const freedom = books - 1
  const tail = (1 - coverage) / 2
  return {
    low: Math.sqrt(chi2TailInv(1 - tail, freedom) / freedom),
    high: Math.sqrt(chi2TailInv(tail, freedom) / freedom),
  }
}

/** Pages whose measured spread leaves the band the law allows. */
export function pagesOutsideBand(
  library: Library,
  kind: ProcessKind,
  coverage: number,
): number {
  const band = spreadBand(library.length, coverage)
  const pages = library[0]?.length ?? 0
  let outside = 0
  for (let page = 0; page < pages; page += 1) {
    const ratio = columnStats(library, page).spread / lawSpread(kind, page)
    if (ratio < band.low || ratio > band.high) {
      outside += 1
    }
  }
  return outside
}
