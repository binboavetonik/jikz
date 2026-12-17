/**
 * Tests for the renderer collaborators extracted from SVGRenderer:
 * DefsManager (idempotent defs), LayerStack (layer routing), and
 * MathRenderer injection (no ambient global needed).
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { point } from '../../src/core/Point'
import { Transform } from '../../src/core/Transform'
import { circle } from '../../src/geometry/Circle'
import { SVGBuilder } from '../../src/render/SVGBuilder'
import { DefsManager } from '../../src/render/DefsManager'
import { LayerStack } from '../../src/render/LayerStack'
import { SVGRenderer } from '../../src/render/SVGRenderer'
import { katexAdapter, type MathRenderer } from '../../src/render/MathRenderer'

afterEach(() => {
  // Clean up any global katex a test installed
  delete (globalThis as { katex?: unknown }).katex
})

describe('DefsManager', () => {
  it('adds a definition once, named by all that is in it', () => {
    const builder = new SVGBuilder()
    const defs = new DefsManager(builder)
    const dot = (r: number) => defs.define('dot', 'marker', { refX: 1 }, (m) => m.el('circle', { r }))

    const id = dot(4)
    expect(id).toMatch(/^dot-[0-9a-z]+$/)
    expect(dot(4)).toBe(id)
    expect(dot(5)).not.toBe(id)
    expect(defs.define('dot', 'marker', { refX: 2 }, (m) => m.el('circle'))).not.toBe(id)
    expect(defs.has(id)).toBe(true)
    expect(builder.toSVG().match(/<marker /g)).toHaveLength(3)
    expect(builder.toSVG()).toContain(`<marker id="${id}" refX="1"><circle`)
  })

  it('makes an id of any kind and prefix', () => {
    const defs = new DefsManager(new SVGBuilder(), 'Fig. 1: ')
    expect(defs.define('my dots (a)', 'marker', {})).toMatch(/^Fig-1-my-dots-a-[0-9a-z]+$/)
  })

  it('clear() forgets what has been added, so that it is added again', () => {
    const builder = new SVGBuilder()
    const defs = new DefsManager(builder)
    const id = defs.define('x', 'marker', {})
    defs.clear()
    expect(defs.has(id)).toBe(false)
    expect(defs.define('x', 'marker', {})).toBe(id)
    expect(builder.toSVG().match(/<marker /g)).toHaveLength(2)
  })
})

describe('LayerStack', () => {
  it('defines layers in paint order and routes the current layer', () => {
    const builder = new SVGBuilder()
    const layers = new LayerStack(builder)
    layers.define(['background', 'main', 'foreground'])

    expect(layers.names()).toEqual(['background', 'main', 'foreground'])
    expect(layers.currentLayerName).toBe('main')
    expect(layers.current()).toBe(layers.get('main'))

    layers.set('background')
    expect(layers.current()).toBe(layers.get('background'))
  })

  it('onLayer restores the previous layer', () => {
    const builder = new SVGBuilder()
    const layers = new LayerStack(builder)
    layers.define(['background', 'main'])

    layers.set('background')
    const seen = layers.onLayer('main', () => layers.currentLayerName)
    expect(seen).toBe('main')
    expect(layers.currentLayerName).toBe('background')
  })

  it('throws on unknown layer names', () => {
    const layers = new LayerStack(new SVGBuilder())
    layers.define(['main'])
    expect(() => layers.set('nope')).toThrow('Unknown layer: nope')
  })
})

describe('MathRenderer injection', () => {
  const fakeMath: MathRenderer = {
    renderToString: (tex) => `<span class="math">${tex}</span>`,
  }

  it('uses the injected math renderer for LaTeX node text', () => {
    const spy = vi.spyOn(fakeMath, 'renderToString')
    const renderer = new SVGRenderer(undefined, undefined, { mathRenderer: fakeMath })
    renderer.renderText('$x^2$', point(50, 50))
    const svg = renderer.toSVG({ width: 100, height: 100 })
    expect(spy).toHaveBeenCalledWith('x^2', expect.objectContaining({ displayMode: false }))
    expect(svg).toContain('<span class="math">x^2</span>')
    expect(svg).toContain('foreignObject')
    spy.mockRestore()
  })

  // A label that MIXES text and math (`CuSO$_4$`, `time $t$`) is set
  // as runs: text runs as <text>, math runs through the math renderer,
  // side by side. Filed 2026-09-15 as a pinned defect (the delimiters
  // leaked into the formula); fixed 2026-10-05.
  it('renders only the math run of a mixed text/math label', () => {
    const spy = vi.spyOn(fakeMath, 'renderToString')
    const renderer = new SVGRenderer(undefined, undefined, { mathRenderer: fakeMath })
    renderer.renderText('CuSO$_{4}$', point(50, 50))
    const svg = renderer.toSVG({ width: 100, height: 100 })
    expect(spy).toHaveBeenCalledWith('_{4}', expect.objectContaining({ displayMode: false }))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(svg).not.toContain('$')
    expect(svg).toContain('>CuSO<')
    expect(svg).toContain('<span class="math">_{4}</span>')
    spy.mockRestore()
  })

  it('lays the runs out left to right, centred as a whole, in the text ink', () => {
    const renderer = new SVGRenderer(undefined, undefined, { mathRenderer: fakeMath })
    renderer.renderText('time $t$ in s', point(100, 40), { fontSize: 10, style: { fill: '#336699' } })
    const svg = renderer.toSVG({ width: 200, height: 80 })
    // Three runs: text, math, text — in that order, on one row.
    const texts = [...svg.matchAll(/<text[^>]*\sx="([-\d.]+)"[^>]*>([^<]*)<\/text>/g)].map((m) => [m[2], Number(m[1])] as const)
    expect(texts.map((t) => t[0])).toEqual(['time ', ' in s'])
    const fo = svg.match(/<foreignObject[^>]*\sx="([-\d.]+)"/)
    expect(fo).not.toBeNull()
    const [first, last] = texts
    expect(first![1]).toBeLessThan(Number(fo![1]) + 100) // math box is centred on its slot, after the first run
    expect(first![1]).toBeLessThan(last![1])
    expect(first![1]).toBeLessThan(100) // the whole is centred on x = 100
    expect(last![1]).toBeGreaterThan(first![1])
    // Ink: both the text runs and the formula take the label's fill.
    expect((svg.match(/fill="#336699"/g) ?? []).length).toBe(2)
    expect(svg).toMatch(/<foreignObject color="#336699"/)
  })

  it('a label that is one formula still takes the single-math path', () => {
    const spy = vi.spyOn(fakeMath, 'renderToString')
    const renderer = new SVGRenderer(undefined, undefined, { mathRenderer: fakeMath })
    renderer.renderText('$x^2$', point(50, 50))
    const svg = renderer.toSVG({ width: 100, height: 100 })
    expect(spy).toHaveBeenCalledTimes(1)
    expect((svg.match(/<text/g) ?? []).length).toBe(0)
    spy.mockRestore()
  })

  it('katexAdapter forwards renderToString calls', () => {
    const katexLike = { renderToString: vi.fn(() => '<b>y</b>') }
    const adapter = katexAdapter(katexLike)
    expect(adapter.renderToString('y', { displayMode: true })).toBe('<b>y</b>')
    expect(katexLike.renderToString).toHaveBeenCalledWith('y', { displayMode: true })
  })

  it('never reads a global katex — inject a renderer instead', () => {
    ;(globalThis as { katex?: unknown }).katex = {
      renderToString: () => '<i>g</i>',
    }
    try {
      const renderer = new SVGRenderer()
      renderer.renderText('$g$', point(10, 10))
      const svg = renderer.toSVG({ width: 20, height: 20 })
      expect(svg).not.toContain('<i>g</i>')
      expect(svg).toContain('font-style="italic"')
    } finally {
      delete (globalThis as { katex?: unknown }).katex
    }
  })

  it('renders italic fallback text when no math renderer is available', () => {
    const renderer = new SVGRenderer()
    renderer.renderText('$x$', point(10, 10))
    const svg = renderer.toSVG({ width: 20, height: 20 })
    expect(svg).toContain('$x$')
    expect(svg).not.toContain('foreignObject')
  })

  it('sizes the foreignObject from mathRenderer.measure when available', () => {
    const measuring: MathRenderer = {
      renderToString: (tex) => `<span class="math">${tex}</span>`,
      measure: () => ({ width: 42.2, height: 17.1 }),
    }
    const renderer = new SVGRenderer(undefined, undefined, { mathRenderer: measuring })
    renderer.renderText('$x^2$', point(50, 50))
    const svg = renderer.toSVG({ width: 100, height: 100 })
    // box = ceil(measured) = 43×18, centered on the position
    expect(svg).toContain('width="43"')
    expect(svg).toContain('height="18"')
    expect(svg).toContain('x="28.5"')
    expect(svg).toContain('y="41"')
  })

  it('katexAdapter.measure returns undefined headless (no document)', () => {
    const adapter = katexAdapter({ renderToString: () => '<b>y</b>' })
    expect(adapter.measure?.('y')).toBeUndefined()
  })

  it('marks the foreignObject content white-space:nowrap (KaTeX multi-base wrap guard)', () => {
    // KaTeX emits multiple `.base` spans (e.g. `A \cap B`), and katex.css
    // only applies nowrap per `.base` — the container must forbid wrapping
    // or a narrowly-measured box wraps the second base under the first.
    const renderer = new SVGRenderer(undefined, undefined, { mathRenderer: fakeMath })
    renderer.renderText('$A \\cap B$', point(50, 50))
    const svg = renderer.toSVG({ width: 100, height: 100 })
    expect(svg).toContain('white-space:nowrap')
  })
})

describe('SVGRenderer with collaborators', () => {
  it('clear() resets defs and layers so rendering restarts cleanly', () => {
    const renderer = new SVGRenderer()
    renderer.defineLayers(['background', 'main'])
    renderer.setLayer('background')
    renderer.renderCircle(circle(point(50, 50), 20))
    renderer.clear()
    expect(renderer.getLayers()).toEqual([])
    const svg = renderer.toSVG({ width: 100, height: 100 })
    expect(svg).not.toContain('data-layer')
  })

  it('clear() keeps the canvas transform and the viewport group', () => {
    const renderer = new SVGRenderer(undefined, undefined, { transform: Transform.scaling(2), viewportGroup: true })
    const dot = () => renderer.renderCircle(circle(point(5, 5), 2), { style: { arrowEnd: 'to', gradient: { type: 'linear', stops: [{ offset: 0, color: 'red' }] } } })
    dot()
    const before = renderer.toSVG()
    renderer.clear()
    expect(renderer.toSVG()).not.toContain('<circle')
    dot()
    expect(renderer.toSVG()).toBe(before)
    expect(before).toMatch(/<g transform="[^"]+"><g class="jikz-viewport"><circle/)
  })
})
