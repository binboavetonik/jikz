import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import { EPSILON } from '../utils/math'
import { mm } from '../core/units'
import type { AnchorSpec, Anchorable } from '../core/Anchor'
import { bezierControlPoints } from '../path/bezier'
import { labelList, type Label, type LabelSpec, type TextStyle } from '../text/Label'
import { rideLabel, type RiddenLabel } from '../text/rideLabel'
import type { MathRenderer } from '../render/MathRenderer'
import { path, polylinePath, type Path } from '../path/Path'
import { shortenPath } from '../path/PathOperations'
import { leaving } from './border'
import { orthogonalRouter, type EdgeRouter } from './routers'

/**
 * Arrow tip styles. The named members are the built-ins; any name
 * registered via `registerArrowTip()` is accepted too (the
 * `string & {}` branch keeps autocomplete for built-ins).
 */
export type ArrowTip =
  | 'none'
  | 'stealth'    // TikZ stealth arrow
  | 'latex'      // Filled, with curved sides and a flat back
  | 'to'         // Open, curved barbs: TikZ's default
  | '>'          // Alias for 'to'
  | '->'         // Right arrow only
  | '<-'         // Left arrow only
  | '<->'        // Both directions
  | '|'          // Bar/stop
  | '||'         // Double bar (TikZ `||`)
  | 'circle'     // Filled circle (TikZ `Circle`)
  | '*'          // Alias for 'circle'
  | 'openCircle' // Hollow circle (TikZ `Circle[open]`)
  | 'o'          // Alias for 'openCircle'
  | 'square'     // Filled square (TikZ `Square`)
  | 'diamond'    // Filled diamond (TikZ `Diamond`)
  | 'roundCap'   // Filled round cap (TikZ `Round Cap`)
  | 'doubleBar'  // Double bar (TikZ `||`)
  | (string & {})

/**
 * A parameterised arrow tip — TikZ `arrows.meta`'s `Stealth[length=3mm,
 * open]`. Sizes are px; unset, a tip grows with its line: a `stealth`
 * is 3px plus 4.5 times the line's width long.
 */
export interface ArrowTipSpec {
  tip: ArrowTip
  /** Tip length along the path, px. */
  length?: number
  /** Tip width across the path, px. Default: in proportion to the length. */
  width?: number
  /** Multiply the size the line gives the tip; a `length` or `width` of your own is taken as it is. */
  scale?: number
  /** Draw the outline only (TikZ `open`). */
  open?: boolean
  /** Fill for a tip outlined in the line's colour (TikZ `fill=`). */
  fill?: string
  /** Colour for the whole tip (TikZ `color=`); default: the edge stroke. */
  color?: string
  /** Point the tip the other way (TikZ `reversed`). */
  reversed?: boolean
  /** Gap in front of the tip, px: to the end of the path, or to the next tip out (TikZ `sep`). */
  sep?: number
}

/**
 * What `arrowEnd`/`arrowStart` accept: a tip name, a {@link ArrowTipSpec},
 * or several of either — `['stealth', 'stealth']` is TikZ's `>>`, the
 * first entry sitting at the very end.
 */
export type ArrowSpec = ArrowTip | ArrowTipSpec | ReadonlyArray<ArrowTip | ArrowTipSpec>

/**
 * Edge path routing styles
 */
export type EdgeRouting =
  | 'straight'   // Direct line
  | 'horizontal-vertical' // TikZ -| path
  | 'vertical-horizontal' // TikZ |- path
  | 'bezier'     // Smooth curve

/**
 * Anchor spec accepted at edge endpoints: any {@link AnchorSpec} plus
 * `'auto'` — resolve to the border point along the ray toward the other
 * endpoint (TikZ `\draw (A) -- (B)` behavior). Previously `'auto'` was
 * smuggled in via a cast; this type makes it part of the contract.
 */
export type EdgeAnchorSpec = AnchorSpec | 'auto'

/**
 * Which side of the node a self-loop bulges out on — TikZ's
 * `loop above` / `loop below` / `loop left` / `loop right`.
 */
export type LoopDirection = 'above' | 'below' | 'left' | 'right'

