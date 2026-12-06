/**
 * What a worked problem keeps open beside the step being read: literal
 * pieces of its statement and the results of earlier parts. Nothing here
 * rewrites a statement. A part may only point at it.
 */
import type {
  ProblemBlock,
  ProblemPartRecord,
  WorkedProblemRecord,
} from '@/domain/types.ts'

/**
 * The pieces of the statement a part relies on, in the order it lists them,
 * or `null` when it names none and the whole statement is shown.
 */
export function statementExcerpt(
  problem: WorkedProblemRecord,
  part: ProblemPartRecord,
): ReadonlyArray<ProblemBlock> | null {
  if (part.uses === undefined) {
    return null
  }
  return part.uses.flatMap((use): Array<ProblemBlock> => {
    if (typeof use === 'string') {
      return [{ kind: 'text', content: use }]
    }
    const block = problem.statement[use]
    return block === undefined ? [] : [block]
  })
}

/** The earlier parts whose results a part builds on, as it names them. */
export function earlierParts(
  problem: WorkedProblemRecord,
  part: ProblemPartRecord,
): ReadonlyArray<ProblemPartRecord> {
  return (part.after ?? []).flatMap((label) => {
    const found = problem.parts.find((other) => other.label === label)
    return found === undefined ? [] : [found]
  })
}

/**
 * Everything wrong with the pointers of a problem, in words. An empty list
 * means every quoted sentence is in the statement letter for letter, every
 * block exists, and every part only builds on parts that come before it.
 */
export function excerptFaults(
  problem: WorkedProblemRecord,
): ReadonlyArray<string> {
  const texts = problem.statement.flatMap((block) =>
    block.kind === 'text' ? [block.content] : [],
  )
  return problem.parts.flatMap((part, index) => {
    const where = `${problem.id} part ${part.label}`
    const uses = (part.uses ?? []).flatMap((use) => {
      if (typeof use === 'number') {
        return problem.statement[use] === undefined
          ? [`${where}: the statement has no block ${String(use)}`]
          : []
      }
      return texts.some((text) => text.includes(use))
        ? []
        : [`${where}: not in the statement, word for word: «${use}»`]
    })
    const earlier = problem.parts.slice(0, index).map((other) => other.label)
    const after = (part.after ?? []).flatMap((label) =>
      earlier.includes(label)
        ? []
        : [`${where}: builds on part ${label}, which does not come before it`],
    )
    return [...uses, ...after]
  })
}
