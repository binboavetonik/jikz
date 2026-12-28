import { describe, it, expect } from 'vitest'
import { splitLabelRuns, isLaTeX, isMixedLabel, labelBody } from '../../src/render/MathRenderer'
import { measureLabel } from '../../src/text/labelLines'
import { labelLines } from '../../src/text/labelLines'
import { measureText } from '../../src/text/measureText'
import { Node } from '../../src/node/Node'
import { picture, point, line, katexAdapter } from '../../src'
import type { MathRenderer } from '../../src/render/MathRenderer'

const fakeMath: MathRenderer = { renderToString: (tex) => `<i>${tex}</i>` }
/** A renderer that can measure: every formula is 20 px wide. */
const measuredMath: MathRenderer = { ...fakeMath, measure: () => ({ width: 20, height: 10 }) }

/** The text runs of a rendered picture, in order. */
const textRuns = (svg: string) =>
  [...svg.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)].map(([, attrs, text]) => {
    const num = (name: string) => Number(new RegExp(`\\s${name}="([-\\d.]+)"`).exec(attrs!)?.[1])
    return { text: text!, attrs: attrs!, x: num('x'), y: num('y') }
  })
/** The centres of a rendered picture's formulas, in order. */
const formulas = (svg: string) =>
  [...svg.matchAll(/<foreignObject([^>]*)>/g)].map(([, attrs]) => {
    const num = (name: string) => Number(new RegExp(`\\s${name}="([-\\d.]+)"`).exec(attrs!)?.[1])
    return { x: num('x') + num('width') / 2, y: num('y') + num('height') / 2 }
  })

describe('splitLabelRuns', () => {
  it('plain text is one text run; one formula is one math run', () => {
    expect(splitLabelRuns('hello')).toEqual([{ kind: 'text', text: 'hello' }])
    expect(splitLabelRuns('$x^2$')).toEqual([{ kind: 'math', tex: 'x^2', displayMode: false }])
    expect(splitLabelRuns('$$\\sum_i$$')).toEqual([{ kind: 'math', tex: '\\sum_i', displayMode: true }])
  })

  it('without a `$` a label is text, whatever backslashes it has', () => {
    for (const text of ['\\alpha', 'C:\\temp\\new', '\\frac{1}{2}', 'a\\b']) {
      expect(splitLabelRuns(text)).toEqual([{ kind: 'text', text }])
      expect(isLaTeX(text)).toBe(false)
    }
  })

  it('a mixed label splits at the delimiters, dropping nothing', () => {
    expect(splitLabelRuns('CuSO$_4$')).toEqual([
      { kind: 'text', text: 'CuSO' },
      { kind: 'math', tex: '_4', displayMode: false },
    ])
    expect(splitLabelRuns('time $t$ in s')).toEqual([
      { kind: 'text', text: 'time ' },
      { kind: 'math', tex: 't', displayMode: false },
      { kind: 'text', text: ' in s' },
    ])
    expect(splitLabelRuns('$a$$b$')).toEqual([
      { kind: 'math', tex: 'a', displayMode: false },
      { kind: 'math', tex: 'b', displayMode: false },
    ])
    expect(splitLabelRuns('mean $$\\bar x$$ of')).toEqual([
      { kind: 'text', text: 'mean ' },
      { kind: 'math', tex: '\\bar x', displayMode: true },
      { kind: 'text', text: ' of' },
    ])
  })

  it('an unpaired $ is text', () => {
    expect(splitLabelRuns('cost $5')).toEqual([{ kind: 'text', text: 'cost $5' }])
    for (const text of ['a $$ b', '$$$$', '$', '$$x$', 'US$ or CA$']) {
      expect(splitLabelRuns(text), text).toEqual([{ kind: 'text', text }])
    }
    expect(isMixedLabel('cost $5')).toBe(false)
    expect(isMixedLabel('CuSO$_4$')).toBe(true)
    expect(isMixedLabel('$x$')).toBe(false)
  })

  it('prices are not formulas', () => {
    for (const text of ['from $5 to $10', '$5–$10', '$5, $10 or $20', 'A$AP $1']) {
      expect(splitLabelRuns(text), text).toEqual([{ kind: 'text', text }])
    }
    expect(splitLabelRuns('$5 for $n$')).toEqual([
      { kind: 'text', text: '$5 for ' },
      { kind: 'math', tex: 'n', displayMode: false },
    ])
  })

  it('\\$ is a literal dollar sign', () => {
    expect(splitLabelRuns('\\$5')).toEqual([{ kind: 'text', text: '$5' }])
    expect(splitLabelRuns('\\$x\\$')).toEqual([{ kind: 'text', text: '$x$' }])
    expect(splitLabelRuns('\\$5 for $n$')).toEqual([
      { kind: 'text', text: '$5 for ' },
      { kind: 'math', tex: 'n', displayMode: false },
    ])
    // In a formula it is TeX's to read.
    expect(splitLabelRuns('$\\$5$')).toEqual([{ kind: 'math', tex: '\\$5', displayMode: false }])
  })

  it('a label delimited end to end is a formula, whatever its spacing', () => {
    expect(splitLabelRuns('$ x $')).toEqual([{ kind: 'math', tex: ' x ', displayMode: false }])
    expect(splitLabelRuns('$a\n+ b$')).toEqual([{ kind: 'math', tex: 'a\n+ b', displayMode: false }])
    expect(splitLabelRuns('$\\text{if $x$}$')).toEqual([
      { kind: 'math', tex: '\\text{if $x$}', displayMode: false },
    ])
  })

  it('among formulas, a TeX command outside the delimiters is text', () => {
    expect(splitLabelRuns('\\alpha is $x$')).toEqual([
      { kind: 'text', text: '\\alpha is ' },
      { kind: 'math', tex: 'x', displayMode: false },
    ])
  })

  it('labelBody strips the delimiters for measuring', () => {
    expect(labelBody('CuSO$_4$')).toBe('CuSO_4')
    expect(labelBody('$x^2$')).toBe('x^2')
    expect(labelBody('plain')).toBe('plain')
    // A mixed label measures as wide as its body, not its source.
    expect(measureLabel('CuSO$_4$').width).toBeLessThan(measureLabel('CuSO$_4$x').width)
    expect(measureLabel('CuSO$_4$').width).toBe(measureLabel('CuSO_4').width)
  })
})

