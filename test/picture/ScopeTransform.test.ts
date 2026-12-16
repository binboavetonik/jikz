/**
 * A scope's `transform`/`scale` — TikZ's shift, rotate and scale on a
 * scope: coordinates move, strokes, text and nodes keep their size.
 */
import { describe, it, expect } from 'vitest'
import { picture, type PictureOptions } from '../../src/picture/Picture'
import type { PictureItem, ScopeOptions } from '../../src/picture/Container'
import { rel } from '../../src/picture/Frame'
import { Point, point } from '../../src/core/Point'
import { Transform } from '../../src/core/Transform'
import { circle, Circle } from '../../src/geometry/Circle'
import { ellipse, Ellipse } from '../../src/geometry/Ellipse'
import { rect, Rectangle } from '../../src/geometry/Rectangle'
import { arc, Arc } from '../../src/geometry/Arc'
import { line } from '../../src/geometry/Line'
import { parabola } from '../../src/geometry/Parabola'
import { path, Path } from '../../src/path/Path'
import { pathFromSVG } from '../../src/path/svgPath'
import { markPath, MarkedPath } from '../../src/path/MarkedPath'
import { textAlongPath, TextPath } from '../../src/path/TextPath'
import { tree } from '../../src/layout/Tree'
import { angle } from '../../src/ext/angles'
import { node } from '../../src/node/Node'
import { edge, type Edge } from '../../src/node/Edge'
import type { Node } from '../../src/node/Node'
import { allShapes } from '../../src/geometry/shapes'

type Pic = ReturnType<typeof newPic>
const newPic = (o: PictureOptions<typeof allShapes> = {}) => picture({ shapes: allShapes, ...o })

/** The items drawn into one scope. */
function inside(scope: ScopeOptions, build: Parameters<Pic['scope']>[1], o: PictureOptions<typeof allShapes> = {}) {
  let items: readonly PictureItem[] = []
  const pic = newPic(o).scope(scope, (s) => {
    build(s)
    items = s.items
  })
  return { pic, items }
}
const drawn = (items: readonly PictureItem[], i = 0) => (items[i] as { obj: unknown }).obj
const edgeAt = (items: readonly PictureItem[], i: number) => (items[i] as { edge: Edge }).edge
const nodeAt = (items: readonly PictureItem[], i: number) => (items[i] as { node: Node }).node
const near = (a: { x: number; y: number }, b: { x: number; y: number }, digits = 6) => {
  expect(a.x).toBeCloseTo(b.x, digits)
  expect(a.y).toBeCloseTo(b.y, digits)
}

const UNEVEN = new Transform([2, 0.5, -0.3, 1.2, 7, -4]) // a shear and an uneven scale
const MIRROR = Transform.scaling(-1, 1)

