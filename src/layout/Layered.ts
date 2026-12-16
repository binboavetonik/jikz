import { JikzError } from '../core/errors'
import type { PointLike } from '../core/types'
import { Rectangle, rectFromBounds } from '../geometry/Rectangle'
import { basicShapes } from '../geometry/shapes/basic'
import { Node, type NodeOptions } from '../node/Node'
import { Edge, edge, type EdgeOptions } from '../node/Edge'
import type { Bounds } from '../render/Renderer'
import { assignCoordinatesBK, gapBetween } from './brandesKoepf'
import { centre } from './centring'
import { fan } from './fan'
import { NetworkSimplex, networkSimplexRanks, type SimplexEdge, type SimplexVertex } from './networkSimplex'
import { minimizeCrossings } from './ordering'
import {
  around,
  axesToPoint,
  isVerticalGrowth,
  layoutNode,
  layoutResult,
  perpendicularExtent,
  place,
  primaryExtent,
  primarySign,
  seatBox,
  shifted,
  unknownNode,
  type LayoutGrowth,
  type LayoutOptions,
  type LayoutResult,
  type Seat,
} from './shared'

/** Options for {@link layered}. */
export interface LayeredOptions extends LayoutOptions {
  /** Growth direction (default: 'down'). */
  grow?: LayoutGrowth

  /** Gap between one level and the next, border to border, px (default: 50). */
  levelSep?: number

  /** Least gap between neighbours on a level, border to border, px (default: 30). */
  siblingSep?: number

  /** Whether to create edges (default: true). */
  drawEdges?: boolean

  /**
   * Which algorithm assigns coordinates across the growth axis. Levels
   * and the order on them are the same with either; only the spacing
   * differs. Both put a node over the middle of the children that are
   * its alone.
   *
   * - `'gansner'` (default) — network simplex on the Gansner et al. 1993
   *   auxiliary graph, the same choice TikZ's
   *   `NodePositioningGansnerKNV1993` makes. The narrower and straighter
   *   of the two. Cost grows superlinearly: the auxiliary graph has
   *   |V|+|E| vertices and the simplex does full work per pivot, which
   *   dominates `build()` past a few hundred nodes.
   * - `'brandes-koepf'` — Brandes & Köpf 2002, a linear-time heuristic
   *   (four extreme alignments, median-averaged). Keeps long edges
   *   straight and is dramatically faster on large graphs, which come
   *   out wider.
   *
   * Rule of thumb: keep the default for hand-authored diagrams, switch to
   * `'brandes-koepf'` for generated graphs of more than ~200 nodes.
   * Cyclic input reaches that threshold sooner: reversed back-edges tend
   * to span many levels, and every one an edge crosses adds a dummy
   * vertex to the auxiliary graph.
   */
  coordinates?: 'gansner' | 'brandes-koepf'

  /**
   * Gap between a cluster's box and the nodes inside it, px (default:
   * 12). Also the gap the box keeps from anything outside.
   */
  clusterPadding?: number
}

/** Per-cluster overrides. */
export interface ClusterOptions {
  /** Gap between the box and its contents; defaults to `clusterPadding`. */
  padding?: number
  /** Text for the cluster's box. A picture's `add()` puts it in the top left corner. */
  label?: string
  /**
   * Growth direction for this cluster's own contents, overriding the
   * layout's `grow` — a top-to-bottom diagram with a left-to-right
   * stage inside it, say.
   *
   * A cluster with its own `grow` cannot be a mere ordering constraint:
   * two growth directions have no common assignment of levels. It is
   * instead laid out as a graph in its own right and collapsed to a
   * single box in its parent, which is then laid out normally — so edges
   * crossing the boundary attach to the nodes they name, but are routed
   * by the parent as far as the box.
   *
   * Levels, order and coordinates inside such a cluster are decided
   * entirely by its own layout, so `weight` and `minLength` on an edge
   * that crosses the boundary have no effect on the inside.
   */
  grow?: LayoutGrowth
}

/** A laid-out cluster. */
export interface LayeredCluster {
  name: string
  label?: string
  /** Its box, padding included. */
  bounds: Bounds
  /** The box as a renderable rectangle. */
  rect: Rectangle
  /** Every node inside, nested clusters included. */
  nodes: Node[]
  /** Enclosing cluster's name, when this one is nested. */
  parent?: string
  /** Directly nested clusters, in declaration order. */
  children: string[]
  /** Nesting level: 0 for a top-level cluster. */
  depth: number
}

/**
 * Options for one edge of a {@link layered} layout: how it is drawn, on
 * top of the layout's `edgeOptions`, and what it asks of the layout.
 *
 * Edges between the same two nodes bend apart by themselves, and loops
 * on one node grow. A loop goes out on the side that is clear of the
 * next level unless `loop` says otherwise.
 */
