/** TikZ `double`: two lines with a gap, on whatever has a line. */
import { describe, it, expect } from 'vitest'
import { picture } from '../../src/picture/Picture'
import { point } from '../../src/core/Point'
import { line } from '../../src/geometry/Line'
import { circle } from '../../src/geometry/Circle'
import { ellipse } from '../../src/geometry/Ellipse'
import { rect } from '../../src/geometry/Rectangle'
import { arc } from '../../src/geometry/Arc'
import { regularPolygon } from '../../src/geometry/Polygon'
import { path } from '../../src/path/Path'
import { double } from '../../src/render/presets'
import type { RenderStyle } from '../../src/render/StyleMapper'

type Style = Partial<RenderStyle>
/** The elements of this picture that have a line: their tag and attributes. */
const strokes = (svg: string) =>
  [...svg.replace(/<defs>.*<\/defs>/, '').matchAll(/<(\w+)([^>]*stroke-width="[^>]*)>/g)].map(([, tag, attrs]) => ({
    tag,
    ...Object.fromEntries([...attrs!.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k!, v!])),
  })) as ({ tag: string } & Record<string, string>)[]
const widths = (svg: string) => strokes(svg).map((s) => Number(s['stroke-width']))
const open = line(point(0, 0), point(60, 0))
const drawn = (style: Style) => picture().draw(open, { style }).toSVG()

describe('double lines', () => {
  it('are each as wide as the stroke, with TikZ’s 0.6pt between them', () => {
    expect(widths(drawn({ doubleLine: true }))).toEqual([3.5, 1.5])
    expect(widths(drawn({ strokeWidth: 4, doubleLine: true }))).toEqual([9.5, 1.5])
    expect(widths(drawn({ strokeWidth: 2, doubleLine: { gap: 3 } }))).toEqual([7, 3])
    expect(widths(picture().draw(open, { style: double }).toSVG())).toEqual([3.5, 1.5])
  })

  it('are drawn on every kind of item', () => {
    const style: Style = { stroke: '#2563eb', doubleLine: true }
    const kinds = {
      line: open,
      circle: circle(point(0, 0), 9),
      ellipse: ellipse(point(0, 0), 9, 5),
      rect: rect(0, 0, 20, 10),
      polygon: regularPolygon(point(0, 0), 9, 5),
      arc: arc(point(0, 0), 9, 0, 90),
      path: path().moveTo(point(0, 0)).lineTo(point(9, 9)),
    }
    for (const [kind, item] of Object.entries(kinds)) {
      const [outer, inner, ...more] = strokes(picture().draw(item, { style }).toSVG())
      expect(more, kind).toEqual([])
      expect(outer, kind).toMatchObject({ tag: inner!.tag, stroke: '#2563eb', 'stroke-width': '3.5' })
      expect(inner, kind).toMatchObject({ stroke: 'white', fill: 'none', 'stroke-width': '1.5' })
    }
  })

  it('are drawn on nodes, under the text, and on edges', () => {
    const pic = picture()
    pic.node('a', { at: point(0, 0), text: 'a', style: { fill: '#dbeafe', doubleLine: true } }).node('b', { at: point(90, 0), text: 'b' })
    pic.edge('a', 'b', { style: { doubleLine: true, arrowEnd: 'stealth' } })
    const svg = pic.toSVG()
    expect(widths(svg)).toEqual([3.5, 1.5, 1, 3.5, 1.5])
    expect(strokes(svg)[0]!.fill).toBe('#dbeafe')
    expect(strokes(svg)[1]!.fill).toBe('none')
    expect(svg.indexOf('>a</text>')).toBeGreaterThan(svg.indexOf('stroke="white"'))
    // The tip is on the upper stroke, or the gap would run through it.
    expect(svg.match(/marker-end/g)).toHaveLength(1)
    expect(strokes(svg)[4]).toHaveProperty('marker-end')
  })

  it('have open ends, and the gap between two dashes is open too', () => {
    const caps = (style: Style) => strokes(drawn({ doubleLine: true, ...style })).map((s) => s['stroke-linecap'])
    expect(caps({})).toEqual(['butt', 'butt'])
    expect(caps({ strokeLinecap: 'round' })).toEqual(['butt', 'butt'])
    expect(caps({ strokeLinecap: 'square' })).toEqual(['square', 'square'])
    expect(strokes(drawn({ doubleLine: true, strokeDasharray: '6 4' })).map((s) => s['stroke-dasharray'])).toEqual(['6 4', '6 4'])
  })

  it('fade, cast a shadow and are clipped as one', () => {
    const svg = drawn({ doubleLine: true, opacity: 0.4, dropShadow: true, fading: 'west', clip: rect(0, 0, 9, 9) })
    const group = svg.match(/<g [^>]*clip-path[^>]*>/)![0]
    for (const name of ['opacity="0.4"', 'filter=', 'mask=', 'clip-path=']) expect(group).toContain(name)
    for (const s of strokes(svg)) for (const name of ['opacity', 'filter', 'mask', 'clip-path']) expect(s).not.toHaveProperty(name)
  })

  it('keep the item’s id and class to one element', () => {
    const svg = picture().draw(open, { id: 'me', className: 'mine', style: { doubleLine: true } }).toSVG()
    expect(svg.match(/id="me"/g)).toHaveLength(1)
    expect(svg).toMatch(/<g class="mine" id="me"[^>]*><line/)
  })

  it('are none where there is no line', () => {
    expect(widths(picture().fill(rect(0, 0, 9, 9), { style: { doubleLine: true } }).toSVG())).toHaveLength(1)
    expect(drawn({ strokeWidth: 0, doubleLine: true })).not.toContain('white')
  })
})
