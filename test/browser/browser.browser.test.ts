/**
 * What only a browser can show: jikz mounted into a real DOM, pan and
 * zoom driven by real events, text measured against what Chrome draws,
 * and KaTeX laid out by the browser's own CSS. Run by
 * `npm run test:browser` (vitest.browser.config.ts), in headless Chrome.
 */
import 'katex/dist/katex.min.css'
import katex from 'katex'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { demos } from '../../examples/manifest'
import { point } from '../../src/core/Point'
import { measureText, setTextMeasurementBackend, DEFAULT_FONT_FAMILY } from '../../src/text/measureText'
import { katexAdapter, setDefaultMathRenderer } from '../../src/render/MathRenderer'
import { attachPanZoom } from '../../src/panzoom'
import { picture } from '../../src/picture/Picture'
import { circle } from '../../src/geometry/Circle'
import { allShapes } from '../../src/shapes'
import { fillPatterns } from '../../src/render/patterns'

const box = (width = 600, height = 400) => {
  const div = document.createElement('div')
  div.style.cssText = `width:${width}px;height:${height}px;position:absolute;left:0;top:0`
  document.body.appendChild(div)
  return div
}

afterEach(() => {
  document.body.replaceChildren()
  setTextMeasurementBackend('metrics')
  setDefaultMathRenderer(undefined)
})

describe('every example', () => {
  it.each(demos.map((d) => [d.id, d] as const))('%s mounts in Chrome', (_, demo) => {
    const errors: unknown[] = []
    const onError = (e: ErrorEvent) => errors.push(e.error ?? e.message)
    window.addEventListener('error', onError)
    try {
      const div = box()
      demo.render(div)
      const svg = div.querySelector('svg')
      expect(svg).not.toBeNull()
      // The browser's own box of what it drew: no NaN crept in.
      const b = (svg as SVGSVGElement).getBBox()
      for (const v of [b.x, b.y, b.width, b.height]) expect(Number.isFinite(v)).toBe(true)
      expect(b.width * b.height).toBeGreaterThan(0)
      expect(div.innerHTML).not.toMatch(/NaN|undefined|Infinity/)
    } finally {
      window.removeEventListener('error', onError)
    }
    expect(errors).toEqual([])
  })
})

/** The tree as the browser holds it: names, attributes, text. */
const tree = (n: Node): unknown => {
  if (n.nodeType === Node.TEXT_NODE) return n.textContent
  const el = n as Element
  const attrs = Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]))
  return { name: el.localName, ns: el.namespaceURI, attrs, children: [...el.childNodes].map(tree) }
}

describe('mount and toSVG', () => {
  it('build the same tree in a browser', () => {
    const pic = picture({ shapes: allShapes })
    pic.node('a', { at: point(0, 0), text: 'A & <B>', shape: 'circle', style: { fill: '#dbeafe' } })
    pic.node('b', { at: point(150, 40), text: 'two\nlines', style: { gradient: { type: 'linear', stops: [{ offset: 0, color: 'red' }, { offset: 1, color: 'blue' }] } } })
    pic.edge('a', 'b', { arrowEnd: 'stealth', label: 'x “quoted”', style: { dash: 'dashed', doubleLine: true } })
    pic.draw(circle(point(60, 120), 20), { style: { fillPattern: fillPatterns['north east lines'] } })
    pic.node('c', { at: point(60, 180), shape: 'cloud', text: 'cloud', textStyle: { fontFamily: 'Georgia, serif' } })
    const div = box()
    pic.mount(div, { fit: true, padding: 8 })
    const parsed = new DOMParser().parseFromString(pic.toSVG({ fit: true, padding: 8 }), 'image/svg+xml')
    expect(parsed.querySelector('parsererror')).toBeNull()
    expect(tree(div.firstElementChild!)).toEqual(tree(parsed.documentElement))
  })
})

