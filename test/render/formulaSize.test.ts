/**
 * How large formulas are taken to be: by KaTeX's own layout, and in the
 * nodes that hold them.
 */
import { afterEach, describe, expect, it } from 'vitest'
import katex from 'katex'
import { katexAdapter, picture, point, setDefaultMathRenderer, basicShapes, type MathRenderer } from '../../src'
import { layered } from '../../src/layout'
import { Node } from '../../src/node/Node'
import { nodeMathJax } from '../../scripts/mathjax-node'

afterEach(() => setDefaultMathRenderer(undefined))

const math = katexAdapter(katex)
const fixed: MathRenderer = { renderToString: (tex) => `<i>${tex}</i>`, measure: () => ({ width: 40, height: 30, depth: 5 }) }

describe('katexAdapter.measure, without a browser', () => {
  // Widths Chrome gave with KaTeX 0.16.28 and its fonts, em.
  it.each([
    ['\\theta', 0.6],
    ['\\operatorname{coker} a', 3.63],
    ['\\frac{QK^{\\mathsf T}}{\\sqrt{d_k}}', 2.21],
    ['\\begin{pmatrix}1&0\\\\0&1\\end{pmatrix}', 4.2],
    ['\\sqrt[3]{x+1}', 3.75],
    ['\\text{if } x>0', 3.92],
    ['\\mathbf{W}\\mathbf{x}+\\mathbf{b}', 4.43],
    ['\\xrightarrow{f}', 1.78],
    ['\\Large x', 1],
    ['\\widehat{ABC}', 2.78],
    ['12345.678', 5.18],
  ])('%s is as wide as in Chrome', (tex, em) => {
    expect(math.measure!(tex, { fontSize: 100 })!.width / 100).toBeCloseTo(em, 1)
  })

  it('grows with the font, and is as high as a line of text at least', () => {
    const [small, large] = [10, 20].map((fontSize) => math.measure!('x^2', { fontSize })!)
    expect(large!.width).toBeCloseTo(2 * small!.width)
    expect(math.measure!('a', { fontSize: 20 })!.height).toBeCloseTo(25)
    expect(math.measure!('\\frac{\\frac ab}{\\frac cd}', { fontSize: 20 })!.height).toBeGreaterThan(35)
  })

  it('reads the macros it is given, and does not write to them', () => {
    const macros = { '\\R': '\\mathbb{R}' }
    expect(math.measure!('\\R', { macros })!.width).toBeCloseTo(math.measure!('\\mathbb{R}')!.width)
    math.measure!('\\gdef\\S{x}\\S', { macros })
    expect(macros).toEqual({ '\\R': '\\mathbb{R}' })
  })

  it('gives no size for a tree it cannot read, and none without one', () => {
    const renderToString = () => ''
    for (const tree of [undefined, null, {}, { children: [], height: NaN, depth: 0 }]) {
      expect(katexAdapter({ renderToString, __renderToDomTree: () => tree }).measure!('x')).toBeUndefined()
    }
    const thrower = katexAdapter({ renderToString, __renderToDomTree: () => { throw new Error('no') } })
    expect(thrower.measure!('x')).toBeUndefined()
  })
})

describe('a node with a formula', () => {
  const width = (n: Node | undefined) => n!.width

  it('fits the formula, not its TeX', () => {
    for (const mathRenderer of [math, nodeMathJax()]) {
      const tex = '\\operatorname{coker} a'
      const pic = picture({ shapes: basicShapes, mathRenderer }).node('A', { at: point(0, 0), text: tex, math: true })
      expect(width(pic.getNode('A'))).toBeCloseTo(mathRenderer.measure!(tex, { fontSize: 14 })!.width + 8)
    }
  })

  it('takes the renderer of its options, its picture, the page, in that order', () => {
    setDefaultMathRenderer(math)
    const at = point(0, 0)
    const long = 'x+y+z+w'
    expect(width(new Node({ text: `$${long}$`, mathRenderer: fixed }))).toBe(48)
    expect(width(picture({ mathRenderer: fixed }).node('A', { at, text: `$${long}$` }).getNode('A'))).toBe(48)
    expect(width(new Node({ text: `$${long}$` }))).toBeCloseTo(math.measure!(long)!.width + 8)
    expect(width(layered({ nodeOptions: { mathRenderer: fixed } }).node('A', { text: `$${long}$` }).build().nodes[0])).toBe(48)
  })

  it('without a renderer has the size of the TeX, which is what is painted', () => {
    expect(new Node({ text: '$\\alpha$' }).width).toBe(new Node({ text: '$\\alpha$', width: undefined }).width)
    expect(new Node({ text: '$\\alpha$' }).width).toBeGreaterThan(new Node({ text: '$\\alpha$', mathRenderer: math }).width)
  })

  it('keeps its size when moved, whatever the page has by then', () => {
    const node = new Node({ text: '$x+y+z$', mathRenderer: fixed })
    setDefaultMathRenderer(math)
    const moved = node.moveTo(point(50, 50))
    expect(moved.textBlock).toEqual(node.textBlock)
  })

  it('has its base on the baseline of the formula', () => {
    const node = new Node({ at: point(0, 0), text: '$x$', mathRenderer: fixed })
    // 30 high about the centre, 5 of it under the baseline
    expect(node.anchor('base').y).toBe(10)
  })

  it('is as high as one with text', () => {
    expect(new Node({ text: '$x$', mathRenderer: math }).height).toBeCloseTo(new Node({ text: 'x' }).height)
  })

  it('keeps lines with tall formulas apart', () => {
    // 30 high on its baseline's 5: 25 up, 5 down, and text 4.55 down
    const pic = picture({ mathRenderer: fixed }).node('A', { at: point(0, 0), text: 'a $x$\nb $y$' })
    const baselines = [...pic.toSVG({ width: 9, height: 9 }).matchAll(/<text[^>]*\sy="([-\d.]+)"/g)].map((m) => Number(m[1]))
    expect(baselines[1]! - baselines[0]!).toBeCloseTo(30)
    expect(pic.getNode('A')!.textBlock.height).toBeCloseTo(60)
    expect(pic.getNode('A')!.anchor('base').y).toBeCloseTo(baselines[1]!)
  })

  it('stands TeX that the renderer throws on', () => {
    const mathRenderer: MathRenderer = { renderToString: () => '', measure: () => { throw new Error('no') } }
    expect(new Node({ text: '$\\bad$', mathRenderer }).width).toBeGreaterThan(20)
  })
})
