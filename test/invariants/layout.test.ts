/**
 * Layouts of nodes with real text, in every direction: no two nodes
 * overlap, levels follow the way the layout grows, and an input that
 * can be drawn without crossings is.
 */
import { describe, expect, it } from 'vitest'
import { chain, type ChainDirection } from '../../src/layout/Chain'
import { layered, type LayeredResult } from '../../src/layout/Layered'
import { matrix } from '../../src/layout/Matrix'
import type { LayoutGrowth, LayoutNode, LayoutResult } from '../../src/layout/shared'
import { treeFromSpec, type TreeNodeSpec } from '../../src/layout/Tree'
import type { Node } from '../../src/node/Node'
import { allShapes } from '../../src/shapes'
import { random, seeds, word, type Random } from './random'

const GROW: LayoutGrowth[] = ['down', 'up', 'right', 'left']
const SHAPES = ['rectangle', 'circle', 'ellipse', 'diamond', 'rounded rectangle', 'trapezium'] as const

/** A node of some shape, with one or two lines of text. */
const content = (r: Random): LayoutNode => ({
  text: r.chance(0.2) ? `${word(r, 1, 8)}\n${word(r, 1, 8)}` : word(r, 1, 14),
  shape: allShapes[r.pick(SHAPES)],
  ...(r.chance(0.2) ? { minWidth: r.range(10, 80) } : {}),
})

/** The box of a node: its centre and size. */
const box = (n: Node) => ({ x0: n.center.x - n.width / 2, x1: n.center.x + n.width / 2, y0: n.center.y - n.height / 2, y1: n.center.y + n.height / 2 })

/**
 * Whether two nodes' shapes overlap: a point just inside the border of
 * one is inside the other. Boxes may overlap where shapes do not.
 */
function shapesMeet(a: Node, b: Node): boolean {
  for (const [p, q] of [[a, b], [b, a]] as const) {
    if (q.contains(p.center)) return true
    for (let angle = 0; angle < 360; angle += 2) {
      const edge = p.boundaryPoint(angle)
      if (q.contains(p.center.add(edge.sub(p.center).scale(1 - 1e-6)))) return true
    }
  }
  return false
}

/** Pairs of nodes whose boxes overlap, named; with `shapes`, only those whose shapes do too. */
function overlaps(nodes: readonly Node[], shapes = false): string[] {
  const boxes = nodes.map(box)
  const out: string[] = []
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const [a, b] = [boxes[i]!, boxes[j]!]
      const dx = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
      const dy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
      if (dx > 1e-6 && dy > 1e-6 && (!shapes || shapesMeet(nodes[i]!, nodes[j]!))) out.push(`${nodes[i]!.name} ${nodes[i]!.center} and ${nodes[j]!.name} ${nodes[j]!.center}`)
    }
  }
  return out
}

/** Distance along the way a layout grows. */
const along = (grow: LayoutGrowth, n: Node) =>
  grow === 'down' ? n.center.y : grow === 'up' ? -n.center.y : grow === 'right' ? n.center.x : -n.center.x
/** Position across it. */
const across = (grow: LayoutGrowth, n: Node) => (grow === 'down' || grow === 'up' ? n.center.x : n.center.y)

function randomTree(r: Random, depth = 0): TreeNodeSpec {
  const spec: TreeNodeSpec = { content: content(r) }
  if (depth < 4 && r.chance(depth === 0 ? 1 : 0.6)) {
    spec.children = Array.from({ length: r.int(1, 4) }, () => randomTree(r, depth + 1))
  }
  return spec
}

/** Edges between nodes of adjacent levels that cross, given each node's level and place across. */
function crossings(edges: readonly [Node, Node][], level: Map<Node, number>, place: (n: Node) => number): number {
  let count = 0
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const [[a, b], [c, d]] = [edges[i]!, edges[j]!]
      if (level.get(a) !== level.get(c) || level.get(b) !== level.get(d)) continue
      if (a === c || b === d) continue
      if (Math.sign(place(a) - place(c)) * Math.sign(place(b) - place(d)) < 0) count++
    }
  }
  return count
}

describe('tree', () => {
  it.each(seeds(400))('seed %i: no two nodes overlap, and children are a level on', (seed) => {
    const r = random(seed)
    const grow = r.pick(GROW)
    const options = { grow, align: r.pick(['parent', 'rank'] as const), levelSep: r.range(10, 60), siblingSep: r.range(2, 30) }
    const t = treeFromSpec(randomTree(r), options)
    const what = JSON.stringify(options)
    expect(overlaps(t.nodes), what).toEqual([])
    for (const n of t.nodes) {
      for (const c of t.children(n)) expect(along(grow, c), `${what}: ${c.name} after ${n.name}`).toBeGreaterThan(along(grow, n))
    }
  })
})

