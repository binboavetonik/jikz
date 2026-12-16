/**
 * Where layouts go, and what their nodes are called: the same rules for
 * all of them.
 */
import { describe, it, expect } from 'vitest'
import { chain, chainFrom, graph, layered, matrix, tree, treeFromSpec, type TreeNodeSpec } from '../../src/layout'
import type { LayoutOptions, LayoutResult } from '../../src/layout'
import { point } from '../../src/core/Point'
import { Transform } from '../../src/core/Transform'
import { node } from '../../src/node/Node'
import { picture } from '../../src/picture/Picture'

const BUILDERS: Record<string, (o: LayoutOptions) => LayoutResult> = {
  tree: (o) => tree(o).root({ name: 'a' }).children([{ name: 'b' }, 'wider text', 'c']).build(),
  treeRight: (o) => tree({ ...o, grow: 'right' }).root({ name: 'a' }).children([{ name: 'b' }, 'c']).build(),
  treeUp: (o) => tree({ ...o, grow: 'up' }).root({ name: 'a' }).children([{ name: 'b' }, 'c']).build(),
  layered: (o) => layered(o).node('a').node('b').node('c').edge('a', 'b').edge('a', 'c').build(),
  clusters: (o) =>
    layered(o).node('a').node('b').node('c').edge('a', 'b').edge('b', 'c').cluster('K', ['a', 'b']).build(),
  apart: (o) =>
    layered(o).node('a').node('b').node('c').edge('a', 'b').edge('b', 'c').cluster('K', ['a', 'b'], { grow: 'right' }).build(),
  chain: (o) => chain(o).node({ name: 'a' }).node({ name: 'b' }).going('below left').node('c').build(),
  matrix: (o) => matrix(o).rows([[{ name: 'a' }, { name: 'b' }], ['long text', 'd']]).build(),
  circular: (o) => graph(o).node('a').node('b').node('c').edge('a', 'b').circular().build(),
  force: (o) => graph(o).node('a').node('b').node('c').edge('a', 'b').force({ seed: 3 }).build(),
}

const near = (p: { x: number; y: number }, q: { x: number; y: number }) => {
  expect(p.x).toBeCloseTo(q.x, 6)
  expect(p.y).toBeCloseTo(q.y, 6)
}

describe.each(Object.entries(BUILDERS))('%s', (_, build) => {
  const at = point(37, -12)

  it('has its top left corner at `at`', () => {
    const r = build({ at })
    near({ x: r.bounds[0], y: r.bounds[1] }, at)
  })

  it('starts at (0, 0) when nothing is said', () => {
    expect(build({}).bounds.slice(0, 2).map((n) => Math.abs(Math.round(n * 1e6)))).toEqual([0, 0])
  })

  it('takes another anchor of its box', () => {
    const { bounds: b } = build({ at, anchor: 'center' })
    near({ x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }, at)
    const { bounds: c } = build({ at, anchor: 'south east' })
    near({ x: c[2], y: c[3] }, at)
  })

  it('takes a node of its own for the anchor, or a point of it', () => {
    near(build({ at, anchor: 'b' }).getNode('b')!.center, at)
    near(build({ at, anchor: 'b.west' }).getNode('b')!.anchor('west'), at)
  })

  it('has bounds round every node', () => {
    const { nodes, bounds } = build({ at })
    for (const n of nodes) {
      const b = n.bounds
      expect(b[0]).toBeGreaterThanOrEqual(bounds[0] - 1e-9)
      expect(b[1]).toBeGreaterThanOrEqual(bounds[1] - 1e-9)
      expect(b[2]).toBeLessThanOrEqual(bounds[2] + 1e-9)
      expect(b[3]).toBeLessThanOrEqual(bounds[3] + 1e-9)
    }
  })

  it('goes where a node at the same place goes, in any frame', () => {
    const r = build({ at: point(2, 1), anchor: 'a' })
    for (const options of [{}, { frame: 'math' }, { frame: 'math', unit: 50 }] as const) {
      const pic = picture(options).node('here', { at: point(2, 1) }).add(r)
      near(pic.point('a'), pic.point('here'))
      // The gaps are px: nothing is scaled or turned over.
      const gap = (p: typeof pic) => p.point('b').sub(p.point('a'))
      near(gap(pic), r.getNode('b')!.center.sub(r.getNode('a')!.center))
    }
  })
})

