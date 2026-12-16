import { JikzError } from '../core/errors'
import { Point, point } from '../core/Point'
import type { ShapeSet } from '../geometry/ShapeKind'
import { Transform } from '../core/Transform'
import { estimateLabelSize, measureFont } from '../text/labelLines'
import type { Node } from '../node/Node'
import { Edge } from '../node/Edge'
import type { TextStyle } from '../text/Label'
import type { Renderable, RenderOptions, TextOptions } from '../render/Renderer'
import type { RenderStyle, StyleSpec } from '../render/StyleMapper'
import type { ArrowTipDefinition } from '../render/ArrowTip'
import { SVGRenderer } from '../render/SVGRenderer'
import type { MathRenderer } from '../render/MathRenderer'
import type { SVGBuilder, ViewBoxSpec } from '../render/SVGBuilder'
import type {
  PanZoomController,
  PanZoomOptions,
  ViewBoxRect,
} from '../render/PanZoom'
import { placeText } from '../text/placeText'
import {
  ItemContainer,
  composeTransform,
  PATH_MODE_STYLE,
  type ContainerRoot,
  type EveryOptions,
  type GroupRenderOptions,
  type PictureItem,
  type PictureTextOptions,
  type Scope,
} from './Container'
import { layStyles, mergeStyles, styleList } from '../render/StyleMapper'
import { everyText, Paint, type StyleLevel } from './cascade'
import { pathFromSVG } from '../path/svgPath'
import { Frame, type FrameOptions } from './Frame'

// Re-exported so `import { PathMode } from 'jikz'` keeps working after
// the container/scope split.
export { Frame, rel, isRelative } from './Frame'
export type { FrameOptions, FrameName, RelativePoint } from './Frame'
export {
  PATH_MODE_STYLE,
  mergePathMode,
  ItemContainer,
  Scope,
  TransformedAnchorable,
} from './Container'
export type {
  AddableItems,
  AddOptions,
  DrawOptions,
  EveryOptions,
  StyleChain,
  StyleLevel,
  PictureEdgeOptions,
  PlacementOptions,
  ShadeOptions,
  GroupRenderOptions,
  PathMode,
  PictureEndpoint,
  PictureItem,
  PictureTextOptions,
  ScopeOptions,
  ContainerRoot,
} from './Container'

/**
 * What `toSVG` and `mount` need to know: the size, and what goes on the
 * `<svg>` element. Pass `{ width, height }` for a fixed `0 0 w h`
 * viewBox, or `{ fit: true }` for TikZ's auto-sizing: the viewBox is
 * computed from the content bounds, so pictures never need a
 * hand-computed size or a centering {@link Transform}.
 */
export interface PictureViewBox {
  /**
   * What the drawing shows, in a few words, for those who cannot see
   * it: it becomes one picture of this name to a screen reader
   * (`role="img"`), and its own texts are not read out. Browsers show it
   * as a tooltip.
   */
  title?: string
  /** A longer description, to go with `title`. */
  desc?: string
  /**
   * Starts the ids of the picture's own definitions: its arrow tips,
   * gradients, clips. They are named by their content, so pictures on
   * one page share what is equal and nothing else. That is in the way
   * if the one that comes first is hidden (`display: none`), as its
   * definitions are then too: give each its own prefix. The ids you set
   * on items stay as they are.
   */
  idPrefix?: string
  /**
   * Math renderer for this render only, overriding the picture's own
   * and the module default. Rarely needed — set it on the picture.
   */
  mathRenderer?: MathRenderer
  /** Explicit viewport size; ignored when `fit` is set. */
  width?: number
  height?: number
  /**
   * Compute the viewBox from content bounds. Text boxes are
   * font-metric estimates and strokes/markers extend past geometry
   * bounds — `padding` covers both.
   */
  fit?: boolean
  /** Padding around the content when `fit` is set, px. Default: 4. */
  padding?: number
}

/**
 * Options for {@link Picture.mount}. With `panZoom` set, the scene is
 * wrapped in a viewport group, the root svg fills its container
 * (`width`/`height: 100%`) and lets the browser letterbox the viewBox, and
 * mount returns a {@link PanZoomController} instead of the bare element.
 */
/**
 * `attachPanZoom`, as {@link MountOptions.panZoom} takes it. Passing the
 * function rather than a flag is what keeps the pan/zoom controller out
 * of a bundle that never pans: importing it is the opt-in.
 */
