import type { Point } from '../core/Point'
import type { Path } from '../path/Path'
import type { MarkedPath } from '../path/MarkedPath'
import type { TextPath } from '../path/TextPath'
import type { Line } from '../geometry/Line'
import type { Circle } from '../geometry/Circle'
import type { Arc } from '../geometry/Arc'
import type { Rectangle } from '../geometry/Rectangle'
import type { Ellipse } from '../geometry/Ellipse'
import type { Shape } from '../geometry/Shape'
import type { Polygon } from '../geometry/Polygon'
import type { Node } from '../node/Node'
import type { Edge } from '../node/Edge'
import type { Plot } from '../geometry/Plot'
import type { Parabola } from '../geometry/Parabola'
import type { Hyperbola } from '../geometry/Hyperbola'
import type { StyleSpec, RenderStyle } from './StyleMapper'
import type { GroupRenderOptions } from '../picture/Container'
import type { TextStyle } from '../text/Label'
import type { StandardAnchor } from '../core/Anchor'

/** Axis-aligned bounds `[minX, minY, maxX, maxY]`. */
export type Bounds = readonly [number, number, number, number]

/**
 * Anything with an outline and bounds renders as a path with the
 * caller's style — the structural floor of the renderable seam. An
 * extension needs no registration and no core type to be drawable.
 */
export interface CustomRenderable {
  readonly bounds: Bounds
  toSVGPath(): string
}

/** What a {@link Paintable} receives: what to draw with, and how it is to look. */
export interface PaintContext {
  /**
   * Draws the parts: geometry with `render()`, text with `renderText()`.
   * They go into the item's own group, which has its `className`, `id`
   * and the rest.
   */
  renderer: PictureRenderer
  /**
   * The resolved style, defaults included. A part is drawn with the
   * style it is given and no other: hand on this one, or some of it.
   */
  style: RenderStyle
  /** The caller's options, for `textStyle` and the like. */
  options?: RenderOptions
}

/**
 * A renderable that paints itself, for what is more than one outline in
 * one style — several fills, several strokes, text. Ships as one
 * object; a renderer calls `paint` when present.
 *
 * ```ts
 * const bullseye = {
 *   bounds: [-20, -20, 20, 20],
 *   paint({ renderer, style }) {
 *     renderer.render(circle(origin, 20), { style })
 *     renderer.render(circle(origin, 8), { style: { ...style, fill: style.stroke } })
 *   },
 * } satisfies Paintable
 * ```
 */
export interface Paintable {
  readonly bounds: Bounds
  paint(ctx: PaintContext): void
}

export function isPaintable(obj: unknown): obj is Paintable {
  return typeof obj === 'object' && obj !== null && typeof (obj as Paintable).paint === 'function'
}

/**
 * Renderable types. Any geometry {@link Shape} is renderable — types
 * without a dedicated render method (Triangle, Parabola, Hyperbola,
 * Plot, complex shapes, …) fall back to path rendering via toSVGPath().
 */
export type Renderable =
  | Paintable
  | CustomRenderable
  | Point
  | Path
  | MarkedPath
  | TextPath
  | Line
  | Circle
  | Arc
  | Ellipse
  | Rectangle
  | Polygon
  | Node
  | Edge
  | Plot
  | Parabola
  | Hyperbola
  | Shape

/**
 * Options for rendering
 */
export interface RenderOptions {
  /**
   * Style overrides
   */
  style?: StyleSpec

  /**
   * Style for the text a node or edge carries (its own text and, on an
   * edge, its labels' fallback) — TikZ `text=`/`font=`.
   */
  textStyle?: TextStyle

  /**
   * CSS class to apply
   */
  className?: string

  /**
   * Element ID
   */
  id?: string

  /**
   * Custom attributes
   */
  attributes?: Record<string, string | number>

  /**
   * TikZ `preaction`: paint the same outline again BEFORE the item,
   * once per entry, with only what the entry says (a glow, a halo, a
   * shadow). Each entry is a style over the invisible `path` baseline,
   * so `{ stroke: '#fde68a', strokeWidth: 8 }` draws a halo and nothing
   * else. It sees the styles of the scopes around, not the item's own.
   */
  preactions?: readonly StyleSpec[]

