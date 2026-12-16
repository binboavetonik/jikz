import { JikzError } from '../core/errors'
import { Point, point } from '../core/Point'
import type { ShapeOptions } from '../geometry/Shape'
import type { ShapeKind, ShapeSet } from '../geometry/ShapeKind'
import type { PointLike } from '../core/types'
import { Transform } from '../core/Transform'
import { type AnchorSpec, type Anchorable } from '../core/Anchor'
import {
  DEFAULT_LABEL_FONT_SIZE,
  Node,
  type NodeOptions,
  type ShapeSpec,
  type ShapeOptionsFor,
} from '../node/Node'
import { Edge, type EdgeOptions } from '../node/Edge'
import { Pen, type PenOptions } from './Pen'
import { pointMarkerRadius } from '../render/Renderer'
import type { Bounds, Renderable, RenderOptions } from '../render/Renderer'
import { mergeStyles, styleList } from '../render/StyleMapper'
import type { ClipSpec, RenderStyle, StyleSpec } from '../render/StyleMapper'
import type { FadingSpec } from '../render/Fading'
import { resolveShading, type ShadingOptions } from '../render/Shadings'
import { shapeLabelPoint } from '../text/shapeLabels'
import { rideLabel } from '../text/rideLabel'
import type { MathRenderer } from '../render/MathRenderer'
import {
  labelList,
  mathText,
  toLabel,
  DEFAULT_PIN_DISTANCE,
  DEFAULT_PIN_EDGE_STYLE,
  type Label,
  type LabelSpec,
  type TextStyle,
} from '../text/Label'
import { Line } from '../geometry/Line'
import type { SVGAnimation } from '../render/Renderer'
import { calculateRelativePosition, type PositionDirection } from '../node/Positioning'
import { Frame, screen } from './Frame'
import { path } from '../path/Path'
import { everyText, Paint, type EveryOptions, type StyleLevel } from './cascade'

export type { EveryOptions, StyleChain, StyleLevel } from './cascade'

/**
 * Options for {@link ItemContainer.text} — `\node at (p) {text}`
 * without a shape. `at`/`distance` place the text relative to the
 * point (`pic.text(p, 'h', { at: 'north east', distance: 6 })` is
 * `\node[above right] at (p) {h}`), `style` is the one
 * {@link TextStyle} every label uses, and the rest reach the backend
 * unchanged.
 */
export interface PictureTextOptions {
  /** Direction from the point to the text. Default: centred on it. */
  at?: AnchorSpec
  /** Gap between the point and the text's border along `at`, px. */
  distance?: number
  /** The whole text is a formula: `{ math: true }` is the text in `$…$`. */
  math?: boolean
  /** Colour and font. Absent, text follows the pen. */
  style?: TextStyle
  /** Horizontal alignment on the point (default `'middle'`). */
  textAnchor?: 'start' | 'middle' | 'end'
  /** Vertical alignment on the point (default `'middle'`). */
  dominantBaseline?: 'auto' | 'middle' | 'hanging' | 'alphabetic'
  /** Rotate the text about its point, degrees, in the picture's frame (clockwise by default). */
  rotate?: number
  className?: string
  id?: string
  attributes?: Record<string, string | number>
  animate?: SVGAnimation | SVGAnimation[]
}

/**
 * Options for the draw verbs (`draw`/`fill`/`filldraw`/`path`):
 * renderer {@link RenderOptions} plus TikZ-style shape labels —
 * `pic.draw(l, { label: { text: 'x', at: 'east' } })` is
 * `\draw … node[right]{x}`. Labels are desugared into text items at
 * call time (like node labels), so every backend supports them for
 * free; the keys never reach the renderer.
 */
export interface DrawOptions extends RenderOptions {
  /** Single-label shorthand: a plain string or a full {@link Label}. */
  label?: LabelSpec
  /** Multiple labels — TikZ allows several nodes per path statement. */
  labels?: readonly Label[]
  /**
   * TikZ `path picture`: draw inside the shape. The callback gets a
   * scope clipped to the shape's outline; it paints after the fill and
   * before the stroke, exactly as TikZ orders it.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pathPicture?: (inside: Scope<any>) => void
  /**
   * TikZ `use as bounding box`: when set on any item, `{ fit: true }`
   * sizes the viewBox from the flagged items only.
   */
  useAsBoundingBox?: boolean
}

/** Extra names for a node — TikZ `alias=`. */
export interface AliasOptions {
  /** One or more additional names this node answers to. */
  alias?: string | readonly string[]
}

/**
 * Relative placement — TikZ's positioning library, `right=of A`. One
 * of the eight direction keys names the reference (a node or
 * coordinate name, an {@link Anchorable}, or a point); `distance` is
 * the border-to-border gap along that direction (TikZ `node
 * distance`). The node's `at` is ignored when one is set.
 */
export interface PlacementOptions {
  rightOf?: PictureEndpoint
  leftOf?: PictureEndpoint
  above?: PictureEndpoint
  below?: PictureEndpoint
  aboveLeft?: PictureEndpoint
  aboveRight?: PictureEndpoint
  belowLeft?: PictureEndpoint
  belowRight?: PictureEndpoint
  /** Gap along the placement direction, px. Default: 10. */
  distance?: number
}

const PLACEMENT_KEYS: Record<keyof Omit<PlacementOptions, 'distance'>, PositionDirection> = {
  rightOf: 'right',
  leftOf: 'left',
  above: 'above',
  below: 'below',
  aboveLeft: 'above left',
  aboveRight: 'above right',
  belowLeft: 'below left',
  belowRight: 'below right',
}