describe('pan and zoom', () => {
  const mounted = () => {
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: 'A' })
    pic.node('b', { at: point(200, 100), text: 'B' })
    const div = box(400, 200)
    const pz = pic.mount(div, { fit: true, padding: 0, panZoom: attachPanZoom })
    const svg = pz.svg as unknown as SVGSVGElement
    svg.style.cssText = 'width:400px;height:200px;display:block'
    return { pz, svg }
  }
  const at = (svg: Element, x: number, y: number) => {
    const r = svg.getBoundingClientRect()
    return { clientX: r.left + x, clientY: r.top + y, bubbles: true, cancelable: true }
  }

  it('zooms in about the pointer, keeping the point under it still', () => {
    const { pz, svg } = mounted()
    const before = pz.screenToUser(at(svg, 300, 50).clientX, at(svg, 300, 50).clientY)!
    svg.dispatchEvent(new WheelEvent('wheel', { ...at(svg, 300, 50), deltaY: -100 }))
    expect(pz.transform.scale).toBeGreaterThan(1)
    const after = pz.screenToUser(at(svg, 300, 50).clientX, at(svg, 300, 50).clientY)!
    expect(after.x).toBeCloseTo(before.x, 6)
    expect(after.y).toBeCloseTo(before.y, 6)
    // The viewport group the browser draws carries the same transform.
    expect(svg.querySelector('g[transform]')!.getAttribute('transform')).toContain(String(pz.transform.scale).slice(0, 6))
  })

  it('pans by a drag, and tells a drag from a click', () => {
    const { pz, svg } = mounted()
    const down = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true }
    svg.dispatchEvent(new PointerEvent('pointerdown', { ...at(svg, 100, 100), ...down }))
    svg.dispatchEvent(new PointerEvent('pointermove', { ...at(svg, 160, 120), ...down }))
    svg.dispatchEvent(new PointerEvent('pointerup', { ...at(svg, 160, 120), ...down, buttons: 0 }))
    expect(pz.wasDrag()).toBe(true)
    // 60 px across, 20 down on screen; the scene is drawn at 400/216 px a unit or less.
    expect(pz.transform.tx).toBeGreaterThan(0)
    expect(pz.transform.ty).toBeGreaterThan(0)
    expect(pz.transform.tx / pz.transform.ty).toBeCloseTo(3, 6)

    svg.dispatchEvent(new PointerEvent('pointerdown', { ...at(svg, 100, 100), ...down }))
    svg.dispatchEvent(new PointerEvent('pointerup', { ...at(svg, 101, 100), ...down, buttons: 0 }))
    expect(pz.wasDrag()).toBe(false)
  })

  it('goes back to the fit on a double click, and lets go when destroyed', () => {
    const { pz, svg } = mounted()
    svg.dispatchEvent(new WheelEvent('wheel', { ...at(svg, 200, 100), deltaY: -100 }))
    svg.dispatchEvent(new MouseEvent('dblclick', at(svg, 200, 100)))
    expect(pz.transform).toEqual({ tx: 0, ty: 0, scale: 1 })
    pz.destroy()
    svg.dispatchEvent(new WheelEvent('wheel', { ...at(svg, 200, 100), deltaY: -100 }))
    expect(pz.transform.scale).toBe(1)
  })
})

describe('text measurement', () => {
  /** Whether Chrome has the face itself, rather than falling back. */
  const has = (face: string) => {
    const ctx = document.createElement('canvas').getContext('2d')!
    const width = (font: string) => ((ctx.font = font), ctx.measureText('mmmmwwwwiiii').width)
    return width(`14px "${face}", monospace`) !== width('14px monospace')
  }

  it('measures what Chrome draws, with the canvas backend', () => {
    setTextMeasurementBackend('canvas')
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: 'Quick brown fox, 1234', textStyle: { fontFamily: 'Georgia, serif' } })
    const div = box()
    pic.mount(div, { fit: true })
    const text = div.querySelector('text') as SVGTextElement
    expect(text.getAttribute('font-family')).toBe('Georgia, serif')
    const measured = measureText('Quick brown fox, 1234', { fontFamily: 'Georgia, serif' }).width
    // Within 0.5%: on macOS the two agree to the hundredth of a px; on
    // Linux Chrome lays out SVG text and canvas text 0.1% apart. Another
    // face or size would be 5% off or more.
    expect(Math.abs(text.getComputedTextLength() - measured) / measured).toBeLessThan(0.005)
  })

  it('agrees with Chrome on a face its tables are for', (ctx) => {
    const face = ['Helvetica', 'Arial', 'Liberation Sans'].find(has)
    if (!face) return ctx.skip()
    const ctx2d = document.createElement('canvas').getContext('2d')!
    for (const sample of ['Hello, World', 'The quick brown fox jumps over the lazy dog', 'WAVE ffi 0123456789 %&@']) {
      ctx2d.font = `14px "${face}"`
      const drawn = ctx2d.measureText(sample).width
      const table = measureText(sample, { fontFamily: DEFAULT_FONT_FAMILY, fontSize: 14 }).width
      // Kerning is in the browser's width and not in the tables'.
      expect(Math.abs(table - drawn) / drawn, `${face}: ${sample}`).toBeLessThan(0.02)
    }
  })

  it('sizes a node round the text Chrome draws in it', () => {
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: 'A node with a long label in it', style: { fill: '#eee' } })
    const div = box()
    pic.mount(div, { fit: true })
    const text = (div.querySelector('text') as SVGTextElement).getBBox()
    const shape = (div.querySelector('rect, path') as SVGGraphicsElement).getBBox()
    expect(text.x).toBeGreaterThanOrEqual(shape.x)
    expect(text.x + text.width).toBeLessThanOrEqual(shape.x + shape.width)
  })
})