export type PanZoomAttach = (
  svg: SVGElement,
  viewBox: ViewBoxRect,
  options?: PanZoomOptions
) => PanZoomController

/** {@link MountOptions.panZoom}: the attach function, with options. */
export type PanZoomMount = PanZoomAttach | ({ attach: PanZoomAttach } & PanZoomOptions)

export interface MountOptions extends PictureViewBox {
  /**
   * First-class pan/zoom interaction. Hand over `attachPanZoom` itself:
   *
   * ```ts
   * import { attachPanZoom } from '@ozan.e/jikz'
   * pic.mount(el, { fit: true, panZoom: attachPanZoom })
   * pic.mount(el, { fit: true, panZoom: { attach: attachPanZoom, maxScale: 6 } })
   * ```
   */
  panZoom?: PanZoomMount
}

/**
 * Options for a {@link Picture}.
 */
export interface PictureOptions<S extends ShapeSet = {}> extends FrameOptions {
  /**
   * Shape kinds this picture resolves string shape names against —
   * `picture({ shapes: allShapes })` for the whole catalogue, or just
   * the sets you use. Names not in the set are compile errors, and the
   * per-name `shapeOptions` type comes from the set itself.
   */
  shapes?: S

  /**
   * Renders `$...$` labels. KaTeX is an optional peer and `toSVG()` is
   * synchronous, so jikz cannot import it for you — hand it over:
   *
   * ```ts
   * import katex from 'katex'
   * import { picture, katexAdapter } from '@ozan.e/jikz'
   *
   * const pic = picture({ shapes, mathRenderer: katexAdapter(katex) })
   * ```
   *
   * Without one, math labels fall back to plain text. For a harness
   * that renders pictures it does not build, see
   * {@link setDefaultMathRenderer}.
   */
  mathRenderer?: MathRenderer

  /**
   * Named styles local to this picture — TikZ `\tikzset` scoped to one
   * `tikzpicture`. A name here resolves before the global registry
   * ({@link registerStyle}) and the built-in presets, wherever a style
   * is given: `style: 'brand'`, `style: ['brand', dashed]`,
   * `every: { node: 'brand' }`. A recipe may name other styles.
   *
   * ```ts
   * picture({ styles: { brand: { stroke: '#2563eb', strokeWidth: 2 }, soft: ['brand', 'dashed'] } })
   * ```
   */
  styles?: Readonly<Record<string, StyleSpec>>

  /**
   * Arrow tips local to this picture, resolved before the global
   * registry ({@link registerArrowTip}) — the same {@link ArrowTipDefinition}
   * shape, keyed by the name `arrowEnd`/`arrowStart` will use.
   */
  arrowTips?: Readonly<Record<string, ArrowTipDefinition>>

  /**
   * Kind-scoped defaults for the whole picture — TikZ's `every node`,
   * `every edge`, `every path`, `every label`:
   *
   * ```ts
   * picture({ every: { node: { fill: '#f1f5f9' }, edge: { strokeWidth: 1.5 }, text: { fontSize: 12 } } })
   * ```
   *
   * A scope may add its own; an item's own `style` wins over all of them.
   */
  every?: EveryOptions

  /**
   * Moves, turns or scales the picture's coordinates — TikZ's
   * `\begin{tikzpicture}[shift=…, rotate=…, scale=…]`. Positions and
   * shapes follow it; stroke widths, arrow tips, text and nodes keep
   * their size, and text and nodes stay upright. The same as a scope's
   * (see {@link ScopeOptions.transform}).
   */
  transform?: Transform
  /** Uniform scale — sugar for `transform: Transform.scaling(s)`. */
  scale?: number
  /**
   * Transforms the finished drawing instead — TikZ's `transform
   * canvas` — so strokes, arrow tips, text and nodes turn and scale
   * too. Coordinates stay as written; the SVG backend wraps the scene
   * in a `<g transform>`. Written in the picture's frame, and applied
   * outside `transform`.
   */
  canvas?: Transform
}

/**
 * The minimal renderer surface {@link Picture.renderWith} needs.
 * `SVGRenderer` satisfies it; alternate backends can implement the four
 * required methods to compile pictures without touching SVG.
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
  render(obj: Renderable, options?: RenderOptions): unknown
  renderText(text: string, position: Point, options?: TextOptions): unknown
  /** Open a group for a scope. */
  beginGroup?(options: GroupRenderOptions): unknown
  /** Close the most recently opened group. */
  endGroup?(): unknown
}