/** The render keys a node or edge call carries alongside its geometry. */
const RENDER_KEYS = [
  'style',
  'textStyle',
  'className',
  'id',
  'attributes',
  'animate',
  'preactions',
  'postactions',
] as const

/**
 * Split one option bag into what the geometry constructor takes and
 * what the renderer takes. `undefined` when nothing render-related was
 * given, so items built without any stay exactly as before.
 */
function splitRender<T extends RenderOptions>(
  options: T
): { rest: Omit<T, keyof RenderOptions>; render: RenderOptions | undefined } {
  const rest: Record<string, unknown> = { ...(options as Record<string, unknown>) }
  const render: Record<string, unknown> = {}
  let any = false
  for (const k of RENDER_KEYS) {
    if (k in rest) {
      if (rest[k] !== undefined) {
        render[k] = rest[k]
        any = true
      }
      delete rest[k]
    }
  }
  return {
    rest: rest as Omit<T, keyof RenderOptions>,
    render: any ? (render as RenderOptions) : undefined,
  }
}

/**
 * Options for the `shade()` verb — {@link DrawOptions} plus TikZ's
 * shading keys (`left color`, `ball color`, …). The shading resolves to
 * a gradient that fills the shape's bounding box.
 */
export interface ShadeOptions extends DrawOptions, ShadingOptions {}

/**
 * An endpoint in {@link ItemContainer.edge} can be:
 *   - a string spec like `"A"` or `"A.north"` / `"A.45"` (resolved against
 *     the picture's named-node and coordinate registries),
 *   - a raw {@link PointLike},
 *   - an {@link Anchorable} instance (a Node or any object with anchors).
 */
export type PictureEndpoint = string | PointLike | Anchorable

/**
 * TikZ-style path mode. Controls whether a bare renderable is stroked,
 * filled, both, or neither when the picture compiles.
 *
 *   - `path`     → `\path`     — invisible unless the caller overrides style.
 *   - `draw`     → `\draw`     — stroked only (`\path[draw]`).
 *   - `fill`     → `\fill`     — filled only (`\path[fill]`).
 *   - `filldraw` → `\filldraw` — stroked and filled.
 */
export type PathMode = 'path' | 'draw' | 'fill' | 'filldraw'

/**
 * TikZ-faithful baseline styles per path mode. The caller's own style
 * overrides these where they overlap — see {@link mergePathMode}.
 */
export const PATH_MODE_STYLE: Record<PathMode, Partial<RenderStyle>> = {
  path: { stroke: 'none', fill: 'none' },
  draw: { stroke: '#000000', fill: 'none' },
  fill: { stroke: 'none', fill: '#000000' },
  filldraw: { stroke: '#000000', fill: '#000000' },
}

/**
 * Fold a {@link PathMode} baseline into caller-supplied render options.
 * Mode attributes act as defaults; anything the caller set explicitly
 * in `options.style` wins.
 */
export function mergePathMode(
  mode: PathMode,
  options: RenderOptions | undefined
): RenderOptions {
  // Merged to a flat object, not left as a chain: third-party
  // PictureRenderers read `style` as a resolved RenderStyle.
  const paint = new Paint(PATH_MODE_STYLE[mode]).say(styleList(options?.style))
  return { ...options, style: mergeStyles(paint.result) }
}

/**
 * What {@link ItemContainer.add} accepts: a layout — what every layout
 * builder's `build()` returns, or any object with some of its parts — or
 * a flat list of nodes and edges (`toRenderables()`).
 */
export type AddableItems =
  | {
      readonly nodes?: readonly Node[]
      readonly edges?: readonly Edge[]
      /** Boxes round some of the nodes. */
      readonly clusters?: readonly AddableCluster[]
      /** Where it was built for, in the picture's coordinates. */
      readonly at?: PointLike
    }
  | readonly (Node | Edge)[]

/** A box with a name, such as a `layered()` cluster. */
export interface AddableCluster {
  readonly name: string
  readonly bounds: Bounds
  /** Text for its top left corner. */
  readonly label?: string
  /** How many of the others it is inside. */
  readonly depth?: number
}

/** `Array.isArray` narrows a readonly-array union poorly; this does not. */
function isItemList(items: AddableItems): items is readonly (Node | Edge)[] {
  return Array.isArray(items)
}

/** Render options {@link ItemContainer.add} applies to what it adds. */
export interface AddOptions {
  /** Applied to every node added. */
  nodes?: RenderOptions
  /** Applied to every edge added. */
  edges?: RenderOptions
  /**
   * Applied to every cluster's box, and `textStyle` to its label (10px
   * unless that or the picture's `every.text` says otherwise).
   */
  clusters?: RenderOptions
}

/**
 * Items stored in a container in the order they were added.
 * Insertion order is paint order.
 */
export type PictureItem =
  | { kind: 'node'; node: Node; name: string; options?: RenderOptions }
  | { kind: 'edge'; edge: Edge; options?: RenderOptions }
  | {
      kind: 'bare'
      obj: Renderable
      mode: PathMode
      options?: RenderOptions
      /** A `pathPicture` scope, painted between fill and stroke. */
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      inside?: Scope<any>
      /** Flagged by `useAsBoundingBox`. */
      boundingBox?: boolean
    }
  | { kind: 'text'; at: Point; text: string; options?: PictureTextOptions }
  | { kind: 'pen'; pen: Pen }
  // A picture holds scopes over any shape set; the set only matters
  // while nodes are being added.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  | { kind: 'scope'; scope: Scope<any> }