describe('scope transform', () => {
  it('moves what is drawn and opens no group', () => {
    const { pic, items } = inside({ transform: Transform.translation(100, 0) }, (s) => s.draw(circle(point(20, 20), 10)))
    expect(pic.toSVG({ width: 200, height: 60 })).not.toContain('<g transform')
    expect(drawn(items)).toMatchObject({ center: { x: 120, y: 20 }, radius: 10 })
  })

  it('scales geometry, not strokes, text or nodes', () => {
    const { pic, items } = inside({ scale: 2 }, (s) => {
      s.draw(circle(point(10, 10), 5), { style: { strokeWidth: 3 } })
        .node('A', { at: point(20, 10), shape: 'circle', width: 30, height: 30 })
        .text(point(5, 5), 'hi', { style: { fontSize: 11 } })
    })
    expect(drawn(items)).toMatchObject({ center: { x: 20, y: 20 }, radius: 10 })
    expect(nodeAt(items, 1).width).toBe(30)
    near(nodeAt(items, 1).center, point(40, 20))
    const svg = pic.toSVG({ width: 60, height: 60 })
    expect(svg).toMatch(/<circle[^>]*r="10"[^>]*stroke-width="3"/)
    expect(svg).toContain('font-size="11"')
  })

  it('turns positions and shapes, and leaves nodes and text upright', () => {
    const { pic, items } = inside({ transform: Transform.rotation(90) }, (s) => {
      s.draw(rect(0, 0, 40, 20))
        .draw(rect(0, 0, 40, 20))
        .node('A', { at: point(50, 0), shape: 'rectangle', width: 40, height: 20 })
        .text(point(10, 0), 'hi')
    })
    // A quarter turn clockwise on screen: x runs down.
    const box = (drawn(items) as { bounds: number[] }).bounds
    ;[-20, 0, 0, 40].forEach((v, i) => expect(box[i]).toBeCloseTo(v))
    near(nodeAt(items, 2).center, point(0, 50))
    expect([nodeAt(items, 2).width, nodeAt(items, 2).rotate]).toEqual([40, 0])
    expect(pic.toSVG({ width: 10, height: 10 })).not.toContain('rotate(')
  })

  it('nests: each scope is written in the one around it', () => {
    const pic = newPic()
    pic.scope({ transform: Transform.translation(100, 0) }, (a) =>
      a.scope({ scale: 2 }, (b) => b.scope({ transform: Transform.rotation(90) }, (c) => c.coordinate('P', point(10, 0))))
    )
    near(pic.resolve('P'), point(100, 20))
  })

  it('reads a name back in the coordinates of the scope that asks', () => {
    const pic = newPic().coordinate('P', point(30, 40))
    pic.scope({ transform: Transform.translation(10, 0).rotate(90).scale(2) }, (s) => {
      near(s.resolve('P'), point(20, -10))
      s.coordinate('Q', s.resolve('P'))
    })
    near(pic.resolve('Q'), point(30, 40))
  })

  it('a mirrored or turned arc still runs from its start to its end', () => {
    for (const t of [MIRROR, Transform.rotation(30).scale(2), Transform.rotation(30).compose(MIRROR)]) {
      const a = arc(point(5, 5), 10, 20, 300)
      const { items } = inside({ transform: t }, (s) => s.draw(a))
      const mapped = drawn(items) as Arc
      expect(mapped).toBeInstanceOf(Arc)
      for (const f of [0, 0.25, 0.5, 1]) near(mapped.pointAt(f), t.apply(a.pointAt(f)))
    }
  })

  it('an uneven scale turns circles into ellipses and keeps every outline exact', () => {
    const shapes = [circle(point(3, 4), 10), ellipse(point(3, 4), 12, 5, 25), arc(point(3, 4), 10, 0, 250)]
    const back = UNEVEN.inverse()
    for (const shape of shapes) {
      const { items } = inside({ transform: UNEVEN }, (s) => s.draw(shape))
      const outline = pathFromSVG((drawn(items) as { toSVGPath(): string }).toSVGPath())
      // Every point of the drawn outline, taken back, is on the original.
      for (let i = 0; i <= 12; i++) {
        const p = back.apply(outline.pointAt(i / 12))
        const local = p.sub(point(3, 4)).rotate(shape instanceof Ellipse ? -shape.rotation : 0)
        const [rx, ry] = shape instanceof Ellipse ? [shape.a, shape.b] : [10, 10]
        expect((local.x / rx) ** 2 + (local.y / ry) ** 2).toBeCloseTo(1, 5)
      }
    }
    const { items } = inside({ transform: UNEVEN }, (s) => s.draw(shapes[0]!).draw(shapes[2]!))
    expect(drawn(items)).toBeInstanceOf(Ellipse)
    const bow = drawn(items, 1) as Path
    near(bow.startPoint!, UNEVEN.apply(shapes[2] instanceof Arc ? shapes[2].start : point(0, 0)))
    near(bow.endPoint!, UNEVEN.apply(shapes[2] instanceof Arc ? shapes[2].end : point(0, 0)))
  })

  it('a rectangle stays one while its sides stay level', () => {
    const r = rect(1, 2, 30, 10)
    expect(drawn(inside({ transform: Transform.scaling(2, -3) }, (s) => s.draw(r)).items)).toMatchObject({
      x: 2, y: -36, width: 60, height: 30,
    })
    expect(drawn(inside({ transform: Transform.rotation(20) }, (s) => s.draw(r)).items)).not.toBeInstanceOf(Rectangle)
  })

  it('edges: out and in turn with the scope, a mirror swaps the bend', () => {
    const turned = inside({ transform: Transform.rotation(90) }, (s) => s.edge(point(0, 0), point(100, 0), { out: 0, in: 90 }))
    expect(edgeAt(turned.items, 0).outAngle).toBeCloseTo(90)
    expect(edgeAt(turned.items, 0).inAngle).toBeCloseTo(180)
    const bent = (t: Transform) => edgeAt(inside({ transform: t }, (s) => s.edge(point(0, 0), point(100, 0), { bendAngle: 30 })).items, 0)
    expect(bent(Transform.scaling(2)).bendAngle).toBe(30)
    expect(bent(MIRROR).bendAngle).toBe(-30)
  })

  it('edges: the corner of -| is square to the scope, and bend points move', () => {
    const { items } = inside({ transform: Transform.rotation(30) }, (s) =>
      s
        .edge(point(0, 0), point(40, 20), { routing: 'horizontal-vertical' })
        .edge(point(0, 0), point(40, 0), { bendPoints: [point(20, 10)] })
    )
    const corner = pathFromSVG(edgeAt(items, 0).toSVGPath()).segments[1]!.points[0]!
    near(corner, Transform.rotation(30).apply(point(40, 0)), 5)
    near(edgeAt(items, 1).bendPoints[0]!, Transform.rotation(30).apply(point(20, 10)))
  })

  it('the pen draws in the scope, labels stay put in px', () => {
    const t = Transform.translation(10, 0).rotate(30).scale(2)
    const { items } = inside({ transform: t }, (s) => {
      s.pen().moveTo(0, 0).hvTo(20, 10).lineTo(rel(5, 0)).arc(0, 90, 4).label('end', { at: 'north', distance: 4 })
    })
    const [stroke, label] = (items[0] as { pen: { items(): PictureItem[] } }).pen.items()
    const p = (stroke as { obj: Path }).obj
    const want = [point(0, 0), point(20, 0), point(20, 10), point(25, 10), point(21, 14)]
    p.segments.forEach((seg, i) => near(seg.points[0]!, t.apply(want[i]!), 5))
    expect(p.segments[4]!.rx).toBeCloseTo(8)
    const at = (label as { at: Point }).at
    const tip = t.apply(want[4]!)
    expect(at.x).toBeCloseTo(tip.x, 5) // straight up on screen, not up in the scope
    expect(at.y).toBeLessThan(tip.y - 4)
  })

  it('a layout moves, its nodes keep their size, its edges stay attached', () => {
    const org = tree({ anchor: 'root' }).root({ name: 'CEO' }).child({ name: 'CTO' }).build()
    const t = Transform.translation(200, 0).rotate(90).scale(1.5)
    const { pic, items } = inside({ transform: t }, (s) => s.add(org))
    const [ceo, cto] = org.nodes as [Node, Node]
    near(pic.resolve('CEO'), t.apply(ceo.center))
    near(pic.resolve('CTO'), t.apply(cto.center))
    expect(pic.getNode('CTO')!.width).toBe(cto.width)
    const e = edgeAt(items, 0)
    // A quarter turn clockwise: the tree grows to the left.
    near(e.from, pic.resolve('CEO.west'))
    near(e.to, pic.resolve('CTO.east'))
  })

  it('nodes and edges drawn by hand follow too', () => {
    const a = node({ at: point(0, 0), shape: allShapes.circle, width: 20, height: 20 })
    const b = node({ at: point(50, 0), shape: allShapes.circle, width: 20, height: 20 })
    const { items } = inside({ scale: 2 }, (s) => s.draw(a).add([b, edge(a, b)]))
    near((drawn(items) as Node).center, point(0, 0))
    near(nodeAt(items, 1).center, point(100, 0))
    near(edgeAt(items, 2).from, point(10, 0))
    near(edgeAt(items, 2).to, point(90, 0))
  })

  it('text and marks on a path keep their size; upright marks stay upright', () => {
    const guide = path().moveTo(point(0, 0)).lineTo(point(10, 0))
    const { items } = inside({ transform: Transform.rotation(90).scale(3) }, (s) =>
      s
        .draw(markPath(guide, { mark: 'stealth', at: 1 }, { mark: { plotMark: 'cross' }, at: 0.5 }))
        .draw(textAlongPath(guide, 'along', { fontSize: 9, side: 'right' }))
    )
    const [tip, cross] = (drawn(items) as MarkedPath).marks
    near(tip!.point, point(0, 30))
    expect([tip!.angle, tip!.scale]).toEqual([90, 1])
    expect(cross!.angle).toBe(0)
    const text = drawn(items, 1) as TextPath
    near(text.path.startPoint!, point(0, 30)) // reversed once, for side: 'right'
    near(text.path.endPoint!, point(0, 0))
    expect(text.options.fontSize).toBe(9)
  })

  it('clips are written in the scope, as `clip` and inside a style', () => {
    const region = circle(point(5, 5), 5)
    const want = circle(point(110, 10), 10).toSVGPath()
    const t = Transform.translation(100, 0).scale(2)
    const clipOf = (scope: ScopeOptions, style = {}) =>
      inside(scope, (s) => s.draw(line(point(0, 0), point(9, 9)), { style })).pic
        .toSVG({ width: 50, height: 50 })
        .match(/<clipPath[^>]*><path d="([^"]*)"/)![1]
    expect(clipOf({ transform: t, clip: region })).toBe(want)
    expect(clipOf({ transform: t, style: { clip: region } })).toBe(want)
    expect(clipOf({ transform: t, every: { path: { clip: region } } })).toBe(want)
    expect(clipOf({ transform: t }, { clip: region })).toBe(want)
  })

  it('what paints itself must map itself, or go on a canvas', () => {
    const badge = { bounds: [0, 0, 1, 1] as [number, number, number, number], paint() {} }
    expect(() => inside({ scale: 2 }, (s) => s.draw(badge))).toThrow(/cannot be mapped.*canvas/)
    expect(() => inside({ canvas: Transform.scaling(2) }, (s) => s.draw(badge))).not.toThrow()
    const { items } = inside({ scale: 2 }, (s) => s.draw(angle(point(10, 0), point(0, 0), point(0, -10), { radius: 4 })))
    expect(drawn(items)).toMatchObject({ A: { x: 20 }, radius: 4 })
  })

  it('works in a math frame: units, y up, counter-clockwise', () => {
    const { pic, items } = inside(
      { transform: Transform.translation(3, 1).rotate(90).scale(2) },
      (s) => {
        s.draw(arc(point(0, 0), 1, 0, 90)).node('A', { at: point(1, 0), rotate: 30 })
        s.edge(point(0, 0), point(1, 0), { out: 45 })
      },
      { frame: 'math', unit: 10 }
    )
    near(pic.resolve('A'), point(3, 3))
    const a = drawn(items) as Arc
    near(a.start, point(30, -30)) // (3, 3): up from the scope's origin
    near(a.end, point(10, -10)) // (1, 1): left of it
    expect(nodeAt(items, 1).rotate).toBe(-30) // the node turns by its own 30° only
    expect(edgeAt(items, 2).outAngle).toBeCloseTo(-135) // 45° + 90°, up and to the left
  })
})