/**
 * A Picture is the TikZ-style scope root: it owns named nodes, edges
 * that reference those nodes by name, any bare geometry that renders
 * alongside, and nested {@link Scope}s.
 *
 * Usage:
 *
 *     picture({ shapes: basicShapes })
 *       .draw(circle(point(0, 0), 40))
 *       .node('A', { at: point(0, 0),   shape: 'circle',    text: 'A' })
 *       .node('B', { at: point(100, 0), shape: 'rectangle', text: 'B' })
 *       .edge('A', 'B.north', { label: 'x' })
 *       .toSVG({ width: 200, height: 80 })
 *
 * Endpoint resolution follows TikZ conventions:
 *   - Bare name (`"A"`): the edge treats A as an {@link Anchorable}, so
 *     the Edge layer auto-resolves the boundary point along the ray
 *     toward the other endpoint — identical to `edge(a, b)` with node
 *     variables.
 *   - Name with anchor (`"A.north"`, `"A.45"`, `"A.center"`): resolves
 *     immediately to a fixed point on node A.
 *
 * Names are global to the picture, as in TikZ: a node declared inside a
 * scope is addressable from anywhere, and resolves into the coordinate
 * system of whichever container asks for it.
 */
export class Picture<S extends ShapeSet = {}>
  extends ItemContainer<S>
  implements ContainerRoot
{
  private readonly nodesByName = new Map<
    string,
    { node: Node; transform: Transform | undefined }
  >()
  private readonly coordsByName = new Map<
    string,
    { at: Point; transform: Transform | undefined }
  >()
  private readonly options: PictureOptions<S>
  private readonly pictureFrame: Frame
  /** The options' `canvas` in px, for the SVG backend. */
  private readonly canvasTransform: Transform | undefined

  /** The frame statements are written in — see {@link Frame}. */
  override get frame(): Frame {
    return this.pictureFrame
  }

  /** This picture's math renderer, if it was given one. */
  override get mathRenderer(): MathRenderer | undefined {
    return this.options.mathRenderer
  }

  constructor(options: PictureOptions<S> = {}) {
    super()
    this.options = options
    const frame = Frame.of(options)
    const moved = composeTransform(options.transform, options.scale)
    this.pictureFrame = moved ? frame.within(moved) : frame
    this.canvasTransform = options.canvas && frame.transform(options.canvas)
  }

  // ── ItemContainer wiring ────────────────────────────────────────────────
  // The picture is the root: it is its own registry, and it contributes
  // `every` but no style. (`canvas` is deliberately NOT part of
  // `ownTransform` — it is applied outside the scene by the backend and
  // folded into the viewBox by `resolveViewBox`.)

  protected get registry(): ContainerRoot {
    return this
  }

  /** The shape set in scope (see {@link PictureOptions.shapes}). */
  shapeSet(): ShapeSet | undefined {
    return this.options.shapes
  }

  protected get shapes(): S | undefined {
    return this.options.shapes
  }

  protected get ownTransform(): Transform | undefined {
    return undefined
  }

  private levels?: readonly StyleLevel[]
  get cascade(): readonly StyleLevel[] {
    // Names inside `every` resolve against this picture's styles once.
    const { every } = this.options
    this.levels ??= every ? [{ style: [], every: this.resolveEvery(every) }] : []
    return this.levels
  }

  // ── ContainerRoot (name registries) ─────────────────────────────────────

  registerNode(name: string, node: Node, transform: Transform | undefined): void {
    this.nodesByName.set(name, { node, transform })
  }

  registerCoordinate(name: string, at: Point, transform: Transform | undefined): void {
    this.coordsByName.set(name, { at, transform })
  }

  lookupNode(name: string): { node: Node; transform: Transform | undefined } | undefined {
    return this.nodesByName.get(name)
  }

  lookupCoordinate(name: string): { at: Point; transform: Transform | undefined } | undefined {
    return this.coordsByName.get(name)
  }

  hasName(name: string): boolean {
    return this.nodesByName.has(name) || this.coordsByName.has(name)
  }

  knownNames(): string {
    const names = [...this.nodesByName.keys(), ...this.coordsByName.keys()]
    return names.length === 0 ? '<none>' : names.map((n) => `"${n}"`).join(', ')
  }

  /** Resolve every name inside an `every` block against this picture's styles. */
  resolveEvery(every: EveryOptions, frame?: Frame): StyleLevel['every'] {
    return {
      node: this.resolveStyles(every.node, frame),
      edge: this.resolveStyles(every.edge, frame),
      path: this.resolveStyles(every.path, frame),
      text: every.text,
    }
  }

  /**
   * Flatten a style spec, resolving names against this picture's own
   * `styles` first, then the registry and the built-in presets. A local
   * recipe may itself name other styles (local or global). A `clip`
   * in it is written in `frame`, the one in force where it is used.
   */
  resolveStyles(spec: StyleSpec | undefined, frame: Frame = this.frame): Partial<RenderStyle>[] {
    const styles = this.styleChain(spec)
    if (frame.identity) return styles
    return styles.map((s) => (s.clip ? { ...s, clip: frame.clip(s.clip) } : s))
  }

  private styleChain(spec: StyleSpec | undefined): Partial<RenderStyle>[] {
    const local = this.options.styles
    if (!local) return styleList(spec)
    const lookup = (name: string, depth = 0): Partial<RenderStyle> | undefined => {
      const recipe = local[name]
      if (recipe === undefined) return undefined
      if (depth > 32) {
        throw new JikzError('invalid-argument', `Picture: style "${name}" refers to itself.`)
      }
      return layStyles({}, styleList(recipe, (inner) => lookup(inner, depth + 1)))
    }
    return styleList(spec, (name) => lookup(name))
  }

  /**
   * Compile this picture through any renderer implementing
   * {@link PictureRenderer}. Walks items in insertion order (which is
   * paint order), descending into scopes; bare renderables carry their
   * TikZ-style {@link PathMode} baseline merged under the enclosing
   * scope styles and then the caller's own style.
   *
   * This is the backend-decoupling seam: `toSVG()`/`mount()` are thin
   * conveniences that call `renderWith(new SVGRenderer())`.
   */
  renderWith(renderer: PictureRenderer): this {
    const cascade: Cascade = {
      levels: this.cascade,
      frame: this.frame,
      resolve: (spec, frame) => this.resolveStyles(spec, frame),
      math: this.mathRenderer,
    }
    for (const item of this.itemList) renderItem(renderer, item, cascade)
    return this
  }

  /**
   * Bounding box of everything in the picture, in picture space
   * (undefined when empty). Every transform is folded in but the
   * picture's own `canvas` (it is applied by `resolveViewBox`). Edges
   * count along their whole route, with their labels. Text boxes are
   * measured estimates; stroke widths and arrow tips are not included —
   * pad in fit mode to cover them.
   */
  contentBounds(): [number, number, number, number] | undefined {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    const grow = (b: readonly [number, number, number, number]) => {
      minX = Math.min(minX, b[0])
      minY = Math.min(minY, b[1])
      maxX = Math.max(maxX, b[2])
      maxY = Math.max(maxY, b[3])
    }
    // TikZ `use as bounding box`: flagged items, if any, are the box.
    const flagged = hasBoundingBoxItems(this.itemList)
    for (const item of this.itemList) {
      growBounds(item, grow, { levels: this.cascade, math: this.mathRenderer, onlyFlagged: flagged })
    }
    return minX === Infinity ? undefined : [minX, minY, maxX, maxY]
  }

  private resolveViewBox(viewBox?: PictureViewBox): ViewBoxSpec | undefined {
    if (!viewBox) return undefined
    if (!viewBox.fit) {
      if (viewBox.width === undefined || viewBox.height === undefined) {
        throw new JikzError('invalid-argument', 'Picture.toSVG/mount: pass { width, height } or { fit: true }.')
      }
      return { width: viewBox.width, height: viewBox.height }
    }
    const bounds = this.contentBounds()
    if (!bounds) {
      throw new JikzError('invalid-argument', 'Picture: { fit: true } requires at least one item.')
    }
    const pad = viewBox.padding ?? 4
    let [minX, minY, maxX, maxY] = bounds
    const t = this.canvasTransform
    if (t) {
      // The viewBox lives OUTSIDE the scene's transform group, so the
      // content bounds must be mapped through the canvas transform.
      ;[minX, minY, maxX, maxY] = mapBox([minX, minY, maxX, maxY], t)
    }
    return {
      x: minX - pad,
      y: minY - pad,
      width: maxX - minX + 2 * pad,
      height: maxY - minY + 2 * pad,
    }
  }

  /**
   * `\end{tikzpicture}` — compile the picture to an SVG string. Runs in
   * any environment (Node or browser) — no DOM required. Pass a
   * {@link PictureViewBox}: `{ width, height }` for a fixed viewport or
   * `{ fit: true }` to auto-size from content (TikZ's behavior).
   */
  toSVG(viewBox?: PictureViewBox): string {
    return this.compile(viewBox).toSVG(this.resolveViewBox(viewBox))
  }

  /** The finished drawing, with what `options` say of it. */
  private compile(options: PictureViewBox = {}, viewportGroup = false): SVGBuilder {
    const { title, desc, idPrefix, mathRenderer = this.mathRenderer } = options
    const renderer = new SVGRenderer(undefined, undefined, {
      transform: this.canvasTransform,
      viewportGroup,
      mathRenderer,
      arrowTips: this.options.arrowTips,
      idPrefix,
    })
    this.renderWith(renderer)
    const root = renderer.builder
    const say = (tag: string, text?: string) => text && root.node.children.unshift({ tag, attrs: {}, children: [], text })
    say('desc', desc)
    // First of all, where readers look for it.
    if (say('title', title)) root.attr({ role: 'img' })
    return root
  }

  /**
   * Compile and attach a live SVG element to `container` (browser only).
   * With {@link MountOptions.panZoom} — the `attachPanZoom` function
   * itself — the scene gets a viewport group and the return value is a
   * {@link PanZoomController} owning its transform.
   */
  mount(container: Element, options: MountOptions & { panZoom: PanZoomMount }): PanZoomController
  mount(container: Element, viewBox?: PictureViewBox): ReturnType<SVGRenderer['builder']['mount']>
  mount(
    container: Element,
    viewBox?: MountOptions
  ): ReturnType<SVGRenderer['builder']['mount']> | PanZoomController {
    const panZoom = viewBox?.panZoom
    const root = this.compile(viewBox, !!panZoom)
    const spec = this.resolveViewBox(viewBox)
    const svg = root.mount(container, spec)
    if (!panZoom) return svg
    if (!spec) {
      throw new JikzError('invalid-argument', 
        'Picture.mount: panZoom requires a viewBox — pass { fit: true } or { width, height }.'
      )
    }
    const attach = typeof panZoom === 'function' ? panZoom : panZoom.attach
    const options = typeof panZoom === 'function' ? {} : panZoom
    return attach(
      svg,
      { x: spec.x ?? 0, y: spec.y ?? 0, width: spec.width, height: spec.height },
      options
    )
  }

  /**
   * Look up a node by name. Returns undefined if absent.
   */
  getNode(name: string): Node | undefined {
    return this.nodesByName.get(name)?.node
  }

  /**
   * All registered node names.
   */
  get names(): readonly string[] {
    return Array.from(this.nodesByName.keys())
  }

  /**
   * All nodes in the registry (useful for layout passes or debugging).
   * Nodes declared inside a scope appear here too, in their own
   * coordinates — use {@link Picture.resolve} for picture-space points.
   */
  get nodes(): ReadonlyMap<string, Node> {
    const out = new Map<string, Node>()
    for (const [name, entry] of this.nodesByName) out.set(name, entry.node)
    return out
  }
}

