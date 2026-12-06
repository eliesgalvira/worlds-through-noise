import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MathText } from '@/components/MathText.tsx'

/** The pieces KaTeX will not break, counted in the visible half of its output. */
function pieces(html: string): number {
  const visible = html.slice(html.indexOf('katex-html'))
  return visible.split('class="base"').length - 1
}

describe('MathText', () => {
  it('holds a short formula on one line', () => {
    const html = renderToString(
      <MathText text="The gain $h_{opt} = 1$ subtracts it." />,
    )
    expect(html).toContain('whitespace-nowrap')
  })

  it('lets a long formula break after its relations', () => {
    const html = renderToString(
      <MathText text="$r_x(0) = P + \sigma_w^2, \quad r_x(1) = P\cos\omega_1, \quad r_x(2) = P\cos 2\omega_1$" />,
    )
    expect(html).not.toContain('whitespace-nowrap')
  })

  it('lets a short formula break where it says it may', () => {
    // Thirty-six characters, and wider than a worked step on a small phone.
    const held = renderToString(
      <MathText text="$\hat{x}(n) = a_1 x(n-1) + a_2 x(n-2)$" />,
    )
    expect(held).toContain('whitespace-nowrap')
    const free = renderToString(
      <MathText text="$\hat{x}(n) = \allowbreak {a_1 x(n-1)} + {a_2 x(n-2)}$" />,
    )
    expect(free).not.toContain('whitespace-nowrap')
    // It parts after the relation and after the operator. The braces keep
    // each parenthesis whole, which the bare formula would not.
    expect(pieces(free)).toBe(3)
    expect(pieces(held)).toBe(5)
  })
})
