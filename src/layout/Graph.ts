/**
 * Graph layout — force-directed and circular engines for ARBITRARY
 * graphs, plus a unified declarative builder. This is the analogue of
 * TikZ's `graphdrawing` library: declare nodes and edges once, then pick
 * an engine that makes no structural assumptions (cycles, undirected
 * graphs, disconnected components all work).
 *
 * The existing engines each assume a structure — `chain` (linear),
 * `matrix` (grid), `tree` (hierarchy), `layered` (DAG). `graph()` fills
 * the gap for the general case:
 *
 * ```ts
 * const g = graph()
 *   .node('a').node('b').node('c').node('d')
 *   .edge('a', 'b').edge('b', 'c').edge('c', 'd').edge('d', 'a') // a cycle
 *   .force({ seed: 7 })
 * const { nodes, edges } = g.build()
 * ```
 *
 *   - `force()` — Fruchterman–Reingold spring embedder: repulsion between
 *     all node pairs, attraction along edges, cooling temperature, seeded
 *     for reproducible layouts.
 *   - `circular()` — nodes on a ring; radius sized from the nodes,
 *     order `'given'` (insertion) or `'degree'`.
 */
import { JikzError } from '../core/errors'
import { point, polar, type Point } from '../core/Point'
import { Node, type NodeOptions } from '../node/Node'
import { edge, type EdgeOptions } from '../node/Edge'
import { fan } from './fan'
import { layoutNode, layoutResult, place, unknownNode, type LayoutOptions, type LayoutResult } from './shared'

/**
 * Options for the force-directed engine.
 *
 * @experimental With {@link graph}: these are the knobs of a small
 * spring embedder, and a real one (TikZ's spring-electrical layouts)
 * takes others.
 */
export interface ForceOptions {
  /** Width of the area the nodes spread over, px (default 400). */
  width?: number
  /** Height of that area, px (default 300). */
  height?: number
  /** Number of iterations (default 200). */
  iterations?: number
  /** Random seed for reproducible layouts (default 1). */
  seed?: number
  /** Repulsion strength multiplier (default 1). */
  repulsion?: number
  /** Attraction strength multiplier (default 1). */
  attraction?: number
  /** Nominal node radius used for overlap avoidance (default 20). */
  nodeRadius?: number
}

/**
 * Options for the circular engine.
 *
 * @experimental With {@link graph}.
 */
export interface CircularOptions {
  /** Radius of the ring, px. Default: large enough to keep the nodes apart. */
  radius?: number
  /** Start angle in degrees, 0 = east (default 0). */
  startAngle?: number
  /** Node order: `'given'` (insertion) or `'degree'` (most connected first). */
  order?: 'given' | 'degree'
}

/**
 * Options for {@link graph}.
 *
 * @experimental With {@link graph}.
 */
export interface GraphOptions extends LayoutOptions {
  /**
   * The point of the graph that sits at `at` — see
   * {@link LayoutOptions.anchor}. `'ring'` is the middle of a circular
   * layout's ring, which is not always that of its box: three nodes on a
   * ring reach further to one side.
   */
  anchor?: string
}

/**
 * A built graph.
 *
 * @experimental With {@link graph}.
 */
export type GraphResult = LayoutResult

/**
 * Builder for {@link graph}.
 *
 * @experimental With {@link graph}.
 */
export interface GraphBuilder {
  /** Declare a node. Its text is its name unless the options say otherwise. */
  node(name: string, options?: Omit<NodeOptions, 'at'>): GraphBuilder
  /** Join two nodes. Edges between the same two bend apart by themselves. */
  edge(from: string, to: string, options?: EdgeOptions): GraphBuilder
  /** Select the force-directed engine. */
  force(options?: ForceOptions): GraphBuilder
  /** Select the circular engine. */
  circular(options?: CircularOptions): GraphBuilder
  build(): GraphResult
}

interface GraphEdge {
  from: string
  to: string
  options?: EdgeOptions
}

/** Deterministic PRNG (mulberry32) for reproducible force layouts. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fruchterman–Reingold positions, seeded and deterministic. */
function forcePositions(nodes: readonly Node[], edges: readonly GraphEdge[], options: ForceOptions): Point[] {
  const n = nodes.length
  const width = options.width ?? 400
  const height = options.height ?? 300
  const iterations = options.iterations ?? 200
  const repulsion = options.repulsion ?? 1
  const attraction = options.attraction ?? 1
  const radius = options.nodeRadius ?? 20
  const rng = mulberry32(options.seed ?? 1)

  const middle = point(width / 2, height / 2)
  if (n === 1) return [middle]

  // Initialize on a ring with a little deterministic jitter.
  const initR = Math.max(1, Math.min(width, height) / 3)
  const pos = nodes.map((_, i) => {
    const p = middle.add(polar((i / n) * 360, initR))
    return { x: p.x + (rng() - 0.5) * 10, y: p.y + (rng() - 0.5) * 10 }
  })
  const index = new Map(nodes.map((v, i) => [v.name, i]))
  const links = edges.filter((e) => e.from !== e.to).map((e) => [index.get(e.from)!, index.get(e.to)!] as const)

  const ideal = Math.sqrt((width * height) / n) // Fruchterman–Reingold k
  const t0 = Math.min(width, height) / 10

  for (let iter = 0; iter < iterations; iter++) {
    const push = pos.map(() => ({ x: 0, y: 0 }))
    const apply = (i: number, j: number, force: (d: number) => number, least: number) => {
      const vx = pos[i]!.x - pos[j]!.x
      const vy = pos[i]!.y - pos[j]!.y
      const d = Math.max(Math.hypot(vx, vy), least)
      const f = force(d) / d
      push[i]!.x += vx * f
      push[i]!.y += vy * f
      push[j]!.x -= vx * f
      push[j]!.y -= vy * f
    }
    // Every pair pushes apart, edges pull their ends together.
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        apply(i, j, (d) => (repulsion * ideal * ideal) / d, Math.max(radius * 2, 1e-3))
      }
    }
    for (const [i, j] of links) apply(i, j, (d) => (-attraction * d * d) / ideal, 1e-3)

    // Apply displacements, capped by the cooling temperature.
    const temp = t0 * (1 - iter / iterations)
    pos.forEach((p, i) => {
      const { x, y } = push[i]!
      const mag = Math.hypot(x, y)
      const cap = mag > temp ? temp / mag : 1
      p.x = clamp(p.x + x * cap, radius, width - radius)
      p.y = clamp(p.y + y * cap, radius, height - radius)
    })
  }
  return pos.map((p) => point(p.x, p.y))
}