/**
 * What cascades onto an item: the levels around it, outermost first,
 * plus the picture's name resolver — an item's own `style` may name
 * picture-local styles, which only the root knows.
 */
interface Cascade {
  levels: readonly StyleLevel[]
  frame: Frame
  resolve: (spec: StyleSpec | undefined, frame: Frame) => Partial<RenderStyle>[]
  math: MathRenderer | undefined
}

/** Map an axis-aligned box through a transform, returning its new AABB. */
function mapBox(
  box: readonly [number, number, number, number],
  t: Transform
): [number, number, number, number] {
  const [x0, y0, x1, y1] = box
  const corners = [
    point(x0, y0),
    point(x1, y0),
    point(x0, y1),
    point(x1, y1),
  ].map((c) => t.apply(c))
  return [
    Math.min(...corners.map((c) => c.x)),
    Math.min(...corners.map((c) => c.y)),
    Math.max(...corners.map((c) => c.x)),
    Math.max(...corners.map((c) => c.y)),
  ]
}

/**
 * Dispatch one item, carrying the enclosing cascade. Precedence,
 * weakest first: the verb's baseline → each level around the item,
 * outermost first, its `style` and then its `every.<kind>` → the
 * item's own style. What is stroked and filled is the item's to say,
 * not a scope's — see {@link Paint}. Scopes recurse; a scope needing a
 * real group opens one first.
 */