export interface LayeredEdgeOptions extends EdgeOptions {
  /** Least number of levels the edge spans (default: 1). */
  minLength?: number
  /**
   * How much it matters (default: 1): a heavier edge is kept shorter,
   * straighter and clear of crossings.
   */
  weight?: number
}

/** A built layered layout. */
export interface LayeredResult extends LayoutResult {
  /** Laid-out clusters, in declaration order. */
  clusters: LayeredCluster[]

  /** Get a cluster by name. */
  getCluster(name: string): LayeredCluster | undefined

  /**
   * The nodes on a level (0 = the first).
   *
   * A cluster given its own `grow` has levels of its own, so it counts
   * as a single one here and all of its nodes are reported on it.
   */
  level(index: number): Node[]

  /** Total number of levels. */
  levelCount: number

  /** Parent nodes (original edges into `node`). */
  incoming(node: Node): Node[]

  /** Child nodes (original edges out of `node`). */
  outgoing(node: Node): Node[]
}

/** Builder for {@link layered}. */
export interface LayeredBuilder {
  /** Declare a node. Its text is its name unless the options say otherwise. */
  node(name: string, options?: Omit<NodeOptions, 'at'>): LayeredBuilder
  /**
   * Group nodes into a cluster — TikZ's `\begin{scope}[…]` around a
   * subgraph, or Graphviz's `subgraph cluster_x`. Members are kept
   * contiguous on every level they occupy, and the result carries a box
   * that encloses them and nothing else. A member may be another
   * cluster, declared before.
   */
  cluster(name: string, members: readonly string[], options?: ClusterOptions): LayeredBuilder
  /** Join two nodes or clusters. */
  edge(from: string, to: string, options?: LayeredEdgeOptions): LayeredBuilder
  build(): LayeredResult
}

interface InternalVertex {
  name: string
  kind: 'node' | 'dummy'
  /** Cluster nesting path this vertex sits in; drives ordering contiguity. */
  group?: readonly string[]
  /** −1 pins to the front of its group, +1 to the back. */
  groupPin?: number
  /** Overrides `siblingSep` against neighbours on the level (cluster borders). */
  gap?: number
  /** Set on the two border chains of a cluster. */
  border?: { cluster: string; side: 'left' | 'right' }
  /** Its node as measured; a dummy has none. */
  node?: Node
  rank: number
  secondary: number
  primaryHalf: number
  secondaryHalf: number
  inEdges: InternalEdge[]
  outEdges: InternalEdge[]
}

interface InternalEdge {
  /** Effective tail after cycle removal (equals origFrom unless reversed). */
  from: InternalVertex
  /** Effective head after cycle removal (equals origTo unless reversed). */
  to: InternalVertex
  minLength: number
  weight: number
}

/** An edge the caller declared. */
interface DeclaredEdge extends InternalEdge {
  origFrom: InternalVertex
  origTo: InternalVertex
  /** True when the edge was reversed to break a cycle. */
  reversed: boolean
  /**
   * Set when the caller named a cluster as an endpoint. The layout runs
   * against a representative member, but the drawn edge stops at the
   * cluster's box.
   */
  fromCluster?: string
  toCluster?: string
  /** How it is to be drawn. */
  options: EdgeOptions
  /** Dummy vertices inserted along this edge (effective direction). */
  dummies: InternalVertex[]
}

interface ClusterSpec {
  name: string
  members: readonly string[]
  options: ClusterOptions
}

/** A layout worked out, before it is put anywhere. */
interface Plan {
  /** Where the centre of each node goes. */
  seats: Map<string, Seat>
  /** The box of each cluster. */
  boxes: Map<string, Bounds>
  /** The corners of each declared edge, from where it starts. */
  bends: PointLike[][]
  /** Names by level. */
  levels: string[][]
}

const DEFAULT_LEVEL_SEP = 50
const DEFAULT_SIBLING_SEP = 30
const DEFAULT_CLUSTER_PADDING = 12

/**
 * Weight on the edges chaining a cluster's border vertices rank to rank.
 * High enough that the coordinate pass straightens each side into a line
 * rather than letting the box wobble; the omega weights give dummy-to-dummy
 * edges another ×8 on top.
 */
const BORDER_CHAIN_WEIGHT = 16

/** Longest shared prefix of two cluster paths. */
function commonPrefix(a: readonly string[] = [], b: readonly string[] = []): readonly string[] {
  let n = 0
  while (n < a.length && a[n] === b[n]) n++
  return a.slice(0, n)
}

/** Name of the stand-in node an independently-grown cluster collapses to. */
function placeholderName(cluster: string): string {
  return `__cluster__${cluster}`
}

function blankVertex(name: string, kind: InternalVertex['kind'], rank = 0): InternalVertex {
  return { name, kind, rank, secondary: 0, primaryHalf: 0, secondaryHalf: 0, inEdges: [], outEdges: [] }
}

