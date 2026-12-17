import type { Node } from '../node/Node'
import { edge } from '../node/Edge'
import {
  axesToPoint,
  layoutNode,
  layoutResult,
  perpendicularExtent,
  place,
  primaryExtent,
  primarySign,
  type LayoutGrowth,
  type LayoutNode,
  type LayoutOptions,
  type LayoutResult,
} from './shared'

/** Options for {@link tree}. */
export interface TreeOptions extends LayoutOptions {
  /**
   * Names the root, unless it has a name of its own. The children of a
   * node with a name are called after it and their place, as in TikZ:
   * those of `org` are `org-1`, `org-2`, …, and the first child of the
   * second `org-2-1`. A child's own `name` wins, for what is under it
   * too.
   */
  name?: string

  /**
   * The point of the tree that sits at `at` — see
   * {@link LayoutOptions.anchor}. `'root'` is the root's centre,
   * whatever it is called.
   */
  anchor?: string

  /** Growth direction (default: 'down'). */
  grow?: LayoutGrowth

  /**
   * Column policy along the growth axis:
   * - `'parent'` (default): each parent advances its children past its
   *   own measured edge (tidy-tree behavior).
   * - `'rank'`: every depth level shares one column; the inter-level gap
   *   is `levelSep` between the two levels' widest nodes. Per-node
   *   `sep` is ignored in rank mode.
   */
  align?: 'parent' | 'rank'

  /**
   * Gap along the growth axis between a node's far edge and its
   * children's near edges, px (default: 50). It is whitespace, not the
   * distance between centres that TikZ's `level distance` is.
   */
  levelSep?: number

  /** Least gap across the growth axis between sibling subtrees, px (default: 30). */
  siblingSep?: number

  /** Whether to draw edges (default: true). */
  drawEdges?: boolean

  /**
   * Depth cap: nodes deeper than `maxDepth` levels (root = 0) are not
   * laid out. Pure display capping — no markers; for drill-in markers
   * see {@link TreeNodeSpec.collapsed}.
   */
  maxDepth?: number
}

/** A node of a tree and what is under it, for {@link treeFromSpec}. */
export interface TreeNodeSpec {
  /** Its text, or node options. */
  content: LayoutNode

  children?: TreeNodeSpec[]

  /**
   * Gap between this node's far edge and its children's near edges, px:
   * `levelSep` for this node alone. Use small values for
   * invisible/spacer roots.
   */
  sep?: number

  /**
   * Lay this node out as a leaf, recording how many descendants were
   * withheld. Any `children` on the spec are not laid out. The entry
   * appears in {@link TreeResult.collapsed} so the consumer can render a
   * drill-in marker (e.g. `+3›`) against the laid-out node — size the
   * `content` width to fit the marker so it participates in spacing and
   * contour packing. Expansion state and marker visuals stay app-side.
   */
  collapsed?: number
}

/** A node on its way to a place. */
interface Branch {
  spec: TreeNodeSpec
  /** As measured; it has no place yet. */
  node: Node
  children: Branch[]
  parent?: Branch
  level: number
  /** Half the node's extent along the growth axis (edge-to-edge advance). */
  primaryHalf: number
  /** Half the node's extent across the growth axis (drives sibling separation). */
  secondaryHalf: number
  /** Centre coordinate along the growth axis, always growing away from
   *  the root, so the contours need not know the direction. */
  primary: number
  /** Cross-axis coordinate, relative to the parent's centre until the
   *  whole tree is packed. */
  cross: number
  /** Subtree's left contour: cross-min per primary interval, relative to
   *  this node's cross. */
  left: ContourSeg[]
  /** Subtree's right contour: cross-max per primary interval. */
  right: ContourSeg[]
}

// ─────────────────────────────────────────────────────────────────────────
// Contour packing — tidy trees with variable node sizes, after Atze van der
// Ploeg, "Drawing Non-Layered Tidy Trees in Linear Time" (Comput. J. 2014).
// ─────────────────────────────────────────────────────────────────────────

/**
 * One segment of a subtree contour: over the primary-axis interval
 * [start, end], the subtree's extreme cross-axis coordinate is `cross`
 * (relative to the subtree root's cross). Segments are sorted by `start`
 * and non-overlapping; gaps are primary intervals the subtree doesn't
 * cover (the whitespace between a node's far edge and its children's
 * near edges).
 */
interface ContourSeg {
  start: number
  end: number
  cross: number
}

/**
 * A node of no size still takes up its place: its contour is this thick,
 * or nothing would keep two of them apart.
 */
const THIN = 1e-3

