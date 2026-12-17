/**
 * Edges between nodes of any shape, size and outer separation, routed
 * any way: they start and end on the borders, leave and arrive from
 * outside, and an edge label keeps clear of its line.
 */
import { describe, expect, it } from 'vitest'
import { point, polar, type Point } from '../../src/core/Point'
import { edge, type Edge, type EdgeOptions } from '../../src/node/Edge'
import { node, type Node } from '../../src/node/Node'
import { allShapes } from '../../src/shapes'
import type { Label } from '../../src/text/Label'
import { random, seeds, word, type Random } from './random'

type Kind = keyof typeof allShapes

/** Shapes whose drawing reaches past their border: a callout's pointer, an arrow box's heads. */
const REACHING = new Set<string>(['rectangle callout', 'ellipse callout', 'cloud callout', 'arrow box'])
const KINDS = (Object.keys(allShapes) as Kind[]).filter((k) => !REACHING.has(k))
const SAMPLES = 400
/**
 * Shapes with points or dents: a line from border point to border point
 * may cut across a point on its way in, in TikZ too.
 */
const DENTED = new Set<string>([
  'star', 'starburst', 'dart', 'single arrow', 'double arrow', 'cloud', 'tape', 'signal',
  'magnifying glass', 'magnetic tape',
])

const make = (r: Random, at: Point, kinds: readonly Kind[] = KINDS): Node =>
  node({
    at,
    text: word(r, 1, 12),
    shape: allShapes[r.pick(kinds)],
    outerSep: r.chance(0.5) ? 0 : r.range(0, 6),
  })

/** Half the diagonal of a node's box: no part of it is further from its centre. */
const reach = (n: Node) => Math.hypot(n.width, n.height) / 2

/** A pair of nodes with room between them. */
function pair(r: Random, kinds?: readonly Kind[]): [Node, Node] {
  const a = make(r, point(0, 0), kinds)
  const b = make(r, point(0, 0), kinds)
  const far = reach(a) + reach(b) + r.range(20, 160)
  return [a, b.moveTo(polar(r.range(0, 360), far))]
}

/** How far `p` is from where the border of `n` is, seen from its centre. */
const offBorder = (n: Node, p: Point) => {
  const angle = n.center.angleTo(p)
  const far = [-1e-3, 0, 1e-3].map((d) => n.anchor(angle + d).distanceTo(n.center))
  const here = p.distanceTo(n.center)
  return Math.max(0, here - Math.max(...far), Math.min(...far) - here)
}

/** Points along the edge, evenly by length, with how far along each is. */
const samples = (e: Edge): { p: Point; at: number }[] =>
  Array.from({ length: SAMPLES + 1 }, (_, i) => ({ p: e.pointAt(i / SAMPLES), at: (i / SAMPLES) * e.length }))

const describeCase = (a: Node, b: Node, way: EdgeOptions) =>
  `${a.shape.kind} "${a.text}" → ${b.shape.kind} "${b.text}" at ${b.center.toString()}, ${JSON.stringify(way)}`