class LayeredBuilderImpl implements LayeredBuilder {
  private readonly grow: LayoutGrowth
  private readonly levelSep: number
  private readonly siblingSep: number
  private readonly clusterPadding: number
  private _vertices = new Map<string, InternalVertex>()
  private _edges: DeclaredEdge[] = []
  private _dummies: InternalVertex[] = []
  private _unitEdges: InternalEdge[] = []
  /**
   * Self-edges, held aside. A loop carries no ranking or ordering
   * information — it would only skew the crossing counts and add a
   * useless vertex to the coordinate simplex — so it stays out of the
   * layout entirely and is re-attached as a loop at render time.
   */
  private _selfEdges: { vertex: InternalVertex; options: EdgeOptions }[] = []
  private _clusters: ClusterSpec[] = []
  /** Border chains built while planning, keyed by cluster name. */
  private _borders = new Map<string, { left: InternalVertex[]; right: InternalVertex[] }>()
  private _ranks: InternalVertex[][] = []

  constructor(private readonly options: LayeredOptions = {}) {
    this.grow = options.grow ?? 'down'
    this.levelSep = options.levelSep ?? DEFAULT_LEVEL_SEP
    this.siblingSep = options.siblingSep ?? DEFAULT_SIBLING_SEP
    this.clusterPadding = options.clusterPadding ?? DEFAULT_CLUSTER_PADDING
  }

  node(name: string, options?: Omit<NodeOptions, 'at'>): LayeredBuilder {
    if (this._vertices.has(name)) {
      throw new JikzError('duplicate-name', `layered layout: duplicate node name "${name}"`)
    }
    const node = layoutNode({ ...options, name }, this.options.nodeOptions)
    this._vertices.set(name, {
      ...blankVertex(name, 'node'),
      node,
      primaryHalf: primaryExtent(node, this.grow) / 2,
      secondaryHalf: perpendicularExtent(node, this.grow) / 2,
    })
    return this
  }

  cluster(name: string, members: readonly string[], options: ClusterOptions = {}): LayeredBuilder {
    if (this.spec(name)) {
      throw new JikzError('duplicate-name', `layered layout: duplicate cluster name "${name}"`)
    }
    if (this._vertices.has(name)) {
      throw new JikzError(
        'duplicate-name',
        `layered layout: cluster name "${name}" collides with a node of the same name`
      )
    }
    for (const m of members) {
      if (!this._vertices.has(m) && !this.spec(m)) {
        throw new JikzError(
          'unknown-name',
          `layered layout: cluster "${name}" references unknown node or cluster "${m}" ` +
            '(a nested cluster must be declared before the one that contains it)'
        )
      }
      // One direct parent per entity: overlapping clusters have no
      // well-defined box, and two parents would make nesting a DAG.
      const owner = this.owner(m)
      if (owner) {
        throw new JikzError(
          'layout',
          `layered layout: "${m}" is already in cluster "${owner.name}" ` +
            '(a node or cluster may sit in only one cluster)'
        )
      }
    }
    this._clusters.push({ name, members, options })
    return this
  }

  edge(from: string, to: string, given: LayeredEdgeOptions = {}): LayeredBuilder {
    const { minLength = 1, weight = 1, ...options } = given
    for (const name of [from, to]) {
      if (!this._vertices.has(name) && !this.spec(name)) throw unknownNode('layered', name)
    }
    const fromIsCluster = this.spec(from) !== undefined
    const toIsCluster = this.spec(to) !== undefined
    if (from === to) {
      if (fromIsCluster) {
        throw new JikzError('layout', `layered layout: cluster "${from}" cannot edge to itself`)
      }
      this._selfEdges.push({ vertex: this._vertices.get(from)!, options })
      return this
    }
    // An edge from a box to something already inside it has no direction
    // that means anything.
    for (const [cluster, other] of [
      [from, to],
      [to, from],
    ] as const) {
      if (this.spec(cluster) && this.clusterPath(other).slice(0, -1).includes(cluster)) {
        throw new JikzError(
          'layout',
          `layered layout: edge between cluster "${cluster}" and "${other}", which is inside it`
        )
      }
    }

    // Ranking, ordering and coordinates all need a real vertex, so each
    // cluster endpoint is stood in for by a representative member: the
    // cluster's entry point for an edge coming in, its exit for one going
    // out. Only the drawn geometry uses the box.
    const tail = this._vertices.get(fromIsCluster ? this.clusterEnd(from, 'outEdges') : from)!
    const head = this._vertices.get(toIsCluster ? this.clusterEnd(to, 'inEdges') : to)!
    const e: DeclaredEdge = {
      from: tail,
      to: head,
      origFrom: tail,
      origTo: head,
      reversed: false,
      minLength,
      weight,
      options,
      dummies: [],
      ...(fromIsCluster ? { fromCluster: from } : {}),
      ...(toIsCluster ? { toCluster: to } : {}),
    }
    tail.outEdges.push(e)
    head.inEdges.push(e)
    this._edges.push(e)
    return this
  }