/**
 * A scope's own settings — TikZ's `\begin{scope}[…]`.
 *
 * `style` cascades onto the nodes, edges and bare shapes inside (text
 * items keep their own {@link TextOptions}: cascading `fill` onto them
 * would recolor every label whenever a scope set a shape fill). The
 * rest are group properties: the SVG backend emits them on a `<g>`
 * wrapping the scope's output.
 */
export interface ScopeOptions {
  /**
   * Styles inherited by nodes, edges and bare shapes in this scope.
   * `stroke` and `fill` are the colours for what is stroked and filled
   * anyway: a `fill` here colours every `fill()` and leaves `draw()`
   * and nodes unfilled. To fill every node, use `every: { node }`.
   */
  style?: StyleSpec
  /**
   * Kind-scoped defaults for this scope, above its `style` — see
   * {@link EveryOptions}.
   */
  every?: EveryOptions
  /**
   * Moves, turns or scales the coordinates inside — TikZ's `shift`,
   * `rotate` and `scale` on a scope. Positions and shapes follow it;
   * stroke widths, arrow tips, text and nodes keep their size, and
   * text and nodes stay upright. Written in the coordinates the scope
   * sits in: in a `frame: 'math'` picture a translation is in units, y
   * up, and a rotation turns counter-clockwise.
   */
  transform?: Transform
  /** Uniform scale — sugar for `transform: Transform.scaling(s)`. */
  scale?: number
  /**
   * Transforms the finished drawing of the scope instead — TikZ's
   * `transform canvas` — so strokes, arrow tips, text and nodes turn
   * and scale too. The backend wraps the scope in a transform group.
   * Written like `transform`, and applied outside it.
   */
  canvas?: Transform
  /** Group opacity: composites the scope as a unit, not per item. */
  opacity?: number
  /**
   * Clip everything in the scope to this region, given in the scope's
   * own coordinates (a transformed scope's clip travels with it).
   */
  clip?: ClipSpec
  /** TikZ `scope fading`: fade the whole scope as one. */
  fading?: FadingSpec
  /** CSS class on the group. */
  className?: string
  /** Element id on the group. */
  id?: string
}

/** The group properties a backend needs to open a scope's group. */
export interface GroupRenderOptions {
  transform?: Transform
  opacity?: number
  clip?: ClipSpec
  fading?: FadingSpec
  className?: string
  id?: string
}

/**
 * The registries a container reaches for name lookups. Implemented by
 * {@link Picture}; scopes hold a reference rather than their own copy,
 * so node names are global to the picture exactly as in TikZ.
 */
export interface ContainerRoot {
  registerNode(name: string, node: Node, transform: Transform | undefined): void
  registerCoordinate(name: string, at: Point, transform: Transform | undefined): void
  lookupNode(name: string): { node: Node; transform: Transform | undefined } | undefined
  lookupCoordinate(name: string): { at: Point; transform: Transform | undefined } | undefined
  hasName(name: string): boolean
  knownNames(): string
  /** The shape set string shape names resolve against, if any. */
  shapeSet(): ShapeSet | undefined
  /** The picture's own math renderer, if it names one. */
  readonly mathRenderer: MathRenderer | undefined
  /** Flatten a style spec, picture-local names first. */
  resolveStyles(spec: StyleSpec | undefined, frame?: Frame): Partial<RenderStyle>[]
  /** Resolve the names inside an `every` block. */
  resolveEvery(every: EveryOptions, frame?: Frame): StyleLevel['every']
}

/**
 * A Node seen from a different coordinate system.
 *
 * When a container resolves a name declared under a different accumulated
 * transform, the raw Node's anchors are in the wrong space. Wrapping it
 * keeps it {@link Anchorable} — so `edge('A', 'B')` still auto-resolves
 * the boundary point along the ray toward the other endpoint — while
 * mapping every anchor through the relative transform.
 */
export class TransformedAnchorable implements Anchorable {
  constructor(
    private readonly inner: Anchorable,
    private readonly transform: Transform
  ) {}

  anchor(spec: AnchorSpec): Point {
    // An angle is a direction out here; find it in the inner space.
    const own =
      typeof spec === 'number' ? new Frame('screen', 1, this.transform.inverse()).angle(spec) : spec
    return this.transform.apply(this.inner.anchor(own))
  }

  get center(): Point {
    return this.transform.apply(this.inner.center)
  }
}

/** An edge's options, written in `frame`, as screen angles and px. */
function framedEdge(frame: Frame, o: EdgeOptions): EdgeOptions {
  if (frame.identity) return o
  const anchor = (a: EdgeOptions['fromAnchor']) => (a === undefined || a === 'auto' ? a : frame.anchor(a))
  const out: EdgeOptions = { ...o }
  if (o.out !== undefined) out.out = frame.angle(o.out)
  if (o.in !== undefined) out.in = frame.angle(o.in)
  if (o.bendAngle !== undefined) out.bendAngle = frame.bend(o.bendAngle)
  if (o.fromAnchor !== undefined) out.fromAnchor = anchor(o.fromAnchor)
  if (o.toAnchor !== undefined) out.toAnchor = anchor(o.toAnchor)
  if (o.bendPoints) out.bendPoints = o.bendPoints.map((b) => frame.point(b))
  const label = (l: Label) => (l.at === undefined ? l : { ...l, at: frame.anchor(l.at) })
  if (typeof o.label === 'object') out.label = label(o.label)
  if (o.labels) out.labels = o.labels.map(label)
  if ((o.routing === 'horizontal-vertical' || o.routing === 'vertical-horizontal') && !frame.upright && !o.route) {
    // The corner is square to the frame's axes, not the screen's.
    const first = o.routing === 'horizontal-vertical' ? 'hvTo' : 'vhTo'
    out.route = (from, to) => frame.path(path().moveTo(frame.unmap(from))[first](frame.unmap(to)))
  }
  return out
}

