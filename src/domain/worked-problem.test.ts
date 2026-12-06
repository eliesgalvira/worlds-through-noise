import { describe, expect, it } from 'vitest'
import { lessons } from '@/content/lessons.ts'
import type { WorkedProblemRecord } from '@/domain/types.ts'
import {
  earlierParts,
  excerptFaults,
  statementExcerpt,
} from '@/domain/worked-problem.ts'

const problem: WorkedProblemRecord = {
  id: 'wp-sample',
  source: 'A sample sheet',
  title: 'A sample problem',
  why: 'To test the pointers.',
  statement: [
    {
      kind: 'text',
      content:
        'A sensor reads $x = A + w$. The noise $w$ has power $\\sigma^2$.',
    },
    { kind: 'math', content: 'x = A + w' },
  ],
  parts: [
    {
      label: 'a',
      prompt: 'Estimate $A$.',
      steps: [{ title: 'Average', body: 'Take the mean.' }],
      answer: { sentence: 'The mean.', latex: '\\hat{A} = \\bar{x}' },
    },
    {
      label: 'b',
      prompt: 'Find its variance.',
      uses: ['The noise $w$ has power $\\sigma^2$.', 1],
      after: ['a'],
      steps: [{ title: 'Divide', body: 'By the number of samples.' }],
      answer: { sentence: 'It falls as $1/N$.' },
    },
  ],
}
const [first, second] = problem.parts

describe('statementExcerpt', () => {
  it('shows the whole statement when a part names nothing', () => {
    expect(first && statementExcerpt(problem, first)).toBeNull()
  })

  it('returns the named pieces, in the order the part lists them', () => {
    expect(second && statementExcerpt(problem, second)).toEqual([
      { kind: 'text', content: 'The noise $w$ has power $\\sigma^2$.' },
      { kind: 'math', content: 'x = A + w' },
    ])
  })
})

describe('earlierParts', () => {
  it('finds the parts a part builds on', () => {
    expect(first && earlierParts(problem, first)).toEqual([])
    expect(second && earlierParts(problem, second)).toEqual([first])
  })
})

describe('excerptFaults', () => {
  it('accepts literal quotes, real blocks and earlier parts', () => {
    expect(excerptFaults(problem)).toEqual([])
  })

  it('refuses a paraphrase of the statement', () => {
    const faults = excerptFaults({
      ...problem,
      parts: problem.parts.map((part) =>
        part.label === 'b'
          ? { ...part, uses: ['The noise has power $\\sigma^2$.'] }
          : part,
      ),
    })
    expect(faults).toHaveLength(1)
    expect(faults[0]).toContain('word for word')
  })

  it('refuses a block the statement does not have', () => {
    const faults = excerptFaults({
      ...problem,
      parts: problem.parts.map((part) =>
        part.label === 'b' ? { ...part, uses: [2] } : part,
      ),
    })
    expect(faults).toEqual(['wp-sample part b: the statement has no block 2'])
  })

  it('refuses to build on a part that comes later', () => {
    const faults = excerptFaults({
      ...problem,
      parts: problem.parts.map((part) =>
        part.label === 'a' ? { ...part, after: ['b'] } : part,
      ),
    })
    expect(faults).toHaveLength(1)
    expect(faults[0]).toContain('does not come before it')
  })
})

describe('the worked problems of every lesson', () => {
  it.each(lessons.flatMap((lesson) => lesson.workedProblems))(
    '$id points only at its own statement and at earlier parts',
    (workedProblem) => {
      expect(excerptFaults(workedProblem)).toEqual([])
    },
  )
})