  private spec(name: string): ClusterSpec | undefined {
    return this._clusters.find((c) => c.name === name)
  }

  /** The cluster a node or cluster sits in. */
  private owner(name: string): ClusterSpec | undefined {
    return this._clusters.find((c) => c.members.includes(name))
  }

  /**
   * The member an edge into or out of `cluster` is laid out against: one
   * with no edge on that side from inside, i.e. where the subgraph
   * starts, or ends. Where every node has one (a cycle), the first
   * declared member, or the last.
   */
  private clusterEnd(cluster: string, side: 'inEdges' | 'outEdges'): string {
    const inside = this.clusterNodes(cluster)
    const far = side === 'inEdges' ? 'from' : 'to'
    const free = inside.find((n) => !this._vertices.get(n)![side].some((e) => inside.includes(e[far].name)))
    return free ?? inside[side === 'inEdges' ? 0 : inside.length - 1]!
  }

  /** Every node name inside `name`, nested clusters included. */
  private clusterNodes(name: string): string[] {
    return this.spec(name)!.members.flatMap((m) => (this._vertices.has(m) ? [m] : this.clusterNodes(m)))
  }

  /** Nesting path to a node or cluster, outermost first and including it. */
  private clusterPath(name: string): string[] {
    const owner = this.owner(name)
    return owner ? [...this.clusterPath(owner.name), name] : [name]
  }

  build(): LayeredResult {
    const plan = this.plan()
    const names = [...this._vertices.keys()]
    const { nodes, bounds, by } = place(
      names.map((name) => plan.seats.get(name)!),
      this.options,
      [...plan.boxes.values()]
    )
    const placed = new Map(names.map((name, i) => [name, nodes[i]!]))

    const clusters = this._clusters.flatMap(({ name, options }): LayeredCluster[] => {
      const planned = plan.boxes.get(name)
      if (!planned) return []
      const box = shifted(planned, by)
      const path = this.clusterPath(name)
      return [
        {
          name,
          label: options.label,
          bounds: box,
          rect: rectFromBounds(box),
          nodes: this.clusterNodes(name).map((n) => placed.get(n)!),
          parent: path[path.length - 2],
          children: this.spec(name)!.members.filter((m) => this.spec(m)),
          depth: path.length - 1,
        },
      ]
    })
    const clusterOf = new Map(clusters.map((c) => [c.name, c]))

    const neighbours = (node: Node, near: 'origFrom' | 'origTo', far: 'origFrom' | 'origTo'): Node[] => {
      if (placed.get(node.name) !== node) return []
      return [
        ...this._edges.filter((e) => e[near].name === node.name).map((e) => placed.get(e[far].name)!),
        // A self-edge makes the node its own neighbour. Callers that walk
        // these lists must guard against the cycle.
        ...this._selfEdges.filter((e) => e.vertex.name === node.name).map(() => node),
      ]
    }
    return {
      ...layoutResult(
        nodes,
        this.options.drawEdges === false ? [] : this.drawEdges(plan, placed, clusterOf, by),
        bounds,
        this.options.at ?? { x: 0, y: 0 }
      ),
      clusters,
      getCluster: (name) => clusterOf.get(name),
      levelCount: plan.levels.length,
      level: (index) => (plan.levels[index] ?? []).map((name) => placed.get(name)!),
      incoming: (node) => neighbours(node, 'origTo', 'origFrom'),
      outgoing: (node) => neighbours(node, 'origFrom', 'origTo'),
    }
  }

  private drawEdges(
    plan: Plan,
    placed: Map<string, Node>,
    clusterOf: Map<string, LayeredCluster>,
    by: PointLike
  ): Edge[] {
    const defaults = this.options.edgeOptions
    // A cluster endpoint draws to the box, not to the member the layout
    // ranked against. Rectangle is Anchorable, so the edge's usual
    // boundary resolution does the clipping for free.
    const end = (vertex: InternalVertex, cluster?: string) =>
      (cluster === undefined ? undefined : clusterOf.get(cluster)?.rect) ?? placed.get(vertex.name)!
    const ends = [
      ...this._edges.map((e, i) => {
        const bendPoints = plan.bends[i]!.map((p) => ({ x: p.x + by.x, y: p.y + by.y }))
        return {
          from: end(e.origFrom, e.fromCluster),
          to: end(e.origTo, e.toCluster),
          options: { ...defaults, ...(bendPoints.length ? { bendPoints } : {}), ...e.options },
        }
      }),
      // Loops go out on the side that does not run into the next level.
      ...this._selfEdges.map(({ vertex, options }) => {
        const node = placed.get(vertex.name)!
        const loop = isVerticalGrowth(this.grow) ? ('right' as const) : ('above' as const)
        return { from: node, to: node, options: { loop, ...defaults, ...options } }
      }),
    ]
    const options = fan(ends)
    return ends.map(({ from, to }, i) => edge(from, to, options[i]))
  }