/** Compose an optional transform with an optional scale, TikZ order. */
export function composeTransform(
  transform: Transform | undefined,
  scale: number | undefined
): Transform | undefined {
  if (transform && scale !== undefined) return transform.scale(scale)
  if (scale !== undefined) return Transform.scaling(scale)
  return transform
}

/**
 * Everything that can hold drawing items: {@link Picture} (the root)
 * and {@link Scope} (a nested group). The verbs live here so a scope
 * accepts exactly the same calls as the picture it sits in.
 */
/**
 * Options for {@link ItemContainer.node}, typed against the container's
 * shape set: `shape` is one of the set's names (or a kind/instance
 * directly), and `shapeOptions` is whatever that entry accepts.
 */
export type NodeOptionsFor<S extends ShapeSet, K> = Omit<
  NodeOptions,
  'name' | 'shape' | 'shapeOptions'
> & {
  shape?: K
  shapeOptions?: ShapeOptionsFor<K extends keyof S ? S[K] : K>
} & RenderOptions &
  PlacementOptions &
  AliasOptions

/** What {@link ItemContainer.edge} takes: the edge's keys and its render keys, one bag. */
export type PictureEdgeOptions = EdgeOptions & RenderOptions

export abstract class ItemContainer<S extends ShapeSet = {}> {
  protected readonly itemList: PictureItem[] = []

  /**
   * Registries live on the root picture; scopes borrow them. Expressed
   * as an abstract getter rather than a constructor parameter because
   * `Picture` *is* its own registry and cannot pass `this` to `super`.
   */
  protected abstract get registry(): ContainerRoot

  /**
   * The shape set in scope for string shape names. Scopes borrow the
   * root picture's set, so a name means the same thing everywhere in
   * one picture.
   */
  protected abstract get shapes(): S | undefined

  /**
   * Resolve a string shape name against the set in scope. Unknown names
   * throw here — at the call site that used the name, naming what IS in
   * scope — rather than surfacing later as a missing shape.
   */
  protected resolveShape(name: string): ShapeKind<ShapeOptions> {
    const kind = this.shapes?.[name]
    if (!kind) {
      const known = Object.keys(this.shapes ?? {})
        .map((n) => `"${n}"`)
        .join(', ')
      throw new JikzError('unknown-name', 
        `Picture: unknown shape "${name}" ` +
          `(shapes in scope: ${known || 'none'}). Pass the shape set to ` +
          `picture({ shapes }), or hand the shape value to node() directly.`
      )
    }
    return kind
  }

  /**
   * Transform from this container's coordinates up to picture space —
   * the composition of every enclosing scope's transform. `undefined`
   * means identity.
   */
  protected abstract get ownTransform(): Transform | undefined

  /** Styles and `every` defaults in force here, outermost level first. */
  abstract get cascade(): readonly StyleLevel[]

  /**
   * The frame this container's statements are written in: the
   * picture's, moved by the `transform` of every scope around.
   */
  abstract get frame(): Frame

  /**
   * A coordinate written in this picture's frame, or a name
   * (`'A.north'`), as screen px — for building px geometry to draw
   * with {@link screen}. {@link resolve} reads a name in the frame's
   * own coordinates; in the default frame the two agree.
   */
  point(p: PointLike | string): Point
  point(x: number, y: number): Point
  point(a: PointLike | string | number, b?: number): Point {
    if (typeof a === 'string') return this.locate(a)
    return this.frame.point(typeof a === 'number' ? { x: a, y: b ?? 0 } : a)
  }

  /** A length in this picture's coordinate units, as px (`unit` applied). */
  length(v: number): number {
    return this.frame.length(v)
  }

  /** The math renderer labels are measured for; undefined leaves it to the page's default. */
  get mathRenderer(): MathRenderer | undefined {
    return this.registry.mathRenderer
  }

  /**
   * A label with its effective text style: the default size, then
   * `every.text`, then the label's own `style`. Resolved once, at
   * insertion, so placement (which measures the text) and rendering
   * agree on the font.
   */
  labelStyle(label: Label): Label {
    return {
      ...toLabel(label),
      style: { fontSize: DEFAULT_LABEL_FONT_SIZE, ...everyText(this.cascade), ...label.style },
    }
  }

  /**
   * Open a nested scope — TikZ's `\begin{scope}[…] … \end{scope}`.
   *
   * The callback receives the scope; everything drawn on it is grouped,
   * transformed and styled together. Returns the *container* so the
   * fluent chain continues after the scope closes.
   *
   * @example
   * ```typescript
   * picture()
   *   .scope({ style: { stroke: '#2563eb' }, transform: Transform.translation(120, 0) }, (s) => {
   *     s.node('R1', { at: point(0, 0), text: 'R' })
   *      .node('C1', { at: point(60, 0), text: 'C' })
   *      .edge('R1', 'C1')
   *   })
   *   .draw(axis)
   * ```
   */
  scope(options: ScopeOptions, build: (scope: Scope<S>) => void): this {
    const s = this.makeScope(options)
    this.itemList.push({ kind: 'scope', scope: s })
    build(s)
    return this
  }