/**
 * Out/in angles per loop direction — TikZ's, as screen angles (0° =
 * east, clockwise): 15° to either side of the one named, leaving and
 * coming back so that the outside of the loop is on the left, where
 * labels go.
 */
export const LOOP_ANGLES: Record<LoopDirection, { out: number; in: number }> = {
  above: { out: 255, in: 285 },
  below: { out: 75, in: 105 },
  left: { out: 165, in: 195 },
  right: { out: 345, in: 15 },
}

/**
 * A loop's looseness, TikZ's: its two ends are close together, so the
 * curve needs far more than an edge's 1.
 */
const LOOP_LOOSENESS = 8

/** The same at a bare point, where there is no border to set a size by. */
const POINT_LOOP_LOOSENESS = 2

/**
 * Options for creating an edge
 */
export interface EdgeOptions {
  /**
   * Source anchor on the from node (default: auto-calculated)
   */
  fromAnchor?: EdgeAnchorSpec

  /**
   * Target anchor on the to node (default: auto-calculated)
   */
  toAnchor?: EdgeAnchorSpec

  /**
   * Arrow tip(s) at the start — a name, an {@link ArrowTipSpec}, or a
   * list. Beats the style's, and `'none'` turns that off.
   */
  arrowStart?: ArrowSpec

  /**
   * Arrow tip(s) at the end — `'stealth'`, `'->'`, `{ tip: 'stealth',
   * length: 12, open: true }`, or `['stealth', 'stealth']` for TikZ `>>`.
   */
  arrowEnd?: ArrowSpec

  /**
   * Path routing style
   */
  routing?: EdgeRouting

  /**
   * A router function — TikZ `to path` — building the path this edge
   * draws (`straightRouter`, `orthogonalRouter()`, `busRouter()`, or
   * your own; see {@link EdgeRouter}). Overrides `routing`, `bendPoints`
   * and the curve keys.
   */
  route?: EdgeRouter

  /**
   * Intermediate points for a polyline path (`straight` routing only).
   * The path runs start → points → end; arrowheads stay at the real
   * endpoints and the `'auto'` endpoint anchors aim at the first/last
   * point. This is TikZ's `bend_points` (used by layered dummy-node
   * edges).
   */
  bendPoints?: PointLike[]

  /**
   * Bend angle for curved paths in degrees.
   * Positive bends to the **left** of the travel direction (TikZ
   * `bend left`); negative bends right. Shortcut that sets symmetric
   * out/in angles.
   *
   * With this, `out` or `in` an `'auto'` end sits on the border in the
   * direction the curve leaves or arrives, as in TikZ.
   */
  bendAngle?: number

  /**
   * TikZ-style out angle: angle (degrees) at which the path leaves the
   * start point, in the library's screen convention: 0 = east,
   * 90 = south (down), 180 = west, 270 = north (up); clockwise positive.
   * Overrides bendAngle if specified.
   */
  out?: number

  /**
   * TikZ-style in angle: the side (degrees) the path arrives on, seen
   * from the end point — `in: 180` comes in from the west, `in: 270`
   * from above. Same screen convention as `out`. Overrides bendAngle if
   * specified.
   */
  in?: number

  /**
   * TikZ's `loop above` / `loop below` / `loop left` / `loop right`:
   * shorthand for the out/in angles that make a self-edge bulge out on
   * the named side. Sets `looseness` too, unless you pass your own.
   *
   * A self-edge with no `loop`, `out` or `in` defaults to `'above'`, so
   * `edge('A', 'A')` draws a visible loop rather than a zero-length
   * path. Explicit `out`/`in` always win.
   */
  loop?: LoopDirection

  /**
   * Looseness for bezier curves (default: 1, loops 8)
   * Higher values = more curved, lower = tighter
   */
  looseness?: number

  /**
   * Looseness for the outgoing control point (overrides looseness for start)
   */
  outLooseness?: number

  /**
   * Looseness for the incoming control point (overrides looseness for end)
   */
  inLooseness?: number