  /**
   * Works the layout out.
   *
   * A cluster with its own `grow` cannot be expressed as a constraint on
   * this graph's levels. It is laid out as a graph of its own, stands in
   * the rest as a single node the size of its box, and its contents go
   * where that node ends up. Only the outermost such cluster on each
   * branch is taken out here; one nested inside is its own layout's
   * business.
   */
  private plan(): Plan {
    const apart = this._clusters.filter(
      (c) =>
        c.options.grow !== undefined &&
        !this.clusterPath(c.name).slice(0, -1).some((p) => this.spec(p)!.options.grow !== undefined)
    )
    if (apart.length === 0) return this.planFlat()

    const inside = new Map<string, string>() // node name → the cluster taken out with it
    const parts = apart.map((c) => {
      for (const n of this.clusterNodes(c.name)) inside.set(n, c.name)
      const pad = c.options.padding ?? this.clusterPadding
      const { builder, edges } = this.part(c)
      const plan = builder.plan()
      const box = around([...[...plan.seats.values()].map(seatBox), ...plan.boxes.values()])
      return { name: c.name, plan, edges, box, pad }
    })

    // The rest, with a node for each of them.
    const rest = new LayeredBuilderImpl(this.options)
    for (const [name, v] of this._vertices) if (!inside.has(name)) rest._vertices.set(name, { ...v, inEdges: [], outEdges: [] })
    for (const { name, box, pad } of parts) {
      rest.node(placeholderName(name), {
        shape: basicShapes.rectangle,
        text: '',
        width: box[2] - box[0] + 2 * pad,
        height: box[3] - box[1] + 2 * pad,
        minWidth: 0,
        minHeight: 0,
      })
    }
    const stand = (name: string): string => (inside.has(name) ? placeholderName(inside.get(name)!) : name)
    const outer: number[] = []
    this._edges.forEach((e, i) => {
      const [from, to] = [stand(e.origFrom.name), stand(e.origTo.name)]
      if (from === to) return // wholly inside one of them
      rest.edge(from, to, { minLength: e.minLength, weight: e.weight })
      outer.push(i)
    })
    const isApart = (name: string) => apart.some((c) => c.name === name)
    for (const c of this._clusters) {
      // One inside a cluster that was taken out went with it.
      if (this.clusterPath(c.name).some(isApart)) continue
      rest.cluster(
        c.name,
        c.members.map((m) => (isApart(m) ? placeholderName(m) : m)),
        c.options
      )
    }

    const plan = rest.plan()
    const bends: PointLike[][] = this._edges.map(() => [])
    outer.forEach((i, k) => (bends[i] = plan.bends[k]!))
    const { seats, boxes } = plan
    let { levels } = plan
    for (const part of parts) {
      const stood = placeholderName(part.name)
      const box = seatBox(seats.get(stood)!)
      seats.delete(stood)
      const by = { x: box[0] + part.pad - part.box[0], y: box[1] + part.pad - part.box[1] }
      const move = (p: PointLike) => ({ x: p.x + by.x, y: p.y + by.y })
      boxes.set(part.name, box)
      for (const [name, b] of part.plan.boxes) boxes.set(name, shifted(b, by))
      for (const [name, { node, at }] of part.plan.seats) seats.set(name, { node, at: move(at) })
      part.edges.forEach((i, k) => (bends[i] = part.plan.bends[k]!.map(move)))
      levels = levels.map((names) => names.flatMap((n) => (n === stood ? [...part.plan.seats.keys()] : [n])))
    }
    return { seats, boxes, bends, levels }
  }

  /** A cluster's contents as a graph of their own, and which of the edges went with it. */
  private part(spec: ClusterSpec): { builder: LayeredBuilderImpl; edges: number[] } {
    const builder = new LayeredBuilderImpl({ ...this.options, grow: spec.options.grow })
    for (const name of this.clusterNodes(spec.name)) {
      const node = this._vertices.get(name)!.node!
      builder._vertices.set(name, {
        ...blankVertex(name, 'node'),
        node,
        primaryHalf: primaryExtent(node, builder.grow) / 2,
        secondaryHalf: perpendicularExtent(node, builder.grow) / 2,
      })
    }
    const edges: number[] = []
    this._edges.forEach((e, i) => {
      if (!builder._vertices.has(e.origFrom.name) || !builder._vertices.has(e.origTo.name)) return
      builder.edge(e.origFrom.name, e.origTo.name, { minLength: e.minLength, weight: e.weight })
      edges.push(i)
    })
    // Clusters strictly inside come along, in declaration order so a
    // nested one is still declared before its parent.
    for (const c of this._clusters) {
      if (c !== spec && this.clusterPath(c.name).includes(spec.name)) builder.cluster(c.name, c.members, c.options)
    }
    return { builder, edges }
  }