function renderItem(
  renderer: PictureRenderer,
  item: PictureItem,
  cascade: Cascade
): void {
  if (item.kind === 'node') {
    const paint = paintOf({}, 'node', item.options, cascade)
    preactions(renderer, item.node.shape, item.options, paint, cascade)
    renderer.renderNode(item.node, withPaint(item.options, paint, cascade, item.node.textStyle))
    postactions(renderer, item.node.shape, item.options, paint, cascade)
  } else if (item.kind === 'edge') {
    const outline = pathFromSVG(item.edge.toSVGPath())
    const paint = paintOf({}, 'edge', item.options, cascade)
    preactions(renderer, outline, item.options, paint, cascade)
    renderer.renderEdge(item.edge, withPaint(item.options, paint, cascade))
    postactions(renderer, outline, item.options, paint, cascade)
  } else if (item.kind === 'bare') {
    const paint = paintOf(PATH_MODE_STYLE[item.mode], 'path', item.options, cascade)
    // Flat, with every default filled in: third-party PictureRenderers
    // read a bare shape's `style` as a resolved RenderStyle.
    const style = mergeStyles(paint.result)
    preactions(renderer, item.obj, item.options, paint, cascade)
    if (item.inside) {
      // TikZ order: fill → path picture → stroke, each only where asked for.
      const filled = style.fill !== 'none' || style.gradient !== undefined || style.fillPattern !== undefined
      const stroked = style.stroke !== 'none'
      if (filled || !stroked) {
        const area = { ...style, stroke: 'none', doubleLine: undefined, arrowStart: undefined, arrowEnd: undefined }
        renderer.render(item.obj, { ...item.options, style: area })
      }
      renderScope(renderer, item.inside, cascade)
      if (stroked) {
        const line = { ...style, fill: 'none', gradient: undefined, fillPattern: undefined }
        renderer.render(item.obj, {
          ...item.options,
          ...(filled ? { id: undefined } : {}),
          style: filled ? { ...line, dropShadow: undefined } : line,
        })
      }
    } else {
      renderer.render(item.obj, { ...item.options, style })
    }
    postactions(renderer, item.obj, item.options, paint, cascade)
  } else if (item.kind === 'pen') {
    // A pen statement expands to its path + labels, in place.
    for (const sub of item.pen.items()) renderItem(renderer, sub, cascade)
  } else if (item.kind === 'scope') {
    renderScope(renderer, item.scope, cascade)
  } else {
    // Picture.text is TikZ's `\node at (x,y) {text}` — centered on the
    // point unless placed directionally (options.at/distance) or the
    // caller overrides alignment. Placement is computed here so every
    // backend gets it for free. Scope `style` deliberately does NOT
    // cascade onto text: a scope setting `fill` for its shapes would
    // otherwise recolor every label inside it. `every.text` does.
    renderer.renderText(item.text, textCenter(item, cascade.math), toTextOptions(item.options, cascade.levels))
  }
}

