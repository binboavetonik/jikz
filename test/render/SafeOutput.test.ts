/** Whatever goes in, what comes out is the SVG that was meant. */
import { describe, it, expect } from 'vitest'
import { picture } from '../../src/picture/Picture'
import { point } from '../../src/core/Point'
import { circle } from '../../src/geometry/Circle'
import { rect } from '../../src/geometry/Rectangle'
import { line } from '../../src/geometry/Line'
import { SVGBuilder } from '../../src/render/SVGBuilder'
import { definePattern } from '../../src/render/FillPattern'
import { fillPatterns } from '../../src/render/patterns'
import type { MathRenderer } from '../../src/render/MathRenderer'
import { JikzError } from '../../src/core/errors'

const EVIL = '"/><script>alert(1)</script>'
const box = rect(0, 0, 40, 20)

describe('names and values', () => {
  it('a name of an attribute or an element is a name', () => {
    const b = new SVGBuilder()
    b.el('circle', { r: 0.5, 'onload="alert(1)" x': 1 })
    expect(() => b.toSVG()).toThrow(JikzError)
    expect(() => b.toSVG()).toThrow('is not a name for an SVG element or attribute')
    const c = new SVGBuilder()
    c.el('g><script')
    expect(() => c.toSVG()).toThrow('is not a name')
    const ok = new SVGBuilder()
    ok.el('circle', { 'xml:space': 'preserve', 'data-x.y': 1, _own: 1 })
    expect(() => ok.toSVG()).not.toThrow()
    // No prefix but xml's is declared: one of any other makes no XML.
    const xlink = new SVGBuilder()
    xlink.el('use', { 'xlink:href': '#a' })
    expect(() => xlink.toSVG()).toThrow('"xlink:href": an SVG attribute has no "xlink:" prefix now; write href.')
    const other = new SVGBuilder()
    other.el('g', { 'a:b': 1 })
    expect(() => other.toSVG()).toThrow('has no "a:" prefix')
    const elsewhere = new SVGBuilder()
    elsewhere.el('g', { xmlns: 'http://www.w3.org/1999/xhtml' })
    expect(() => elsewhere.toSVG()).toThrow('an element in a picture is SVG')
  })

  it.each([
    ['gradient stops', { gradient: { type: 'linear', stops: [{ offset: 0, color: EVIL }] } }],
    ['patterns', { fillPattern: { pattern: fillPatterns.dots, color: EVIL, backgroundColor: EVIL } }],
    ['shadows', { dropShadow: { color: EVIL } }],
    ['double lines', { doubleLine: { innerColor: EVIL } }],
    ['plain colours', { stroke: EVIL, fill: EVIL }],
  ] as const)('a colour stays a colour in %s', (_, style) => {
    const svg = picture().draw(box, { style: style as never }).toSVG()
    expect(svg).not.toContain('<script')
    expect(svg).toContain('&quot;/&gt;&lt;script&gt;')
  })

  it('…and in the ink of a formula', () => {
    const mathRenderer: MathRenderer = { renderToString: (tex) => `<b>${tex.length}</b>` }
    const svg = picture({ mathRenderer }).text(point(0, 0), '$x$', { style: { fill: EVIL } }).toSVG()
    expect(svg).toContain('<foreignObject')
    expect(svg).not.toContain('<script')
  })

  it('drops what XML cannot have: control characters and half a pair', () => {
    const svg = picture()
      .text(point(0, 0), 'a\u0000b\u0008c\ud800d 😀', { className: 'x\u0001y' })
      .toSVG()
    expect(svg).toContain('>abcd 😀</text>')
    expect(svg).toContain('class="xy"')
  })

  it('says which element has a coordinate that is not a number', () => {
    expect(() => picture().draw(circle(point(NaN, 0), 5)).toSVG()).toThrow('<circle> would have cx="NaN"')
    expect(() => picture().draw(line(point(0, 0), point(0 / 0, 1))).toSVG()).toThrow('NaN')
  })
})

