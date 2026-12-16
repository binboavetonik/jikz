/** Edges that would cover each other are drawn apart. */
import { describe, it, expect } from 'vitest'
import { graph, layered } from '../../src/layout'
import type { Edge } from '../../src/node/Edge'

const middles = (edges: readonly Edge[]) => edges.map((e) => e.path.pointAt(0.5))
const apart = (edges: readonly Edge[], least: number) => {
  const m = middles(edges)
  m.forEach((p, i) => m.slice(i + 1).forEach((q) => expect(p.distanceTo(q)).toBeGreaterThan(least)))
}

describe('edges between the same two nodes', () => {
  it('bend apart, whichever way they point', () => {
    const l = layered().node('a').node('b').edge('a', 'b').edge('a', 'b').edge('b', 'a').build()
    expect(l.edges).toHaveLength(3)
    apart(l.edges, 5)
    const g = graph().node('a').node('b').edge('a', 'b').edge('b', 'a').circular().build()
    apart(g.edges, 5)
  })

  it('leave a lone edge straight', () => {
    const [e] = layered().node('a').node('b').edge('a', 'b').build().edges
    expect(e!.toSVGPath()).not.toContain('C')
  })

  it('leave an edge that says how it goes alone', () => {
    const g = layered().node('a').node('b').edge('a', 'b', { bendAngle: 10 }).edge('a', 'b').build()
    const alone = layered().node('a').node('b').edge('a', 'b', { bendAngle: 10 }).build()
    expect(g.edges[0]!.toSVGPath()).toBe(alone.edges[0]!.toSVGPath())
  })

  it('grow, when they are loops on one node', () => {
    for (const g of [
      layered().node('a').edge('a', 'a').edge('a', 'a').build(),
      graph().node('a').edge('a', 'a').edge('a', 'a').circular().build(),
    ]) {
      apart(g.edges, 3)
    }
  })
})

describe('layered edge options', () => {
  it('draws each edge as it says, over the defaults', () => {
    const g = layered({ edgeOptions: { arrowEnd: 'stealth' } })
      .node('a').node('b').node('c')
      .edge('a', 'b', { arrowEnd: 'latex', label: 'yes' })
      .edge('a', 'c')
      .build()
    expect(g.edges.map((e) => e.arrowEnd)).toEqual(['latex', 'stealth'])
    expect(g.edges[0]!.labels.map((l) => l.text)).toEqual(['yes'])
  })

  it('builds the same twice', () => {
    const b = layered().node('a').node('b').node('c').edge('a', 'b').edge('b', 'c').edge('c', 'a')
    const draw = () => {
      const r = b.build()
      return [...r.nodes.map((n) => n.center), ...r.edges.map((e) => e.toSVGPath())]
    }
    expect(draw()).toEqual(draw())
  })
})