describe('KaTeX in the browser', () => {
  beforeAll(async () => {
    // Fonts load on first use: set a formula once and wait for them.
    const probe = document.createElement('div')
    probe.innerHTML = katex.renderToString('x^2 \\int \\Delta', { throwOnError: false })
    document.body.appendChild(probe)
    await document.fonts.ready
    probe.remove()
  })

  /** Where a line of the browser's HTML text has its baseline, in screen px. */
  const htmlBaseline = (inside: Element) => {
    const mark = document.createElement('span')
    mark.style.cssText = 'display:inline-block;width:0;height:0'
    inside.appendChild(mark)
    const y = mark.getBoundingClientRect().bottom
    mark.remove()
    return y
  }
  /** Where an SVG `<text>` has its baseline, in screen px. */
  const svgBaseline = (text: SVGTextElement) => {
    const p = new DOMPoint(Number(text.getAttribute('x')), Number(text.getAttribute('y'))).matrixTransform(text.getScreenCTM()!)
    return p.y
  }

  it('sets a formula on the baseline of the text beside it', () => {
    setDefaultMathRenderer(katexAdapter(katex))
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: 'speed $v$ in m/s' })
    pic.node('b', { at: point(0, 60), text: 'area $\\pi r^2$ here' })
    pic.node('c', { at: point(0, 120), text: 'sum $\\sum_i x_i$ of' })
    const div = box()
    pic.mount(div, { fit: true })
    const texts = [...div.querySelectorAll('text')] as SVGTextElement[]
    const formulas = [...div.querySelectorAll('.katex-html .base')]
    expect(formulas).toHaveLength(3)
    formulas.forEach((f, i) => {
      const text = texts.find((t) => Math.abs(t.getBoundingClientRect().top - f.getBoundingClientRect().top) < 30)!
      // KaTeX's box has no depth to go by, so jikz sets it 0.3 em above
      // the baseline by its middle; in Chrome that lands 0.14 px low.
      expect(Math.abs(htmlBaseline(f) - svgBaseline(text)), `formula ${i}`).toBeLessThan(0.5)
    })
  })

  it('gives a formula a box as wide as KaTeX sets it, to the next px, on one line', () => {
    setDefaultMathRenderer(katexAdapter(katex))
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: '$A \\cap B = \\emptyset$' })
    const div = box()
    pic.mount(div, { fit: true })
    const fo = div.querySelector('foreignObject')!.getBoundingClientRect()
    const set = div.querySelector('.katex')!.getBoundingClientRect()
    expect(fo.width).toBeGreaterThanOrEqual(set.width)
    expect(fo.width - set.width).toBeLessThan(1)
    const bases = [...div.querySelectorAll('.katex-html .base')].map((b) => Math.round(b.getBoundingClientRect().top))
    expect(new Set(bases).size).toBe(1)
  })

  it('sets a formula in the colour and size of the text it stands for', () => {
    setDefaultMathRenderer(katexAdapter(katex))
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: '$x$', textStyle: { fill: '#7c3aed', fontSize: 22 } })
    const div = box()
    pic.mount(div, { fit: true })
    const set = getComputedStyle(div.querySelector('.katex')!)
    expect(set.color).toBe('rgb(124, 58, 237)')
    // KaTeX sets its formulas at 1.21 em.
    expect(Number.parseFloat(set.fontSize)).toBeCloseTo(22 * 1.21, 1)
  })
})
