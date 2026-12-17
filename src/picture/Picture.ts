import { JikzError } from '../core/errors'
import { Point, point } from '../core/Point'
import type { ShapeSet } from '../geometry/ShapeKind'
import { Transform } from '../core/Transform'
import { measureLabel, measureFont } from '../text/labelLines'
import type { Node } from '../node/Node'
import { arrowTips, Edge, type ArrowTipSpec } from '../node/Edge'
import type { TextStyle } from '../text/Label'
import { nameOf, type PictureRenderer, type Renderable, type RenderOptions, type TextOptions } from '../render/Renderer'
import type { RenderStyle, StyleSpec } from '../render/StyleMapper'
import { getArrowTip, layTips, resolveArrowTipKind, tipPen, type ArrowTipDefinition } from '../render/ArrowTip'
import { SVGRenderer } from '../render/SVGRenderer'
import type { MathRenderer } from '../render/MathRenderer'
import type { SVGBuilder, ViewBoxSpec } from '../render/SVGBuilder'
import type {
  PanZoomController,
  PanZoomOptions,
  ViewBoxRect,
} from '../render/PanZoom'
import { DEFAULT_LABEL_DISTANCE, heading, placeText } from '../text/placeText'
import { textPlace } from '../text/textPlace'
import { parseAnchorSpec } from '../core/Anchor'
import {
  ItemContainer,
  composeTransform,
  PATH_MODE_STYLE,
  type EveryOptions,
  type PictureItem,
  type PictureTextOptions,
  type Scope,
} from './Container'
import { mergeStyles } from '../render/StyleMapper'
import { everyText, Paint, type StyleLevel } from './cascade'
import { Path } from '../path/Path'
import { toPath, type PathLike } from '../path/PathLike'
import { pathFromSVG } from '../path/svgPath'
import { Frame, type FrameOptions } from './Frame'
import { Registry } from './registry'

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
   * import { attachPanZoom } from '@ozan.e/jikz/panzoom'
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
   * Renders `$...$` labels. jikz does not depend on KaTeX and `toSVG()`
   * is synchronous, so it cannot import it for you — hand it over:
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
export class Picture<S extends ShapeSet = {}> extends ItemContainer<S> {
  private readonly options: PictureOptions<S>
  /** The options' `canvas` in px, for the SVG backend. */
  private readonly canvasTransform: Transform | undefined
  readonly frame: Frame

  constructor(options: PictureOptions<S> = {}) {
    super(new Registry(options))
    this.registry.root = this
    this.options = options
    const frame = Frame.of(options)
    const moved = composeTransform(options.transform, options.scale)
    this.frame = moved ? frame.within(moved) : frame
    this.canvasTransform = options.canvas && frame.transform(options.canvas)
  }

  // The picture contributes `every` to the cascade but no style, and no
  // transform: `canvas` is applied outside the scene by the backend and
  // folded into the viewBox by `resolveViewBox`.

  protected get ownTransform(): Transform | undefined {
    return undefined
  }

