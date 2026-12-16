import type { PointLike } from '../core/types'
import { Node } from '../node/Node'
import { Edge, edge, type EdgeOptions } from '../node/Edge'
import { calculateRelativePosition, type PositionDirection } from '../node/Positioning'
import {
  around,
  layoutNode,
  layoutResult,
  place,
  seatBox,
  unknownNode,
  type LayoutGrowth,
  type LayoutNode,
  type LayoutOptions,
  type LayoutResult,
} from './shared'

/** Which way a chain goes on: a {@link LayoutGrowth}, or a diagonal such as `'below right'`. */
export type ChainDirection = LayoutGrowth | `${'above' | 'up' | 'below' | 'down'} ${'left' | 'right'}`

/** Options for {@link chain}. */
export interface ChainOptions extends LayoutOptions {
  /**
   * Names the nodes that have no name of their own `<name>-1`,
   * `<name>-2` and so on, as TikZ's `start chain=<name>`.
   */
  name?: string

  /** Direction the chain grows (default: `'right'`). */
  grow?: ChainDirection

  /** Gap between one node and the next, border to border, px (default: 20). */
  sep?: number

  /** Whether to connect each node to the next (default: true). */
  drawEdges?: boolean
}

/** A built chain. */
export type ChainResult = LayoutResult

/** Builder for {@link chain}. */
export interface ChainBuilder {
  /** Add a node: its text, or options. */
  node(content: LayoutNode): ChainBuilder

  /** Go on in another direction. */
  going(direction: ChainDirection): ChainBuilder

  /** Another gap for the nodes that follow. */
  sep(gap: number): ChainBuilder

  /** Edge options for the next connection. */
  withEdge(options: EdgeOptions): ChainBuilder

  /** No edge to the next node. */
  skipEdge(): ChainBuilder

  /** Go on from a node already in the chain. */
  branch(from: string, direction?: ChainDirection): ChainBuilder

  build(): ChainResult
}

const DEFAULT_CHAIN_SEP = 20

class ChainBuilderImpl implements ChainBuilder {
  private nodes: Node[] = []
  private links: { from: number; to: number; options: EdgeOptions }[] = []
  private last = -1
  private direction: ChainDirection
  private gap: number
  private edgeOptions?: EdgeOptions
  private skip = false

  /** `start`: a node the chain hangs from, which stays where it is. */
  constructor(
    private readonly options: ChainOptions,
    private readonly start?: Node
  ) {
    this.direction = options.grow ?? 'right'
    this.gap = options.sep ?? DEFAULT_CHAIN_SEP
    if (start) this.last = this.nodes.push(start) - 1
  }

  node(content: LayoutNode): ChainBuilder {
    const { name, nodeOptions, drawEdges = true } = this.options
    let added = layoutNode(content, nodeOptions, name && `${name}-${this.nodes.length + 1}`)
    const before = this.nodes[this.last]
    const at = this.nodes.length
    if (before) {
      const direction = this.direction.replace('down', 'below').replace('up', 'above') as PositionDirection
      added = added.moveTo(calculateRelativePosition(before, direction, { distance: this.gap }, added.extent))
      if (drawEdges && !this.skip) this.links.push({ from: this.last, to: at, options: this.edgeOptions ?? {} })
    }
    this.nodes.push(added)
    this.last = at
    this.edgeOptions = undefined
    this.skip = false
    return this
  }

  going(direction: ChainDirection): ChainBuilder {
    this.direction = direction
    return this
  }

  sep(gap: number): ChainBuilder {
    this.gap = gap
    return this
  }

  withEdge(options: EdgeOptions): ChainBuilder {
    this.edgeOptions = options
    return this
  }

  skipEdge(): ChainBuilder {
    this.skip = true
    return this
  }

  branch(from: string, direction?: ChainDirection): ChainBuilder {
    const i = this.nodes.findIndex((n) => n.name === from)
    if (i < 0) throw unknownNode('chain', from)
    this.last = i
    if (direction) this.direction = direction
    this.skip = false
    return this
  }

  build(): ChainResult {
    const seats = this.nodes.map((node) => ({ node, at: node.center }))
    const { nodes, bounds } = this.start
      ? { nodes: [...this.nodes], bounds: around(seats.map(seatBox)) }
      : place(seats, this.options)
    const edges = this.links.map(({ from, to, options }): Edge =>
      edge(nodes[from]!, nodes[to]!, { ...this.options.edgeOptions, ...options })
    )
    return layoutResult(nodes, edges, bounds, this.start ? undefined : (this.options.at ?? ORIGIN))
  }
}

const ORIGIN: PointLike = { x: 0, y: 0 }

/**
 * A chain of nodes, each a gap away from the one before — TikZ's
 * `chains` library.
 *
 * @example
 * ```typescript
 * const states = chain({ at: point(40, 50), sep: 46 })
 *   .node('idle')
 *   .node('running')
 *   .going('below')
 *   .node('done')
 *   .build()
 * ```
 */
export function chain(options: ChainOptions = {}): ChainBuilder {
  return new ChainBuilderImpl(options)
}

/**
 * A chain that hangs from a node you have, such as one of a picture's.
 * That node is its first, and stays where it is.
 *
 * @example
 * ```typescript
 * pic.add(chainFrom(pic.getNode('start')!).node('A').node('B').build())
 * ```
 */
export function chainFrom(node: Node, options: Omit<ChainOptions, 'at' | 'anchor'> = {}): ChainBuilder {
  return new ChainBuilderImpl(options, node)
}