  /** The layout of a graph whose clusters all grow its way. */
  private planFlat(): Plan {
    this._dummies = []
    this._unitEdges = []
    this._ranks = []
    for (const v of this._vertices.values()) Object.assign(v, { rank: 0, group: undefined })
    for (const e of this._edges) Object.assign(e, { reversed: false, dummies: [] })
    this.rebuildDirection()

    this.removeCycles()
    this.rebuildDirection()
    networkSimplexRanks([...this._vertices.values()], this._edges)
    this.insertDummies()
    this.tagClusterMembers()
    for (const v of [...this._vertices.values(), ...this._dummies]) (this._ranks[v.rank] ??= []).push(v)
    for (let r = 0; r < this._ranks.length; r++) this._ranks[r] ??= []
    this.insertClusterBorders()
    minimizeCrossings(this._ranks)
    if (this.options.coordinates === 'brandes-koepf') assignCoordinatesBK(this._ranks, this.siblingSep)
    else this.assignSecondaryGansner()
    centre(this._ranks, this.siblingSep)

    const columns = this.assignPrimary()
    const at = (v: InternalVertex) => axesToPoint(columns[v.rank]!, v.secondary, this.grow)
    return {
      seats: new Map([...this._vertices].map(([name, v]) => [name, { node: v.node!, at: at(v) }])),
      boxes: this.clusterBoxes(columns),
      // Dummies run in the effective direction; a reversed edge goes the
      // other way.
      bends: this._edges.map((e) => (e.reversed ? [...e.dummies].reverse() : e.dummies).map(at)),
      levels: this._ranks.map((rank) => rank.filter((v) => v.node).map((v) => v.name)),
    }
  }

  /**
   * Gansner et al. 1993 DFS cycle removal: reverse back-edges so the
   * graph becomes acyclic. The original direction is preserved on
   * `origFrom`/`origTo` and restored at render time.
   */
  private removeCycles(): void {
    const WHITE = 0
    const GRAY = 1
    const BLACK = 2
    const color = new Map<InternalVertex, number>()
    for (const v of this._vertices.values()) color.set(v, WHITE)

    for (const start of this._vertices.values()) {
      if (color.get(start) !== WHITE) continue
      color.set(start, GRAY)
      const path = [{ v: start, next: 0 }]
      while (path.length > 0) {
        const top = path[path.length - 1]!
        const e = top.v.outEdges[top.next++] as DeclaredEdge | undefined
        if (!e) {
          color.set(top.v, BLACK)
          path.pop()
        } else if (color.get(e.to) === WHITE) {
          color.set(e.to, GRAY)
          path.push({ v: e.to, next: 0 })
        } else if (color.get(e.to) === GRAY) {
          e.reversed = true // back to an ancestor
        }
      }
    }
  }

  /**
   * Rebuild in/out adjacency from the effective (post-cycle-removal)
   * direction. After this, `edge.from`/`edge.to` are the effective
   * endpoints; `origFrom`/`origTo` retain the user's direction.
   */
  private rebuildDirection(): void {
    for (const v of this._vertices.values()) {
      v.inEdges = []
      v.outEdges = []
    }
    for (const e of this._edges) {
      ;[e.from, e.to] = e.reversed ? [e.origTo, e.origFrom] : [e.origFrom, e.origTo]
      e.from.outEdges.push(e)
      e.to.inEdges.push(e)
    }
  }

  /**
   * Split edges spanning more than one rank into dummy-node chains, so
   * every edge connects adjacent ranks and routing bends through them.
   */
  private insertDummies(): void {
    for (const e of this._edges) {
      const dist = e.to.rank - e.from.rank
      if (dist <= 1) {
        this._unitEdges.push(e)
        continue
      }

      // Unwire the original edge.
      e.from.outEdges = e.from.outEdges.filter((x) => x !== e)
      e.to.inEdges = e.to.inEdges.filter((x) => x !== e)

      const dummies: InternalVertex[] = []
      let prev = e.from
      for (let i = 1; i < dist; i++) {
        const dummy = blankVertex(`__dummy__${this._dummies.length}`, 'dummy', e.from.rank + i)
        dummies.push(dummy)
        this._dummies.push(dummy)

        const sub: InternalEdge = { from: prev, to: dummy, minLength: 1, weight: e.weight }
        prev.outEdges.push(sub)
        dummy.inEdges.push(sub)
        this._unitEdges.push(sub)
        prev = dummy
      }

      const lastSub: InternalEdge = { from: prev, to: e.to, minLength: 1, weight: e.weight }
      prev.outEdges.push(lastSub)
      e.to.inEdges.push(lastSub)
      this._unitEdges.push(lastSub)

      e.dummies = dummies
    }
  }