  /**
   * TikZ `postaction`: like {@link preactions}, painted AFTER the item,
   * and starting from the item's own colours, widths and dashes. The
   * colour `'inherit'` paints in the one the item has:
   * `{ stroke: 'inherit', dash: 'dashed' }` is `postaction={draw, dashed}`.
   */
  postactions?: readonly StyleSpec[]

  /**
   * SMIL animation(s) emitted as `<animate>`/`<animateTransform>` children
   * of the rendered element. Declarative and DOM-free: they serialize into
   * `toSVG()` output (a static file that animates) and mount unchanged.
   * For app-controlled CSS animation, use `className`/`attributes` instead.
   */
  animate?: SVGAnimation | SVGAnimation[]
}

/**
 * A declarative SMIL animation. Emitted as an `<animate>` (default) or
 * `<animateTransform>` child of the element it is attached to.
 *
 *     // pulsing opacity, the "frontier" idiom:
 *     { attributeName: 'opacity', values: '1;0.35;1', dur: '1.2s', repeatCount: 'indefinite' }
 */
export interface SVGAnimation {
  /** Attribute to animate (e.g. `'opacity'`, `'fill'`). */
  attributeName: string
  /** Semicolon-separated values over the duration (`'1;0.35;1'`). */
  values?: string
  /** Single from/to pair (alternative to `values`). */
  from?: string
  to?: string
  /** Duration, e.g. `'1.2s'` or `'800ms'`. */
  dur: string
  /** `'indefinite'` or a repeat count (default: play once). */
  repeatCount?: string
  /** Begin time (default: `'0s'`). */
  begin?: string
  /** Semicolon-separated fractions matching `values`. */
  keyTimes?: string
  /** Interpolation mode. */
  calcMode?: 'linear' | 'discrete' | 'paced' | 'spline'
  /** Spline control points when `calcMode: 'spline'`. */
  keySplines?: string
  /** Whether the end state persists (`'freeze'`) or reverts (`'remove'`). */
  fill?: 'freeze' | 'remove'
  /** Emit `<animateTransform>` instead of `<animate>`. */
  kind?: 'animate' | 'animateTransform'
  /** Transform type — required by SMIL for `kind: 'animateTransform'`. */
  type?: 'translate' | 'scale' | 'rotate' | 'skewX' | 'skewY'
}

/**
 * Text rendering options
 */
export interface TextOptions extends RenderOptions {
  /**
   * Font family
   */
  fontFamily?: string

  /**
   * Font size in pixels
   */
  fontSize?: number

  /**
   * Font weight
   */
  fontWeight?: 'normal' | 'bold' | number

  /**
   * The part of the text that goes on its position — TikZ `anchor`:
   * `'west'` runs right from it, `'north'` hangs below, `'base west'`
   * begins there on its baseline. Default `'center'`.
   */
  anchor?: StandardAnchor

  /** Rotate the text about its position, degrees clockwise (TikZ `sloped`, `rotate`). */
  rotate?: number

  /** Font style (`italic`). */
  fontStyle?: 'normal' | 'italic'
}

/**
 * A backend: what {@link Picture.renderWith} draws a picture with, and
 * a {@link Paintable} itself. `SVGRenderer` is one; with the four
 * methods that are required, another compiles pictures without SVG.
 *
 * `beginGroup`/`endGroup` are optional. A backend without them still
 * receives every item — and the scope *style* cascade still applies,
 * because styles are folded into each item's options before dispatch.
 * Only a scope's visual group properties (canvas, clip, opacity,
 * class, id) need real grouping; asking for those on a backend that
 * cannot group throws rather than silently dropping them.
 */
export interface PictureRenderer {
  renderNode(node: Node, options?: RenderOptions): unknown
  renderEdge(edge: Edge, options?: RenderOptions): unknown
  /**
   * Anything else that can be drawn, and nodes and edges that are drawn
   * as bare geometry. For a {@link Paintable}, call its `paint()`.
   */
  render(obj: Renderable, options?: RenderOptions): unknown
  renderText(text: string, position: Point, options?: TextOptions): unknown
  /** Open a group for a scope. */
  beginGroup?(options: GroupRenderOptions): unknown
  /** Close the most recently opened group. */
  endGroup?(): unknown
}