/**
 * Place every node on the cross axis so sibling subtrees nest as tightly
 * as their *contours* allow. `branches` are in pre-order.
 *
 * This replaced the Buchheim–Jünger–Leipert walk. That walk descends the
 * two facing contours in level lockstep and separates each pair on the
 * cross axis only — correct when the primary coordinate is a function of
 * tree depth (uniform nodes, or rank alignment's shared columns), but the
 * default parent alignment places each child right after its own parent's
 * far edge, so with variable node sizes a shallow-but-wide node in one
 * branch can reach past the near edge of a deeper node in a neighbouring
 * branch. The lockstep walk never compares that pair, and the branches
 * overlapped.
 *
 * Here contours are piecewise functions of the *primary* axis: placing a
 * child merge-scans its left contour against the aggregate right contour
 * of the siblings already placed, and only primary intervals that
 * actually overlap demand separation — so a deep descendant is pushed
 * clear of a wide uncle whose primary range it shares, while subtrees
 * whose primary ranges never meet are allowed to interleave freely on
 * the cross axis (which is what keeps the drawing compact).
 *
 * Aesthetic choices, matching the previous engine: children are packed
 * as tight as the contours allow (no even-distribution redistribution),
 * and a parent is centred over its outermost children.
 *
 * Contours are rebuilt per node, so a pathological deep chain costs
 * quadratic segment copies; fine for diagram-sized trees, and typical
 * contours stay within a handful of segments.
 */
function pack(branches: readonly Branch[], siblingSep: number): void {
  // Children before their parents.
  for (const v of [...branches].reverse()) packChildren(v, siblingSep)
  for (const v of branches) if (v.parent) v.cross += v.parent.cross
}

/**
 * Lay out `v`'s children on the cross axis, left to right, each as tight
 * against the already-placed siblings' aggregate right contour as `sep`
 * allows; `v` centres over its outermost children. Afterwards each
 * child's `cross` is relative to `v`, and `v.left`/`v.right` hold the
 * subtree's contours relative to `v`'s cross.
 */
function packChildren(v: Branch, sep: number): void {
  const half = Math.max(v.primaryHalf, THIN)
  const own = { start: v.primary - half, end: v.primary + half }

  // Working frame: children accumulate at their final cross relative to
  // an origin that recentres onto v once the outermost children are known.
  let unionLeft: ContourSeg[] = []
  let unionRight: ContourSeg[] = []
  for (const child of v.children) {
    child.cross = requiredShift(unionRight, child.left, sep)
    unionLeft = extendUnion(unionLeft, child.left, child.cross)
    unionRight = replaceUnion(unionRight, child.right, child.cross)
    child.left = child.right = []
  }

  const { children } = v
  const mid = children.length ? (children[0]!.cross + children[children.length - 1]!.cross) / 2 : 0
  for (const child of children) child.cross -= mid

  v.left = [{ ...own, cross: -v.secondaryHalf }, ...offsetContours(unionLeft, -mid)]
  v.right = [{ ...own, cross: v.secondaryHalf }, ...offsetContours(unionRight, -mid)]
}

/**
 * The smallest cross-axis position for a newcomer whose left contour is
 * `contour` such that it stays `dist` clear of the aggregate right
 * contour `agg`, considering only primary intervals both actually cover.
 * Merge-scan: both lists are sorted and disjoint, so this is linear in
 * their combined length.
 */
function requiredShift(agg: ContourSeg[], contour: ContourSeg[], dist: number): number {
  let shift = 0
  let i = 0
  let j = 0
  while (i < agg.length && j < contour.length) {
    const r = agg[i]!
    const l = contour[j]!
    if (r.end <= l.start) { i++; continue }
    if (l.end <= r.start) { j++; continue }
    shift = Math.max(shift, r.cross + dist - l.cross)
    if (r.end < l.end) i++
    else if (l.end < r.end) j++
    else { i++; j++ }
  }
  return shift
}

/**
 * Extend the running LEFT contour (the cross-min per primary interval)
 * with a newly placed child's left contour at cross offset `off`.
 * Children are placed in increasing cross order, so wherever an earlier
 * sibling reaches the minimum stays with it; the new child counts only
 * where none does, which may be in a gap between an earlier sibling's
 * node and its children as well as past them.
 */
function extendUnion(union: ContourSeg[], contour: ContourSeg[], off: number): ContourSeg[] {
  return overlay(union, offsetContours(contour, off))
}

/**
 * Extend the running RIGHT contour (the cross-max per primary interval)
 * with a newly placed child's right contour at cross offset `off`.
 * Children are placed in increasing cross order, so the new child wins
 * wherever it reaches; earlier siblings stay where it does not, in the
 * gaps of its contour too.
 */