/** An item's paint: the levels around it, then its own style. */
function paintOf(
  base: Partial<RenderStyle>,
  kind: 'node' | 'edge' | 'path',
  options: RenderOptions | undefined,
  cascade: Cascade
): Paint {
  return new Paint(base).within(cascade.levels, kind).say(cascade.resolve(options?.style, cascade.frame))
}

/**
 * TikZ `preaction`: paint `outline` once per entry before the item,
 * with the scopes' styles and what the entry says. Nothing paints
 * unless the entry asks for it. TikZ runs these before the item's own
 * options apply, so only the rounding of its corners — part of the
 * outline — carries over.
 */
function preactions(
  renderer: PictureRenderer,
  outline: Renderable,
  options: RenderOptions | undefined,
  item: Paint,
  cascade: Cascade
): void {
  if (!options?.preactions) return
  const { roundedCorners } = item.result
  for (const action of options.preactions) {
    const paint = new Paint(PATH_MODE_STYLE.path)
    for (const level of cascade.levels) paint.under(level.style)
    if (roundedCorners !== undefined) paint.under([{ roundedCorners }])
    paint.say(cascade.resolve(action, cascade.frame))
    renderer.render(outline, { style: mergeStyles(paint.result) })
  }
}

/**
 * TikZ `postaction`: the same after the item, inside its options — an
 * entry starts from the item's own colours, widths and dashes.
 */
function postactions(
  renderer: PictureRenderer,
  outline: Renderable,
  options: RenderOptions | undefined,
  item: Paint,
  cascade: Cascade
): void {
  for (const action of options?.postactions ?? []) {
    const paint = item.again().say(cascade.resolve(action, cascade.frame))
    renderer.render(outline, { style: mergeStyles(paint.result) })
  }
}