  /** A scope nested in this container, not yet added to the item list. */
  private makeScope(options: ScopeOptions): Scope<S> {
    const moved = composeTransform(options.transform, options.scale)
    const frame = moved ? this.frame.within(moved) : this.frame
    const canvas = options.canvas && this.frame.transform(options.canvas)
    const { opacity, clip, fading, className, id } = options
    return new Scope<S>(
      this.registry,
      frame,
      canvas && this.ownTransform ? this.ownTransform.compose(canvas) : (canvas ?? this.ownTransform),
      options.style === undefined && !options.every
        ? this.cascade
        : [
            ...this.cascade,
            {
              style: this.registry.resolveStyles(options.style, frame),
              every: this.registry.resolveEvery(options.every ?? {}, frame),
            },
          ],
      options,
      { transform: canvas, opacity, clip: clip && frame.clip(clip), fading, className, id }
    )
  }

  /**
   * Add a named node. Throws on duplicate name — names are global to
   * the picture, so a scope cannot shadow an outer name. Any `name` in
   * the supplied options is ignored — the registry name is
   * authoritative.
   *
   * One option bag, as in TikZ: the node's geometry (`at`, `shape`,
   * `text`, `width`, …), its paint (`style`, `textStyle`, `className`,
   * `id`, `animate`) and its placement (`rightOf: 'A'`, … — see
   * {@link PlacementOptions}) all go together.
   */
  node<K extends (keyof S & string) | ShapeSpec = ShapeSpec>(
    name: string,
    options: NodeOptionsFor<S, K> = {} as NodeOptionsFor<S, K>
  ): this {
    this.free(name)
    const { rest, render } = splitRender(options)
    const {
      rightOf, leftOf, above, below, aboveLeft, aboveRight, belowLeft, belowRight,
      distance,
      alias,
      ...nodeOpts
    } = rest
    // The node is sized for the text as it will be painted.
    const every = everyText(this.cascade)
    if (every || options.textStyle) (nodeOpts as NodeOptions).textStyle = { ...every, ...options.textStyle }
    const placement = { rightOf, leftOf, above, below, aboveLeft, aboveRight, belowLeft, belowRight }
    // Resolve a string name against the set in scope; a kind or an
    // instance passes straight through, and an absent shape stays
    // absent so Node applies its own default.
    const spec = nodeOpts.shape
    const shape = typeof spec === 'string' ? this.resolveShape(spec) : spec
    const frame = this.frame
    const framed = frame.identity
      ? nodeOpts
      : {
          ...nodeOpts,
          ...(nodeOpts.at ? { at: frame.point(nodeOpts.at) } : {}),
          ...(nodeOpts.rotate !== undefined ? { rotate: frame.spin(nodeOpts.rotate) } : {}),
          ...(nodeOpts.anchor !== undefined ? { anchor: frame.anchor(nodeOpts.anchor) } : {}),
          ...(nodeOpts.labels
            ? { labels: nodeOpts.labels.map((l) => (l.at === undefined ? l : { ...l, at: frame.anchor(l.at) })) }
            : {}),
          ...(nodeOpts.pins
            ? { pins: nodeOpts.pins.map((l) => (l.at === undefined ? l : { ...l, at: frame.anchor(l.at) })) }
            : {}),
        }
    const make = (more?: NodeOptions) =>
      new Node({ ...framed, ...(shape ? { shape } : {}), name, ...more } as NodeOptions)

    // A callout is pointed once its place is known; until then the middle
    // of what it points at will do.
    const { pointer, ...shapeOptions } = (nodeOpts.shapeOptions ?? {}) as { pointer?: PictureEndpoint }
    const target =
      pointer !== undefined && (shape as Partial<ShapeKind>)?.takesPointer ? this.resolveEndpoint(pointer) : undefined
    const pointAt = (p: PointLike) => ({ shapeOptions: { ...shapeOptions, pointer: p } as NodeOptions['shapeOptions'] })
    let n = make(target && pointAt('center' in target ? target.center : target))

    // TikZ `right=of A`: measure the node first, then put it where the
    // reference and the border-to-border gap say.
    for (const key of Object.keys(PLACEMENT_KEYS) as (keyof typeof PLACEMENT_KEYS)[]) {
      const ref = placement[key]
      if (ref === undefined) continue
      const at = calculateRelativePosition(
        this.resolveEndpoint(ref),
        PLACEMENT_KEYS[key],
        { distance },
        n.extent
      )
      n = n.moveTo(at)
      break
    }
    if (target) {
      const at = n.center
      const tip = 'center' in target ? target.anchor(target.center.angleTo(at)) : point(target.x, target.y)
      // The pointer turns with the node: so that it ends up there, turn it back first.
      n = make({ at, anchor: undefined, ...pointAt(tip.rotateAround(at, -n.rotate)) })
    }

    for (const known of [name].concat(alias ?? [])) this.register(n, known)
    this.itemList.push({ kind: 'node', node: n, name, options: render })
    this.pushLabels(n)
    return this
  }

  /**
   * Desugar a node's TikZ-style labels into bare text items, painted
   * right after it. They flow through the PictureRenderer.renderText
   * seam, so every backend supports labels (and math) for free.
   * Placement is resolved once, here — labels don't track later
   * mutations of the node.
   */
  private pushLabels(n: Node): void {
    for (const raw of n.labels) {
      const label = this.labelStyle(raw)
      this.itemList.push({
        kind: 'text',
        at: n.labelPoint(label, this.mathRenderer),
        text: label.text,
        options: { style: label.style },
      })
    }
    // A pin is a label plus a thin line from the border to the text's
    // near edge (TikZ `pin`, `every pin edge = help lines`).
    for (const raw of n.pins) {
      const pin = this.labelStyle({ ...raw, distance: raw.distance ?? DEFAULT_PIN_DISTANCE })
      const at = n.labelPoint(pin, this.mathRenderer)
      const ray = n.labelRay(pin)
      if (ray && ray.gap > 0) {
        this.itemList.push({
          kind: 'bare',
          obj: new Line(ray.from, ray.from.add(ray.dir.scale(ray.gap))),
          mode: 'draw',
          options: { style: [DEFAULT_PIN_EDGE_STYLE, ...this.registry.resolveStyles(raw.edge, this.frame)] },
        })
      }
      this.itemList.push({ kind: 'text', at, text: pin.text, options: { style: pin.style } })
    }
  }