function replaceUnion(union: ContourSeg[], contour: ContourSeg[], off: number): ContourSeg[] {
  return overlay(offsetContours(contour, off), union)
}

/**
 * `top` with whatever of `under` it leaves uncovered: both sorted and
 * disjoint, and so is the result. Linear in their combined length.
 */
function overlay(top: ContourSeg[], under: ContourSeg[]): ContourSeg[] {
  const out: ContourSeg[] = []
  let i = 0
  const take = (seg: ContourSeg) => out.push(seg)
  for (const seg of under) {
    let start = seg.start
    // Top segments that end before this one goes in first.
    while (i < top.length && top[i]!.end <= start) take(top[i++]!)
    while (start < seg.end) {
      const t = top[i]
      if (!t || t.start >= seg.end) {
        take({ ...seg, start })
        break
      }
      if (t.start > start) take({ ...seg, start, end: t.start })
      start = Math.max(start, t.end)
      // One that reaches past this segment waits for the next.
      if (t.end > seg.end) break
      take(top[i++]!)
    }
  }
  while (i < top.length) take(top[i++]!)
  return out
}

/** Shift a contour's cross values into a new frame. */
function offsetContours(contour: ContourSeg[], off: number): ContourSeg[] {
  return contour.map((seg) => ({ ...seg, cross: seg.cross + off }))
}

/** A built tree. */
export interface TreeResult extends LayoutResult {
  root: Node
  /** The nodes a number of levels under the root (0 = the root). */
  level(index: number): Node[]
  levelCount: number
  /** The children of a node. */
  children(node: Node): Node[]
  /** The parent of a node (undefined for the root). */
  parent(node: Node): Node | undefined

  /**
   * Nodes laid out as leaves via {@link TreeNodeSpec.collapsed}, with
   * their withheld-descendant counts — the bookkeeping drill-in markers
   * render against.
   */
  readonly collapsed: readonly { node: Node; hidden: number }[]
}

/** Builder for the nodes of a {@link tree}. */
export interface TreeNodeBuilder {
  /** Add a child: its text, or node options. Goes on from the child. */
  child(content: LayoutNode): TreeNodeBuilder

  /** Add several children. Goes on from this node. */
  children(contents: readonly LayoutNode[]): TreeNodeBuilder

  /** Back to the parent. */
  parent(): TreeNodeBuilder

  /** Gap between this node and its children: `levelSep` for it alone. */
  sep(gap: number): TreeNodeBuilder

  /**
   * Mark this node as collapsed: laid out as a leaf, children withheld,
   * `hidden` recorded on {@link TreeResult.collapsed} for marker
   * rendering.
   */
  collapsed(hidden: number): TreeNodeBuilder

  build(): TreeResult
}

/** Builder for {@link tree}. */
export interface TreeBuilder {
  /** Set the root: its text, or node options. Goes on from it. */
  root(content: LayoutNode): TreeNodeBuilder
}

const DEFAULT_LEVEL_SEP = 50
const DEFAULT_SIBLING_SEP = 30

class TreeNodeBuilderImpl implements TreeNodeBuilder {
  private readonly spec: TreeNodeSpec & { children: TreeNodeSpec[] }

  constructor(
    content: LayoutNode,
    private readonly finish: () => TreeResult,
    private readonly above?: TreeNodeBuilderImpl
  ) {
    this.spec = { content, children: [] }
    above?.spec.children.push(this.spec)
  }

  /** The root's specification, which the rest hangs from. */
  static root(content: LayoutNode, options: TreeOptions): TreeNodeBuilderImpl {
    const root: TreeNodeBuilderImpl = new TreeNodeBuilderImpl(content, () => treeFromSpec(root.spec, options))
    return root
  }

  child(content: LayoutNode): TreeNodeBuilder {
    return new TreeNodeBuilderImpl(content, this.finish, this)
  }

  children(contents: readonly LayoutNode[]): TreeNodeBuilder {
    for (const content of contents) this.child(content)
    return this
  }

  parent(): TreeNodeBuilder {
    return this.above ?? this
  }

  sep(gap: number): TreeNodeBuilder {
    this.spec.sep = gap
    return this
  }

  collapsed(hidden: number): TreeNodeBuilder {
    this.spec.collapsed = hidden
    return this
  }

  build(): TreeResult {
    return this.finish()
  }
}