/**
 * The backend {@link TextOptions} for a text item: the one
 * {@link TextStyle} unpacked into the renderer's font keys, with
 * `every.text` underneath it.
 */
function toTextOptions(
  options: PictureTextOptions | undefined,
  levels: readonly StyleLevel[]
): TextOptions {
  const { at: _at, distance: _distance, style: own, ...rest } = options ?? {}
  const style = { ...everyText(levels), ...own }
  const out: TextOptions = {
    textAnchor: 'middle',
    dominantBaseline: 'middle',
    ...rest,
  }
  if (style.fontSize !== undefined) out.fontSize = style.fontSize
  if (style.fontFamily !== undefined) out.fontFamily = style.fontFamily
  if (style.fontWeight !== undefined) out.fontWeight = style.fontWeight
  if (style.fontStyle !== undefined) out.fontStyle = style.fontStyle
  if (style.fill !== undefined) out.style = { fill: style.fill }
  return out
}

// Renders a scope over any shape set: rendering never resolves a shape name.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function renderScope(renderer: PictureRenderer, scope: Scope<any>, parent: Cascade): void {
  const grouped = scope.needsGroup
  if (grouped) {
    if (!renderer.beginGroup || !renderer.endGroup) {
      throw new JikzError('unsupported', 
        'Picture: this renderer cannot group, but a scope asks for ' +
          'canvas/clip/opacity/class/id. Implement beginGroup/endGroup ' +
          'on the PictureRenderer, or restrict the scope to `style` (which ' +
          'needs no grouping).'
      )
    }
    renderer.beginGroup(scope.groupOptions)
  }
  const cascade: Cascade = {
    levels: scope.cascade,
    frame: scope.frame,
    resolve: parent.resolve,
    math: parent.math,
  }
  for (const sub of scope.items) renderItem(renderer, sub, cascade)
  if (grouped) renderer.endGroup!()
}

/**
 * A node's or edge's options with its paint, and its text style: from
 * `every.text`, then `own` — what a node was sized with — then the
 * item's options.
 */
function withPaint(
  options: RenderOptions | undefined,
  paint: Paint,
  cascade: Cascade,
  own?: TextStyle
): RenderOptions | undefined {
  const style = paint.result
  const text = everyText(cascade.levels)
  const styled = Object.keys(style).length > 0
  if (!styled && !text) return options
  return {
    ...options,
    ...(styled ? { style } : {}),
    ...(text ? { textStyle: { ...text, ...own, ...options?.textStyle } } : {}),
  }
}

/** Resolved render point for a text item (placement-aware). */
function textCenter(item: Extract<PictureItem, { kind: 'text' }>, math: MathRenderer | undefined): Point {
  const o = item.options
  if (o?.at === undefined) return item.at
  const { at, distance, style } = o
  const { fontSize, fontFamily } = style ?? {}
  return placeText(item.at, item.text, { at, distance, fontSize, fontFamily }, math)
}

/**
 * Grow `grow` by an item's bounds, mapped through the accumulated scope
 * transform so the picture-space box is correct inside nested scopes.
 */
function hasBoundingBoxItems(items: readonly PictureItem[]): boolean {
  return items.some(
    (i) =>
      (i.kind === 'bare' && i.boundingBox === true) ||
      (i.kind === 'scope' && hasBoundingBoxItems(i.scope.items)) ||
      (i.kind === 'pen' && hasBoundingBoxItems(i.pen.items()))
  )
}

/** What an item's bounds depend on besides itself. */
interface Around {
  /** The styles in force: labels are measured in the font they get. */
  levels: readonly StyleLevel[]
  math: MathRenderer | undefined
  /** The canvas transforms of the scopes around. */
  transform?: Transform
  /** Count only what is flagged `useAsBoundingBox`. */
  onlyFlagged: boolean
}

