import { describe, expect, it } from 'vitest'
import {
  burstEnvelope,
  column,
  columnStats,
  drawLibrary,
  lawRowAverageSpread,
  lawSpread,
  libraryOf,
  pagesOutsideBand,
  rowAverage,
  rowAverageStats,
  spreadBand,
} from '@/domain/math/ensemble.ts'

const BOOKS = 28
const PAGES = 96
/** The library the figure opens with. */
const LIBRARY_SEED = 221

describe('the three processes share their draws', () => {
  const draws = drawLibrary(LIBRARY_SEED, BOOKS, PAGES)
  const white = libraryOf('white', draws)
  const burst = libraryOf('burst', draws)
  const offset = libraryOf('offset', draws)

  it('keeps the same books under every process', () => {
    expect(white).toHaveLength(BOOKS)
    expect(white[0]).toHaveLength(PAGES)
    // The burst is the white noise times its envelope, page by page.
    expect(burst[3]?.[62]).toBeCloseTo(
      (white[3]?.[62] ?? 0) * burstEnvelope(62),
      12,
    )
    // The offset process adds one level per book to a quieter noise.
    const book = 5
    const level = draws.levels[book] ?? 0
    expect(offset[book]?.[10]).toBeCloseTo(
      0.8 * level + 0.6 * (white[book]?.[10] ?? 0),
      12,
    )
  })

  it('cuts a column with one value per book', () => {
    expect(column(white, 30)).toHaveLength(BOOKS)
    expect(column(white, 30)[7]).toBe(white[7]?.[30])
  })
})

describe('spreadBand', () => {
  it('is the chi-squared band of a spread measured on 28 values', () => {
    const band = spreadBand(28, 0.95)
    expect(band.low).toBeCloseTo(0.735, 2)
    expect(band.high).toBeCloseTo(1.265, 2)
  })

  it('narrows when more books are polled', () => {
    const few = spreadBand(28, 0.95)
    const many = spreadBand(400, 0.95)
    expect(many.high - many.low).toBeLessThan((few.high - few.low) / 3)
  })

  it('holds about nineteen pages in twenty of white noise, seed after seed', () => {
    let outside = 0
    let pages = 0
    for (let seed = 1; seed <= 60; seed += 1) {
      const library = libraryOf('white', drawLibrary(seed, BOOKS, PAGES))
      outside += pagesOutsideBand(library, 'white', 0.95)
      pages += PAGES
    }
    expect(outside / pages).toBeGreaterThan(0.03)
    expect(outside / pages).toBeLessThan(0.07)
  })
})

describe('two cuts of white noise against two cuts of the burst', () => {
  const draws = drawLibrary(LIBRARY_SEED, BOOKS, PAGES)

  it('measures different spreads on two pages of white noise, both within the band', () => {
    const white = libraryOf('white', draws)
    const band = spreadBand(BOOKS, 0.95)
    const a = columnStats(white, 30).spread
    const b = columnStats(white, 62).spread
    expect(Math.abs(a - b)).toBeGreaterThan(0.05)
    for (const spread of [a, b]) {
      expect(spread).toBeGreaterThan(band.low)
      expect(spread).toBeLessThan(band.high)
    }
  })

  it('measures on the burst a difference no band explains', () => {
    const burst = libraryOf('burst', draws)
    const band = spreadBand(BOOKS, 0.95)
    const quiet = columnStats(burst, 30).spread
    const loud = columnStats(burst, 62).spread
    expect(lawSpread('burst', 62) / lawSpread('burst', 30)).toBeGreaterThan(5)
    // Even the widest quiet page falls short of the narrowest loud one.
    expect(quiet * (band.high / band.low)).toBeLessThan(loud)
  })

  it('still follows the law of the burst page by page', () => {
    const burst = libraryOf('burst', draws)
    expect(pagesOutsideBand(burst, 'burst', 0.95)).toBeLessThan(15)
  })
})

describe('a stationary process whose books keep their own level', () => {
  const draws = drawLibrary(LIBRARY_SEED, BOOKS, PAGES)
  const offset = libraryOf('offset', draws)
  const white = libraryOf('white', draws)

  it('has the same law on every page as white noise', () => {
    expect(lawSpread('offset', 5)).toBe(1)
    expect(lawSpread('offset', 80)).toBe(1)
    expect(pagesOutsideBand(offset, 'offset', 0.95)).toBeLessThan(8)
  })

  it('keeps each page in the band nineteen times in twenty, over many libraries', () => {
    // The pages of one library share the levels of its books, so they leave
    // the band together: the share only settles across libraries.
    let outside = 0
    let pages = 0
    for (let seed = 1; seed <= 200; seed += 1) {
      const library = libraryOf('offset', drawLibrary(seed, BOOKS, PAGES))
      outside += pagesOutsideBand(library, 'offset', 0.95)
      pages += PAGES
    }
    expect(outside / pages).toBeGreaterThan(0.02)
    expect(outside / pages).toBeLessThan(0.09)
  })

  it('settles each book on its own level, not on the mean of the library', () => {
    for (const book of [0, 6, 20]) {
      const level = 0.8 * (draws.levels[book] ?? 0)
      expect(Math.abs(rowAverage(offset, book) - level)).toBeLessThan(0.2)
    }
    // The time averages are spread as the law says: far wider than for
    // white noise, whose time averages all crowd around zero.
    expect(lawRowAverageSpread('offset', PAGES)).toBeCloseTo(0.802, 2)
    expect(lawRowAverageSpread('white', PAGES)).toBeCloseTo(
      1 / Math.sqrt(96),
      9,
    )
    expect(rowAverageStats(offset).spread).toBeGreaterThan(0.5)
    expect(rowAverageStats(white).spread).toBeLessThan(0.2)
  })
})