  /**
   * Mark each cluster's members (and the dummies of edges that stay
   * inside it) so `minimizeCrossings` keeps them contiguous.
   *
   * A dummy on an edge between two members belongs to the cluster: if it
   * were free to wander, an intra-cluster edge could route outside its
   * own box.
   */
  private tagClusterMembers(): void {
    if (this._clusters.length === 0) return

    for (const spec of this._clusters) {
      const path = this.clusterPath(spec.name)
      for (const name of spec.members) {
        // Nested clusters carry their own (longer) path; only nodes are
        // tagged with their direct parent's.
        if (this._vertices.has(name)) this._vertices.get(name)!.group = path
      }
    }

    // A dummy on an edge that stays inside a cluster belongs to it, or
    // the edge could route outside its own box. For an edge between two
    // different clusters the dummies take the deepest common ancestor —
    // the innermost box both endpoints are inside.
    for (const e of this._edges) {
      const shared = commonPrefix(e.origFrom.group, e.origTo.group)
      if (shared.length > 0) for (const d of e.dummies) d.group = shared
    }
  }

  /**
   * Give every cluster a left and a right border vertex on each rank it
   * spans, chained rank to rank.
   *
   * The borders are what turn "contiguous members" into a drawable box.
   * Pinning them to the ends of their group means ordering places them
   * outside every member; chaining consecutive ranks with weighted edges
   * makes the coordinate pass straighten each chain into a line (the
   * same dummy-straightening that keeps long edges straight), so the two
   * lines *are* the box sides. Ranks the cluster spans but has no member
   * on still get borders, so nothing foreign drifts into the box there.
   */
  private insertClusterBorders(): void {
    this._borders = new Map()
    if (this._clusters.length === 0) return

    for (const spec of this._clusters) {
      const memberNodes = this.clusterNodes(spec.name)
      if (memberNodes.length === 0) continue
      const ranksUsed = memberNodes.map((m) => this._vertices.get(m)!.rank)
      const minRank = Math.min(...ranksUsed)
      const maxRank = Math.max(...ranksUsed)
      const gap = spec.options.padding ?? this.clusterPadding
      const borderPath = this.clusterPath(spec.name)

      const left: InternalVertex[] = []
      const right: InternalVertex[] = []

      for (let r = minRank; r <= maxRank; r++) {
        for (const side of ['left', 'right'] as const) {
          const v: InternalVertex = {
            ...blankVertex(`__border__${spec.name}__${side}__${r}`, 'dummy', r),
            group: borderPath,
            groupPin: side === 'left' ? -1 : 1,
            gap,
            border: { cluster: spec.name, side },
          }
          ;(side === 'left' ? left : right).push(v)
          this._ranks[r]!.push(v)
          this._dummies.push(v)
        }
      }

      // Chain each side so the coordinate pass pulls it straight.
      for (const chain of [left, right]) {
        for (let i = 0; i + 1 < chain.length; i++) {
          const e: InternalEdge = {
            from: chain[i]!,
            to: chain[i + 1]!,
            minLength: 1,
            weight: BORDER_CHAIN_WEIGHT,
          }
          chain[i]!.outEdges.push(e)
          chain[i + 1]!.inEdges.push(e)
          this._unitEdges.push(e)
        }
      }

      this._borders.set(spec.name, { left, right })
    }
  }

  /**
   * Boxes for every cluster, from the straightened border chains.
   * The primary axis comes from the member nodes themselves — the
   * borders are zero-height, so they say nothing about it.
   */
  private clusterBoxes(columns: readonly number[]): Map<string, Bounds> {
    const boxes = new Map<string, Bounds>()

    // Innermost first, so a parent can absorb boxes its children already
    // produced and be guaranteed to enclose them.
    const depth = (c: ClusterSpec) => this.clusterPath(c.name).length
    for (const spec of [...this._clusters].sort((a, b) => depth(b) - depth(a))) {
      const border = this._borders.get(spec.name)
      if (!border) continue
      const gap = spec.options.padding ?? this.clusterPadding

      // Cross axis: the two border lines, which already sit `gap` clear
      // of the outermost contents. Growth axis: the contents' own
      // extent, padded.
      const lo = Math.min(...border.left.map((v) => v.secondary))
      const hi = Math.max(...border.right.map((v) => v.secondary))
      const contents = this.clusterNodes(spec.name).map((m) => this._vertices.get(m)!)
      const near = Math.min(...contents.map((v) => columns[v.rank]! - v.primaryHalf))
      const far = Math.max(...contents.map((v) => columns[v.rank]! + v.primaryHalf))
      const a = axesToPoint(near - gap, lo, this.grow)
      const b = axesToPoint(far + gap, hi, this.grow)

      // Ordering and separation already keep a child's borders inside
      // this one's, but a child with a larger `padding` could still poke
      // out on the growth axis. Absorbing the child boxes makes nesting
      // hold whatever the paddings are.
      boxes.set(
        spec.name,
        around([
          [a.x, a.y, b.x, b.y],
          ...spec.members.flatMap((m): Bounds[] => {
            const box = boxes.get(m)
            return box ? [[box[0] - gap, box[1] - gap, box[2] + gap, box[3] + gap]] : []
          }),
        ])
      )
    }
    return boxes
  }