describe('layered', () => {
  /** A random graph, mostly downhill, sometimes with a cycle; and its edges by name. */
  function graph(r: Random): { names: string[]; edges: [string, string][] } {
    const names = Array.from({ length: r.int(2, 22) }, (_, i) => `n${i}`)
    const edges: [string, string][] = []
    const seen = new Set<string>()
    for (let k = r.int(0, 2 * names.length); k > 0; k--) {
      let [i, j] = [r.int(0, names.length - 1), r.int(0, names.length - 1)]
      if (i === j) continue
      if (i > j && !r.chance(0.1)) [i, j] = [j, i]
      if (seen.has(`${i} ${j}`)) continue
      seen.add(`${i} ${j}`)
      edges.push([names[i]!, names[j]!])
    }
    return { names, edges }
  }

  it.each(seeds(150))('seed %i: no two nodes overlap, and edges of an acyclic graph run downhill', (seed) => {
    const r = random(seed)
    const { names, edges } = graph(r)
    const options = {
      grow: r.pick(GROW),
      coordinates: r.pick(['gansner', 'brandes-koepf'] as const),
      levelSep: r.range(15, 60),
      siblingSep: r.range(4, 30),
    }
    const b = layered(options)
    for (const name of names) b.node(name, content(r) as object)
    for (const [from, to] of edges) b.edge(from, to)
    const result: LayeredResult = b.build()
    const what = `${JSON.stringify(options)}, ${JSON.stringify(edges)}`
    expect(overlaps(result.nodes), what).toEqual([])

    const acyclic = edges.every(([from, to]) => Number(from.slice(1)) < Number(to.slice(1)))
    if (acyclic) {
      for (const [from, to] of edges) {
        const [a, c] = [result.getNode(from)!, result.getNode(to)!]
        expect(along(options.grow, c), `${what}: ${from} → ${to}`).toBeGreaterThan(along(options.grow, a))
      }
    }
  })

  it.each(seeds(150))('seed %i: a tree, in any order, is drawn without crossings', (seed) => {
    const r = random(seed)
    const n = r.int(2, 30)
    const parent = Array.from({ length: n }, (_, i) => (i === 0 ? -1 : r.int(0, i - 1)))
    const order = Array.from({ length: n }, (_, i) => i).sort(() => r() - 0.5)
    const grow = r.pick(GROW)
    const b = layered({ grow, coordinates: r.pick(['gansner', 'brandes-koepf'] as const) })
    for (const i of order) b.node(`n${i}`, content(r) as object)
    for (const i of order) if (parent[i]! >= 0) b.edge(`n${parent[i]}`, `n${i}`)
    const result = b.build()

    const level = new Map<Node, number>()
    for (let i = 0; i < result.levelCount; i++) for (const v of result.level(i)) level.set(v, i)
    const tree = order.filter((i) => parent[i]! >= 0).map((i) => [result.getNode(`n${parent[i]}`)!, result.getNode(`n${i}`)!] as [Node, Node])
    expect(crossings(tree, level, (v) => across(grow, v)), `${grow}, parents ${JSON.stringify(parent)}, order ${JSON.stringify(order)}`).toBe(0)
  })

  it.each(seeds(150))('seed %i: a graph given in an order without crossings keeps it', (seed) => {
    const r = random(seed)
    // Levels of nodes, in order, and edges between neighbouring levels
    // that keep that order on both ends: drawn as given, nothing crosses.
    const levels = Array.from({ length: r.int(2, 6) }, (_, l) => Array.from({ length: r.int(1, 5) }, (_, i) => `l${l}n${i}`))
    const edges: [string, string][] = []
    for (let l = 0; l + 1 < levels.length; l++) {
      const [up, down] = [levels[l]!, levels[l + 1]!]
      // A monotone staircase from the first pair to the last.
      let [i, j] = [0, 0]
      edges.push([up[0]!, down[0]!])
      while (i < up.length - 1 || j < down.length - 1) {
        if (i < up.length - 1 && (j === down.length - 1 || r.chance(0.5))) i++
        else j++
        edges.push([up[i]!, down[j]!])
      }
    }
    const grow = r.pick(GROW)
    const b = layered({ grow, coordinates: r.pick(['gansner', 'brandes-koepf'] as const) })
    for (const name of levels.flat()) b.node(name, content(r) as object)
    for (const [from, to] of edges) b.edge(from, to)
    const result = b.build()
    const what = `${grow}, ${JSON.stringify(edges)}`

    expect(overlaps(result.nodes), what).toEqual([])
    const level = new Map<Node, number>()
    for (let i = 0; i < result.levelCount; i++) for (const v of result.level(i)) level.set(v, i)
    const drawn = edges.map(([from, to]) => [result.getNode(from)!, result.getNode(to)!] as [Node, Node])
    expect(crossings(drawn, level, (v) => across(grow, v)), what).toBe(0)
  })
})

describe('chain', () => {
  // A chain that turns back runs over itself, in TikZ too: these turn
  // only one way across and one way along.
  const MONOTONE: ChainDirection[][] = [
    ['right', 'down', 'below right'],
    ['left', 'up', 'above left'],
    ['right', 'up', 'above right'],
    ['left', 'down', 'below left'],
  ]

  it.each(seeds(100))('seed %i: no two nodes overlap while it does not turn back', (seed) => {
    const r = random(seed)
    const directions = r.pick(MONOTONE)
    const c = chain({ grow: r.pick(directions), sep: r.range(2, 30) })
    const n = r.int(1, 12)
    for (let i = 0; i < n; i++) {
      if (i > 0 && r.chance(0.2)) c.going(r.pick(directions))
      c.node(content(r))
    }
    const result: LayoutResult = c.build()
    // A step on the diagonal starts from a border point at 45°, as TikZ's
    // `below right=of` does: well inside the box of a circle or a diamond.
    expect(overlaps(result.nodes, true)).toEqual([])
  })
})

describe('matrix', () => {
  it.each(seeds(100))('seed %i: no two cells overlap, and rows and columns line up', (seed) => {
    const r = random(seed)
    const [rows, columns] = [r.int(1, 6), r.int(1, 6)]
    const data = Array.from({ length: rows }, () => Array.from({ length: columns }, () => (r.chance(0.15) ? null : content(r))))
    const m = matrix({ rowSep: r.range(0, 20), columnSep: r.range(0, 20) }).rows(data).build()
    expect(overlaps(m.nodes)).toEqual([])
    for (let i = 0; i < m.rowCount; i++) {
      const ys = m.row(i).map((v) => v.center.y)
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1e-9)
    }
    for (let j = 0; j < m.columnCount; j++) {
      const xs = m.column(j).map((v) => v.center.x)
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1e-9)
    }
  })
})