  /**
   * Add a layout (`tree()`, `layered()`, `graph()`, `chain()`,
   * `matrix()`), or any list of `Node`s and `Edge`s. Nodes that carry a
   * name register under it, so `edge('org', 'org-2')`, `'org.south'` and
   * `resolve()` work on them exactly as on nodes declared with
   * {@link node}; unnamed nodes just paint. Duplicate names throw, as
   * everywhere.
   *
   * The clusters of a layout are drawn first, the outermost at the
   * bottom, and go by their names too. Then come the edges, and the
   * nodes on top.
   *
   * Its `at` is a coordinate of this container, so a layout goes where a
   * node would, also in a `frame: 'math'` picture; its sizes and gaps
   * stay px. A scope's `transform` moves the nodes, which keep their
   * size, and the edges follow. One that hangs from a node already here
   * (`chainFrom`) goes where that is.
   *
   * ```ts
   * const org = tree({ name: 'org', at: point(20, 20) }).root('CEO').children(['CTO', 'CFO']).build()
   * picture({ shapes: allShapes })
   *   .add(org, { nodes: { style: green }, edges: { style: { stroke: '#64748b' } } })
   *   .edge('org-1', 'org-2', { bendAngle: 40 })
   * ```
   */
  add(
    items: AddableItems,
    options: AddOptions = {}
  ): this {
    // A flat list paints in the order given.
    const { nodes = [], edges = [], clusters = [], at } = isItemList(items) ? {} : items
    const list = isItemList(items) ? items : [...edges, ...nodes]
    const ours = (n: Node) => this.registry.lookupNode(n.name)?.node === n
    const frame = list.some((i) => i.kind === 'node' && ours(i)) ? Frame.SCREEN : this.frame.layout(at)
    const place = this.placer(frame)
    for (const { name, bounds: [x, y, right, bottom], label } of [...clusters].sort(
      (a, b) => (a.depth ?? 0) - (b.depth ?? 0)
    )) {
      const across = frame.vector(right - x, 0)
      const box = new Node({
        name,
        at: frame.point({ x: (x + right) / 2, y: (y + bottom) / 2 }),
        width: Math.hypot(across.x, across.y),
        height: frame.vector(0, bottom - y).distanceTo({ x: 0, y: 0 }),
        rotate: point(0, 0).angleTo(across),
      })
      this.register(box)
      this.itemList.push({ kind: 'bare', obj: box.shape, mode: 'draw', options: options.clusters })
      if (label) {
        const style = { fontSize: 10, ...everyText(this.cascade), ...options.clusters?.textStyle }
        this.itemList.push({
          kind: 'text',
          at: frame.point({ x: x + 6, y: y + 4 + style.fontSize / 2 }),
          text: label,
          options: { textAnchor: 'start', style },
        })
      }
    }
    for (const built of list) {
      if (built.kind === 'node' && ours(built)) continue
      const item = place(built)
      if (item.kind === 'node') {
        if (item.name) this.register(item)
        this.itemList.push({
          kind: 'node',
          node: item,
          name: item.name,
          options: options.nodes,
        })
        this.pushLabels(item)
      } else {
        this.itemList.push({ kind: 'edge', edge: item, options: options.edges })
      }
    }
    return this
  }

  /** Throws if something is called this already. */
  private free(name: string): void {
    if (this.registry.hasName(name)) {
      throw new JikzError('duplicate-name', `Picture: "${name}" already exists in this picture.`)
    }
  }

  /** Make a node known by its name, or by `name`. */
  private register(n: Node, name = n.name): void {
    this.free(name)
    this.registry.registerNode(name, n, this.ownTransform)
  }

  /**
   * Add an edge. Endpoints may be string specs, raw points, or any
   * Anchorable instance. Unknown names throw with a helpful message.
   *
   * Names declared in another scope resolve into *this* container's
   * coordinates, so an edge may cross scope boundaries freely.
   */
  edge(
    from: PictureEndpoint,
    to: PictureEndpoint,
    options: PictureEdgeOptions = {}
  ): this {
    const fromEnd = this.resolveEndpoint(from)
    const toEnd = this.resolveEndpoint(to)
    const { rest, render } = splitRender(options)
    const e = new Edge(fromEnd, toEnd, framedEdge(this.frame, rest))
    this.itemList.push({ kind: 'edge', edge: e, options: render })
    return this
  }

  /**
   * Puts nodes and edges built in px where a frame sends them. One
   * placer moves a node once, so edges stay attached to the copy that is
   * drawn.
   */
  private placer(px: Frame): (item: Node | Edge) => Node | Edge {
    if (px.identity) return (item) => item
    const moved = new Map<unknown, Node>()
    const move = (n: Node): Node => {
      const m = moved.get(n) ?? n.moveTo(px.point(n.center))
      moved.set(n, m)
      return m
    }
    const end = (e: PointLike | Anchorable): PointLike | Anchorable =>
      e instanceof Node ? move(e) : 'anchor' in e ? new TransformedAnchorable(e, px.moved) : px.point(e)
    return (item) =>
      item.kind === 'node'
        ? move(item)
        : item.between(end(item.ends[0]), end(item.ends[1]), (o) => framedEdge(px, o))
  }

