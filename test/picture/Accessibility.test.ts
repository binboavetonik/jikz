// @vitest-environment jsdom
/** What a picture says about itself, in a string and in a page. */
import { describe, it, expect } from 'vitest'
import { picture } from '../../src/picture/Picture'
import { point } from '../../src/core/Point'
import { line } from '../../src/geometry/Line'
import { attachPanZoom } from '../../src/render/PanZoom'
import { SVGBuilder } from '../../src/render/SVGBuilder'

const size = { width: 50, height: 20 }
const pic = () => picture().draw(line(point(0, 0), point(40, 0)), { style: { arrowEnd: 'stealth' } })
const mounted = (options: Parameters<ReturnType<typeof picture>['mount']>[1]) => {
  const container = document.createElement('div')
  pic().mount(container, options)
  return container.querySelector('svg')!
}

describe('title and description', () => {
  it('come first, with the role of an image', () => {
    const svg = pic().toSVG({ fit: true, title: 'A < B', desc: 'An arrow & its tip' })
    expect(svg).toMatch(/^<svg [^>]*role="img"[^>]*><title>A &lt; B<\/title><desc>An arrow &amp; its tip<\/desc><defs>/)
  })

  it('are in a mounted drawing too, also with pan and zoom', () => {
    for (const options of [{ width: 50, height: 20 }, { width: 50, height: 20, panZoom: attachPanZoom }] as const) {
      const svg = mounted({ ...options, title: 'An arrow', desc: 'To the right' })
      expect(svg.getAttribute('role')).toBe('img')
      expect([...svg.children].slice(0, 3).map((c) => [c.tagName, c.textContent])).toEqual([['title', 'An arrow'], ['desc', 'To the right'], ['defs', '']])
    }
  })

  it('are absent, as is the role, when there are none', () => {
    expect(pic().toSVG(size)).not.toMatch(/role=|<title|<desc/)
    expect(pic().toSVG({ ...size, desc: 'only' })).toContain('<desc>only</desc>')
    expect(pic().toSVG({ ...size, desc: 'only' })).not.toContain('role=')
  })

  it('idPrefix keeps two mounted drawings’ definitions apart', () => {
    const marker = (idPrefix?: string) => mounted({ width: 50, height: 20, idPrefix }).querySelector('marker')!.id
    expect(marker()).toBe(marker())
    expect(marker('a-')).toBe(`a-${marker()}`)
  })
})

describe('the root element', () => {
  it('is the same in a string and in a page, and what is set by hand stays', () => {
    const b = new SVGBuilder()
    b.attr({ width: '100%', class: 'mine' })
    b.el('circle', { r: 2 })
    const spec = { x: -5, y: -5, width: 10, height: 10 }
    const container = document.createElement('div')
    b.mount(container, spec)
    const svg = container.querySelector('svg')!
    for (const [name, value] of [['width', '100%'], ['height', '10'], ['viewBox', '-5 -5 10 10'], ['class', 'mine']] as const) {
      expect(svg.getAttribute(name)).toBe(value)
      expect(b.toSVG(spec)).toContain(`${name}="${value}"`)
    }
    // Neither exit changes the tree.
    expect(b.node.attrs).not.toHaveProperty('viewBox')
  })
})