describe('math frame outlines', () => {
  it('draws a conic or a node shape as its outline', () => {
    const { items } = inside({}, (s) => s.draw(parabola(point(1, 2), 1)), { frame: 'math', unit: 10 })
    const p = drawn(items) as Path
    expect(p).toBeInstanceOf(Path)
    const vertexY = Math.max(...p.segments.flatMap((s) => s.points.map((q) => q.y)))
    const own = parabola(point(1, 2), 1).bounds
    expect(p.bounds[0]).toBeCloseTo(own[0] * 10, 4)
    expect(Number.isFinite(vertexY)).toBe(true)
  })

  it('bends to the left of travel on screen, for edges and the pen', () => {
    const pic = newPic({ frame: 'math', unit: 10 }).edge(point(0, 0), point(10, 0), { bendAngle: 30 })
    pic.pen().moveTo(0, 0).to(point(10, 0), { bend: 'left' }).moveTo(0, 0).bendTo(point(10, 0), 30)
    const [c1] = edgeAt(pic.items, 0).controlPoints
    const segs = (pic.items[1] as { pen: { items(): PictureItem[] } }).pen.items()[0] as { obj: Path }
    const curves = segs.obj.segments.filter((s) => s.type === 'C')
    expect(c1.y).toBeLessThan(0)
    for (const c of curves) near(c.points[0]!, c1)
  })

  it('a pen position reads as written', () => {
    const pen = newPic({ frame: 'math' }).pen().moveTo(1, 2).lineTo(rel(1, 1))
    expect(pen.position).toEqual(point(2, 3))
  })

  it('is in centimetres unless told otherwise', () => {
    expect(newPic({ frame: 'math' }).point(1, 1).x).toBeCloseTo(96 / 2.54)
    expect(newPic({ frame: 'math', unit: 1 }).point(1, 1)).toEqual(point(1, -1))
    expect(newPic().length(1)).toBe(1)
    expect(drawn(newPic({ frame: 'math' }).draw(circle(point(0, 0), 1)).items)).toBeInstanceOf(Circle)
  })
})