  /**
   * Shared body of the draw verbs: store the bare renderable, then
   * desugar any labels into text items painted right after it — like
   * node labels, resolved once at call time (labels don't track later
   * mutations of the shape).
   */
  private bare(raw: Renderable, mode: PathMode, options?: DrawOptions): this {
    const { label, labels, pathPicture, useAsBoundingBox, ...renderOptions } = options ?? {}
    const frame = this.frame
    const obj = raw instanceof Node || raw instanceof Edge ? this.placer(this.frame.layout())(raw) : frame.renderable(raw)
    let inside: Scope<S> | undefined
    if (pathPicture) {
      if (typeof (obj as { toSVGPath?: unknown }).toSVGPath !== 'function') {
        throw new JikzError('invalid-argument', 'pathPicture: the shape needs an outline (toSVGPath) to clip to.')
      }
      inside = this.makeScope({ clip: screen(obj) as ClipSpec })
      pathPicture(inside)
    }
    this.itemList.push({
      kind: 'bare',
      obj,
      mode,
      options: options ? renderOptions : undefined,
      ...(inside ? { inside } : {}),
      ...(useAsBoundingBox ? { boundingBox: true } : {}),
    })
    const allLabels = labelList(label, labels)
    // A bare Point paints as a disc whose radius follows the stroke
    // width, so labels on one anchor to that disc rather than to the
    // mathematical point underneath it.
    const radius =
      obj instanceof Point
        ? pointMarkerRadius(
            mergeStyles(
              new Paint().within(this.cascade, 'path').say(this.registry.resolveStyles(options?.style, frame)).result
            ).strokeWidth
          )
        : 0
    for (const rawLabel of allLabels) {
      const l = this.labelStyle(
        rawLabel.at === undefined ? rawLabel : { ...rawLabel, at: frame.anchor(rawLabel.at) }
      )
      const { at, rotate } =
        l.pos === undefined
          ? { at: shapeLabelPoint(obj, l, radius, this.mathRenderer), rotate: undefined }
          : rideLabel(obj, l, this.mathRenderer)
      this.itemList.push({
        kind: 'text',
        at,
        text: l.text,
        options: { style: l.style, ...(rotate === undefined ? {} : { rotate }) },
      })
    }
    return this
  }

  /**
   * Name a point (TikZ `\coordinate (A) at (x,y);`). Coordinates are
   * invisible — they paint nothing — but resolve everywhere a node
   * name does. Throws on duplicate name.
   */
  coordinate(name: string, at: PointLike): this {
    this.free(name)
    this.registry.registerCoordinate(name, this.frame.point(at), this.ownTransform)
    return this
  }

  /**
   * Start a fluent TikZ path statement (see {@link Pen}). The pen
   * registers immediately and expands at render time, so it interleaves
   * correctly with other calls on this container.
   */
  pen(options?: PenOptions): Pen {
    const p = new Pen(options, this)
    this.itemList.push({ kind: 'pen', pen: p })
    return p
  }

  /**
   * `\path` — append a renderable with no style flags. Invisible unless
   * the caller overrides stroke or fill through `options.style`.
   */
  path(obj: Renderable, options?: DrawOptions): this {
    return this.bare(obj, 'path', options)
  }

  /**
   * `\draw` — append stroked, no fill. Equivalent to `\path[draw]`.
   */
  draw(obj: Renderable, options?: DrawOptions): this {
    return this.bare(obj, 'draw', options)
  }

  /** `\fill` — append filled, no stroke. Equivalent to `\path[fill]`. */
  fill(obj: Renderable, options?: DrawOptions): this {
    return this.bare(obj, 'fill', options)
  }

  /** `\filldraw` — append stroked and filled. */
  filldraw(obj: Renderable, options?: DrawOptions): this {
    return this.bare(obj, 'filldraw', options)
  }

  /**
   * `\shade` — append filled with a shading (gradient) that spans the
   * shape's bounding box. Accepts an explicit `gradient` spec or TikZ's
   * color keys:
   *
   * ```ts
   * pic.shade(circle(p, 40), { leftColor: '#2563eb', rightColor: '#7c3aed' })
   * pic.shade(rect(0, 0, 100, 100), { ballColor: '#dc2626' })
   * pic.shade(circle(p, 40), { gradient: { type: 'radial', stops: [...] } })
   * ```
   */
  shade(obj: Renderable, options?: ShadeOptions): this {
    const {
      gradient,
      shading,
      leftColor,
      rightColor,
      topColor,
      bottomColor,
      middleColor,
      innerColor,
      outerColor,
      ballColor,
      ...rest
    } = options ?? {}

    const spec = resolveShading({
      gradient,
      shading,
      leftColor,
      rightColor,
      topColor,
      bottomColor,
      middleColor,
      innerColor,
      outerColor,
      ballColor,
    })

    const own = styleList(rest.style)
    const style: StyleSpec =
      own.length > 0 ? [...own, { gradient: spec }] : { gradient: spec }
    return this.fill(obj, { ...rest, style })
  }