  /**
   * Least distance of the curve's control points from its ends, px
   * (default: 0, loops 5mm) — TikZ `min distance`.
   */
  minDistance?: number

  /** Cut this many px off the start, along the path — TikZ `shorten <`. */
  shortenStart?: number

  /** Cut this many px off the end, along the path — TikZ `shorten >`. */
  shortenEnd?: number

  /**
   * A label riding the edge — text, or a {@link Label}: `pos` along it
   * (default 0.5, TikZ `midway`), `distance` px clear of the line
   * (default 4), on the left of the way it travels or, with `swap`, on
   * the right.
   */
  label?: LabelSpec

  /** Several labels — TikZ allows any number of `node`s on a path. */
  labels?: readonly Label[]
}

/** The point an end is pinned to, or undefined when the line decides. */
function fixedEnd(end: PointLike | Anchorable, anchor: EdgeAnchorSpec): Point | undefined {
  if (!('anchor' in end)) return point(end.x, end.y)
  return anchor === 'auto' ? undefined : end.anchor(anchor)
}

/**
 * Whether both endpoints denote the same place — the same object, or
 * two Anchorables sitting on the same centre. Either way there is no
 * chord to route along, so the edge has to become a loop.
 */
function isSameEndpoint(
  from: PointLike | Anchorable,
  to: PointLike | Anchorable
): boolean {
  if (from === to) return true
  if ('anchor' in from && 'anchor' in to) {
    return (
      Math.abs(from.center.x - to.center.x) < EPSILON &&
      Math.abs(from.center.y - to.center.y) < EPSILON
    )
  }
  return false
}

/**
 * The tips an edge or a style asks for at each end, outermost first.
 * `'->'`, `'<-'` and `'<->'` describe the whole path in one token, so
 * they are dealt out to its ends: `arrowEnd: '<-'` puts the tip at the
 * START, exactly like TikZ `\draw[<-]`. Tip names ('stealth', 'latex',
 * 'to', '|') stay where they are.
 */
export function arrowTips(
  spec: { arrowStart?: ArrowSpec; arrowEnd?: ArrowSpec }
): { start: ArrowTipSpec[]; end: ArrowTipSpec[] } {
  let start = spec.arrowStart ?? 'none'
  let end = spec.arrowEnd ?? 'none'
  for (const key of ['arrowEnd', 'arrowStart'] as const) {
    const value = spec[key]
    if (value === '->') {
      end = 'to'
    } else if (value === '<-') {
      start = 'to'
      if (key === 'arrowEnd') end = 'none'
    } else if (value === '<->') {
      start = 'to'
      end = 'to'
    }
  }
  return { start: toTipSpecs(start), end: toTipSpecs(end) }
}

/** Flatten an {@link ArrowSpec} to its tips, dropping `'none'`. */
function toTipSpecs(spec: ArrowSpec): ArrowTipSpec[] {
  const list = Array.isArray(spec) ? spec : [spec as ArrowTip | ArrowTipSpec]
  const out: ArrowTipSpec[] = []
  for (const entry of list) {
    const tip: ArrowTipSpec = typeof entry === 'string' ? { tip: entry } : (entry as ArrowTipSpec)
    if (tip.tip === 'none') continue
    out.push(tip)
  }
  return out
}

/**
 * An edge connecting two nodes or points.
 *
 * It has no arrow tip, as TikZ's `\\draw (A) -- (B)` — ask for one with
 * `arrowEnd: 'stealth'` (or `'->'`), or use the {@link arrow} factory.
 *
 * Its ends are `'auto'` unless an anchor is named: on the node's border,
 * where the line between the two centres (or the curve, or the route)
 * crosses it. Pass `'center'` to draw from the actual centre, a named
 * anchor (`'north'`) or an angle for a particular point of the border.
 */
