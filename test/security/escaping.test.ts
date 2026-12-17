// @vitest-environment jsdom
/**
 * Hostile strings wherever a caller's text, ids, classes, attribute
 * values and colours reach the output, through toSVG and through mount.
 * The string must parse as XML; nothing may be added to it (no element,
 * no `on…` attribute, no CSS declaration of the caller's); text comes
 * back as given, less what XML cannot hold; and the string and the DOM
 * agree. A failure names the seed that reproduces it.
 */
import katex from 'katex'
import { afterEach, describe, expect, it } from 'vitest'
import { JikzError, setWarningHandler } from '../../src/core/errors'
import { point } from '../../src/core/Point'
import { path } from '../../src/path/Path'
import { textAlongPath } from '../../src/path/TextPath'
import { picture, type Picture } from '../../src/picture/Picture'
import { katexAdapter, setDefaultMathRenderer } from '../../src/render/MathRenderer'
import { fillPatterns } from '../../src/render/patterns'
import { random, seeds, type Random } from '../invariants/random'

/** What XML cannot hold, as SVGBuilder drops it. */
const NOT_XML = /[\0-\x08\v\f\x0e-\x1f￾￿\p{Cs}]/gu

const HOSTILE = [
  '<', '>', '&', '"', "'", ']]>', '<!--', '-->', '<script>alert(1)</script>', '</svg>', '"/><script>alert(1)</script>',
  '&amp;', '&#x3c;', '&lt;', '<![CDATA[', '<?xml', 'javascript:alert(1)', ' onload=alert(1) ',
  '\u0000', '\u0001', '\u0008', '\u000b', '\u000c', '\u001f', '\u007f', '\u0085', '\ud800', '\udfff', '￾', '￿',
  ' ', '‮', '﻿', '😀', 'é', '\t', '\r', '  ',
  'a', 'Z', '1', ' ', '%', '#', '{', '}', '(', ')', ';', ':', '/', '=', '`', '*',
]
/** Hostile text with none of what a label reads itself: `$`, `\`, line breaks. */
const text = (r: Random, most = 8) => Array.from({ length: r.int(1, most) }, () => r.pick(HOSTILE)).join('')
const lines = (r: Random) => Array.from({ length: r.int(1, 8) }, () => r.pick([...HOSTILE, '\n', '\r\n', '$', '\\'])).join('')
const COLOUR = ['red', '#fff', 'rgb(1,2,3)', ';', ':', ';background-image:url(https://example.invalid/x)', '"', "'", '<', '>', '&', '{', '}', '/*', '*/', '\\', '\u0000', '(', ')', ' ', 'expression(alert(1))', '"/><script>alert(1)</script>']
const colour = (r: Random) => Array.from({ length: r.int(1, 4) }, () => r.pick(COLOUR)).join('')

const parse = (svg: string) => new DOMParser().parseFromString(svg, 'image/svg+xml')
const tree = (n: Node): unknown =>
  n.nodeType === Node.TEXT_NODE
    ? n.textContent
    : {
        name: (n as Element).localName,
        ns: (n as Element).namespaceURI,
        attrs: Object.fromEntries([...(n as Element).attributes].map((a) => [a.name, a.value])),
        children: [...n.childNodes].filter((c) => c.nodeType !== Node.COMMENT_NODE).map(tree),
      }

/** Nothing the caller's strings could have added. */
function nothingAdded(doc: Document | Element) {
  const all = [...doc.querySelectorAll('*')]
  expect(all.filter((e) => e.localName === 'script').length, 'a script element').toBe(0)
  for (const e of all) {
    for (const a of e.attributes) {
      expect(a.name, `<${e.localName}> ${a.name}`).not.toMatch(/^on/i)
      if (/^(xlink:)?href$|^src$/.test(a.name)) expect(a.value, `<${e.localName}> ${a.name}`).not.toMatch(/^\s*(javascript|vbscript|data):/i)
      if (a.name === 'style') expect(a.value, `<${e.localName}> style`).not.toMatch(/background-image\s*:/)
    }
  }
}

/** The same picture as a string and as DOM: one tree, nothing added. */
function check(pic: Picture, title?: string, desc?: string) {
  const svg = pic.toSVG({ fit: true, title, desc })
  const doc = parse(svg)
  expect(doc.querySelector('parsererror')?.textContent ?? null, svg.slice(0, 400)).toBeNull()
  nothingAdded(doc)
  const div = document.createElement('div')
  pic.mount(div, { fit: true, title, desc })
  expect(tree(div.firstElementChild!)).toEqual(tree(doc.documentElement))
  return doc
}

const kept = (s: string) => s.replace(NOT_XML, '')
const texts = (doc: Document) => [...doc.querySelectorAll('text, tspan, textPath')].map((e) => e.textContent)
let warnings: string[] = []
setWarningHandler((m) => warnings.push(m))
afterEach(() => {
  setDefaultMathRenderer(undefined)
  warnings = []
})