  /**
   * Bare text at a position — the `\node at (x,y) {text}` shorthand
   * without a shape.
   */
  text(at: PointLike, text: string, options?: PictureTextOptions): this {
    const every = everyText(this.cascade)
    let merged = every ? { ...options, style: { ...every, ...options?.style } } : options
    if (merged?.at !== undefined) merged = { ...merged, at: this.frame.anchor(merged.at) }
    if (merged?.rotate !== undefined) merged = { ...merged, rotate: this.frame.spin(merged.rotate) }
    const { math, ...rest } = merged ?? {}
    this.itemList.push({
      kind: 'text',
      at: this.frame.point(at),
      text: mathText(text, math),
      options: merged && rest,
    })
    return this
  }

  /** Items in insertion order. */
  get items(): readonly PictureItem[] {
    return this.itemList
  }

  /**
   * Replay items from another container here, as they are: nothing
   * registers (a node keeps its name but is not added to the registry),
   * nothing is mapped through the frame, and scope styles cascade as
   * for any item. What `spy` uses to magnify a region.
   */
  include(items: readonly PictureItem[]): this {
    this.itemList.push(...items)
    return this
  }

  /**
   * Resolve a string spec to a point in THIS container's coordinates,
   * as you would write it: in a `frame: 'math'` picture the result is
   * y up and in units, so it goes straight back into any verb
   * ({@link point} gives screen px instead).
   *
   * - `"A"` → `A.center`
   * - `"A.north"`, `"A.n"` → `A.anchor(spec)`
   * - `"A.45"` → the anchor at 45° in the picture's frame (by default
   *   0° = east, clockwise)
   *
   * The separator is the *first* `.`, so node names cannot contain one.
   * Throws on unknown names.
   */
  resolve(spec: string): Point {
    return this.frame.unmap(this.locate(spec))
  }

  /** A name's point in this container's coordinates, screen px. */
  private locate(spec: string): Point {
    const parsed = parseSpec(spec)
    const entry = this.registry.lookupNode(parsed.name)
    if (entry) {
      const local = this.relativeTo(entry.transform)
      const p =
        parsed.anchor === undefined
          ? entry.node.center
          : entry.node.anchor(this.frame.anchorString(parsed.anchor))
      return local ? local.apply(p) : p
    }
    const coord = this.registry.lookupCoordinate(parsed.name)
    // A coordinate is a zero-size node: every anchor is the point.
    if (coord) {
      const local = this.relativeTo(coord.transform)
      return local ? local.apply(coord.at) : coord.at
    }
    throw new JikzError('unknown-name', 
      `Picture: unknown node "${parsed.name}" (known: ${this.registry.knownNames()}).`
    )
  }

  /**
   * Transform carrying a point from a container with accumulated
   * transform `source` into this container's coordinates:
   * `own⁻¹ ∘ source`. `undefined` when both spaces coincide, which is
   * the common case and lets callers skip the wrapping entirely.
   */
  protected relativeTo(source: Transform | undefined): Transform | undefined {
    if (source === this.ownTransform) return undefined
    const own = this.ownTransform
    if (!own) return source
    const inverse = own.inverse()
    return source ? inverse.compose(source) : inverse
  }

  /**
   * What an endpoint stands for, screen px: a node, for a bare node
   * name, so that a line can stop at its border, or else a point.
   */
  resolveEndpoint(spec: PictureEndpoint): PointLike | Anchorable {
    if (typeof spec !== 'string') {
      // A raw point is written in the frame; an Anchorable is geometry
      // already (its anchors are screen space).
      return 'anchor' in spec ? spec : this.frame.point(spec)
    }
    // Bare node name → keep it Anchorable, so Edge auto-resolves the
    // boundary point along the ray toward the other endpoint. Anything
    // else is a fixed point.
    const { name, anchor } = parseSpec(spec)
    const entry = anchor === undefined ? this.registry.lookupNode(name) : undefined
    if (!entry) return this.locate(spec)
    const local = this.relativeTo(entry.transform)
    return local ? new TransformedAnchorable(entry.node, local) : entry.node
  }
}

/**
 * A nested group inside a picture — TikZ's `\begin{scope}`.
 *
 * Created by {@link ItemContainer.scope}, never directly: the parent
 * needs to record it in paint order and hand it the accumulated
 * transform and style chain.
 */
export class Scope<S extends ShapeSet = {}> extends ItemContainer<S> {
  readonly frame: Frame
  protected readonly registry: ContainerRoot
  protected readonly ownTransform: Transform | undefined

  /** Scopes borrow the root picture's shape set. */
  protected get shapes(): S | undefined {
    return this.registry.shapeSet() as S | undefined
  }

  constructor(
    root: ContainerRoot,
    frame: Frame,
    /** `canvas` transforms from the picture down to this scope, px. */
    accumulated: Transform | undefined,
    readonly cascade: readonly StyleLevel[],
    /** This scope's options, as written. */
    readonly options: ScopeOptions,
    /** The group properties the backend puts on the wrapping element, px. */
    readonly groupOptions: GroupRenderOptions
  ) {
    super()
    this.frame = frame
    this.registry = root
    this.ownTransform = accumulated
  }

  /** Whether this scope needs a real group element in the output. */
  get needsGroup(): boolean {
    const o = this.groupOptions
    return Boolean(
      o.transform || o.opacity !== undefined || o.clip || o.fading || o.className || o.id
    )
  }
}

/**
 * Parse a string spec like `"A"` or `"A.north"` or `"A.45"` into a name
 * and an optional anchor portion. The first `.` separates — node names
 * containing `.` are not supported.
 */
export function parseSpec(spec: string): { name: string; anchor?: string } {
  const idx = spec.indexOf('.')
  if (idx < 0) return { name: spec }
  return { name: spec.slice(0, idx), anchor: spec.slice(idx + 1) }
}
