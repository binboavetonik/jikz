/** Where any two outlines meet: checked against their polygons, and at the places that are hard. */
import { describe, expect, it } from 'vitest'
import {
  arc, circle, ellipse, intersect, line, path, picture, plot, point, polar, rect, regularPolygon, toPath,
  type IntersectableShape, type Point,
} from '../../src'
import { allShapes } from '../../src/shapes'
import { nearest } from '../../src/path/outline'
import { Track } from '../../src/path/Track'
import { random, type Random } from './random'

const spot = (r: Random) => point(r.range(0, 100), r.range(0, 100))
const SHAPES: ((r: Random) => IntersectableShape)[] = [
  (r) => path().moveTo(spot(r)).curveTo(spot(r), spot(r), spot(r)),
  (r) => path().moveTo(spot(r)).quadraticTo(spot(r), spot(r)).lineTo(spot(r)).close(),
  (r) => ellipse(spot(r), r.range(5, 50), r.range(5, 50), r.range(0, 180)),
  (r) => circle(spot(r), r.range(5, 50)),
  (r) => arc(spot(r), r.range(5, 50), r.range(0, 360), r.range(0, 360)),
  (r) => rect(r.range(0, 60), r.range(0, 60), r.range(5, 50), r.range(5, 50)),
  (r) => regularPolygon(spot(r), r.range(5, 50), 5),
  (r) => plot((x) => 50 + 30 * Math.sin(x / 8), { domain: [0, r.range(20, 100)], samples: 40 }),
  (r) =>
    picture({ shapes: allShapes })
      .node('a', { at: spot(r), shape: r.pick(['cloud', 'star', 'cylinder'] as const), width: 60, height: 40, rotate: r.range(0, 90) })
      .getNode('a')!,
]

const pieces = (shape: IntersectableShape) => Track.of(toPath(shape)).pieces.filter((p) => p.length > 1e-6)
const miss = (shape: IntersectableShape, p: Point) => Math.min(...pieces(shape).map((piece) => nearest(piece, p).miss))
const chords = (shape: IntersectableShape) =>
  pieces(shape).flatMap((p) => {
    const n = p.straight ? 1 : 120
    return Array.from({ length: n }, (_, i) => line(p.at(i / n), p.at((i + 1) / n)))
  })

/** Where the chords cross, away from the ends of either. */
function crossed(a: IntersectableShape, b: IntersectableShape): Point[] {
  const others = chords(b)
  return chords(a).flatMap(({ start: p, end: q }) =>
    others.flatMap(({ start: r, end: s }) => {
      const [u, v, w] = [q.sub(p), s.sub(r), r.sub(p)]
      const det = u.x * v.y - u.y * v.x
      const [k, l] = [(w.x * v.y - w.y * v.x) / det, (w.x * u.y - w.y * u.x) / det]
      return k > 0.01 && k < 0.99 && l > 0.01 && l < 0.99 ? [p.toward(q, k)] : []
    })
  )
}

describe('intersect(), any two outlines', () => {
  it.each(Array.from({ length: 150 }, (_, i) => i + 1))('finds every crossing and nothing else (seed %i)', (seed) => {
    const r = random(seed)
    const [a, b] = [r.pick(SHAPES)(r), r.pick(SHAPES)(r)]
    const { points } = intersect(a, b)
    for (const p of points) expect(Math.max(miss(a, p), miss(b, p))).toBeLessThan(1e-4)
    for (const q of crossed(a, b)) expect(Math.min(...points.map((p) => p.distanceTo(q)))).toBeLessThan(0.6)
    expect(intersect(b, a).points).toHaveLength(points.length)
  })

  it('finds a touch once, wherever on the curves it is', () => {
    const c = point(40, 30)
    for (let i = 0; i < 200; i++) {
      const [angle, R, r] = [i * 0.7317 * 100, 5 + ((i * 37) % 200), 5 + ((i * 53) % 90)]
      const outside = toPath(circle(c.add(polar(angle, R + r)), r))
      const { points } = intersect(toPath(circle(c, R)), outside)
      expect(points).toHaveLength(1)
      expect(points[0]!.distanceTo(c.add(polar(angle, R)))).toBeLessThan(0.1)
    }
  })
})

describe('intersect(), case by case', () => {
  const box = rect(0, 0, 40, 40)
  const at = (a: IntersectableShape, b: IntersectableShape) =>
    intersect(a, b).points.map((p) => [Math.round(p.x * 1e3) / 1e3 + 0, Math.round(p.y * 1e3) / 1e3 + 0])

  it('rectangles, where the borders cross', () => {
    expect(at(box, rect(20, 20, 40, 40))).toEqual([[40, 20], [20, 40]])
    expect(at(box, rect(10, 10, 10, 10))).toEqual([])
    expect(at(box, rect(40, 40, 9, 9))).toEqual([[40, 40]])
  })

  it('an arc and a rectangle', () => {
    expect(at(arc(point(0, 0), 20, 0, 180), rect(-10, -40, 20, 80))).toHaveLength(2)
  })

  it('in order along the first', () => {
    const wave = path().moveTo(point(0, 0)).curveTo(point(40, 80), point(60, -80), point(100, 0))
    expect(at(wave, line(point(100, 0), point(0, 0)))).toEqual([[0, 0], [50, 0], [100, 0]])
  })

  it('a stretch in common', () => {
    const next = intersect(box, rect(40, 10, 40, 20))
    expect(next.coincident).toBe(true)
    expect(next.points.map((p) => p.y)).toEqual([10, 30])
    expect(intersect(ellipse(point(0, 0), 50, 20), ellipse(point(0, 0), 50, 20, 180)).coincident).toBe(true)
    expect(intersect(box, rect(10, 0, 5, 50)).coincident).toBe(true)
  })

  it('a line without end, or between its ends', () => {
    const [oval, short] = [ellipse(point(50, 0), 20, 10), line(point(0, 0), point(1, 0))]
    expect(at(short, oval)).toEqual([[30, 0], [70, 0]])
    expect(intersect(oval, short, { segmentMode: true }).points).toEqual([])
  })

  it('the border of a node', () => {
    const pic = picture().node('a', { at: point(0, 0), width: 40, height: 20 })
    expect(at(pic.getNode('a')!, line(point(0, 0), point(0, 1)))).toEqual([[0, -10], [0, 10]])
  })

  it('says so when it is given something else', () => {
    for (const wrong of ['a', undefined, point(1, 1)]) {
      expect(() => intersect(wrong as never, box)).toThrow(/Expected a path/)
    }
    expect(intersect(path(), box)).toEqual({ points: [], coincident: false })
  })
})
