import { JikzError, warn } from '../core/errors'
import { Point } from '../core/Point'
import { LINE_HEIGHT, measureText } from '../text/measureText'
import { DEFAULT_LABEL_FONT_SIZE } from '../text/placeText'
import { labelLines, measureFont } from '../text/labelLines'
import { readableAngle } from '../text/Label'
import type { Transform } from '../core/Transform'
import { PANZOOM_VIEWPORT_CLASS } from './PanZoom'
import { Path } from '../path/Path'
import { MarkedPath } from '../path/MarkedPath'
import { TextPath } from '../path/TextPath'
import { Line } from '../geometry/Line'
import { Circle } from '../geometry/Circle'
import { Arc } from '../geometry/Arc'
import { Rectangle } from '../geometry/Rectangle'
import { Ellipse } from '../geometry/Ellipse'
import type { Shape } from '../geometry/Shape'
import { Polygon } from '../geometry/Polygon'
import { Rotated } from '../geometry/Rotated'
import { Plot } from '../geometry/Plot'
import { plotMarkPath, plotMarkFilled } from '../geometry/PlotMark'
import { Node } from '../node/Node'
import { Edge, type ArrowTipSpec } from '../node/Edge'
import {
  Renderer,
  Renderable,
  RenderOptions,
  TextOptions,
  GroupOptions,
  isPoint,
  pointMarkerRadius,
  isPath,
  isLine,
  isCircle,
  isArc,
  isRectangle,
  isEllipse,
  isPolygon,
  isNode,
  isEdge,
  isPaintable,
} from './Renderer'
import {
  RenderStyle,
  DEFAULT_STYLE,
  mergeStyles,
  styleList,
  styleToSVGAttributes,
  SVGAttributes,
  ClipSpec,
  DoubleLineSpec,
} from './StyleMapper'
import {
  FillPatternSpec,
  generatePatternId,
  normalizePatternSpec,
} from './FillPattern'
import {
  GradientSpec,
  generateGradientId,
  normalizeGradientSpec,
  angleToGradientCoords,
  createStopElements,
  isLinearGradient,
} from './Gradient'
import {
  DropShadowSpec,
  generateShadowId,
  normalizeShadowSpec,
  parseColorForFilter,
} from './Shadow'
import type { LayerName } from './Layer'
import { createSVGBuilder, SVGBuilder, SVGElement } from './SVGBuilder'
import { DefsManager } from './DefsManager'
import { LayerStack } from './LayerStack'
import { getArrowTip, resolveArrowTipKind, type ArrowTipDefinition } from './ArrowTip'
import { roundCorners } from '../path/PathOperations'
import { normalizeFading, generateFadingId, fadingMaskMarkup, type FadingSpec } from './Fading'
import { pathFromSVG } from '../path/svgPath'
import {
  MathRenderer,
  MathRendererOptions,
  resolveMathRenderer,
  isLaTeX,
  extractLaTeX,
  isMixedLabel,
  labelBody,
  runsBody,
  formulaGlyphs,
  type LabelRun,
} from './MathRenderer'
import type { GroupRenderOptions, PictureRenderer } from '../picture/Picture'

// Re-export SVGBuilder so existing imports of the old SVGBuilder type
// that expected `createSVGRenderer(SVG().addTo(...))` can migrate by
// passing an SVGBuilder (or leaving it unset and letting the renderer
// create its own). SVG.js is no longer a dependency of this renderer.
export { SVGBuilder } from './SVGBuilder'

// ─────────────────────────────────────────────────────────────────────────────
// Arrow markers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fallback guard for the generic shape pipeline: anything with a
 * toSVGPath() that wasn't claimed by a more specific guard. Internal —
 * the public guards live in render/index.
 */
function isShapeLike(obj: unknown): obj is Shape {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    typeof (obj as Shape).toSVGPath === 'function'
  )
}

/** How much of a width lies before its reference edge or middle. */
const LINE_SHARE = { start: 0, left: 0, middle: 0.5, center: 0.5, end: 1, right: 1 } as const

/** From the middle of a line of text down to its baseline, em — where `Node`'s `base` anchor puts it. */
const BASELINE_EM = 0.3

/**
 * From a `dominant-baseline` down to the middle of the line it belongs
 * to, em (typical sans-serif metrics). Absent: the block is centred.
 */
const BASELINE_TO_MIDDLE_EM: Readonly<Partial<Record<NonNullable<TextOptions['dominantBaseline']>, number>>> = {
  auto: -BASELINE_EM,
  alphabetic: -BASELINE_EM,
  hanging: 0.4,
}

/**
 * The size at which Times letters are as wide as KaTeX's, em: KaTeX
 * sets a formula at 1.21 times the label's font size, in wider letters.
 */
const FORMULA_EM = 1.4

/** Box for a formula whose size nobody knows, px; it overflows visibly. */
const UNMEASURED_FORMULA = { width: 200, height: 50 } as const

/** Make a CSS color safe for use inside an SVG id. */
function colorKey(color: string): string {
  return color.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'none'
}

/**
 * Construction options for {@link SVGRenderer}.
 */
export interface SVGRendererOptions {
  /**
   * Math renderer for LaTeX labels (e.g. `katexAdapter(katex)`).
   * Falls back to a global `katex` binding when omitted (deprecated).
   */
  mathRenderer?: MathRenderer
  /**
   * Canvas-level transform applied to the whole scene: all render
   * output is wrapped in a root `<g transform="…">` (defs stay at the
   * document root). Geometry APIs (anchors, bounds, edge endpoints)
   * are unaffected — the transform is purely visual, like TikZ's
   * canvas transformations. Strokes and markers scale with the scene.
   */
  transform?: Transform
  /**
   * Wrap the scene in a dedicated viewport group
   * (`<g class="jikz-viewport">`), the element a {@link PanZoomController}
   * drives. `Picture.mount({ panZoom })` sets this; the group sits INSIDE
   * any canvas-transform group, so the two compose. Defs stay on the
   * document root either way.
   */
  viewportGroup?: boolean
  /**
   * Arrow tips this renderer resolves names against before the global
   * registry — what `picture({ arrowTips })` hands over. A name here
   * shadows a registered or built-in one.
   */
  arrowTips?: Readonly<Record<string, ArrowTipDefinition>>
}

/**
 * SVG renderer that emits through an {@link SVGBuilder}.
 *
 * The renderer produces a structured SVG tree. Call `toSVG()` on the
 * builder to serialize (works in any JS environment), or `mount()` to
 * attach a live DOM tree (browser only). SVG.js is no longer required.
 */