/** Every node to be laid out, parents before their children. */
function grown(spec: TreeNodeSpec, options: TreeOptions, grow: LayoutGrowth): Branch[] {
  const { name, nodeOptions, maxDepth = Infinity } = options
  const branches: Branch[] = []
  const waiting: { spec: TreeNodeSpec; parent?: Branch; name?: string }[] = [{ spec, name }]
  for (let next = waiting.pop(); next; next = waiting.pop()) {
    const { spec, parent } = next
    const node = layoutNode(spec.content, nodeOptions, next.name)
    const branch: Branch = {
      spec,
      node,
      children: [],
      parent,
      level: parent ? parent.level + 1 : 0,
      primaryHalf: primaryExtent(node, grow) / 2,
      secondaryHalf: perpendicularExtent(node, grow) / 2,
      primary: 0,
      cross: 0,
      left: [],
      right: [],
    }
    branches.push(branch)
    parent?.children.push(branch)
    // Collapsed nodes and those at the depth cap are leaves.
    if (spec.collapsed !== undefined || branch.level >= maxDepth) continue
    const below = spec.children ?? []
    for (let i = below.length - 1; i >= 0; i--) {
      waiting.push({ spec: below[i]!, parent: branch, name: node.name ? `${node.name}-${i + 1}` : undefined })
    }
  }
  return branches
}

/**
 * Places along the growth axis. Under its parent, a node starts a gap
 * past the parent's far edge; by rank, each level shares one line, past
 * the largest node of the level before.
 */
function advance(branches: readonly Branch[], { align, levelSep = DEFAULT_LEVEL_SEP }: TreeOptions): void {
  if (align !== 'rank') {
    for (const v of branches) {
      if (v.parent) {
        v.primary = v.parent.primary + v.parent.primaryHalf + (v.parent.spec.sep ?? levelSep) + v.primaryHalf
      }
    }
    return
  }
  const largest: number[] = []
  for (const v of branches) largest[v.level] = Math.max(largest[v.level] ?? 0, v.primaryHalf)
  const lines = [0]
  for (let i = 1; i < largest.length; i++) lines[i] = lines[i - 1]! + largest[i - 1]! + levelSep + largest[i]!
  for (const v of branches) v.primary = lines[v.level]!
}

/**
 * A tree, packed as tightly as its nodes allow.
 *
 * @example
 * ```typescript
 * const org = tree({ name: 'org', at: point(40, 30), grow: 'down' })
 *   .root('CEO')
 *     .child('CTO')
 *       .children(['Dev Lead', 'QA Lead'])
 *       .parent()
 *     .child('CFO')
 *       .child({ name: 'finance', text: 'Finance' })
 *   .build()
 * // org, org-1, org-1-1, org-1-2, org-2, finance
 * ```
 */
export function tree(options: TreeOptions = {}): TreeBuilder {
  return { root: (content) => TreeNodeBuilderImpl.root(content, options) }
}

/**
 * A tree straight from a specification object.
 *
 * @example
 * ```typescript
 * const t = treeFromSpec({
 *   content: 'Root',
 *   children: [
 *     { content: 'A', children: [{ content: 'A1' }, { content: 'A2' }] },
 *     { content: 'B' }
 *   ]
 * }, { grow: 'down' })
 * ```
 */
export function treeFromSpec(spec: TreeNodeSpec, options: TreeOptions = {}): TreeResult {
  const { grow = 'down', siblingSep = DEFAULT_SIBLING_SEP, drawEdges = true } = options
  const branches = grown(spec, options, grow)
  // Along the growth axis first: the packing needs to know which nodes
  // come by each other.
  advance(branches, options)
  pack(branches, siblingSep)

  const sign = primarySign(grow)
  const seats = branches.map((v) => ({ node: v.node, at: axesToPoint(sign * v.primary, v.cross, grow) }))
  const { nodes, bounds } = place(seats, options, [], (name) => (name === 'root' ? seats[0] : undefined))

  const placed = new Map(branches.map((v, i) => [v, nodes[i]!]))
  const branchOf = new Map(branches.map((v, i) => [nodes[i]!, v]))
  const edges = drawEdges
    ? branches.slice(1).map((v) => edge(placed.get(v.parent!)!, placed.get(v)!, options.edgeOptions))
    : []
  return {
    ...layoutResult(nodes, edges, bounds, options.at ?? { x: 0, y: 0 }),
    root: nodes[0]!,
    levelCount: branches.reduce((most, v) => Math.max(most, v.level + 1), 0),
    collapsed: branches.flatMap((v) =>
      v.spec.collapsed === undefined ? [] : [{ node: placed.get(v)!, hidden: v.spec.collapsed }]
    ),
    level: (index) => nodes.filter((_, i) => branches[i]!.level === index),
    children: (node) => (branchOf.get(node)?.children ?? []).map((v) => placed.get(v)!),
    parent: (node) => placed.get(branchOf.get(node)?.parent as Branch),
  }
}