  /**
   * Gansner et al. 1993 §5 (TikZ `NodePositioningGansnerKNV1993`): build
   * an auxiliary graph — one vertex per node/dummy, one "edge node" per
   * unit edge, plus weight-0 separator edges between rank neighbors —
   * and run the network simplex with `balanceLeftRight` for balanced,
   * symmetric coordinates. Multi-rank dummy chains get pulled straight
   * by the omega weights (8/2/1).
   */
  private assignSecondaryGansner(): void {
    const vertices = this._ranks.flat()
    const auxOf = new Map<InternalVertex, SimplexVertex>()
    const auxVertices: SimplexVertex[] = []
    for (const v of vertices) {
      const av: SimplexVertex = { rank: 0 }
      auxOf.set(v, av)
      auxVertices.push(av)
    }

    const auxEdges: SimplexEdge[] = []

    // Edge-node edges: the edge node is pulled toward both endpoints
    // with weight = edge weight × omega.
    for (const e of this._unitEdges) {
      const en: SimplexVertex = { rank: 0 }
      auxVertices.push(en)
      const w = e.weight * omega(e)
      auxEdges.push({ from: en, to: auxOf.get(e.from)!, minLength: 0, weight: w })
      auxEdges.push({ from: en, to: auxOf.get(e.to)!, minLength: 0, weight: w })
    }

    // Separator edges between rank neighbors: edge-to-edge gap (Phase A
    // semantics), weight 0.
    for (const rank of this._ranks) {
      for (let i = 0; i + 1 < rank.length; i++) {
        const v = rank[i]!
        const w = rank[i + 1]!
        auxEdges.push({
          from: auxOf.get(v)!,
          to: auxOf.get(w)!,
          minLength: v.secondaryHalf + gapBetween(v, w, this.siblingSep) + w.secondaryHalf,
          weight: 0,
        })
      }
    }

    // Zero-weight virtual root (minLength 0) so disconnected auxiliary
    // graphs still form one component for the simplex.
    const root: SimplexVertex = { rank: 0 }
    const rootEdges: SimplexEdge[] = auxVertices.map((v) => ({
      from: root,
      to: v,
      minLength: 0,
      weight: 0,
    }))

    const simplex = new NetworkSimplex([root, ...auxVertices], [...rootEdges, ...auxEdges])
    simplex.run()
    simplex.balanceLeftRight()

    for (const v of vertices) {
      v.secondary = auxOf.get(v)!.rank
    }
  }

  /** The line of each level along the growth axis, past the largest node of the one before. */
  private assignPrimary(): number[] {
    const halves = this._ranks.map((rank) => Math.max(0, ...rank.map((v) => v.primaryHalf)))
    const sign = primarySign(this.grow)
    const columns = [0]
    for (let r = 1; r < halves.length; r++) {
      columns[r] = columns[r - 1]! + sign * (halves[r - 1]! + this.levelSep + halves[r]!)
    }
    return columns
  }
}

/** TikZ `getOmega`: dummy-heavy edges pull harder on their endpoints,
 * which straightens multi-rank dummy chains. */
function omega(e: InternalEdge): number {
  const fromDummy = e.from.kind === 'dummy'
  const toDummy = e.to.kind === 'dummy'
  if (fromDummy && toDummy) return 8
  if (fromDummy || toDummy) return 2
  return 1
}

/**
 * Create a layered (Sugiyama) layout builder for directed graphs / DAGs.
 *
 * Unlike `tree()`, a node may have any number of parents — edges are
 * declared by name. The full Sugiyama pipeline: DFS cycle removal,
 * network-simplex rank assignment (Gansner et al. 1993 + TikZ balance),
 * dummy nodes for multi-rank edges, weighted-median + transpose crossing
 * minimization, and network-simplex secondary-axis coordinate assignment
 * (auxiliary graph + left/right balance) for balanced, symmetric
 * drawings with straight long-edge routing.
 *
 * @example
 * ```typescript
 * const t = layered({ at: point(40, 40), grow: 'right' })
 *   .node('A', { shape: allShapes.circle, width: 36, height: 36 })
 *   .node('B', { shape: allShapes.circle, width: 36, height: 36 })
 *   .node('D', { shape: allShapes.circle, width: 36, height: 36 })
 *   .edge('A', 'D')
 *   .edge('B', 'D')   // D has two parents
 *   .build()
 * ```
 */
export function layered(options?: LayeredOptions): LayeredBuilder {
  return new LayeredBuilderImpl(options)
}