export class Edge {
  readonly kind = 'edge' as const
  /** Where the edge meets what it starts from, before `shortenStart`. */
  readonly from: Point
  /** Where it meets what it goes to, before `shortenEnd`. */
  readonly to: Point
  /** What the edge was drawn from and to: a node, or a point. */
  readonly ends: readonly [PointLike | Anchorable, PointLike | Anchorable]
  /** The line it draws, routed, cut at the borders and shortened. */
  readonly path: Path
  private readonly given: EdgeOptions
  readonly fromAnchor: EdgeAnchorSpec
  readonly toAnchor: EdgeAnchorSpec
  /** Name of the first tip at the start, or `'none'` — see {@link startTips}. */
  readonly arrowStart: ArrowTip
  /** Name of the first tip at the end, or `'none'` — see {@link endTips}. */
  readonly arrowEnd: ArrowTip
  /** Every tip at the start, outermost first (empty = none). */
  readonly startTips: readonly ArrowTipSpec[]
  /** Every tip at the end, outermost first (empty = none). */
  readonly endTips: readonly ArrowTipSpec[]
  readonly routing: EdgeRouting
  readonly bendAngle: number
  readonly outAngle?: number
  readonly inAngle?: number
  readonly looseness: number
  readonly outLooseness?: number
  readonly inLooseness?: number
  readonly minDistance: number
  readonly shortenStart: number
  readonly shortenEnd: number
  /** Labels riding the edge, in order (see {@link EdgeOptions.label}). */
  readonly labels: readonly Label[]
  readonly bendPoints: Point[]

  constructor(
    from: PointLike | Anchorable,
    to: PointLike | Anchorable,
    options: EdgeOptions = {}
  ) {
    this.ends = [from, to]
    this.given = options

    // A self-edge with nothing else said is a loop above, not a
    // zero-length line.
    const selfEdge = isSameEndpoint(from, to)
    const bare = options.out === undefined && options.in === undefined
    const loop = options.loop ?? (selfEdge && bare ? 'above' : undefined)
    const looped = selfEdge || loop !== undefined
    this.outAngle = options.out ?? (loop && LOOP_ANGLES[loop].out)
    this.inAngle = options.in ?? (loop && LOOP_ANGLES[loop].in)
    this.bendAngle = options.bendAngle ?? 0
    this.looseness =
      options.looseness ?? (!looped ? 1 : 'anchor' in from ? LOOP_LOOSENESS : POINT_LOOP_LOOSENESS)
    this.outLooseness = options.outLooseness
    this.inLooseness = options.inLooseness
    this.minDistance = options.minDistance ?? (looped ? mm(5) : 0)
    // out/in/bendAngle imply a curve — otherwise they would be silently
    // ignored and the edge drawn straight.
    const curved = this.outAngle !== undefined || this.inAngle !== undefined || this.bendAngle !== 0
    this.routing = curved ? 'bezier' : (options.routing ?? 'straight')
    this.bendPoints = (options.bendPoints ?? []).map((p) => point(p.x, p.y))
    this.shortenStart = options.shortenStart ?? 0
    this.shortenEnd = options.shortenEnd ?? 0
    this.labels = labelList(options.label, options.labels)
    const tips = arrowTips(options)
    this.startTips = tips.start
    this.endTips = tips.end
    this.arrowStart = tips.start[0]?.tip ?? 'none'
    this.arrowEnd = tips.end[0]?.tip ?? 'none'
    this.fromAnchor = 'anchor' in from ? (options.fromAnchor ?? 'auto') : 'center'
    this.toAnchor = 'anchor' in to ? (options.toAnchor ?? 'auto') : 'center'

    // An end that is named is where it says; an `'auto'` one is found
    // from where the line is going.
    const a = fixedEnd(from, this.fromAnchor)
    const b = fixedEnd(to, this.toAnchor)
    let start = a ?? (from as Anchorable).center
    let end = b ?? (to as Anchorable).center
    let drawn: Path
    if (options.route || this.routing.includes('-')) {
      const first = this.routing === 'vertical-horizontal' ? 'vertical' : 'horizontal'
      this.from = start // for a router that asks the edge
      this.to = end
      drawn = (options.route ?? orthogonalRouter({ first }))(start, end, this)
      if (!a) drawn = leaving(drawn, from as Anchorable)
      if (!b) drawn = leaving(drawn.reverse(), to as Anchorable).reverse()
    } else {
      const aimOut = this.outAngle ?? start.angleTo(this.bendPoints[0] ?? end) - this.bendAngle
      const aimIn =
        this.inAngle ?? end.angleTo(this.bendPoints[this.bendPoints.length - 1] ?? start) + this.bendAngle
      start = a ?? (from as Anchorable).anchor(aimOut)
      end = b ?? (to as Anchorable).anchor(aimIn)
      if (this.routing === 'bezier') {
        const [c1, c2] = this.curve(start, end)
        drawn = path().moveTo(start).curveTo(c1, c2, end)
      } else {
        drawn = polylinePath([start, ...this.bendPoints, end])
      }
    }
    this.from = drawn.startPoint ?? start
    this.to = drawn.endPoint ?? end
    this.path = shortenPath(drawn, this.shortenStart, this.shortenEnd)
  }