describe('labelLines', () => {
  const text = (t: string) => ({ kind: 'text', text: t })
  const math = (tex: string) => ({ kind: 'math', tex, displayMode: false })

  it('breaks at \\n, in text only', () => {
    expect(labelLines('angle $a$\nspeed $v$')).toEqual([
      [text('angle '), math('a')],
      [text('speed '), math('v')],
    ])
    expect(labelLines('$a$\n$b$')).toEqual([[math('a')], [math('b')]])
    expect(labelLines('$a\n+ b$')).toEqual([[math('a\n+ b')]])
  })

  it('wraps between words, never inside a formula or a word that holds one', () => {
    expect(labelLines('aa $x + y$ bb', {}, 1)).toEqual([[text('aa')], [math('x + y')], [text('bb')]])
    expect(labelLines('a CuSO$_4$, b', {}, 1)).toEqual([
      [text('a')],
      [text('CuSO'), math('_4'), text(',')],
      [text('b')],
    ])
    expect(labelLines('aa  $x$ bb cc', {}, 1000)).toEqual([[text('aa '), math('x'), text(' bb cc')]])
  })
})

describe('a node with a mixed label', () => {
  it('is sized from the label without its delimiters', () => {
    const mixed = new Node({ text: 'CuSO$_4$' })
    expect(mixed.textBlock).toEqual(measureText('CuSO_4'))
    expect(mixed.shape.width).toBe(measureText('CuSO_4').width + 8)
    expect(mixed.lines).toEqual(['CuSO$_4$'])
    expect(new Node({ text: 'cost \\$5' }).lines).toEqual(['cost $5'])
  })

  it('paints the lines it was sized with', () => {
    const label = 'mass $m$ at speed $v$'
    const node = new Node({ text: label, textWidth: 75 })
    expect(node.lines).toEqual(['mass $m$ at', 'speed $v$'])
    const svg = picture({ mathRenderer: measuredMath })
      .node('A', { at: point(100, 50), text: label, textWidth: 75 })
      .toSVG()
    const runs = textRuns(svg)
    expect(runs.map((r) => r.text)).toEqual(['mass ', ' at', 'speed '])
    // Two lines, 17.5 px apart, centred on the node: baselines 0.3 em
    // under their middles, and formulas of unknown depth on the middles.
    expect(runs.map((r) => r.y)).toEqual([45.45, 45.45, 62.95])
    expect(formulas(svg).map((f) => f.y)).toEqual([41.25, 58.75])
  })

  it('wraps by the width its renderer gives a formula', () => {
    const wide: MathRenderer = { ...fakeMath, measure: () => ({ width: 60, height: 10 }) }
    const options = { text: 'mass $m$ at speed $v$', textWidth: 75 }
    expect(new Node({ ...options, mathRenderer: wide }).lines).toEqual(['mass', '$m$', 'at speed', '$v$'])
  })

  it('follows align, on a block as wide as its widest line', () => {
    const svg = (align: 'left' | 'right') =>
      picture({ mathRenderer: measuredMath })
        .node('A', { at: point(100, 50), text: 'long line $x$\nab $y$', align })
        .toSVG()
    const width = (t: string) => measureText(t).width
    const block = width('long line ') + 20
    const left = textRuns(svg('left'))
    expect(left[0]!.x).toBeCloseTo(100 - block / 2, 4)
    expect(left[1]!.x).toBeCloseTo(100 - block / 2, 4)
    expect(textRuns(svg('right'))[1]!.x).toBeCloseTo(100 + block / 2 - 20 - width('ab '), 4)
  })

  it('keeps the text font, italics included', () => {
    const svg = picture({ mathRenderer: fakeMath })
      .node('A', { at: point(0, 0), text: 'a $x$', textStyle: { fontStyle: 'italic', fontSize: 20 } })
      .toSVG()
    expect(textRuns(svg)[0]!.attrs).toContain('font-style="italic"')
    expect(textRuns(svg)[0]!.attrs).toContain('font-size="20"')
    expect(svg).toMatch(/<foreignObject [^>]*font-size="20"/)
  })
})

