/**
 * `frame: 'math'` — a picture written in TikZ's frame (y up,
 * counter-clockwise, unit-scaled) whose geometry is screen space.
 */
import { describe, it, expect } from 'vitest'
import { picture } from '../../src/picture/Picture'
import { rel, screen } from '../../src/picture/Frame'
import { point, polar } from '../../src/core/Point'
import { circle } from '../../src/geometry/Circle'
import { rect } from '../../src/geometry/Rectangle'
import { arc } from '../../src/geometry/Arc'
import { plot, Plot } from '../../src/geometry/Plot'
import { triangle, Triangle } from '../../src/geometry/Triangle'
import { line } from '../../src/geometry/Line'
import { Transform } from '../../src/core/Transform'
import { basicShapes } from '../../src/geometry/shapes/basic'

describe('math frame', () => {
  const pic = () => picture({ shapes: basicShapes, frame: 'math', unit: 10 })

  it('maps node, coordinate and text positions: y up, unit scaled', () => {
    const p = pic()
      .node('A', { at: point(1, 2), shape: 'circle', width: 10, height: 10 })
      .coordinate('P', point(-1, 0.5))
    expect(p.point('A')).toEqual(point(10, -20))
    expect(p.point('P')).toEqual(point(-10, -5))
    expect(p.point(3, 4)).toEqual(point(30, -40))
    expect(p.length(2)).toBe(20)
  })

  it('resolve() reads a name back as you would write it', () => {
    const p = pic()
      .node('A', { at: point(1, 2), shape: 'circle', width: 10, height: 10 })
      .coordinate('P', point(-1, 0))
    expect(p.resolve('A')).toEqual(point(1, 2))
    expect(p.resolve('P')).toEqual(point(-1, 0))
    expect(p.resolve('A.90').y).toBeCloseTo(2.5) // the top: 5px up, in units of 10
    // … so it goes back in without moving.
    p.coordinate('B', p.resolve('A'))
    expect(p.point('B')).toEqual(p.point('A'))
  })

  it('screen() geometry is drawn as given, not mapped', () => {
    const p = pic()
    const sp = p.frame.renderable(circle(point(1, 2), 1)) // screen: (10, -20), r 10
    p.draw(screen(sp))
    const q = pic().draw(circle(point(1, 2), 1))
    expect(p.toSVG({ width: 100, height: 100 })).toBe(q.toSVG({ width: 100, height: 100 }))
  })

  it('a pen node moves by dx/dy in screen px after placement', () => {
    const p = pic()
    p.pen().moveTo(0, 0).lineTo(2, 0).node('n', { pos: 0.5, text: 'x', dx: 3, dy: -4 })
    expect(p.point('n')).toEqual(point(13, -4))
  })

  it('a pen coordinate registers where the pen is, mapped once', () => {
    const p = pic()
    p.pen().moveTo(1, 2).lineTo(rel(1, 0)).coordinate('B')
    expect(p.resolve('B')).toEqual(point(2, 2))
    expect(p.point('B')).toEqual(point(20, -20))
  })

  it('numeric anchors are counter-clockwise: A.90 is the top', () => {
    const p = pic().node('A', { at: point(0, 0), shape: 'circle', width: 20, height: 20 })
    expect(p.point('A.90').y).toBeCloseTo(-10)
    expect(p.point('A.north').y).toBeCloseTo(-10)
    expect(p.point('A.0').x).toBeCloseTo(10)
    expect(p.point('A.180').x).toBeCloseTo(-10)
  })

  it('label and pin angles are frame angles', () => {
    const p = pic().node('A', {
      at: point(0, 0), shape: 'circle', width: 20, height: 20,
      labels: [{ text: 'L', at: 90 }], pins: [{ text: 'P', at: 90 }],
    })
    const ys = [...p.toSVG({ fit: true }).matchAll(/<text[^>]*y="([-\d.]+)"/g)].map((m) => Number(m[1]))
    for (const y of ys) expect(y).toBeLessThan(-10) // both above the node
  })

  it('polar() reads as TikZ (θ:r) once mapped', () => {
    const p = pic().coordinate('Q', polar(90, 1))
    expect(p.point('Q').x).toBeCloseTo(0)
    expect(p.point('Q').y).toBeCloseTo(-10) // up
  })

  it('edge out/in angles and node rotate are frame angles', () => {
    const p = pic()
      .node('A', { at: point(0, 0), shape: 'rectangle', width: 10, height: 10, rotate: 90 })
      .edge(point(0, 0), point(5, 0), { out: 90, in: 90 })
    const e = (p.items[1] as { edge: import('../../src/node/Edge').Edge }).edge
    // Leaving upward (screen 270°): the first control point has smaller y.
    expect(e.controlPoints[0].y).toBeLessThan(0)
    expect(p.getNode('A')!.rotate).toBe(-90)
  })

  it('draw verbs map shapes; a renderable that cannot be mapped says so', () => {
    const p = pic()
      .draw(circle(point(1, 1), 0.5))
      .fill(rect(0, 0, 2, 1))
      .draw(arc(point(0, 0), 1, 0, 90))
    const svg = p.toSVG({ width: 100, height: 100 })
    expect(svg).toMatch(/<circle cx="10" cy="-10"[^>]*r="5"/)
    expect(svg).toMatch(/<rect[^>]*height="10"[^>]*width="20"[^>]*x="0" y="-10"/)
    // The quarter arc from (10,0) sweeps to the top (0,-10), counter-clockwise on screen.
    expect(svg).toMatch(/M 10 0 A 10 10 0 0 0 0 -10|M 10 0 A 10 10 0 0 0 [\d.e-]+ -10/)
    const badge = { bounds: [0, 0, 1, 1] as [number, number, number, number], paint() {} }
    expect(() => pic().draw(badge)).toThrow(/cannot be mapped/)
  })

  it('a plot is written in the frame: y up, in units', () => {
    const svg = pic().draw(plot((x) => x * x, { domain: [0, 2], samples: 3 })).toSVG({ width: 100, height: 100 })
    expect(svg).toContain('M 0 0 L 10 -10 L 20 -40')
  })

  it('a triangle is written in the frame and stays a triangle', () => {
    const p = pic()
    const mapped = p.frame.renderable(triangle(point(0, 0), point(2, 0), point(0, 1)))
    expect(mapped).toBeInstanceOf(Triangle)
    expect(mapped.vertices).toEqual([point(0, 0), point(20, 0), point(0, -10)])
    expect(p.draw(triangle(point(0, 0), point(2, 0), point(0, 1))).toSVG({ width: 100, height: 100 })).toContain(
      'M 0 0 L 20 0 L 0 -10 Z'
    )
  })

  it('a plot keeps its marks when mapped', () => {
    const mapped = pic().frame.renderable(plot((x) => x, { domain: [0, 1], samples: 2, marks: { name: 'x' } }))
    expect(mapped).toBeInstanceOf(Plot)
    expect(mapped.marks).toEqual({ name: 'x' })
    expect(mapped.points).toEqual([point(0, 0), point(10, -10)])
  })

  it('a text turns the way a node does', () => {
    const p = pic().text(point(0, 0), 'up', { rotate: 90 })
    expect(p.toSVG({ width: 10, height: 10 })).toContain('rotate(-90')
  })

  it('a scope transform moves in units, y up, and turns counter-clockwise', () => {
    const p = pic()
    p.scope({ transform: Transform.translation(3, 1).rotate(90) }, (s) => {
      s.coordinate('E', point(1, 0))
    })
    // East of the scope's origin, turned a quarter, is above (3, 1).
    const e = p.resolve('E')
    expect(e.x).toBeCloseTo(3)
    expect(e.y).toBeCloseTo(2)
    expect(p.point('E').y).toBeCloseTo(-20)
  })

  it('clips are written in the frame, on a scope and in a style; a node is placed already', () => {
    const region = circle(point(2, 1), 1)
    const p = pic().node('A', { at: point(1, 1), shape: 'circle', width: 10, height: 10 })
    const clipOf = (q: typeof p) => q.toSVG({ width: 50, height: 50 }).match(/<clipPath[^>]*><path d="([^"]*)"/)![1]
    const want = circle(point(20, -10), 10).toSVGPath()
    expect(clipOf(pic().scope({ clip: region }, (s) => s.draw(line(point(0, 0), point(5, 5)))))).toBe(want)
    expect(clipOf(pic().draw(line(point(0, 0), point(5, 5)), { style: { clip: region } }))).toBe(want)
    expect(clipOf(p.scope({ clip: p.getNode('A')! }, (s) => s.draw(line(point(0, 0), point(5, 5)))))).toBe(
      p.getNode('A')!.toSVGPath()
    )
  })

  it('pen: horizontalTo, verticalTo, lineBy and a label angle are in the frame', () => {
    const p = pic()
    p.pen().moveTo(1, 1).horizontalTo(3).verticalTo(4).lineBy(-1, 1).label('top', { at: 90, distance: 2 })
    const svg = p.toSVG({ width: 100, height: 100 })
    expect(svg).toContain('M 10 -10 L 30 -10 L 30 -40 L 20 -50')
    expect(Number(svg.match(/<text[^>]*y="([-\d.]+)"/)![1])).toBeLessThan(-52)
  })

  it('the pen writes frame coordinates, relative steps and angles', () => {
    const p = pic()
    p.pen().moveTo(0, 0).lineTo(1, 1).lineTo(rel(1, 0)).to(rel(0, -1), { out: 90, in: 180 })
    const svg = p.toSVG({ width: 100, height: 100 })
    expect(svg).toContain('M 0 0 L 10 -10 L 20 -10 C')
    // out=90 (up in the frame) → first control point above the start (20,-10).
    const cp = svg.match(/C ([\d.-]+) ([\d.-]+),/)!
    expect(Number(cp[2])).toBeLessThan(-10)
  })

  it('the default frame is the identity: rel() works there too', () => {
    const p = picture()
    p.pen().moveTo(10, 10).lineTo(rel(5, 5))
    expect(p.toSVG({ width: 20, height: 20 })).toContain('M 10 10 L 15 15')
    expect(p.point(3, 4)).toEqual(point(3, 4))
  })
})