describe('definitions have their own ids', () => {
  const fills = (...styles: object[]) => {
    const pic = picture()
    for (const style of styles) pic.fill(box, { style: style as never })
    return new Set([...pic.toSVG().matchAll(/fill="url\(#([^)]+)\)"/g)].map((m) => m[1]))
  }
  const ramp = (color: string, more = {}) => ({ gradient: { type: 'linear', stops: [{ offset: 0, color }, { offset: 1, color: '#fff' }], ...more } })

  it('gradients that differ in punctuation only are two', () => {
    expect(fills(ramp('rgb(1,20,30)'), ramp('rgb(120,30)'), ramp('rgb(1,20,30)')).size).toBe(2)
    expect(fills(ramp('#ccc'), ramp('#ccc', { angle: 45 })).size).toBe(2)
    expect(fills({ gradient: { type: 'radial', stops: [], cx: 0.5 } }, { gradient: { type: 'radial', stops: [], cx: 0.6 } }).size).toBe(2)
  })

  it('so are two patterns of one name, and the ids are good for a url()', () => {
    const own = (r: number) => definePattern('my dots!', { width: 8, height: 8, defaultLineWidth: 1, createContent: (c) => `<circle r="${r}" fill="${c}"/>` })
    const ids = fills({ fillPattern: own(1) }, { fillPattern: own(2) }, { fillPattern: { pattern: own(1), color: 'hsl(20 50% 50%)' } })
    expect(ids.size).toBe(3)
    for (const id of ids) expect(id).toMatch(/^jikz-pattern-my-dots-[0-9a-z]+$/)
  })

  it('every url() in a picture has its one definition', () => {
    const pic = picture()
    pic.scope({ clip: box, fading: 'west' }, (s) => s.draw(line(point(0, 0), point(50, 0)), { style: { arrowEnd: 'stealth', dropShadow: true, fading: 'east' } }))
    pic.fill(box, { style: { fillPattern: fillPatterns.grid } }).shade(box, { ballColor: 'red' })
    const svg = pic.toSVG({ fit: true, idPrefix: 'fig1-' })
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!)
    const used = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]!)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(used)).toEqual(new Set(ids))
    for (const id of ids) expect(id).toMatch(/^fig1-/)
  })

  it('idPrefix leaves the ids of items alone', () => {
    const svg = picture().draw(box, { id: 'mine' }).toSVG({ fit: true, idPrefix: 'p-' })
    expect(svg).toContain('id="mine"')
  })
})

describe('patterns, scaled', () => {
  it('grow once: the tile keeps its size, and its content with it', () => {
    const svg = picture().fill(box, { style: { fillPattern: { pattern: fillPatterns.grid, scale: 2, rotation: 30 } } }).toSVG()
    const { width, height } = fillPatterns.grid
    expect(svg).toMatch(new RegExp(`<pattern height="${height}" id="[^"]+" patternTransform="rotate\\(30\\) scale\\(2\\)" patternUnits="userSpaceOnUse" width="${width}">`))
  })
})

describe('shadows have room', () => {
  const region = (item: Parameters<ReturnType<typeof picture>['draw']>[0], dropShadow: object | true = true) =>
    picture().draw(item, { style: { dropShadow } }).toSVG().match(/<filter [^>]*>/)![0]

  it('on flat and thin things, where a share of their height is none', () => {
    for (const item of [line(point(0, 0), point(80, 0)), line(point(0, 0), point(0, 80)), rect(0, 0, 80, 10)]) {
      expect(region(item)).toContain('filterUnits="userSpaceOnUse"')
    }
    const height = Number(region(line(point(0, 0), point(80, 0)), { blur: 2, offsetY: 5 }).match(/ height="([^"]+)"/)![1])
    expect(height).toBeGreaterThanOrEqual(2 * (3 * 2 + 5))
  })

  it('and things of some size share one', () => {
    expect(region(rect(0, 0, 80, 50))).toBe(region(circle(point(200, 40), 30)))
  })
})