function growBounds(
  item: PictureItem,
  grow: (b: readonly [number, number, number, number]) => void,
  around: Around
): void {
  const { transform, onlyFlagged, math, levels } = around
  const add = (b: readonly [number, number, number, number]) =>
    grow(transform ? mapBox(b, transform) : b)
  const addEdge = (edge: Edge, text: TextStyle | undefined) => {
    add(edge.bounds)
    for (const label of edge.labels) {
      const { at, width, height, rotate = 0 } = edge.placeLabel(label, text, math)
      const box = [at.x - width / 2, at.y - height / 2, at.x + width / 2, at.y + height / 2] as const
      add(rotate ? mapBox(box, Transform.rotationAround(at.x, at.y, rotate)) : box)
    }
  }

  if (onlyFlagged && item.kind !== 'scope' && item.kind !== 'pen' && !(item.kind === 'bare' && item.boundingBox)) {
    return
  }
  if (item.kind === 'node') {
    add(item.node.bounds)
  } else if (item.kind === 'edge') {
    addEdge(item.edge, { ...everyText(levels), ...item.options?.textStyle })
  } else if (item.kind === 'bare') {
    if (item.obj instanceof Edge) {
      addEdge(item.obj, item.options?.textStyle)
    } else if (item.obj instanceof Point) {
      add([item.obj.x, item.obj.y, item.obj.x, item.obj.y])
    } else {
      const b = (item.obj as { bounds?: [number, number, number, number] }).bounds
      // A renderable with no bounds used to reach Math.min as undefined
      // and fail with "Cannot read properties of undefined (reading '0')"
      // four frames away from the drawing that caused it.
      if (!b) {
        const kind =
          (item.obj as { kind?: string; type?: string }).kind ??
          (item.obj as { type?: string }).type ??
          item.obj.constructor?.name ??
          'object'
        throw new JikzError('unsupported', 
          `Picture: cannot auto-fit the viewBox — a drawn ${kind} has no ` +
            `\`bounds\`. Give the shape a bounds getter, or mount with an ` +
            `explicit { width, height } instead of { fit: true }.`
        )
      }
      add(b)
    }
  } else if (item.kind === 'pen') {
    for (const sub of item.pen.items()) growBounds(sub, grow, around)
  } else if (item.kind === 'scope') {
    const local = item.scope.groupOptions.transform
    const next = local && transform ? transform.compose(local) : (local ?? transform)
    const inside: Around = { ...around, transform: next, levels: item.scope.cascade }
    const clipBounds = (item.scope.groupOptions.clip as { bounds?: readonly [number, number, number, number] } | undefined)?.bounds
    if (clipBounds) {
      // Nothing outside the clip paints: fit to the content ∩ clip.
      let sx0 = Infinity, sy0 = Infinity, sx1 = -Infinity, sy1 = -Infinity
      const collect = (b: readonly [number, number, number, number]) => {
        sx0 = Math.min(sx0, b[0]); sy0 = Math.min(sy0, b[1]); sx1 = Math.max(sx1, b[2]); sy1 = Math.max(sy1, b[3])
      }
      for (const sub of item.scope.items) growBounds(sub, collect, inside)
      if (sx0 === Infinity) return
      const c = next ? mapBox(clipBounds, next) : clipBounds
      const ix0 = Math.max(sx0, c[0]), iy0 = Math.max(sy0, c[1]), ix1 = Math.min(sx1, c[2]), iy1 = Math.min(sy1, c[3])
      if (ix0 <= ix1 && iy0 <= iy1) grow([ix0, iy0, ix1, iy1])
      return
    }
    for (const sub of item.scope.items) growBounds(sub, grow, inside)
  } else {
    let center = textCenter(item, math)
    const { width, height } = estimateLabelSize(item.text, measureFont(item.options?.style), math)
    // Bare text without a placement sits on its point as its anchors
    // say: `textAnchor: 'start'` runs right from it, `'end'` left; a
    // hanging baseline hangs below, an alphabetic one sits above.
    // Measuring it as centred clipped half of every start-anchored
    // label at a fitted viewBox's edge.
    const o = item.options
    if (o?.at === undefined) {
      const dx = o?.textAnchor === 'start' ? width / 2 : o?.textAnchor === 'end' ? -width / 2 : 0
      const dy =
        o?.dominantBaseline === 'hanging'
          ? height / 2
          : o?.dominantBaseline === 'auto' || o?.dominantBaseline === 'alphabetic'
            ? -height * 0.35
            : 0
      if (dx || dy) center = point(center.x + dx, center.y + dy)
    }
    add([
      center.x - width / 2,
      center.y - height / 2,
      center.x + width / 2,
      center.y + height / 2,
    ])
  }
}

/** Create a new, empty picture — see {@link PictureOptions}. */
export function picture<S extends ShapeSet = {}>(
  options: PictureOptions<S> = {}
): Picture<S> {
  return new Picture(options)
}