  private levels?: readonly StyleLevel[]
  /** @internal */
  get cascade(): readonly StyleLevel[] {
    // Names inside `every` resolve against this picture's styles once.
    const { every } = this.options
    this.levels ??= every ? [{ style: [], every: this.registry.resolveEvery(every, this.frame) }] : []
    return this.levels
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
      resolve: (spec, frame) => this.registry.resolveStyles(spec, frame),
      math: this.mathRenderer,
    }
    for (const item of this.itemList) renderItem(renderer, item, cascade)
    return this
  }

  /**
   * Bounding box of everything in the picture, in picture space
   * (undefined when empty). Every transform is folded in but the
   * picture's own `canvas` (it is applied by `resolveViewBox`). Edges
   * count along their whole route, with their labels and arrow tips, as
   * TikZ counts a tip's hull. Text boxes are measured estimates; stroke
   * widths are not included, as in TikZ — pad in fit mode to cover them.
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
      growBounds(item, grow, {
        levels: this.cascade,
        frame: this.frame,
        resolve: (spec, frame) => this.registry.resolveStyles(spec, frame),
        math: this.mathRenderer,
        arrowTips: this.options.arrowTips,
        onlyFlagged: flagged,
      })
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
    return this.registry.nodes.get(name)?.node
  }

  /**
   * All registered node names.
   */
  get names(): readonly string[] {
    return Array.from(this.registry.nodes.keys())
  }

  /**
   * All nodes in the registry (useful for layout passes or debugging).
   * Nodes declared inside a scope appear here too, in their own
   * coordinates — use {@link Picture.resolve} for picture-space points.
   */
  get nodes(): ReadonlyMap<string, Node> {
    const out = new Map<string, Node>()
    for (const [name, entry] of this.registry.nodes) out.set(name, entry.node)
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
  const out: TextOptions = { ...rest }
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
  const { at, distance = DEFAULT_LABEL_DISTANCE, style } = o
  // Told what goes there, `at` and `distance` say only where that is.
  const angle = o.anchor === undefined ? null : parseAnchorSpec(at)
  if (angle !== null) return item.at.add(heading(angle).scale(distance))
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
interface Around extends Cascade {
  /** The styles in force: labels are measured in the font they get, tips sized by the line they end. */
  levels: readonly StyleLevel[]
  math: MathRenderer | undefined
  /** The picture's own arrow tips, before the registered ones. */
  arrowTips?: Readonly<Record<string, ArrowTipDefinition>>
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
  /** The box of each tip, turned to the way the line runs at its end, as the renderer draws it. */
  const addTips = (line: Path, tips: { start: readonly ArrowTipSpec[]; end: readonly ArrowTipSpec[] }, style: RenderStyle) => {
    const pen = tipPen(style)
    if (!pen || (!tips.start.length && !tips.end.length) || line.segments.some((s) => s.type === 'Z')) return
    for (const end of ['start', 'end'] as const) {
      const row = tips[end].map((spec) => {
        const kind = resolveArrowTipKind(spec.tip)
        return { spec, def: around.arrowTips?.[kind] ?? getArrowTip(kind) }
      })
      const known = row.filter((t): t is { spec: ArrowTipSpec; def: ArrowTipDefinition } => t.def !== undefined)
      // An unknown tip fails when it is drawn, with the list of known ones.
      if (row.length === 0 || known.length < row.length) continue
      const at = line.pointAt(end === 'end' ? 1 : 0)
      const turn = Transform.translation(at.x, at.y).compose(Transform.rotation(line.tangentAt(end === 'end' ? 1 : 0)))
      add(mapBox(layTips(known, end, pen).ink, turn))
    }
  }
  const addEdge = (edge: Edge, text: TextStyle | undefined, style: RenderStyle) => {
    add(edge.bounds)
    addTips(edge.path, edge.tipsIn(style), style)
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
    const style = mergeStyles(paintOf({}, 'edge', item.options, around).result)
    addEdge(item.edge, { ...everyText(levels), ...item.options?.textStyle }, style)
  } else if (item.kind === 'bare') {
    if (item.obj instanceof Edge) {
      addEdge(item.obj, item.options?.textStyle, mergeStyles(paintOf(PATH_MODE_STYLE[item.mode], 'path', item.options, around).result))
    } else if (item.obj instanceof Point) {
      add([item.obj.x, item.obj.y, item.obj.x, item.obj.y])
    } else {
      const b = (item.obj as { bounds?: [number, number, number, number] }).bounds
      // A renderable with no bounds used to reach Math.min as undefined
      // and fail with "Cannot read properties of undefined (reading '0')"
      // four frames away from the drawing that caused it.
      if (!b) {
        throw new JikzError('unsupported', 
          `Picture: cannot auto-fit the viewBox — a drawn ${nameOf(item.obj)} has no ` +
            `\`bounds\`. Give the shape a bounds getter, or mount with an ` +
            `explicit { width, height } instead of { fit: true }.`
        )
      }
      add(b)
      // A line, an arc or a path with tips in its style.
      const style = mergeStyles(paintOf(PATH_MODE_STYLE[item.mode], 'path', item.options, around).result)
      const tips = arrowTips(style)
      const obj = item.obj as object
      const along = obj instanceof Path || 'toSVGPath' in obj || ('start' in obj && 'end' in obj)
      if ((tips.start.length || tips.end.length) && along) addTips(toPath(obj as PathLike), tips, style)
    }
  } else if (item.kind === 'pen') {
    for (const sub of item.pen.items()) growBounds(sub, grow, around)
  } else if (item.kind === 'scope') {
    const local = item.scope.groupOptions.transform
    const next = local && transform ? transform.compose(local) : (local ?? transform)
    const inside: Around = { ...around, transform: next, levels: item.scope.cascade, frame: item.scope.frame }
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
    const { width, height } = measureLabel(item.text, measureFont(item.options?.style), math)
    // Text with an anchor runs from its point: measured as centred, half
    // of every label begun at the edge of a fitted view would be cut off.
    const { side, level } = textPlace(item.options?.anchor)
    center = center.add(
      side === 'start' ? width / 2 : side === 'end' ? -width / 2 : 0,
      level === 'north' ? height / 2 : level === 'south' ? -height / 2 : level === 'base' ? -height * 0.35 : 0
    )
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