describe('names by place', () => {
  it('calls the children of a node after it', () => {
    const r = tree({ name: 'org' })
      .root('CEO')
      .child('CTO').children(['Dev', 'QA']).parent()
      .child({ name: 'fin', text: 'CFO' }).child('Books')
      .build()
    expect(r.nodes.map((n) => [n.name, n.text])).toEqual([
      ['org', 'CEO'],
      ['org-1', 'CTO'],
      ['org-1-1', 'Dev'],
      ['org-1-2', 'QA'],
      ['fin', 'CFO'],
      ['fin-1', 'Books'],
    ])
  })

  it('counts a chain and a matrix from 1', () => {
    expect(chain({ name: 'c' }).node('x').node('x').build().nodes.map((n) => n.name)).toEqual(['c-1', 'c-2'])
    const m = matrix({ name: 'm' }).rows([['x', 'x'], ['x', 'x']]).build()
    expect(m.nodes.map((n) => n.name)).toEqual(['m-1-1', 'm-1-2', 'm-2-1', 'm-2-2'])
    expect(m.getNode('m-2-1')).toBe(m.cells[1]![0])
  })

  it('takes no name from a text, so texts may repeat', () => {
    const r = tree().root('x').children(['x', 'x']).build()
    expect(r.nodes.every((n) => !n.name)).toBe(true)
    expect(picture().add(r).names).toEqual([])
    expect(picture().add(tree({ name: 't' }).root('x').children(['x', 'x']).build()).names).toEqual(['t', 't-1', 't-2'])
  })

  it('lets a name stand in for a text that is not given', () => {
    const r = tree().root({ name: 'a' }).child({ name: 'b', text: '' }).build()
    expect(r.nodes.map((n) => n.text)).toEqual(['a', ''])
  })

  it('says which node an edge does not find', () => {
    expect(() => graph().node('a').edge('a', 'b').build()).toThrow(/unknown node "b"/)
    expect(() => layered().node('a').edge('a', 'b')).toThrow(/unknown node "b"/)
  })
})

describe('add()', () => {
  it('moves a layout with the scope it is added in', () => {
    const r = tree({ at: point(2, 1), anchor: 'root' }).root({ name: 'a' }).child({ name: 'b' }).build()
    const pic = picture({ frame: 'math', unit: 50 }).scope({ transform: Transform.translation(1, 1) }, (s) => {
      s.node('here', { at: point(2, 1) }).add(r)
    })
    near(pic.point('a'), pic.point('here'))
    near(pic.point('a'), point(150, -100))
  })

  it('leaves a node that is there already where it is', () => {
    const pic = picture({ frame: 'math', unit: 50 }).node('A', { at: point(1, 1), text: 'A' })
    pic.add(chainFrom(pic.getNode('A')!, { name: 'c' }).node('B').build())
    expect(pic.names).toEqual(['A', 'c-2'])
    near(pic.point('A'), point(50, -50))
    expect(pic.point('c-2').y).toBeCloseTo(-50)
    // A once, then the edge and B.
    expect(pic.items.map((i) => i.kind)).toEqual(['node', 'edge', 'node'])
  })

  it('draws clusters, outermost first, under the rest, and knows their names', () => {
    const g = layered({ at: point(10, 10) })
      .node('a').node('b').node('c')
      .edge('a', 'b').edge('b', 'c')
      .cluster('in', ['a'], { label: 'Inside' })
      .cluster('out', ['in', 'b'], { label: 'Outside' })
      .build()
    const pic = picture().add(g, { clusters: { style: { fill: '#eeeeee' }, textStyle: { fill: '#123456' } } })
    expect(pic.names).toEqual(['out', 'in', 'a', 'b', 'c'])
    expect(pic.items.map((i) => i.kind)).toEqual(['bare', 'text', 'bare', 'text', 'edge', 'edge', 'node', 'node', 'node'])
    const svg = pic.toSVG({ fit: true })
    expect(svg).toContain('>Outside<')
    expect(svg.match(/fill="#123456"/g)).toHaveLength(2)
    // An edge to a cluster stops at its box.
    const [x0, , x1, y1] = g.getCluster('out')!.bounds
    near(pic.resolve('out.south'), point((x0 + x1) / 2, y1))
  })

  it('moves clusters with their nodes in a math frame', () => {
    const g = layered({ at: point(1, 1) }).node('a').node('b').edge('a', 'b').cluster('K', ['a']).build()
    const pic = picture({ frame: 'math', unit: 50 }).add(g)
    near(pic.getNode('K')!.center, pic.getNode('a')!.center)
    expect(pic.getNode('K')!.width).toBeCloseTo(g.getCluster('K')!.rect.width)
  })

  it('refuses a cluster whose name is taken', () => {
    const g = layered().node('a').cluster('K', ['a']).build()
    expect(() => picture().node('K', { at: point(0, 0) }).add(g)).toThrow(/"K" already exists/)
  })
})