  /**
   * The same edge between other ends, with its options passed through
   * `adjust` — how an edge follows nodes that have moved.
   */
  between(
    from: PointLike | Anchorable,
    to: PointLike | Anchorable,
    adjust: (options: EdgeOptions) => EdgeOptions = (o) => o
  ): Edge {
    return new Edge(from, to, adjust(this.given))
  }

  /**
   * The tips this edge is drawn with in a style: its own, and the
   * style's where the edge says nothing — `arrowEnd: 'none'` on an edge
   * keeps it plain under `every: { edge: { arrowEnd: 'to' } }`.
   */
  tipsIn(style: { arrowStart?: ArrowSpec; arrowEnd?: ArrowSpec }): { start: ArrowTipSpec[]; end: ArrowTipSpec[] } {
    return arrowTips({
      arrowStart: this.given.arrowStart ?? style.arrowStart,
      arrowEnd: this.given.arrowEnd ?? style.arrowEnd,
    })
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Properties
  // ─────────────────────────────────────────────────────────────────────────────

  /** Start point (with shortening applied). */
  get start(): Point {
    return this.path.startPoint ?? this.from
  }

  /** End point (with shortening applied). */
  get end(): Point {
    return this.path.endPoint ?? this.to
  }

  /**
   * Length of the direct path
   */
  get length(): number {
    return this.from.distanceTo(this.to)
  }

  /**
   * Midpoint of the edge
   */
  get midpoint(): Point {
    return this.pointAt(0.5)
  }

  /**
   * Angle from start to end in degrees
   */
  get angle(): number {
    return this.from.angleTo(this.to)
  }

  /**
   * Bounding box of the line as [minX, minY, maxX, maxY]. Stroke width,
   * arrow tips and labels are not included.
   */
  get bounds(): [number, number, number, number] {
    return this.path.bounds
  }

  /** Control points for bezier routing. */
  get controlPoints(): [Point, Point] {
    return this.curve(this.from, this.to)
  }

  private curve(from: Point, to: Point): [Point, Point] {
    return bezierControlPoints(from, to, {
      out: this.outAngle,
      in: this.inAngle,
      bend: this.bendAngle,
      looseness: this.looseness,
      outLooseness: this.outLooseness,
      inLooseness: this.inLooseness,
      minDistance: this.minDistance,
    })
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Path Access
  // ─────────────────────────────────────────────────────────────────────────────

  /** The point a fraction of the way along the edge, by distance (0 = start, 1 = end). */
  pointAt(t: number): Point {
    return this.path.pointAt(t)
  }

  /** The direction of travel a fraction of the way along, degrees. */
  tangentAt(t: number): number {
    return this.path.tangentAt(t)
  }

  /**
   * Where a label goes on this edge, and the box it takes up. `text` is
   * the text style around the edge, under the label's own; `math` the
   * renderer that will set its formulas.
   */
  placeLabel(label: Label, text?: TextStyle, math?: MathRenderer): RiddenLabel {
    return rideLabel(this.path, text ? { ...label, style: { ...text, ...label.style } } : label, math)
  }

  /** The centre of a label on this edge — see {@link placeLabel}. */
  labelPoint(label: Label): Point {
    return this.placeLabel(label).at
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Path Generation
  // ─────────────────────────────────────────────────────────────────────────────

  /** The points the edge runs through: its ends and the corners between them. */
  get waypoints(): Point[] {
    return this.path.segments.flatMap((s) => s.points.slice(-1))
  }

  /** SVG path data. */
  toSVGPath(): string {
    return this.path.toSVGPath()
  }

  toString(): string {
    return `Edge(${this.from} -> ${this.to}, ${this.routing})`
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Factory Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create an edge between two nodes or points
 */
export function edge(
  from: PointLike | Anchorable,
  to: PointLike | Anchorable,
  options: EdgeOptions = {}
): Edge {
  return new Edge(from, to, options)
}

/**
 * Create a straight edge with an arrow at the end
 */
export function arrow(
  from: PointLike | Anchorable,
  to: PointLike | Anchorable,
  options: Omit<EdgeOptions, 'arrowEnd'> = {}
): Edge {
  return new Edge(from, to, { ...options, arrowEnd: 'stealth' })
}

/**
 * Create a bidirectional edge
 */
export function biEdge(
  from: PointLike | Anchorable,
  to: PointLike | Anchorable,
  options: Omit<EdgeOptions, 'arrowStart' | 'arrowEnd'> = {}
): Edge {
  return new Edge(from, to, { ...options, arrowStart: 'stealth', arrowEnd: 'stealth' })
}

/**
 * Create a bent edge (curved path)
 */
export function bentEdge(
  from: PointLike | Anchorable,
  to: PointLike | Anchorable,
  bendAngle: number,
  options: Omit<EdgeOptions, 'routing' | 'bendAngle'> = {}
): Edge {
  return new Edge(from, to, { ...options, routing: 'bezier', bendAngle })
}

/**
 * TikZ-style "to" path with out/in angles
 * Creates a curved edge leaving on the `out` side of the start and
 * arriving on the `in` side of the end
 *
 * @example
 * // Curve leaving A to the upper right, arriving at B from the upper left
 * toEdge(A, B, 315, 225)
 *
 * // Self-loop going out the top and back in from the right
 * toEdge(node, node, 270, 0, { looseness: 4 })
 */
export function toEdge(
  from: PointLike | Anchorable,
  to: PointLike | Anchorable,
  out: number,
  inAngle: number,
  options: Omit<EdgeOptions, 'out' | 'in' | 'routing'> = {}
): Edge {
  return new Edge(from, to, { ...options, out, in: inAngle })
}

/**
 * Create a "bend left" edge (TikZ style)
 * The path curves to the left of the straight line
 *
 * @param angle - Bend angle in degrees (default: 30)
 */
export function bendLeft(
  from: PointLike | Anchorable,
  to: PointLike | Anchorable,
  angle = 30,
  options: Omit<EdgeOptions, 'routing' | 'bendAngle'> = {}
): Edge {
  return new Edge(from, to, { ...options, routing: 'bezier', bendAngle: angle })
}

/**
 * Create a "bend right" edge (TikZ style)
 * The path curves to the right of the straight line
 *
 * @param angle - Bend angle in degrees (default: 30)
 */
export function bendRight(
  from: PointLike | Anchorable,
  to: PointLike | Anchorable,
  angle = 30,
  options: Omit<EdgeOptions, 'routing' | 'bendAngle'> = {}
): Edge {
  return new Edge(from, to, { ...options, routing: 'bezier', bendAngle: -angle })
}

/**
 * Create a self-loop edge — TikZ's `\draw (A) to[loop above] (A);`
 *
 * Sugar for `edge(node, node, { loop: direction })`. On a node the loop
 * hangs off the named side and grows with it; on a bare point its ends
 * coincide and `looseness` alone sets the size.
 *
 * @param node - The node to create a loop on
 * @param direction - Direction of the loop: 'above', 'below', 'left', 'right' (default: 'above')
 * @param options - Additional edge options
 */
export function loopEdge(
  node: PointLike | Anchorable,
  direction: LoopDirection = 'above',
  options: Omit<EdgeOptions, 'out' | 'in' | 'routing' | 'loop'> = {}
): Edge {
  return new Edge(node, node, { ...options, loop: direction })
}