describe('math on edges', () => {
  const edge = (label: object) =>
    picture({ mathRenderer: fakeMath })
      .edge(point(0, 0), point(100, 100), { label: { text: '', ...label } })
      .toSVG()

  it('is set at the size of any other edge label', () => {
    for (const text of ['$k$', 'rate $k$']) {
      expect(edge({ text }), text).toMatch(/<foreignObject [^>]*font-size="14"/)
      expect(edge({ text, style: { fontSize: 9 } }), text).toMatch(/<foreignObject [^>]*font-size="9"/)
    }
    expect(textRuns(edge({ text: 'rate $k$' }))[0]!.attrs).toContain('font-size="14"')
  })

  it('slopes with the edge', () => {
    for (const text of ['$k$', 'rate $k$']) {
      expect(edge({ text, sloped: true }), text).toMatch(/<g transform="rotate\(45 /)
      expect(edge({ text }), text).not.toContain('rotate(')
    }
  })

  it('slopes on a drawn path too', () => {
    const svg = picture({ mathRenderer: fakeMath })
      .draw(line(point(0, 0), point(100, 100)), { label: { text: '$k$', pos: 0.5, sloped: true } })
      .toSVG()
    expect(svg).toMatch(/<g transform="rotate\(45 /)
  })
})

describe('placing a mixed label on a point', () => {
  const at = (options: object) =>
    picture({ mathRenderer: measuredMath }).text(point(100, 50), 'ab $x$ cd\nef $y$', options).toSVG()

  it('its anchor sets every line against the point', () => {
    const width = (t: string) => measureText(t).width
    const start = textRuns(at({ anchor: 'west' }))
    expect([start[0]!.x, start[2]!.x]).toEqual([100, 100])
    const end = textRuns(at({ anchor: 'east' }))
    expect(end[1]!.x + width(' cd')).toBeCloseTo(100, 4)
    expect(end[2]!.x + width('ef ') + 20).toBeCloseTo(100, 4)
  })

  it('stands where plain text does', () => {
    const baselines = (anchor: string) => [...new Set(textRuns(at({ anchor })).map((run) => run.y))]
    const line = 17.5
    expect(baselines('center')[0]).toBeCloseTo(50 - line / 2 + 0.3 * 14, 4)
    expect(baselines('base')).toEqual([50 - line, 50]) // the last line's, as a node's
    expect(baselines('north')[0]).toBeCloseTo(50 + 0.7 * 14, 4)
    expect(baselines('south')[1]).toBeCloseTo(50 - 0.2 * 14, 4)
  })
})

describe('placing a label that is one formula on a point', () => {
  const box = { width: 20, height: 10, depth: 2 }
  const at = (options: object, measure: MathRenderer['measure'] = () => box) =>
    formulas(picture({ mathRenderer: { ...fakeMath, measure } }).text(point(100, 50), '$x$', options).toSVG())[0]!

  it('its anchor sets it against the point, like any other text', () => {
    expect(at({})).toEqual({ x: 100, y: 50 })
    expect(at({ anchor: 'west' }).x).toBe(110)
    expect(at({ anchor: 'east' }).x).toBe(90)
  })

  it('has a baseline of its own to put on the point', () => {
    expect(at({ anchor: 'base' }).y + box.height / 2 - box.depth).toBeCloseTo(50, 9)
    expect(at({ anchor: 'north' }).y).toBeGreaterThan(50)
    // Size unknown: centred on the line the baseline belongs to.
    expect(at({ anchor: 'base' }, () => undefined).y).toBeCloseTo(50 - 0.3 * 14, 9)
  })

  it('holds when there is nothing to set it with', () => {
    const svg = picture({ mathRenderer: { renderToString: () => { throw new Error('no') } } })
      .text(point(100, 50), '$x$', { anchor: 'north east' })
      .toSVG()
    expect(svg).toContain('text-anchor="end"')
    expect(svg).toContain('dominant-baseline="hanging"')
  })
})

describe('the baseline of a mixed label', () => {
  const formulaBox = (depth: number | undefined) => {
    const mathRenderer: MathRenderer = { ...fakeMath, measure: () => ({ width: 20, height: 10, depth }) }
    const svg = picture({ mathRenderer }).text(point(100, 50), 'ab $x$').toSVG()
    const middle = formulas(svg)[0]!.y
    return { bottom: middle + 5, middle, baseline: textRuns(svg)[0]!.y }
  }

  it('is shared by a formula whose depth is known', () => {
    for (const depth of [0, 3, -4]) {
      const { bottom, baseline } = formulaBox(depth)
      expect(bottom - depth, `depth ${depth}`).toBeCloseTo(baseline, 4)
    }
  })

  it('a formula of unknown depth is centred on the line', () => {
    expect(formulaBox(undefined).middle).toBe(50)
  })

  it("is where the node's base anchor is", () => {
    const pic = picture({ mathRenderer: measuredMath }).node('A', { at: point(100, 50), text: 'ab $x$' })
    expect(textRuns(pic.toSVG())[0]!.y).toBeCloseTo((pic.resolve('A.base') as { y: number }).y, 4)
  })
})

describe('the room a formula gets between its neighbours', () => {
  const gap = (mathRenderer: MathRenderer | undefined, tex: string) => {
    const [before, after] = textRuns(picture({ mathRenderer }).text(point(0, 0), `a$${tex}$b`).toSVG()).filter(
      (r) => r.text === 'a' || r.text === 'b'
    )
    return after!.x - before!.x - measureText('a').width
  }

  it('is what the renderer measured, where it measures', () => {
    expect(gap(measuredMath, '\\theta')).toBeCloseTo(20, 4)
  })

  it('is about the glyphs, not the TeX source, where it does not', () => {
    // KaTeX has nothing to measure with outside a browser.
    const headless = katexAdapter({ renderToString: (tex) => tex })
    expect(gap(headless, '\\theta')).toBeLessThan(15)
    expect(gap(headless, '\\theta')).toBeGreaterThan(7)
    expect(gap(headless, '\\sin\\theta')).toBeGreaterThan(gap(headless, '\\theta'))
    expect(gap(headless, 'x \\le y')).toBeGreaterThan(gap(headless, 'xy'))
  })

  it('is the TeX itself with no renderer, which paints it without the $s', () => {
    const svg = picture().text(point(0, 0), 'angle $\\theta$ up').toSVG()
    expect(textRuns(svg).map((r) => r.text)).toEqual(['angle ', '\\theta', ' up'])
    expect(gap(undefined, '\\theta')).toBeCloseTo(measureText('\\theta', { fontFamily: 'serif' }).width, 4)
  })
})

describe('mixed labels through the picture', () => {
  it('a node, an edge label and bare text all set the runs and leak no $', () => {
    const pic = picture({ mathRenderer: fakeMath })
    pic.node('A', { at: point(40, 40), text: 'CuSO$_4$' })
    pic.node('B', { at: point(160, 40), text: 'H$_2$O' })
    pic.edge('A', 'B', { label: { text: 'rate $k$' } })
    pic.text(point(100, 100), 'speed $v$ in m/s')
    const svg = pic.toSVG()
    expect(svg).not.toContain('$')
    for (const tex of ['_4', '_2', 'k', 'v']) expect(svg).toContain(`<i>${tex}</i>`)
    for (const text of ['CuSO', 'H', 'O', 'rate ', 'speed ', ' in m/s']) expect(svg).toContain(`>${text}<`)
  })
})
