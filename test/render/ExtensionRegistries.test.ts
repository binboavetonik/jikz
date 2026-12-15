/**
 * Arrow tip and fill pattern registry tests: user-registered tips and
 * patterns flow through the SVG pipeline by name.
 */
import { describe, it, expect } from 'vitest'
import { point } from '../../src/core/Point'
import { Node } from '../../src/node/Node'
import { Edge } from '../../src/node/Edge'
import { circle } from '../../src/geometry/Circle'
import { SVGRenderer } from '../../src/render/SVGRenderer'
import {
  registerArrowTip,
  hasArrowTip,
  registeredArrowTips,
  resolveArrowTipKind,
} from '../../src/render/ArrowTip'
import { definePattern } from '../../src/render/FillPattern'
import { fillPatterns } from '../../src/render/patterns'
import { allShapes } from '../../src/geometry/shapes'

const SHAPES = allShapes

registerArrowTip('pennant', { d: 'M 0 -5 L 10 0 L 0 0 Z' })

const wavy = definePattern('wavy', {
  width: 12,
  height: 6,
  defaultLineWidth: 1,
  createContent: (color: string, lw: number) =>
    `<path d="M0 3 Q3 0 6 3 T12 3" fill="none" stroke="${color}" stroke-width="${lw}"/>`,
})

describe('arrow tip registry', () => {
  it('built-ins are registered', () => {
    for (const tip of [
      'stealth', 'latex', 'to', 'bar',
      'circle', 'openCircle', 'square', 'diamond', 'roundCap', 'doubleBar',
    ]) {
      expect(hasArrowTip(tip)).toBe(true)
    }
  })

  it('aliases resolve to marker kinds', () => {
    expect(resolveArrowTipKind('->')).toBe('to')
    expect(resolveArrowTipKind('<->')).toBe('to')
    expect(resolveArrowTipKind('|')).toBe('bar')
    expect(resolveArrowTipKind('||')).toBe('doubleBar')
    expect(resolveArrowTipKind('*')).toBe('circle')
    expect(resolveArrowTipKind('o')).toBe('openCircle')
    expect(resolveArrowTipKind('pennant')).toBe('pennant')
  })

  it('built-in geometric tips render through edges by name', () => {
    const a = new Node({ shape: SHAPES['circle'], at: point(40, 40), width: 30, height: 30, text: 'A' })
    const b = new Node({ shape: SHAPES['circle'], at: point(140, 40), width: 30, height: 30, text: 'B' })
    const renderer = new SVGRenderer()
    renderer.renderEdge(new Edge(a, b, { arrowEnd: 'circle' }))
    renderer.renderEdge(new Edge(a, b, { arrowEnd: 'doubleBar' }))
    const svg = renderer.toSVG({ width: 180, height: 80 })
    expect(svg).toContain('arrow-circle-')
    expect(svg).toContain('arrow-doubleBar-')
    expect(svg).toContain('marker-end')
  })

  it('user tips render through edges by name', () => {
    const a = new Node({ shape: SHAPES['circle'], at: point(40, 40), width: 30, height: 30, text: 'A' })
    const b = new Node({ shape: SHAPES['circle'], at: point(140, 40), width: 30, height: 30, text: 'B' })
    const renderer = new SVGRenderer()
    renderer.renderEdge(new Edge(a, b, { arrowEnd: 'pennant' }))
    const svg = renderer.toSVG({ width: 180, height: 80 })
    expect(svg).toContain('arrow-pennant-')
    // Scaled to 7.5px, its point on the end of the line.
    expect(svg).toContain('d="M -7.5 -3.75 L 0 0 L -7.5 0 Z"')
    expect(svg).toContain('marker-end')
  })

  it('a tip sizes itself, or draws itself at the size it is given', () => {
    registerArrowTip('fixed', { d: 'M 0 -5 L 10 0 L 0 5 Z', length: [6, 0], width: 0.5, line: 4 })
    registerArrowTip('drawn', {
      length: [0, 5],
      width: [2, 1],
      draw: ({ length, width, lineWidth }) => ({ d: `M 0 ${-width / 2} L ${length} 0 L 0 ${width / 2} Z`, line: lineWidth }),
    })
    const svgOf = (arrowEnd: string) => {
      const renderer = new SVGRenderer()
      renderer.renderEdge(new Edge(point(0, 0), point(50, 0), { arrowEnd }), { style: { strokeWidth: 2 } })
      return renderer.toSVG({ width: 60, height: 10 })
    }
    expect(svgOf('fixed')).toContain('d="M -6 -1.5 L 0 0 L -6 1.5 Z"')
    expect(svgOf('fixed')).toContain('d="M 0 0 L 46.4 0"') // 4 of 10 into a tip 6px long
    expect(svgOf('drawn')).toContain('d="M -10 -2 L 0 0 L -10 2 Z"')
    expect(svgOf('drawn')).toContain('d="M 0 0 L 42 0"')
  })

  it('a tip described the old way says what is wanted', () => {
    const old = { filled: true, end: { d: 'M 0 0 L 10 5 L 0 10 Z', refX: 9 }, start: { d: '', refX: 1 } }
    expect(() => registerArrowTip('old', old as never)).toThrow(/`d`, pointing right along y = 0/)
  })

  it('registeredArrowTips includes user tips', () => {
    expect(registeredArrowTips()).toContain('pennant')
  })
})

describe('fill patterns', () => {
  it('the built-in set carries the twelve TikZ tiles', () => {
    expect(Object.keys(fillPatterns)).toHaveLength(12)
    expect(fillPatterns.grid.patternName).toBe('grid')
    expect(fillPatterns.bricks.createContent('#000', 1)).toContain('<')
  })

  it('a user pattern renders through style.fillPattern', () => {
    const renderer = new SVGRenderer()
    renderer.renderCircle(circle(point(50, 50), 30), {
      style: { fillPattern: { pattern: wavy, color: '#ff0000' } },
    })
    const svg = renderer.toSVG({ width: 100, height: 100 })
    expect(svg).toContain('jikz-pattern-wavy')
    expect(svg).toContain('M0 3 Q3 0 6 3 T12 3')
  })

  it('a built-in renders straight from the set, no lookup', () => {
    const renderer = new SVGRenderer()
    renderer.renderCircle(circle(point(50, 50), 30), {
      style: { fillPattern: fillPatterns.dots },
    })
    expect(renderer.toSVG({ width: 100, height: 100 })).toContain('jikz-pattern-dots')
  })
})