describe('an edge between two nodes', () => {
  it.each(seeds(300))('seed %i: starts and ends on the borders, leaving and arriving from outside', (seed) => {
    const r = random(seed)
    const [a, b] = pair(r)
    const way: EdgeOptions = r.pick<EdgeOptions>([
      {},
      { bend: r.range(-60, 60) },
      { bend: r.pick(['left', 'right'] as const) },
      { out: r.range(0, 360), in: r.range(0, 360) },
      { out: r.range(0, 360), in: r.range(0, 360), looseness: r.range(0.4, 2.5) },
    ])
    const e = edge(a, b, way)
    const what = describeCase(a, b, way)

    expect(offBorder(a, e.from), what).toBeLessThan(1e-6)
    expect(offBorder(b, e.to), what).toBeLessThan(1e-6)
    expect(e.start.distanceTo(e.from), what).toBeLessThan(1e-9)
    expect(e.end.distanceTo(e.to), what).toBeLessThan(1e-9)

    // The first and last stretch are outside the nodes: the line leaves
    // its node where it starts. Given its own angles it may turn back
    // over the node later on, as in TikZ, so only its first few px count.
    const stretch = Math.min('out' in way ? 3 : 20, e.length / 4)
    for (const { p, at } of samples(e).slice(1, -1)) {
      if (at <= stretch) expect(a.contains(p), `${what}: ${at.toFixed(1)} px in`).toBe(false)
      if (at >= e.length - stretch) expect(b.contains(p), `${what}: ${(e.length - at).toFixed(1)} px before the end`).toBe(false)
    }
  })

  it.each(seeds(150))('seed %i: drawn straight or gently bent, stays out of both nodes', (seed) => {
    const r = random(seed)
    const [a, b] = pair(r, KINDS.filter((k) => !DENTED.has(k)))
    const way: EdgeOptions = r.chance(0.5) ? {} : { bend: r.range(-30, 30) }
    const e = edge(a, b, way)
    const what = describeCase(a, b, way)
    for (const { p, at } of samples(e).slice(1, -1)) {
      expect(a.contains(p) || b.contains(p), `${what}: ${at.toFixed(1)} px in`).toBe(false)
    }
  })

  it.each(seeds(150))('seed %i: drawn -| or |-, runs square from border to border', (seed) => {
    const r = random(seed)
    const a = make(r, point(0, 0))
    const b0 = make(r, point(0, 0))
    // Apart on both axes, so the corner is outside both nodes.
    const dx = (a.width + b0.width) / 2 + r.range(15, 150)
    const dy = (a.height + b0.height) / 2 + r.range(15, 150)
    const b = b0.moveTo(point(r.pick([-1, 1]) * dx, r.pick([-1, 1]) * dy))
    const routing = r.pick(['horizontal-vertical', 'vertical-horizontal'] as const)
    const e = edge(a, b, { routing })
    const what = describeCase(a, b, { routing })

    expect(offBorder(a, e.from), what).toBeLessThan(1e-6)
    expect(offBorder(b, e.to), what).toBeLessThan(1e-6)
    const [p, corner, q] = [e.from, ...e.waypoints.slice(-2)] as [Point, Point, Point]
    expect(e.waypoints, what).toHaveLength(3)
    expect(corner.distanceTo(routing === 'horizontal-vertical' ? point(b.center.x, a.center.y) : point(a.center.x, b.center.y)), what).toBeLessThan(1e-9)
    // Each leg is level or upright, and goes through its node's centre.
    for (const [from, to] of [[p, corner], [corner, q]] as const) {
      expect(Math.min(Math.abs(from.x - to.x), Math.abs(from.y - to.y)), what).toBeLessThan(1e-9)
    }
  })
})

describe('a label on an edge', () => {
  /** Corners of a label's box, turned with it. */
  const corners = (at: Point, width: number, height: number, turn: number): Point[] =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => point((sx! * width) / 2, (sy! * height) / 2).rotate(turn).add(at))

  /** Whether `p` is inside the box, by more than `margin`. */
  const inside = (p: Point, at: Point, width: number, height: number, turn: number, margin: number) => {
    const q = p.sub(at).rotate(-turn)
    return Math.abs(q.x) < width / 2 - margin && Math.abs(q.y) < height / 2 - margin
  }

  const label = (r: Random): Label => ({
    text: word(r, 1, 14),
    pos: r.range(0.25, 0.75),
    ...(r.chance(0.5) ? { swap: true } : {}),
    ...(r.chance(0.5) ? { sloped: true } : {}),
    ...(r.chance(0.3) ? { distance: r.range(0, 12) } : {}),
  })

  it.each(seeds(200))('seed %i: on a straight edge, is as far from it as asked, no more', (seed) => {
    const r = random(seed)
    const [a, b] = pair(r)
    const e = edge(a, b)
    const l = label(r)
    const { at, width, height, rotate = 0 } = e.placeLabel(l)
    const what = `${describeCase(a, b, {})}, ${JSON.stringify(l)}`

    // Signed distances of the corners from the line, across it.
    const across = e.from.angleTo(e.to) + 90
    const n = polar(across, 1)
    const d = corners(at, width, height, rotate).map((c) => c.sub(e.from).x * n.x + c.sub(e.from).y * n.y)
    const side = Math.sign(d.reduce((s, v) => s + v, 0))
    const gap = l.distance ?? 4
    expect(Math.min(...d.map((v) => v * side)), what).toBeCloseTo(gap, 6)
  })

  it.each(seeds(200))('seed %i: on a gently bent edge, keeps clear of it', (seed) => {
    const r = random(seed)
    const [a, b] = pair(r)
    const way: EdgeOptions = { bend: r.range(-35, 35) }
    const e = edge(a, b, way)
    const l = label(r)
    const { at, width, height, rotate = 0 } = e.placeLabel(l)
    const what = `${describeCase(a, b, way)}, ${JSON.stringify(l)}`
    for (const { p, at: along } of samples(e)) {
      expect(inside(p, at, width, height, rotate, 0.05), `${what}: ${along.toFixed(1)} px along`).toBe(false)
    }
  })
})