describe('matrix cells', () => {
  const tall = { text: 'x', width: 20, height: 60 }
  const m = (anchor?: string) =>
    matrix({ nodeOptions: anchor ? { anchor } : {} }).rows([[tall, { text: 'y', width: 20, height: 20 }]]).build()

  it('line up on their centres', () => {
    const [a, b] = m().cells[0]!
    expect(a!.center.y).toBeCloseTo(b!.center.y)
  })

  it('or on the anchor the nodes are given', () => {
    const [a, b] = m('south').cells[0]!
    expect(a!.anchor('south').y).toBeCloseTo(b!.anchor('south').y)
    const [c, d] = matrix({ nodeOptions: { anchor: 'west' } })
      .rows([[{ text: '', width: 30, height: 20 }], [{ text: '', width: 70, height: 20 }]])
      .build()
      .column(0)
    expect(c!.anchor('west').x).toBeCloseTo(d!.anchor('west').x)
  })

  it('never overlap, whatever they line up on', () => {
    for (const anchor of ['center', 'base', 'north', 'south west', 'east']) {
      const { nodes } = matrix({ rowSep: 4, columnSep: 4, nodeOptions: { anchor } })
        .rows([[tall, 'a', 'wide text'], ['q', tall, 'b'], ['long long text', 'p', tall]])
        .build()
      nodes.forEach((a, i) =>
        nodes.slice(i + 1).forEach((b) => {
          const [p, q] = [a.bounds, b.bounds]
          expect(p[0] < q[2] - 1e-9 && q[0] < p[2] - 1e-9 && p[1] < q[3] - 1e-9 && q[1] < p[3] - 1e-9).toBe(false)
        })
      )
    }
  })
})

describe('trees of any size', () => {
  const dot = { text: '', width: 0, height: 0, minWidth: 0, minHeight: 0 }

  it('keeps leaves of no size apart', () => {
    const [, a, b, c] = tree({ siblingSep: 12 }).root('r').children([dot, dot, dot]).build().nodes
    expect(b!.center.x - a!.center.x).toBeCloseTo(12)
    expect(c!.center.x - b!.center.x).toBeCloseTo(12)
  })

  it('does not run out of stack', () => {
    let spec: TreeNodeSpec = { content: 'x' }
    for (let i = 0; i < 4000; i++) spec = { content: 'x', children: [spec] }
    expect(treeFromSpec(spec).levelCount).toBe(4001)
  })

  it('takes the same words for directions as the others', () => {
    for (const [a, b] of [['down', 'below'], ['up', 'above']] as const) {
      const at = (grow: typeof a | typeof b) => {
        const c = tree({ grow }).root('r').child({ name: 'c' }).build().getNode('c')!.center
        const l = layered({ grow }).node('r').node('c').edge('r', 'c').build().getNode('c')!.center
        const h = chain({ grow }).node('r').node({ name: 'c' }).build().getNode('c')!.center
        return [c, l, h].map((p) => [p.x, p.y])
      }
      expect(at(a)).toEqual(at(b))
    }
  })
})

describe('standing nodes', () => {
  it('keeps a node given to chainFrom, and has no place of its own', () => {
    const a = node({ at: point(5, 5), text: 'A' })
    const r = chainFrom(a).node('B').build()
    expect(r.nodes[0]).toBe(a)
    expect(r.at).toBeUndefined()
  })
})
