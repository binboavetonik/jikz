/** Where edges meet what they connect: borders, named anchors, corners, shortening. */
import { describe, it, expect } from 'vitest'
import { point, type Point } from '../../src/core/Point'
import { edge, type EdgeOptions } from '../../src/node/Edge'
import { node, type Node } from '../../src/node/Node'
import { busRouter, orthogonalRouter } from '../../src/node/routers'
import { path } from '../../src/path/Path'
import { allShapes } from '../../src/shapes'

type Kind = keyof typeof allShapes

const make = (shape: Kind, x: number, y: number, width = 80, height = 40) =>
  node({ at: point(x, y), shape: allShapes[shape], width, height, minWidth: 0, minHeight: 0 })
const kinds = Object.keys(allShapes) as Kind[]

/**
 * How far `p` is from the border of `n`, as seen from its centre. Where
 * part of a shape hides the rest — an arrow box's heads — the border
 * jumps from one direction to the next, and `p` may be anywhere between.
 */
const onBorder = (n: Node, p: Point) => {
  const angle = n.center.angleTo(p)
  const far = [-1e-3, 0, 1e-3].map((d) => n.anchor(angle + d).distanceTo(n.center))
  const here = p.distanceTo(n.center)
  return Math.max(0, here - Math.max(...far), Math.min(...far) - here)
}

describe.each(kinds)('edges of a %s', (kind) => {
  const A = make(kind, 0, 0)
  const places = [[200, 120], [-200, 70], [150, -160], [0, 150], [60, 12], [-30, 170]] as const
  const ways: EdgeOptions[] = [
    {},
    { routing: 'horizontal-vertical' },
    { routing: 'vertical-horizontal' },
    { route: orthogonalRouter() },
    { route: busRouter({ y: 90 }) },
    { bendPoints: [point(90, 90)] },
    { bendAngle: 30 },
    { out: 300, in: 120 },
    { route: (from, to) => path().moveTo(from).curveTo(from.add(0, 130), to.sub(0, 130), to) },
  ]

  it.each(ways.map((w, i) => [i, w] as const))('way %i starts and ends on the borders', (_, way) => {
    for (const [x, y] of places) {
      const B = make(kind, x, y, 60, 30)
      const e = edge(A, B, way)
      // Nodes that overlap have no line between their borders.
      if (Math.abs(x) < 80 && Math.abs(y) < 40) continue
      expect(onBorder(A, e.from), `from, ${x},${y}`).toBeLessThan(1e-6)
      expect(onBorder(B, e.to), `to, ${x},${y}`).toBeLessThan(1e-6)
    }
  })
})

describe('legs', () => {
  const A = make('rectangle', 0, 0)

  it('leave and arrive square to the side they cross', () => {
    const e = edge(A, make('rectangle', 200, 100), { routing: 'horizontal-vertical' })
    expect(e.toSVGPath()).toBe('M 40 0 L 200 0 L 200 80')
  })

  it('skip a corner inside the node', () => {
    // The corner (20, 0) is within A, so the line starts down at once.
    const e = edge(A, make('rectangle', 20, 100), { routing: 'horizontal-vertical' })
    expect(e.waypoints.map((p) => [Math.round(p.x * 1e6) / 1e6, Math.round(p.y * 1e6) / 1e6])).toEqual([[20, 20], [20, 80]])
  })

  it('a custom route may start where it likes outside the node', () => {
    const e = edge(A, point(200, 0), { route: (_, to) => path().moveTo(point(60, 50)).lineTo(to) })
    expect(e.toSVGPath()).toBe('M 60 50 L 200 0')
  })
})

describe('named anchors', () => {
  const A = make('rectangle', 0, 0)
  const B = make('rectangle', 200, 100)

  it('are used as they are', () => {
    const e = edge(A, B, { fromAnchor: 'south', toAnchor: 'west', routing: 'vertical-horizontal' })
    expect([e.from, e.to]).toEqual([A.anchor('south'), B.anchor('west')])
  })

  it('the other end aims at the anchor, not the centre', () => {
    const e = edge(A, B, { toAnchor: 'north' })
    expect(e.from).toEqual(A.anchor(A.center.angleTo(B.anchor('north'))))
  })
})

describe('curves', () => {
  const A = make('circle', 0, 0, 40, 40)
  const B = make('circle', 200, 0, 40, 40)

  it('leave the border where they are heading, as in TikZ', () => {
    const out = edge(A, B, { out: 270, in: 180 })
    expect(out.from).toEqual(A.anchor(270))
    expect(out.to).toEqual(B.anchor(180))
    const bent = edge(A, B, { bendAngle: 30 })
    expect(bent.from).toEqual(A.anchor(-30))
    expect(bent.to).toEqual(B.anchor(210))
  })

  it('there and back with the same bend do not overlap', () => {
    const [go, back] = [edge(A, B, { bendAngle: 20 }), edge(B, A, { bendAngle: 20 })]
    expect(go.pointAt(0.5).y).toBeLessThan(-10)
    expect(back.pointAt(0.5).y).toBeGreaterThan(10)
    expect(go.from.distanceTo(back.to)).toBeGreaterThan(10)
  })
})

describe('shortening', () => {
  it('keeps `from` and `to`, and cuts along the line', () => {
    const long = edge(point(0, 0), point(100, 60), { routing: 'horizontal-vertical' })
    const e = edge(point(0, 0), point(100, 60), { routing: 'horizontal-vertical', shortenStart: 5, shortenEnd: 70 })
    expect([e.from, e.to]).toEqual([long.from, long.to])
    expect([e.start, e.end]).toEqual([point(5, 0), point(90, 0)])
    const curve = edge(point(0, 0), point(100, 0), { bendAngle: 45 })
    const cut = edge(point(0, 0), point(100, 0), { bendAngle: 45, shortenStart: 10, shortenEnd: 10 })
    expect(cut.start.distanceTo(curve.pointAt(10 / curve.path.length))).toBeLessThan(1e-3)
    expect(cut.path.length).toBeCloseTo(curve.path.length - 20, 3)
  })
})
