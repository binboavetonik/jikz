/**
 * The picture's own transforms. `transform`/`scale` move coordinates, as
 * TikZ's `[shift=…, scale=…]` on a tikzpicture; `canvas` transforms the
 * finished drawing, as `transform canvas`: geometry stays as written and
 * the SVG backend wraps the scene in a transformed root group.
 */
import { describe, it, expect } from 'vitest'
import { picture } from '../../src/picture/Picture'
import { Transform } from '../../src/core/Transform'
import { point } from '../../src/core/Point'
import { circle } from '../../src/geometry/Circle'
import { cm } from '../../src/core/units'
import { SVGRenderer } from '../../src/render/SVGRenderer'
import { rectNode } from '../../src/node/Node'

describe('picture({ transform, scale })', () => {
  it('moves coordinates; strokes, text and nodes keep their size', () => {
    const pic = picture({ transform: Transform.translation(10, 0), scale: 2 })
      .draw(circle(point(20, 20), 5), { style: { strokeWidth: 3 } })
      .node('A', { at: point(50, 50), width: 20, height: 20, text: 'A' })
    const svg = pic.toSVG({ width: 200, height: 200 })
    expect(svg).not.toContain('matrix(')
    expect(svg).toMatch(/<circle cx="50" cy="40" [^>]*r="10"[^>]*stroke-width="3"/)
    expect(svg).toContain('M 100 90') // the node: centred on (110, 100), still 20 wide
    expect(svg).toContain('font-size="14"')
    expect(pic.resolve('A.east').x).toBeCloseTo(60 - 5) // 10px east is 5 units
    expect(pic.point('A')).toEqual(point(110, 100))
  })

  it('is what a scope around everything would do', () => {
    const options = { transform: Transform.rotation(30).translate(5, 5), scale: 1.5 }
    const build = (p: ReturnType<typeof picture>) => p.draw(circle(point(20, 0), 5)).edge(point(0, 0), point(40, 9), { out: 20, in: 200 })
    const whole = build(picture(options))
    const scoped = picture().scope(options, (s) => {
      s.draw(circle(point(20, 0), 5)).edge(point(0, 0), point(40, 9), { out: 20, in: 200 })
    })
    expect(whole.toSVG({ fit: true })).toBe(scoped.toSVG({ fit: true }))
  })

  it('is written in the picture\'s frame', () => {
    const pic = picture({ frame: 'math', transform: Transform.translation(0, 1).rotate(90) }).coordinate('P', point(2, 0))
    expect(pic.point('P').x).toBeCloseTo(0)
    expect(pic.point('P').y).toBeCloseTo(-cm(3)) // one up, then two further up
    expect(pic.resolve('P').x).toBeCloseTo(2)
  })

  it('scopes nest inside it, and fit sees where things land', () => {
    const pic = picture({ scale: 2 }).scope({ transform: Transform.translation(10, 0) }, (s) => s.draw(circle(point(0, 0), 5)))
    expect(pic.contentBounds()).toEqual([10, -10, 30, 10])
  })
})

describe('picture({ canvas })', () => {
  it('wraps the scene in a transform group, geometry as written', () => {
    const pic = picture({ canvas: Transform.translation(10, 0).scale(3) }).node('A', { at: point(50, 50), width: 20, height: 20 })
    const svg = pic.toSVG({ width: 200, height: 200 })
    expect(svg).toContain('<g transform="matrix(3 0 0 3 10 0)">')
    expect(svg).toContain('M 40 40')
    expect(pic.resolve('A.east')).toEqual(point(60, 50))
  })

  it('applies outside `transform`, and is written in the frame', () => {
    const svg = picture({ frame: 'math', unit: 10, canvas: Transform.translation(1, 2), scale: 2 })
      .draw(circle(point(1, 1), 1))
      .toSVG({ width: 50, height: 50 })
    expect(svg).toContain('<g transform="matrix(1 0 0 1 10 -20)">')
    expect(svg).toMatch(/<circle cx="20" cy="-20" [^>]*r="20"/)
  })

  it('no transform → no wrapper group', () => {
    expect(picture().node('A', { at: point(50, 50) }).toSVG({ width: 100, height: 100 })).not.toContain('matrix(')
  })
})

describe('SVGRenderer transform option (renderer-level seam)', () => {
  it('wraps render output in a transformed root group', () => {
    const r = new SVGRenderer(undefined, undefined, {
      transform: Transform.scaling(2),
    })
    r.renderNode(rectNode({ at: point(50, 50), width: 20, height: 20, text: 'A' }))
    const svg = r.toSVG({ width: 200, height: 200 })
    expect(svg).toContain('<g transform="matrix(2 0 0 2 0 0)">')
  })
})