/**
 * A short, stable name for a piece of path data — FNV-1a over the
 * string, base 36. Used for the ids of defs whose only identity is
 * their content, so the same content has the same id in every picture
 * of a document and different content never shares one.
 */
function contentId(content: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < content.length; i++) {
    h ^= content.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

export class SVGRenderer implements Renderer<SVGElement, SVGBuilder> {
  private draw: SVGBuilder
  private sceneRoot: SVGBuilder
  private currentGroup: SVGBuilder | null = null
  /** Open scope groups, innermost last — see beginGroup/endGroup. */
  private readonly groupStack: (SVGBuilder | null)[] = []
  private defaultStyle: RenderStyle

  // Collaborators: def bookkeeping, layers, math
  private readonly defsManager: DefsManager
  private readonly layerStack: LayerStack
  private readonly mathRenderer?: MathRenderer
  private readonly arrowTips?: Readonly<Record<string, ArrowTipDefinition>>

  constructor(
    draw?: SVGBuilder,
    defaultStyle?: Partial<RenderStyle>,
    options?: SVGRendererOptions
  ) {
    this.draw = draw ?? createSVGBuilder()
    this.defaultStyle = mergeStyles(DEFAULT_STYLE, defaultStyle)
    // Canvas transform: scene content (including layers) goes into a
    // transformed root group; defs stay on the document root. The pan/zoom
    // viewport group nests inside it, so the controller never clobbers a
    // canvas transform.
    const canvas = options?.transform
      ? this.draw.group().attr({ transform: options.transform.toSVGMatrix() })
      : this.draw
    this.sceneRoot = options?.viewportGroup
      ? canvas.group().attr({ class: PANZOOM_VIEWPORT_CLASS })
      : canvas
    this.defsManager = new DefsManager(this.draw)
    this.layerStack = new LayerStack(this.sceneRoot)
    this.mathRenderer = options?.mathRenderer
    this.arrowTips = options?.arrowTips
  }

  /**
   * The underlying builder. Use `builder.toSVG(viewBox)` to serialize or
   * `builder.mount(containerEl)` to attach to a DOM tree.
   */
  get builder(): SVGBuilder {
    return this.draw
  }

  /** Convenience: serialize the current scene to an SVG string. */
  toSVG(viewBox?: { width: number; height: number }): string {
    return this.draw.toSVG(viewBox)
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Arrow Markers
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Lazily define a marker for (tip kind, color, position) and return
   * its url(). Markers are per-color because SVG marker paint cannot
   * inherit the referencing path's stroke — a red edge needs a red
   * arrowhead, which requires a marker whose artwork is painted red.
   * Start and end markers are separate defs (pre-mirrored artwork,
   * orient=auto) to avoid auto-start-reverse renderer bugs.
   */
  private ensureMarker(
    tips: readonly ArrowTipSpec[],
    color: string,
    position: 'start' | 'end',
    strokeWidth: number
  ): string | null {
    const resolved = tips
      .map((t) => {
        const kind = resolveArrowTipKind(t.tip)
        const shape = this.arrowTips?.[kind] ?? getArrowTip(kind)
        return shape ? { spec: t, kind, shape } : null
      })
      .filter((t): t is NonNullable<typeof t> => t !== null)
    if (resolved.length === 0) return null

    const n = resolved.length
    const first = resolved[0]!.spec
    // Size: stroke-relative by default (6 stroke widths per tip); absolute
    // px when `length`/`width` are given.
    const absolute = first.length !== undefined || first.width !== undefined
    const scale = first.scale ?? 1
    const slotPx = absolute ? (first.length ?? first.width!) : 6 * scale * strokeWidth
    const heightPx = absolute ? (first.width ?? first.length!) : 6 * scale * strokeWidth
    const unitsPerPx = 10 / slotPx

    // `arrow-<kind>[-start]-<color>` for the plain single tip, exactly
    // as before; parameters append to the key so each variant gets its
    // own def.
    const kinds = resolved
      .map((r) => `${r.kind}${r.spec.reversed ? '~r' : ''}${r.spec.open ? '~o' : ''}`)
      .join('+')
    const extras = [
      absolute ? `${slotPx}x${heightPx}` : scale !== 1 ? `s${scale}` : '',
      first.sep ? `sep${first.sep}` : '',
      resolved.some((r) => r.spec.fill || r.spec.color)
        ? resolved
            .map((r) => (r.spec.fill ? colorKey(r.spec.fill) : '') + (r.spec.color ? colorKey(r.spec.color) : ''))
            .join('_')
        : '',
    ]
      .filter(Boolean)
      .map((e) => `-${e}`)
      .join('')
    const id = `arrow-${kinds}${position === 'start' ? '-start' : ''}-${colorKey(color)}${extras}`

    return this.defsManager.ensure(id, (defs) => {
      // Tip 0 sits at the path end, later tips behind it. End artwork
      // points +x, so tip i occupies slot (n-1-i); start artwork points
      // −x and tip i occupies slot i.
      const slotOf = (i: number) => (position === 'end' ? n - 1 - i : i)
      const art0 = resolved[0]!.shape[first.reversed ? (position === 'end' ? 'start' : 'end') : position]
      const sepUnits = (first.sep ?? 0) * unitsPerPx
      const refX = slotOf(0) * 10 + art0.refX + (position === 'end' ? sepUnits : -sepUnits)

      const marker = defs
        .marker(10 * n, 10, (add) => {
          resolved.forEach(({ spec, shape }, i) => {
            const art = shape[spec.reversed ? (position === 'end' ? 'start' : 'end') : position]
            const tipColor = spec.color ?? color
            const artwork: Record<string, unknown> =
              shape.filled && !spec.open
                ? { fill: spec.fill ?? tipColor, ...(spec.fill ? { stroke: tipColor, 'stroke-width': 1 } : {}) }
                : { fill: 'none', stroke: tipColor, 'stroke-width': shape.strokeWidth ?? 1.5 }
            const slot = slotOf(i)
            const el = add.path(art.d).attr(artwork)
            if (slot !== 0) el.attr({ transform: `translate(${slot * 10} 0)` })
          })
        })
        .attr({
          id,
          refX,
          refY: 5,
          markerWidth: absolute ? slotPx * n : 6 * scale * n,
          markerHeight: absolute ? heightPx : 6 * scale,
          orient: 'auto',
        })
      if (absolute) {
        marker.attr({ markerUnits: 'userSpaceOnUse' })
        if (first.length !== undefined && first.width !== undefined) {
          marker.attr({ preserveAspectRatio: 'none' })
        }
      }
    })
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Fill Patterns
  // ─────────────────────────────────────────────────────────────────────────────

  private ensurePattern(spec: FillPatternSpec): string {
    const id = generatePatternId(spec)

    return this.defsManager.ensure(id, (defs) => {
      const def = spec.pattern
      const color = spec.color ?? '#000000'
      const lw = spec.lineWidth ?? def.defaultLineWidth
      const scale = spec.scale ?? 1
      const w = def.width * scale
      const h = def.height * scale

      const attrs: Record<string, unknown> = {
        id,
        patternUnits: 'userSpaceOnUse',
        width: w,
        height: h,
      }
      if (spec.rotation || scale !== 1) {
        const parts: string[] = []
        if (spec.rotation) parts.push(`rotate(${spec.rotation})`)
        if (scale !== 1) parts.push(`scale(${scale})`)
        attrs.patternTransform = parts.join(' ')
      }

      const pattern = defs.el('pattern', attrs)
      if (spec.backgroundColor) {
        pattern.el('rect', {
          width: def.width,
          height: def.height,
          fill: spec.backgroundColor,
        })
      }
      // Pattern content is produced as a pre-built XML fragment; embed it
      // verbatim. The string goes out through toSVG() and is parsed by
      // mount() if this tree is later rendered to DOM.
      pattern.raw(def.createContent(color, lw))
    })
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Gradients
  // ─────────────────────────────────────────────────────────────────────────────

  private ensureGradient(spec: GradientSpec): string {
    const normalized = normalizeGradientSpec(spec)
    const id = generateGradientId(normalized)

    return this.defsManager.ensure(id, (defs) => {
      if (isLinearGradient(normalized)) {
        const coords = angleToGradientCoords(normalized.angle ?? 90)
        defs
          .el('linearGradient', {
            id,
            x1: coords.x1,
            y1: coords.y1,
            x2: coords.x2,
            y2: coords.y2,
          })
          .raw(createStopElements(normalized.stops))
      } else {
        const attrs: Record<string, unknown> = {
          id,
          cx: `${(normalized.cx ?? 0.5) * 100}%`,
          cy: `${(normalized.cy ?? 0.5) * 100}%`,
          r: `${(normalized.r ?? 0.5) * 100}%`,
        }
        if (normalized.fx !== undefined) {
          attrs.fx = `${normalized.fx * 100}%`
        }
        if (normalized.fy !== undefined) {
          attrs.fy = `${normalized.fy * 100}%`
        }
        defs.el('radialGradient', attrs).raw(createStopElements(normalized.stops))
      }
    })
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Drop Shadows
  // ─────────────────────────────────────────────────────────────────────────────

  private ensureDropShadow(spec: DropShadowSpec): string {
    const normalized = normalizeShadowSpec(spec)
    const id = generateShadowId(normalized)

    return this.defsManager.ensure(id, (defs) => {
      const { floodColor, floodOpacity } = parseColorForFilter(
        normalized.color ?? 'rgba(0,0,0,0.3)'
      )

      const filter = defs.el('filter', {
        id,
        x: '-50%',
        y: '-50%',
        width: '200%',
        height: '200%',
      })

      filter.el('feGaussianBlur', {
        in: 'SourceAlpha',
        stdDeviation: normalized.blur ?? 3,
        result: 'blur',
      })
      filter.el('feOffset', {
        in: 'blur',
        dx: normalized.offsetX ?? 2,
        dy: normalized.offsetY ?? 2,
        result: 'offsetBlur',
      })
      filter.el('feFlood', {
        'flood-color': floodColor,
        'flood-opacity': floodOpacity,
        result: 'color',
      })
      filter.el('feComposite', {
        in: 'color',
        in2: 'offsetBlur',
        operator: 'in',
        result: 'shadow',
      })
      const feMerge = filter.el('feMerge', {})
      feMerge.el('feMergeNode', { in: 'shadow' })
      feMerge.el('feMergeNode', { in: 'SourceGraphic' })
    })
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Clip Paths
  // ─────────────────────────────────────────────────────────────────────────────

  private ensureFading(spec: FadingSpec): string {
    const f = normalizeFading(spec)
    const id = generateFadingId(f)
    return this.defsManager.ensure(id, (defs) => {
      defs.raw(fadingMaskMarkup(id, f))
    })
  }

  private ensureClipPath(spec: ClipSpec): string {
    // The id is the clip's own geometry, hashed — not a counter. Ids
    // are document-wide, and `url(#…)` resolves to the FIRST element
    // that has one: with `jikz-clip-0` in every picture, the second
    // picture on a page was clipped by the first one's shape. Named by
    // content, equal clips share a definition and different ones can
    // never meet.
    const d = spec.toSVGPath()
    const id = `jikz-clip-${contentId(d)}`
    this.defsManager.ensure(id, (defs) => {
      defs.el('clipPath', { id }).el('path', { d })
    })
    return `url(#${id})`
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Style Resolution
  // ─────────────────────────────────────────────────────────────────────────────

  private resolveStyleAttributes(style: RenderStyle): SVGAttributes {
    const attrs = styleToSVGAttributes(style)

    // Fill pattern (takes precedence over gradient for fill)
    if (style.fillPattern) {
      const spec = normalizePatternSpec(style.fillPattern)
      attrs.fill = this.ensurePattern(spec)
    }

    // Gradient (only if no fill pattern)
    if (style.gradient && !style.fillPattern) {
      attrs.fill = this.ensureGradient(style.gradient)
    }

    // Drop shadow
    if (style.dropShadow) {
      const spec = typeof style.dropShadow === 'boolean' ? {} : style.dropShadow
      attrs.filter = this.ensureDropShadow(spec)
    }

    // Clip path
    if (style.clip) {
      attrs['clip-path'] = this.ensureClipPath(style.clip)
    }

    // Fading (TikZ path fading) — an object-bounding-box mask
    if (style.fading) {
      attrs.mask = this.ensureFading(style.fading)
    }

    return attrs
  }

  /**
   * Path data with `roundedCorners` applied when the style asks for it.
   * Rectangles take the native `rx`/`ry` route in {@link renderRect};
   * everything else is re-emitted with arcs at its corners.
   */
  private pathData(d: string, style: RenderStyle): string {
    const r = style.roundedCorners
    if (r === undefined || r <= 0) return d
    return roundCorners(pathFromSVG(d), r).toSVGPath()
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────────────────────

  private getTarget(): SVGBuilder {
    // Priority: currentGroup > currentLayer > draw
    if (this.currentGroup) {
      return this.currentGroup
    }

    return this.layerStack.current() ?? this.sceneRoot
  }

  private applyOptions(el: SVGElement, options?: RenderOptions): SVGElement {
    if (!options) return el

    if (options.className) {
      el.addClass(options.className)
    }

    if (options.id) {
      el.id(options.id)
    }

    if (options.attributes) {
      el.attr(options.attributes)
    }

    if (options.animate) {
      const list = Array.isArray(options.animate) ? options.animate : [options.animate]
      for (const spec of list) el.animate(spec)
    }

    return el
  }

  private getStyle(options?: RenderOptions): RenderStyle {
    return mergeStyles(this.defaultStyle, options?.style)
  }

  /**
   * What the CALLER wrote, with no defaults underneath — the question
   * {@link getStyle} cannot answer, since it merges {@link DEFAULT_STYLE}
   * in and an unset key comes back with the default's value rather than
   * `undefined`. Use it where "asked for" and "currently is" differ.
   */
  private ownStyle(options?: RenderOptions): Partial<RenderStyle> {
    return Object.assign({}, ...styleList(options?.style))
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Primitive Rendering
  // ─────────────────────────────────────────────────────────────────────────────

  renderPoint(p: Point, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const radius = pointMarkerRadius(style.strokeWidth)

    const el = this.getTarget()
      .circle(radius * 2)
      .attr({
        cx: p.x,
        cy: p.y,
        fill: style.stroke ?? '#000',
        'fill-opacity': style.strokeOpacity ?? 1,
      })

    return this.applyOptions(el, options)
  }

  renderLine(line: Line, options?: RenderOptions): SVGElement {
    // Double lines go through the shared path pipeline
    const style = this.getStyle(options)
    if (style.doubleLine) {
      return this.renderPathData(
        `M ${line.start.x} ${line.start.y} L ${line.end.x} ${line.end.y}`,
        options
      )
    }

    const attrs = this.resolveStyleAttributes(style)
    const el = this.getTarget()
      .line(line.start.x, line.start.y, line.end.x, line.end.y)
      .attr(attrs)

    return this.applyOptions(el, options)
  }

  renderCircle(circle: Circle, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const attrs = this.resolveStyleAttributes(style)

    const el = this.getTarget()
      .circle(circle.radius * 2)
      .attr({
        ...attrs,
        cx: circle.center.x,
        cy: circle.center.y,
      })

    return this.applyOptions(el, options)
  }

  renderArc(arc: Arc, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const attrs = this.resolveStyleAttributes(style)

    const el = this.getTarget()
      .path(arc.toSVGPath())
      .attr(attrs)

    return this.applyOptions(el, options)
  }

  renderEllipse(ellipse: Ellipse, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const attrs = this.resolveStyleAttributes(style)

    // Native <ellipse> only when axis-aligned; SVG has no rotated
    // ellipse element, so rotated ones go through the path pipeline.
    if (ellipse.rotation % 360 !== 0) {
      return this.renderPathData(ellipse.toSVGPath(), options)
    }

    const el = this.getTarget()
      .ellipse(ellipse.a * 2, ellipse.b * 2)
      .attr({
        ...attrs,
        cx: ellipse.center.x,
        cy: ellipse.center.y,
      })

    return this.applyOptions(el, options)
  }

  /**
   * Generic fallback for any geometry {@link Shape} without a dedicated
   * render method (Triangle, Parabola, Hyperbola, Plot, complex shapes):
   * rendered through its toSVGPath() outline.
   */
  renderShape(shape: Shape, options?: RenderOptions): SVGElement {
    return this.renderPathData(shape.toSVGPath(), options)
  }

  /**
   * Render a {@link Plot}: the line/curve through its points plus, when
   * `marks` is set, a scatter marker at each (or every Nth) point.
   * Marks inherit the plot's resolved stroke color — open marks stroke
   * it, `*Filled` marks fill with it.
   */
  renderPlot(plot: Plot, options?: RenderOptions): SVGElement {
    const el = this.renderPathData(plot.toSVGPath(), options)

    const marks = plot.marks
    if (!marks || marks.name === 'none') return el

    const markPath = plotMarkPath(marks.name, marks.size ?? 5)
    if (!markPath) return el

    const style = this.getStyle(options)
    const color = style.stroke ?? '#000'
    const every = Math.max(1, marks.every ?? 1)
    const markAttrs = plotMarkFilled(marks.name)
      ? { fill: color, stroke: 'none' }
      : { fill: 'none', stroke: color, 'stroke-width': 1.5 }

    const target = this.getTarget()
    for (let i = 0; i < plot.points.length; i += every) {
      const p = plot.points[i]!
      target.path(markPath).attr({ ...markAttrs, transform: `translate(${p.x} ${p.y})` })
    }

    return el
  }

  renderRect(rect: Rectangle, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const attrs = this.resolveStyleAttributes(style)

    const el = this.getTarget()
      .rect(rect.width, rect.height)
      .attr({
        ...attrs,
        x: rect.x,
        y: rect.y,
        ...(style.roundedCorners !== undefined
          ? { rx: style.roundedCorners, ry: style.roundedCorners }
          : {}),
      })

    return this.applyOptions(el, options)
  }

  renderPolygon(polygon: Polygon, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const attrs = this.resolveStyleAttributes(style)

    const el = this.getTarget()
      .path(this.pathData(polygon.toSVGPath(), style))
      .attr(attrs)

    return this.applyOptions(el, options)
  }

  renderPath(path: Path, options?: RenderOptions): SVGElement {
    return this.renderPathData(path.toSVGPath(), options)
  }

  /**
   * Render a {@link MarkedPath}: the base path with the caller's style,
   * then each mark as its own element — placed at its position, rotated
   * to the tangent, painted in the path's stroke color (the arrowhead
   * convention). Arrow-tip artwork is drawn in a 10×10 box with the tip
   * pointing +x and (refX, 5) on the path, so the transform mirrors
   * SVG's `orient=auto` marker placement.
   */
  renderMarkedPath(mp: MarkedPath, options?: RenderOptions): SVGElement {
    const el = this.renderPathData(mp.path.toSVGPath(), options)
    if (mp.marks.length === 0) return el

    const style = this.getStyle(options)
    const color = style.stroke ?? '#000'
    const target = this.getTarget()

    for (const m of mp.marks) {
      const paint = m.filled
        ? { fill: color, stroke: 'none' }
        : { fill: 'none', stroke: color, 'stroke-width': m.strokeWidth ?? 1.5 }
      const transform =
        `translate(${m.point.x} ${m.point.y}) rotate(${m.angle})` +
        (m.scale !== 1 ? ` scale(${m.scale})` : '') +
        ` translate(${-m.refX} ${-m.refY})`
      target.path(m.d).attr({ ...paint, transform })
    }

    return el
  }

  /**
   * Render a {@link TextPath}: the guide path is defined once in
   * `<defs>` (never painted) and the text rides it via `<textPath>`.
   * Text color follows the text convention — the resolved stroke —
   * unless the TextPath carries its own `color`.
   */
  renderTextPath(tp: TextPath, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const o = tp.options

    // Content-named, like clip paths: a counter collides across the
    // pictures of one page, and the text would ride another's path.
    const guide = tp.toSVGPath()
    const id = `jikz-textpath-${contentId(guide)}`
    this.defsManager.ensure(id, (defs) => {
      defs.el('path', { id, d: guide })
    })

    const anchor = o.anchor
    const startOffset =
      o.startOffset ?? (anchor === 'middle' ? 0.5 : anchor === 'end' ? 1 : 0)

    const textAttrs: Record<string, unknown> = {
      'font-family': o.fontFamily ?? 'sans-serif',
      'font-size': o.fontSize ?? 14,
      'font-weight': o.fontWeight ?? 'normal',
      fill: o.color ?? style.stroke ?? '#000',
    }
    if (o.letterSpacing !== undefined) {
      textAttrs['letter-spacing'] = o.letterSpacing
    }

    const textEl = this.getTarget().el('text', textAttrs)
    const tpAttrs: Record<string, unknown> = {
      href: `#${id}`,
      startOffset: `${startOffset * 100}%`,
    }
    if (anchor) tpAttrs['text-anchor'] = anchor
    textEl.el('textPath', tpAttrs).node.text = tp.text

    return this.applyOptions(textEl, options)
  }

  /**
   * Shared pipeline for anything emitted as path data: double-line
   * expansion, style resolution, target/layer routing. Used by
   * renderPath, renderShape, rotated-ellipse, and double renderLine.
   */
  private renderPathData(rawPathData: string, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const attrs = this.resolveStyleAttributes(style)
    const pathData = this.pathData(rawPathData, style)

    // Handle double line
    if (style.doubleLine) {
      const spec: DoubleLineSpec = typeof style.doubleLine === 'boolean' ? {} : style.doubleLine
      const spacing = spec.spacing ?? 3
      const innerColor = spec.innerColor ?? 'white'
      const strokeWidth = style.strokeWidth ?? 1

      const g = this.getTarget().group()

      // Outer (thicker) path
      g.path(pathData)
        .attr({
          ...attrs,
          'stroke-width': strokeWidth + spacing,
        })

      // Inner path (creates the gap)
      g.path(pathData)
        .attr({
          stroke: innerColor,
          'stroke-width': spacing - strokeWidth,
          'stroke-linecap': attrs['stroke-linecap'] ?? 'round',
          fill: 'none',
        })

      return this.applyOptions(g, options)
    }

    const el = this.getTarget()
      .path(pathData)
      .attr(attrs)

    return this.applyOptions(el, options)
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Node System Rendering
  // ─────────────────────────────────────────────────────────────────────────────

  renderNode(node: Node, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const attrs = this.resolveStyleAttributes(style)

    const g = this.getTarget().group()

    // Render shape
    g.path(this.pathData(node.toSVGPath(), style)).attr(attrs)

    // Render text if present. On rotated nodes the text goes into a
    // subgroup carrying the rotation transform (the shape outline is
    // already rotated in absolute coordinates via toSVGPath, so it
    // must stay OUTSIDE this subgroup).
    if (node.text) {
      const textOpts = { ...node.textStyle, ...options?.textStyle }
      const textStyleAttrs = {
        'font-family': textOpts.fontFamily ?? 'sans-serif',
        'font-size': textOpts.fontSize ?? 14,
        'font-weight': textOpts.fontWeight ?? 'normal',
        fill: textOpts.fill ?? style.stroke ?? '#000',
        ...(textOpts.fontStyle ? { 'font-style': textOpts.fontStyle } : {}),
      }

      const textTarget =
        node.rotate !== 0 && node.rotateText
          ? g.group().attr({
              transform: `rotate(${node.rotate} ${node.center.x} ${node.center.y})`,
            })
          : g

      // Check if text looks like LaTeX (contains $ or \)
      if (isLaTeX(node.text)) {
        // Math answers to the same text style as plain text: the size
        // the node was measured with, and the ink — the text fill,
        // else the pen.
        const ink = textOpts.fill ?? style.stroke ?? '#000'
        const { fontSize, fontFamily, fontWeight, fontStyle } = textOpts
        if (isMixedLabel(node.text)) {
          const lines = labelLines(node.text, measureFont(node.textStyle), node.textWidth)
          const font = { fontSize, fontFamily, fontWeight, fontStyle }
          this.renderRuns(lines, node.center, textTarget, font, ink, node.align)
        } else {
          this.renderLaTeX(node.text, node.center, textTarget, { fontSize }, ink)
        }
      } else {
        const content = node.lines.join('\n')
        const el = textTarget.text(content).center(node.center.x, node.center.y).font(textStyleAttrs)
        // TikZ `align=left/right`: anchor the lines on the block's edge.
        if (node.align !== 'center' && node.lines.length > 1) {
          const half = node.textBlock.width / 2
          el.attr({
            'text-anchor': node.align === 'left' ? 'start' : 'end',
            x: node.align === 'left' ? node.center.x - half : node.center.x + half,
          })
        }
        el.lines(content, textStyleAttrs['font-size'] * LINE_HEIGHT)
      }
    }

    return this.applyOptions(g, options)
  }

  renderEdge(edge: Edge, options?: RenderOptions): SVGElement {
    const style = this.getStyle(options)
    const attrs = this.resolveStyleAttributes(style)

    const g = this.getTarget().group()

    // Add marker references. Arrowheads take the edge's stroke color:
    // SVG marker paint cannot inherit it, so ensureMarker defines a
    // per-color variant and we reference that.
    const markerColor = style.stroke ?? '#000000'
    const pathAttrs: Record<string, unknown> = { ...attrs }
    const strokeWidth = style.strokeWidth ?? 1

    if (edge.endTips.length > 0) {
      const marker = this.ensureMarker(edge.endTips, markerColor, 'end', strokeWidth)
      if (marker) {
        pathAttrs['marker-end'] = marker
      }
    }

    if (edge.startTips.length > 0) {
      const marker = this.ensureMarker(edge.startTips, markerColor, 'start', strokeWidth)
      if (marker) {
        pathAttrs['marker-start'] = marker
      }
    }

    // Render path
    g.path(edge.toSVGPath()).attr(pathAttrs)

    // Labels ride the edge. Each answers to its own `style`, then to
    // the edge's `textStyle` — and not to `style.fill`, which on an
    // edge already paints the path (a filled lens under a bend). Behind
    // both, the label follows the pen.
    for (const label of edge.labels) {
      const at = edge.labelPoint(label)
      const textOpts = { ...options?.textStyle, ...label.style }
      const fontSize = textOpts.fontSize ?? DEFAULT_LABEL_FONT_SIZE
      const slope = label.sloped ? readableAngle(edge.tangentAt(label.pos ?? 0.5)) : undefined
      if (isLaTeX(label.text)) {
        const ink = textOpts.fill ?? style.stroke ?? '#000'
        const { fontFamily, fontWeight, fontStyle } = textOpts
        if (isMixedLabel(label.text)) {
          const font = { fontSize, fontFamily, fontWeight, fontStyle, rotate: slope }
          this.renderRuns(labelLines(label.text), at, g, font, ink)
        } else {
          this.renderLaTeX(label.text, at, g, { fontSize, rotate: slope }, ink)
        }
        continue
      }
      const content = labelBody(label.text)
      const font: Record<string, unknown> = {
        'font-family': textOpts.fontFamily ?? 'sans-serif',
        'font-size': fontSize,
        'text-anchor': 'middle',
        'dominant-baseline': 'middle',
        fill: textOpts.fill ?? style.stroke ?? '#000',
      }
      // Only when asked: `normal` is the SVG default, and emitting it
      // would add a redundant attribute to every edge label ever drawn.
      if (textOpts.fontWeight !== undefined) font['font-weight'] = textOpts.fontWeight
      if (textOpts.fontStyle !== undefined) font['font-style'] = textOpts.fontStyle
      const el = g.text(content).center(at.x, at.y).font(font)
      if (slope !== undefined) el.attr({ transform: `rotate(${slope} ${at.x} ${at.y})` })
      el.lines(content, fontSize * LINE_HEIGHT)
    }

    return this.applyOptions(g, options)
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Text Rendering
  // ─────────────────────────────────────────────────────────────────────────────

  renderText(text: string, position: Point, options?: TextOptions): SVGElement {
    const style = this.getStyle(options)

    // Check if it's LaTeX
    if (isLaTeX(text)) {
      const ink = this.ownStyle(options).fill ?? style.stroke ?? '#000'
      if (isMixedLabel(text)) return this.renderRuns(labelLines(text), position, this.getTarget(), options, ink)
      return this.renderLaTeX(text, position, this.getTarget(), options, ink)
    }

    const content = labelBody(text)
    const el = this.getTarget()
      .text(content)
      .move(position.x, position.y)
      .font({
        'font-family': options?.fontFamily ?? 'sans-serif',
        'font-size': options?.fontSize ?? 14,
        'font-weight': options?.fontWeight ?? 'normal',
        ...(options?.fontStyle ? { 'font-style': options.fontStyle } : {}),
        // Glyphs are painted with `fill`, but only an EXPLICIT one: the
        // merged style carries DEFAULT_STYLE's `fill: 'none'`, which
        // would render every unstyled label invisible. Absent that, text
        // follows the pen, as it does in TikZ.
        fill: this.ownStyle(options).fill ?? style.stroke ?? '#000',
      })
      .attr({
        'text-anchor': options?.textAnchor ?? 'start',
        'dominant-baseline': options?.dominantBaseline ?? 'auto',
        ...(options?.rotate ? { transform: `rotate(${options.rotate} ${position.x} ${position.y})` } : {}),
      })
      .lines(content, (options?.fontSize ?? 14) * LINE_HEIGHT)

    return this.applyOptions(el, options)
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // LaTeX/KaTeX Rendering
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Render LaTeX using KaTeX.
   *
   * KaTeX renders to an HTML string, which we embed verbatim inside a
   * `<foreignObject>` via the builder's `.raw()` — no DOM APIs involved,
   * so this works in Node exactly as in the browser. `mount()` parses
   * the raw fragment into XHTML; inline-SVG consumers parse it as HTML.
   * (Strict standalone-.svg XML parsers may reject unescaped HTML
   * entities in KaTeX output — a known foreignObject limitation.)
   *
   * Falls back to plain italic text when KaTeX isn't loaded or the
   * expression fails to parse.
   */
  renderLaTeX(
    text: string,
    position: Point,
    target?: SVGBuilder,
    options?: TextOptions,
    /**
     * The formula's ink (default black). Both embeddings would
     * otherwise take it from the PAGE: KaTeX's HTML inherits CSS
     * `color`, MathJax's glyphs are `fill="currentColor"` — so on a
     * dark-themed page math went pale on a light node while the plain
     * text beside it stayed dark. The picture says what colour its
     * text is; math is text.
     */
    color?: string
  ): SVGElement {
    const ink = color ?? '#000'
    let container = target ?? this.getTarget()
    if (options?.rotate) container = this.rotated(container, options.rotate, position)
    const { tex, displayMode } = extractLaTeX(text)
    const mathRenderer = resolveMathRenderer(this.mathRenderer)

    const markup = mathRenderer && this.formulaMarkup(mathRenderer, tex, displayMode)
    if (mathRenderer && markup !== undefined) {
      // Size the box from the measured formula when the math renderer
      // supports it (browser); otherwise keep the generous default —
      // overflow:visible keeps long formulas unclipped either way.
      const fontSize = options?.fontSize
      const measured = mathRenderer.measure?.(tex, { displayMode, fontSize })
      const size = {
        width: Math.ceil(measured?.width ?? UNMEASURED_FORMULA.width),
        height: Math.ceil(measured?.height ?? UNMEASURED_FORMULA.height),
      }
      const el = this.placeFormula(mathRenderer, markup, position, size, container, fontSize ?? 14, ink)
      return this.applyOptions(el, options)
    }

    // Fallback: render as plain text with $ markers
    const el = container
      .text(text)
      .center(position.x, position.y)
      .font({
        'font-family': options?.fontFamily ?? 'serif',
        'font-size': options?.fontSize ?? 14,
        'font-style': 'italic',
        fill: ink,
      })

    return this.applyOptions(el, options)
  }

  /** A formula's markup, or undefined (with a warning) when the renderer throws. */
  private formulaMarkup(math: MathRenderer, tex: string, displayMode: boolean): string | undefined {
    try {
      return math.renderToString(tex, { displayMode, throwOnError: false, errorColor: '#cc0000' })
    } catch (e) {
      warn('KaTeX rendering failed:', e)
      return undefined
    }
  }

  /** Embed a formula's markup in a box of `size` centred on `center`. */
  private placeFormula(
    math: MathRenderer,
    markup: string,
    center: Point,
    size: { width: number; height: number },
    container: SVGBuilder,
    fontSize: number,
    ink: string
  ): SVGElement {
    const { width, height } = size
    const x = center.x - width / 2
    const y = center.y - height / 2

    // SVG carries foreign content two ways and only two: native
    // elements, or a foreignObject for HTML. The adapter says which
    // it produced.
    //
    // Note the test: `=== 'svg'`, not a switch with a default that
    // throws. An adapter declaring an output this version has never
    // heard of is treated as HTML — it degrades rather than
    // breaking, so a newer adapter can ship ahead of a jikz release
    // instead of waiting on one.
    if (math.output === 'svg') {
      // Nested <svg> rather than a <g>: it clips nothing (overflow
      // visible), positions with x/y like the foreignObject does,
      // and lets the adapter's own viewBox scale into the box.
      // `color` sets currentColor for the glyph paths inside.
      const nested = container.el('svg', { x, y, width, height, overflow: 'visible', color: ink })
      nested.raw(markup)
      return nested
    }

    const fo = container.foreignObject(width, height)
    fo.attr({ x, y, overflow: 'visible' })
    // white-space:nowrap is essential: KaTeX emits MULTIPLE `.base`
    // spans (e.g. for `A \\cap B`), and katex.css applies nowrap only
    // per `.base` — without a container-level nowrap the second base
    // can wrap under the first whenever the measured box is even 1px
    // narrow (e.g. when measure() ran before KaTeX's web fonts
    // loaded). With nowrap, an undersized box simply overflows
    // symmetrically (justify-content:center + overflow:visible) and
    // the formula stays centered on the intended point.
    fo.raw(
      `<div xmlns="http://www.w3.org/1999/xhtml" style="display:flex;` +
      `justify-content:center;align-items:center;width:100%;height:100%;` +
      `white-space:nowrap;font-size:${fontSize}px;color:${ink}">${markup}</div>`
    )
    return fo
  }

  /**
   * A label that mixes text and math — `CuSO$_4$`, `time $t$ in s` —
   * as lines of runs (see {@link labelLines}), side by side on a shared
   * baseline. The block sits on `position` as plain text would, by
   * `textAnchor` (default: centred) and `dominantBaseline` (default:
   * centred); `align` places the shorter lines of a centred block.
   */
  private renderRuns(
    lines: readonly (readonly LabelRun[])[],
    position: Point,
    target: SVGBuilder,
    options: TextOptions | undefined,
    ink: string,
    align: 'left' | 'center' | 'right' = 'center'
  ): SVGElement {
    const fontSize = options?.fontSize ?? 14
    const font = {
      fontSize,
      fontFamily: options?.fontFamily ?? 'sans-serif',
      fontWeight: String(options?.fontWeight ?? 'normal'),
      fontStyle: options?.fontStyle,
    }
    const laid = lines.map((line) => {
      const runs = line.map((run) => this.layRun(run, font, ink))
      return {
        runs,
        width: runs.reduce((sum, run) => sum + run.width, 0),
        height: measureText(runsBody(line), font).height,
      }
    })

    const anchor = options?.textAnchor ?? 'middle'
    const side = anchor === 'middle' ? align : anchor === 'start' ? 'left' : 'right'
    const blockWidth = Math.max(...laid.map((l) => l.width))
    const left = position.x - blockWidth * LINE_SHARE[anchor]

    const toMiddle = BASELINE_TO_MIDDLE_EM[options?.dominantBaseline ?? 'middle']
    let top =
      toMiddle === undefined
        ? position.y - laid.reduce((sum, l) => sum + l.height, 0) / 2
        : position.y + toMiddle * fontSize - laid[0]!.height / 2

    const g = options?.rotate ? this.rotated(target, options.rotate, position) : target.group()
    for (const line of laid) {
      const baseline = top + line.height / 2 + BASELINE_EM * fontSize
      let x = left + (blockWidth - line.width) * LINE_SHARE[side]
      for (const run of line.runs) {
        run.paint(g, x, baseline)
        x += run.width
      }
      top += line.height
    }
    return this.applyOptions(g, options)
  }

  /** The room one run takes on its line, and how to paint it there. */
  private layRun(
    run: LabelRun,
    font: { fontSize: number; fontFamily: string; fontWeight?: string; fontStyle?: string },
    ink: string
  ): { width: number; paint: (g: SVGBuilder, x: number, baseline: number) => void } {
    const { fontSize } = font
    if (run.kind === 'text') {
      return {
        width: measureText(run.text, font).width,
        paint: (g, x, baseline) => {
          g.text(run.text)
            .move(x, baseline)
            .font({
              'font-family': font.fontFamily,
              'font-size': fontSize,
              ...(font.fontWeight ? { 'font-weight': font.fontWeight } : {}),
              ...(font.fontStyle ? { 'font-style': font.fontStyle } : {}),
              fill: ink,
            })
            // A run after a formula starts with the space before `in`:
            // SVG collapses a leading space unless told to keep it, and
            // browsers take that from CSS, not from `xml:space`.
            .attr({ 'text-anchor': 'start', style: 'white-space:pre' })
        },
      }
    }

    const math = resolveMathRenderer(this.mathRenderer)
    const markup = math && this.formulaMarkup(math, run.tex, run.displayMode)
    if (!math || markup === undefined) {
      // A formula nothing can render is painted as its TeX. Among text it
      // goes without the `$`s: the italic sets it apart, and the node was
      // sized without them.
      return this.layRun({ kind: 'text', text: run.tex }, { fontSize, fontFamily: 'serif', fontStyle: 'italic' }, ink)
    }
    const measured = math.measure?.(run.tex, { displayMode: run.displayMode, fontSize })
    const width =
      measured?.width ??
      measureText(formulaGlyphs(run.tex), { fontSize: fontSize * FORMULA_EM, fontFamily: 'serif' }).width
    // On the baseline when the renderer says where the formula's is, else
    // centred on the line.
    const rise =
      measured?.depth !== undefined ? measured.height / 2 - measured.depth : BASELINE_EM * fontSize
    return {
      width,
      paint: (g, x, baseline) => {
        const center = new Point(x + width / 2, baseline - rise)
        this.placeFormula(math, markup, center, measured ?? UNMEASURED_FORMULA, g, fontSize, ink)
      },
    }
  }

  /** A `<g>` turning its content `angle` degrees about `center`. */
  private rotated(target: SVGBuilder, angle: number, center: Point): SVGBuilder {
    return target.group().attr({ transform: `rotate(${angle} ${center.x} ${center.y})` })
  }

  /**
   * Render LaTeX label at a position
   */
  renderMath(tex: string, position: Point, options?: MathRendererOptions & TextOptions): SVGElement {
    const displayMode = options?.displayMode ?? false
    const wrapped = displayMode ? `$$${tex}$$` : `$${tex}$`
    return this.renderLaTeX(
      wrapped,
      position,
      undefined,
      options,
      this.ownStyle(options).fill ?? this.getStyle(options).stroke ?? '#000'
    )
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Grouping
  // ─────────────────────────────────────────────────────────────────────────────

  group(options?: GroupOptions): SVGBuilder {
    const g = this.getTarget().group()

    if (options?.id) {
      g.id(options.id)
    }

    if (options?.className) {
      g.addClass(options.className)
    }

    if (options?.transform) {
      g.attr({ transform: options.transform })
    }

    return g
  }

  setGroup(group: SVGBuilder): void {
    this.currentGroup = group
  }

  /**
   * Open a `<g>` for a {@link Scope} and make it the target for
   * everything drawn until the matching {@link endGroup}.
   *
   * Geometry inside a scope stays in the scope's own coordinates — the
   * transform rides on the group, so strokes and arrow tips scale with
   * it, matching the picture-level canvas transform.
   */
  beginGroup(options: GroupRenderOptions): SVGBuilder {
    const g = this.getTarget().group()

    if (options.transform) g.attr({ transform: options.transform.toSVGMatrix() })
    if (options.opacity !== undefined) g.attr({ opacity: options.opacity })
    if (options.className) g.addClass(options.className)
    if (options.id) g.id(options.id)
    if (options.clip) g.attr({ 'clip-path': this.ensureClipPath(options.clip) })
    if (options.fading) g.attr({ mask: this.ensureFading(options.fading) })

    this.groupStack.push(this.currentGroup)
    this.currentGroup = g
    return g
  }

  /** Close the most recent {@link beginGroup}. */
  endGroup(): void {
    if (this.groupStack.length === 0) {
      throw new JikzError('render', 'SVGRenderer.endGroup: no group is open')
    }
    this.currentGroup = this.groupStack.pop() ?? null
  }

  clearGroup(): void {
    this.currentGroup = null
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Utilities
  // ─────────────────────────────────────────────────────────────────────────────

  render(obj: Renderable, options?: RenderOptions): SVGElement {
    // Rotated reports its BASE shape's `type` so shape-set lookups stay
    // transparent — which would route a rotated rectangle to the
    // axis-aligned <rect> path. Claim it first: its toSVGPath() already
    // carries the rotation.
    if (obj instanceof Rotated) {
      return this.renderShape(obj, options)
    }
    if (isPoint(obj)) {
      return this.renderPoint(obj, options)
    }
    if (isPath(obj)) {
      return this.renderPath(obj, options)
    }
    if (isLine(obj)) {
      return this.renderLine(obj, options)
    }
    if (isArc(obj)) {
      return this.renderArc(obj, options)
    }
    if (isEllipse(obj)) {
      return this.renderEllipse(obj, options)
    }
    if (isCircle(obj)) {
      return this.renderCircle(obj, options)
    }
    if (isRectangle(obj)) {
      return this.renderRect(obj, options)
    }
    if (isPolygon(obj)) {
      return this.renderPolygon(obj, options)
    }
    if (obj instanceof Plot) {
      return this.renderPlot(obj, options)
    }
    if (obj instanceof MarkedPath) {
      return this.renderMarkedPath(obj, options)
    }
    if (obj instanceof TextPath) {
      return this.renderTextPath(obj, options)
    }
    if (isNode(obj)) {
      return this.renderNode(obj, options)
    }
    if (isEdge(obj)) {
      return this.renderEdge(obj, options)
    }
    if (isPaintable(obj)) {
      const style = this.getStyle(options)
      const g = this.getTarget().group()
      obj.paint({
        target: g,
        style,
        attrs: this.resolveStyleAttributes(style),
        options,
        renderer: this,
      })
      return this.applyOptions(g, options)
    }
    if (isShapeLike(obj)) {
      return this.renderShape(obj, options)
    }

    throw new JikzError('unsupported', `Unknown renderable type: ${obj}`)
  }

  /**
   * Render a {@link Picture} — delegates to `pic.renderWith(this)`,
   * which iterates the picture's items in insertion order (paint order)
   * and dispatches each to the appropriate renderX method. Bare
   * renderables carry a TikZ-style {@link PathMode} baseline merged
   * under the caller's own `options.style`.
   */
  renderPicture(pic: { renderWith(renderer: PictureRenderer): unknown }): void {
    pic.renderWith(this)
  }

  clear(): void {
    this.draw.clear()
    this.defsManager.clear()
    this.layerStack.clear()
    this.currentGroup = null
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Layer Management
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Define layers in order (bottom to top)
   * Earlier layers appear behind later layers in the SVG
   */
  defineLayers(layerNames: LayerName[], defaultLayer?: LayerName): void {
    this.layerStack.define(layerNames, defaultLayer)
  }

  /**
   * Set the current layer for subsequent renders
   */
  setLayer(name: LayerName): void {
    this.layerStack.set(name)
  }

  /**
   * Get a layer's container by name
   */
  getLayer(name: LayerName): SVGBuilder | undefined {
    return this.layerStack.get(name)
  }

  /**
   * Reset to the default layer
   */
  resetLayer(): void {
    this.layerStack.reset()
  }

  /**
   * Execute callback on a specific layer, then restore previous layer
   */
  onLayer<T>(name: LayerName, callback: () => T): T {
    return this.layerStack.onLayer(name, callback)
  }

  /**
   * Get the current layer name
   */
  getCurrentLayer(): LayerName {
    return this.layerStack.currentLayerName
  }

  /**
   * Get all layer names in order
   */
  getLayers(): LayerName[] {
    return this.layerStack.names()
  }

  getContext(): SVGBuilder {
    return this.draw
  }

  /**
   * Get the default style
   */
  getDefaultStyle(): RenderStyle {
    return { ...this.defaultStyle }
  }

  /**
   * Set the default style
   */
  setDefaultStyle(style: Partial<RenderStyle>): void {
    this.defaultStyle = mergeStyles(this.defaultStyle, style)
  }
}

/**
 * Create an SVG renderer
 */
export function createSVGRenderer(
  draw: SVGBuilder,
  defaultStyle?: Partial<RenderStyle>
): SVGRenderer {
  return new SVGRenderer(draw, defaultStyle)
}