describe('hostile text', () => {
  it.each(seeds(300))('seed %i: in nodes, labels, pins, edges, free text and text on a path', (seed) => {
    const r = random(seed)
    const s = Array.from({ length: 7 }, () => text(r))
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: s[0], labels: [{ text: s[1] }], pins: [{ text: s[2], at: 'south' }] })
    pic.node('b', { at: point(200, 80), text: s[3] })
    pic.edge('a', 'b', { label: s[4] })
    pic.text(point(0, 150), s[5])
    pic.draw(textAlongPath(path().moveTo(0, 200).lineTo(300, 200), s[6]!))
    const doc = check(pic)
    // Each comes back whole, less what XML cannot hold. A label's text
    // is trimmed of the spaces round it, as TikZ's is.
    const out = texts(doc)
    for (const t of s) expect(out, JSON.stringify(t)).toContain(kept(t))
  })

  it.each(seeds(200))('seed %i: in a title and a description, line breaks and all', (seed) => {
    const r = random(seed)
    const [title, desc] = [lines(r), lines(r)]
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: 'a' })
    const doc = check(pic, title, desc)
    expect(doc.querySelector('title')?.textContent).toBe(kept(title))
    expect(doc.querySelector('desc')?.textContent).toBe(kept(desc))
  })

  it.each(seeds(200))('seed %i: as an id, a class and attribute values', (seed) => {
    const r = random(seed)
    const [id, cls, data, aria] = [text(r), text(r), lines(r), lines(r)]
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: 'a', id, className: cls, attributes: { 'data-v': data, 'aria-label': aria } })
    pic.draw(path().moveTo(0, 0).lineTo(9, 9), { id: `${id}2`, attributes: { 'data-v': data } })
    const doc = check(pic)
    const el = doc.querySelector('[data-v]')!
    expect(el.getAttribute('data-v')).toBe(kept(data))
    expect(el.getAttribute('aria-label')).toBe(kept(aria))
    expect(el.getAttribute('id')).toBe(kept(id))
  })
})

describe('hostile colours', () => {
  it.each(seeds(300))('seed %i: in strokes, fills, text, tips, gradients, patterns, shadows and formulas', (seed) => {
    const r = random(seed)
    const c = Array.from({ length: 10 }, () => colour(r))
    setDefaultMathRenderer(katexAdapter(katex))
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: 'a $x^2$ b', style: { fill: c[0], stroke: c[1], dropShadow: { offsetX: 2, offsetY: 2, blur: 2, color: c[2]! } }, textStyle: { fill: c[3] } })
    pic.node('b', { at: point(200, 80), text: '$\\alpha$', style: { gradient: { type: 'linear', stops: [{ offset: 0, color: c[4]! }, { offset: 1, color: c[5]! }] } } })
    pic.edge('a', 'b', { arrowEnd: { tip: 'stealth', color: c[6], fill: c[7] }, style: { stroke: c[8] } })
    pic.draw(path().moveTo(0, 150).lineTo(60, 150).lineTo(60, 190).close(), { style: { fillPattern: { pattern: fillPatterns.dots, color: c[9] } } })
    check(pic)
  })
})

describe('hostile formulas', () => {
  /** TeX that tries to reach markup, links, styles and scripts, broken or not. */
  const TEX = ['x', '^', '_', '{', '}', '\\frac{a}{b}', '\\text{', '<script>', '</span>', '"', "'", '&', '<', '>',
    '\\href{javascript:alert(1)}{x}', '\\url{javascript:alert(1)}', '\\htmlClass{x}{y}',
    '\\htmlStyle{background-image:url(https://example.invalid/)}{y}', '\\includegraphics{https://example.invalid/x.png}',
    '\\color{red;background-image:url(https://example.invalid/)}{x}', '\\def\\a{\\a}\\a', '\u0000', '\u0001', '\ud800',
    '\\unknown', '%', '#', '~', ' ']
  const tex = (r: Random) => Array.from({ length: r.int(1, 6) }, () => r.pick(TEX)).join('')

  it.each(seeds(200))('seed %i: KaTeX sets them in HTML that adds nothing', (seed) => {
    const r = random(seed)
    setDefaultMathRenderer(katexAdapter(katex))
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: `a $${tex(r)}$ b` })
    pic.node('b', { at: point(0, 60), text: `$${tex(r)}$` })
    const doc = check(pic)
    expect(doc.querySelectorAll('a, img, iframe, object, embed').length).toBe(0)
  })

  it.each(seeds(60))('seed %i: MathJax sets them in SVG that adds nothing', async (seed) => {
    const { nodeMathJax } = await import('../../scripts/mathjax-node')
    const r = random(seed)
    setDefaultMathRenderer(nodeMathJax())
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: `a $${tex(r)}$ b` })
    const doc = check(pic)
    expect(doc.querySelectorAll('a, image, foreignObject').length).toBe(0)
  })
})

describe('hostile names', () => {
  const NAME =['a', 'Z', 'on', 'click', '-', '.', '_', ':', '1', ' ', '"', '=', '>', '/', '<', "'", '\u0000', 'é', 'xmlns', 'href']
  it.each(seeds(300))('seed %i: an attribute is a name, or nothing is drawn', (seed) => {
    const r = random(seed)
    const name = Array.from({ length: r.int(1, 5) }, () => r.pick(NAME)).join('')
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: 'a', attributes: { [name]: 'v' } })
    let svg: string
    try {
      svg = pic.toSVG()
    } catch (e) {
      expect(e).toBeInstanceOf(JikzError)
      expect(() => pic.mount(document.createElement('div'))).toThrow(JikzError)
      return
    }
    const doc = parse(svg)
    expect(doc.querySelector('parsererror')?.textContent ?? null, `${JSON.stringify(name)}: ${svg.slice(0, 300)}`).toBeNull()
    // Still SVG, every element of it: a namespace of the caller's would take it out.
    for (const e of doc.querySelectorAll('*')) expect(e.namespaceURI, JSON.stringify(name)).toBe('http://www.w3.org/2000/svg')
  })
})