/**
 * The `kind` of a renderable, which everything the library draws has.
 * Undefined for foreign objects, which fall back to structural checks.
 */
export function tagOf(obj: unknown): string | undefined {
  const kind = (obj as { kind?: unknown } | null | undefined)?.kind
  return typeof kind === 'string' ? kind : undefined
}

/** What to call a thing in a message about it. */
export function nameOf(obj: object): string {
  return tagOf(obj) ?? obj.constructor?.name ?? 'object'
}

/**
 * Radius, in px, of the disc a renderer paints for a BARE Point
 * (`pic.draw(somePoint)`). The marker scales with the stroke width
 * because that is the only size knob a point carries.
 *
 * Shared so label placement can treat a drawn point as the disc it
 * actually becomes: with a zero-size reference, `pic.draw(p, { label })`
 * put its own text underneath its own marker.
 */
export function pointMarkerRadius(strokeWidth = 1): number {
  return strokeWidth * 3
}

/**
 * Type guard to check if an object is a Point
 */
export function isPoint(obj: unknown): obj is Point {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'point'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'x' in obj &&
    'y' in obj &&
    typeof (obj as Point).distanceTo === 'function'
  )
}

/**
 * Type guard to check if an object is a Path
 */
export function isPath(obj: unknown): obj is Path {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'path'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'segments' in obj &&
    typeof (obj as Path).toSVGPath === 'function'
  )
}

/**
 * Type guard to check if an object is a MarkedPath (path + marks along it)
 */
export function isMarkedPath(obj: unknown): obj is MarkedPath {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'markedPath'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'path' in obj &&
    'marks' in obj &&
    typeof (obj as MarkedPath).toSVGPath === 'function'
  )
}

/**
 * Type guard to check if an object is a TextPath (text riding a path)
 */
export function isTextPath(obj: unknown): obj is TextPath {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'textPath'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'path' in obj &&
    'text' in obj &&
    typeof (obj as TextPath).toSVGPath === 'function'
  )
}

/**
 * Type guard to check if an object is a Line
 */
export function isLine(obj: unknown): obj is Line {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'line'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'start' in obj &&
    'end' in obj &&
    typeof (obj as Line).pointAt === 'function' &&
    !('arrowEnd' in obj)
  )
}

/**
 * Type guard to check if an object is a Circle
 */
export function isCircle(obj: unknown): obj is Circle {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'circle'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'center' in obj &&
    'radius' in obj &&
    typeof (obj as Circle).pointAtAngle === 'function' &&
    !('startAngle' in obj)
  )
}

/**
 * Type guard to check if an object is an Arc
 */
export function isArc(obj: unknown): obj is Arc {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'arc'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'center' in obj &&
    'radius' in obj &&
    'startAngle' in obj &&
    'endAngle' in obj
  )
}

/**
 * Type guard to check if an object is a Rectangle
 */
export function isRectangle(obj: unknown): obj is Rectangle {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'rectangle'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'x' in obj &&
    'y' in obj &&
    'width' in obj &&
    'height' in obj &&
    typeof (obj as Rectangle).anchor === 'function'
  )
}

/**
 * Type guard to check if an object is an Ellipse
 */
export function isEllipse(obj: unknown): obj is Ellipse {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'ellipse'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'center' in obj &&
    'rx' in obj &&
    'ry' in obj &&
    typeof (obj as Ellipse).pointAtAngle === 'function'
  )
}

/**
 * Type guard to check if an object is a Polygon
 */
export function isPolygon(obj: unknown): obj is Polygon {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'polygon'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'vertices' in obj &&
    Array.isArray((obj as Polygon).vertices) &&
    typeof (obj as Polygon).toSVGPath === 'function'
  )
}

/**
 * Type guard to check if an object is a Node
 */
export function isNode(obj: unknown): obj is Node {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'node'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'shape' in obj &&
    'center' in obj &&
    typeof (obj as Node).anchor === 'function'
  )
}

/**
 * Type guard to check if an object is an Edge
 */
export function isEdge(obj: unknown): obj is Edge {
  const tag = tagOf(obj)
  if (tag !== undefined) return tag === 'edge'
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'from' in obj &&
    'to' in obj &&
    'arrowEnd' in obj &&
    typeof (obj as Edge).toSVGPath === 'function'
  )
}
