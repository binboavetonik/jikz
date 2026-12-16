/**
 * One word, one meaning: what the geometry classes share by name they
 * share by behaviour.
 */
import { describe, expect, it } from 'vitest'
import {
  arc, circle, ellipse, hyperbola, line, parabola, path, point, polygon, plotFromPoints, rect, triangle,
  type Point, type PointLike,
} from '../../src/index'

const square = [point(0, 0), point(20, 0), point(20, 20), point(0, 20)]
const figures = {
  circle: circle(point(10, 10), 10),
  ellipse: ellipse(point(10, 10), 10, 6, 30),
  rectangle: rect(0, 0, 20, 20),
  polygon: polygon(square),
  triangle: triangle(point(0, 0), point(20, 0), point(5, 15)),
}
const lines = {
  line: line(point(0, 0), point(20, 10)),
  arc: arc(point(0, 0), 10, 20, 140),
  path: path().moveTo(point(0, 0)).lineTo(point(20, 0)).lineTo(point(20, 20)),
}
const curves = { parabola: parabola(point(5, 5), 4), hyperbola: hyperbola(point(5, 5), 6, 4) }
const near = (a: PointLike, b: PointLike) => {
  expect(a.x).toBeCloseTo(b.x, 6)
  expect(a.y).toBeCloseTo(b.y, 6)
}
/** What they all are, said once: a union of overloads cannot be called. */
interface Scalable {
  scale(factor: number, about?: PointLike): { bounds: [number, number, number, number] }
}
/** The bounds, as the two corners. */
const corners = ([x0, y0, x1, y1]: readonly [number, number, number, number]) => [point(x0, y0), point(x1, y1)] as const

describe.each(Object.entries(figures))('%s', (_, f) => {
  const out = f.boundaryPoint(33)
  const middle = f.boundaryPoint(33).midpoint(f.center)

  it('contains its inside and its border, and passes through the border alone', () => {
    expect([f.contains(middle), f.contains(out, 1e-6), f.contains(point(90, 90))]).toEqual([true, true, false])
    expect([f.passesThrough(middle, 1e-6), f.passesThrough(out, 1e-6)]).toEqual([false, true])
  })
})

describe.each(Object.entries(lines))('%s', (_, l) => {
  it('has its points by the share of the way', () => {
    const { length } = l
    const back = l.reverse()
    for (const t of [0, 0.25, 1]) near(l.pointAt(t), back.pointAt(1 - t))
    expect(length).toBeGreaterThan(0)
  })
})

it('a line contains what is between its ends, and passes through the rest', () => {
  const l = lines.line
  expect([l.contains(point(10, 5)), l.contains(point(40, 20))]).toEqual([true, false])
  expect([l.passesThrough(point(10, 5)), l.passesThrough(point(40, 20)), l.passesThrough(point(1, 9))]).toEqual([true, true, false])
})

describe.each(Object.entries({ ...figures, ...curves, path: lines.path, plot: plotFromPoints(square) }))('%s', (name, f) => {
  const about = point(7, -3)
  const move = (p: Point) => about.add(p.sub(about).scale(2))

  it('is scaled about the point that is given', () => {
    if (name === 'parabola' || name === 'hyperbola') return // these are endless, and bounds are a part of them
    const [a, b] = corners(f.bounds)
    const [c, d] = corners((f as Scalable).scale(2, about).bounds)
    near(c, move(a))
    near(d, move(b))
  })

  it('and stays where it is without one, unless it has no middle', () => {
    const [a, b] = corners(f.bounds)
    const [c, d] = corners((f as Scalable).scale(1).bounds)
    near(a, c)
    near(b, d)
  })

  it('says what it is', () => {
    expect(f.kind).toBe(name)
  })
})

it('a side each way: rectangles, polygons, paths and plots', () => {
  const about = point(10, 10)
  for (const f of [figures.rectangle, figures.polygon, path().moveTo(point(0, 0)).rectangle(point(20, 20)), plotFromPoints(square)]) {
    expect(f.scale(2, 1, about).bounds.map((v) => Math.round(v))).toEqual([-10, 0, 30, 20])
  }
  expect(figures.rectangle.scale(-1, 1, about)).toMatchObject({ x: 0, width: 20 })
})

it('conics turn about a point too', () => {
  for (const f of [figures.ellipse, curves.hyperbola]) near(f.rotate(90, point(0, 0)).center, f.center.rotate(90))
  near(curves.parabola.rotate(90, point(0, 0)).vertex, point(-5, 5))
})

it('a point takes a coordinate from another', () => {
  const [a, b] = [point(1, 2), point(8, 9)]
  near(a.withXOf(b), point(8, 2))
  near(a.withYOf(b), point(1, 9))
})