/** Places on a ring round (0, 0), large enough for the nodes. */
function circularPositions(nodes: readonly Node[], edges: readonly GraphEdge[], options: CircularOptions): Point[] {
  const n = nodes.length
  let ordered = nodes
  if (options.order === 'degree') {
    const degree = new Map<string, number>()
    for (const { from, to } of edges) {
      if (from === to) continue
      for (const name of [from, to]) degree.set(name, (degree.get(name) ?? 0) + 1)
    }
    ordered = [...nodes].sort((a, b) => (degree.get(b.name) ?? 0) - (degree.get(a.name) ?? 0))
  }
  // Neighbours 60 px apart, or far enough for the largest node.
  const largest = Math.max(...nodes.map((v) => Math.max(v.extent.width, v.extent.height)))
  const chord = Math.max(60, largest + 20)
  const radius = options.radius ?? (n === 1 ? 0 : chord / 2 / Math.sin(Math.PI / n))
  const slot = new Map(ordered.map((v, i) => [v, i]))
  return nodes.map((v) => polar((options.startAngle ?? 0) + (slot.get(v)! / n) * 360, radius))
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

class GraphBuilderImpl implements GraphBuilder {
  private nodes = new Map<string, Node>()
  private edges: GraphEdge[] = []
  private engine: 'force' | 'circular' = 'force'
  private forceOptions: ForceOptions = {}
  private circularOptions: CircularOptions = {}

  constructor(private readonly options: LayoutOptions) {}

  node(name: string, options?: Omit<NodeOptions, 'at'>): GraphBuilder {
    if (this.nodes.has(name)) {
      throw new JikzError('duplicate-name', `graph layout: duplicate node name "${name}"`)
    }
    this.nodes.set(name, layoutNode({ ...options, name }, this.options.nodeOptions))
    return this
  }

  edge(from: string, to: string, options?: EdgeOptions): GraphBuilder {
    this.edges.push({ from, to, options })
    return this
  }

  force(options: ForceOptions = {}): GraphBuilder {
    this.engine = 'force'
    this.forceOptions = options
    return this
  }

  circular(options: CircularOptions = {}): GraphBuilder {
    this.engine = 'circular'
    this.circularOptions = options
    return this
  }

  build(): GraphResult {
    for (const { from, to } of this.edges) {
      for (const name of [from, to]) if (!this.nodes.has(name)) throw unknownNode('graph', name)
    }
    const declared = [...this.nodes.values()]
    const ring = this.engine === 'circular'
    const at =
      declared.length === 0
        ? []
        : ring
          ? circularPositions(declared, this.edges, this.circularOptions)
          : forcePositions(declared, this.edges, this.forceOptions)
    const hub = { node: new Node(), at: point(0, 0) }
    const { nodes, bounds } = place(
      declared.map((node, i) => ({ node, at: at[i]! })),
      this.options,
      [],
      (name) => (ring && name === 'ring' ? hub : undefined)
    )
    const byName = new Map(nodes.map((v) => [v.name, v]))
    const ends = this.edges.map(({ from, to, options }) => ({
      from: byName.get(from)!,
      to: byName.get(to)!,
      options: { ...this.options.edgeOptions, ...options },
    }))
    const options = fan(ends)
    const edges = ends.map(({ from, to }, i) => edge(from, to, options[i]))
    return layoutResult(nodes, edges, bounds, this.options.at ?? { x: 0, y: 0 })
  }
}

/**
 * Start a graph layout — declare nodes and edges, pick an engine, and
 * `build()` into positioned nodes and edges.
 *
 * @experimental The force-directed engine works in a fixed area, has no
 * pull toward the middle and gives every node the same radius; its
 * options and its drawings will change when it is done properly, in
 * any minor version. The circular engine comes with it, through the
 * same builder. `tree`, `layered`, `chain` and `matrix` are stable.
 */
export function graph(options: GraphOptions = {}): GraphBuilder {
  return new GraphBuilderImpl(options)
}
