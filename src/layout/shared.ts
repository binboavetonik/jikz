import { JikzError } from '../core/errors'
import { point, type Point } from '../core/Point'
import type { PointLike } from '../core/types'
import type { Bounds } from '../render/Renderer'
import { rectFromBounds } from '../geometry/Rectangle'
import { Node, type NodeOptions } from '../node/Node'
import type { Edge, EdgeOptions } from '../node/Edge'

/**
 * Which way a layout grows, in TikZ's words for `grow` or for `going`:
 * `'down'` is `'below'`, and `'up'` is `'above'`.
 */
export type LayoutGrowth = 'down' | 'below' | 'up' | 'above' | 'right' | 'left'

/** What every layout takes: where it goes and the defaults for its parts. */
export interface LayoutOptions {
  /**
   * Where the layout goes: its {@link anchor} sits here. Default (0, 0).
   *
   * In px — or, once the layout is added to a picture with `add()`, a
   * coordinate of that picture, like any other `at`.
   */
  at?: PointLike

  /**
   * The point of the layout that sits at {@link at}. Default
   * `'north west'`, its top left corner.
   *
   * An anchor of the box round it (`'center'`, `'south'`, …), or one of
   * its nodes: `'A'` for that node's centre, `'A.west'` for another
   * point of it.
   */
  anchor?: string

  /** Options for every node; a node's own win. */
  nodeOptions?: Omit<NodeOptions, 'at' | 'text' | 'name'>

  /** Options for every edge; an edge's own win. */
  edgeOptions?: EdgeOptions
}

/** What every layout builds. Give it to a picture's `add()`, or draw its parts. */
export interface LayoutResult {
  /** The nodes, in the order they were declared. */
  nodes: Node[]
  /** The edges between them. */
  edges: Edge[]
  /** The box round it all. */
  bounds: Bounds
  /** The {@link LayoutOptions.at} it was built for. None when it hangs from a node of yours. */
  at?: PointLike
  /** A node by its name. */
  getNode(name: string): Node | undefined
  /** Nodes and edges in one list, for a renderer. */
  toRenderables(): (Node | Edge)[]
}

/**
 * A node of a layout: a text, or options. A name stands in for a text
 * that is not given.
 */
export type LayoutNode = string | Omit<NodeOptions, 'at'>

/** Whether the growth axis is vertical (down/up) rather than horizontal. */
export function isVerticalGrowth(grow: LayoutGrowth): boolean {
  return grow !== 'left' && grow !== 'right'
}

/** Extent of a node along the growth axis. */
export function primaryExtent(node: Node, grow: LayoutGrowth): number {
  return isVerticalGrowth(grow) ? node.extent.height : node.extent.width
}

/** Extent of a node across the growth axis. */
export function perpendicularExtent(node: Node, grow: LayoutGrowth): number {
  return isVerticalGrowth(grow) ? node.extent.width : node.extent.height
}

/** Primary-axis sign: +1 for down/right, -1 for up/left. */
export function primarySign(grow: LayoutGrowth): 1 | -1 {
  return grow === 'down' || grow === 'below' || grow === 'right' ? 1 : -1
}

/** Map a (primary, secondary) pair to a screen point for `grow`. */
export function axesToPoint(primary: number, secondary: number, grow: LayoutGrowth): Point {
  return isVerticalGrowth(grow) ? point(secondary, primary) : point(primary, secondary)
}

/**
 * A layout's node before it has a place. `name` is the one its place in
 * the layout gives it, for when it has none of its own: text is no name,
 * since two nodes may say the same.
 */
export function layoutNode(content: LayoutNode, defaults: LayoutOptions['nodeOptions'], name?: string): Node {
  const own = typeof content === 'string' ? { text: content } : content
  return new Node({ ...defaults, ...own, name: own.name ?? name, text: own.text ?? own.name })
}

/** A node as measured, and where the layout wants its centre. */
export interface Seat {
  node: Node
  at: PointLike
}

/** The smallest box round all of these. */
export function around(boxes: readonly Bounds[]): Bounds {
  if (boxes.length === 0) return [0, 0, 0, 0]
  const out: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const b of boxes) {
    out[0] = Math.min(out[0], b[0])
    out[1] = Math.min(out[1], b[1])
    out[2] = Math.max(out[2], b[2])
    out[3] = Math.max(out[3], b[3])
  }
  return out
}

/** A box moved. */
export function shifted(b: Bounds, by: PointLike): Bounds {
  return [b[0] + by.x, b[1] + by.y, b[2] + by.x, b[3] + by.y]
}

/** The box of a node in its seat. */
export function seatBox({ node, at }: Seat): Bounds {
  return shifted(node.bounds, { x: at.x - node.center.x, y: at.y - node.center.y })
}

/**
 * Puts a layout, worked out anywhere, where its options say. `boxes` are
 * what it has besides nodes; `alias` knows names that are no node's.
 */
export function place(
  seats: readonly Seat[],
  { at = { x: 0, y: 0 }, anchor = 'north west' }: LayoutOptions,
  boxes: readonly Bounds[] = [],
  alias: (name: string) => Seat | undefined = () => undefined
): { nodes: Node[]; bounds: Bounds; by: Point } {
  const bounds = around([...seats.map(seatBox), ...boxes])
  const [name, part = 'center'] = anchor.split(/\.(.*)/) as [string, string?]
  const seat = seats.find((s) => s.node.name === name) ?? alias(name)
  const from = seat ? seat.node.moveTo(seat.at).anchor(part) : rectFromBounds(bounds).anchor(anchor)
  const by = point(at.x - from.x, at.y - from.y)
  return {
    nodes: seats.map((s) => s.node.moveTo(by.add(s.at))),
    bounds: shifted(bounds, by),
    by,
  }
}

/** The parts every result has. */
export function layoutResult(
  nodes: Node[],
  edges: Edge[],
  bounds: Bounds,
  at: PointLike | undefined
): LayoutResult {
  const byName = new Map(nodes.filter((n) => n.name).map((n) => [n.name, n]))
  return {
    nodes,
    edges,
    bounds,
    at,
    getNode: (name) => byName.get(name),
    toRenderables: () => [...nodes, ...edges],
  }
}

export function unknownNode(layout: string, name: string): JikzError {
  return new JikzError('unknown-name', `${layout} layout: unknown node "${name}"`)
}
