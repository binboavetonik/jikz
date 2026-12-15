/**
 * The coordinate frame a picture's statements are written in.
 *
 * jikz's geometry is SVG screen space: px, y down, clockwise angles.
 * TikZ's is a y-up plane in cm-ish units with counter-clockwise
 * angles. `picture({ frame: 'math', unit })` lets a picture be
 * written in the latter: every point, angle and numeric anchor that
 * enters through a picture verb (`node`, `edge`, `coordinate`,
 * `text`, `draw`, `scope`, the pen) is mapped here, once, at
 * insertion — so the geometry the picture holds is screen space as
 * always, and `resolve()` maps it back for the reader. Nothing in
 * rendering changes, which is what keeps text upright and stroke
 * widths in px.
 *
 * `unit` is px per coordinate unit and applies to coordinates only;
 * lengths given as options (`width`, `distance`, `innerSep`, …) stay
 * px, as TikZ keeps `line width` and `inner sep` in absolute units.
 *
 * A scope's `transform` is the same machinery: the scope gets a frame
 * of its own ({@link Frame.within}), so its coordinates move, turn and
 * scale while strokes, text and nodes keep their size.
 */
import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import type { AnchorSpec } from '../core/Anchor'
import { JikzError } from '../core/errors'
import { cm } from '../core/units'
import { degToRad, radToDeg } from '../utils/math'
import { Line } from '../geometry/Line'
import { Circle } from '../geometry/Circle'
import { Rectangle } from '../geometry/Rectangle'
import { Polygon } from '../geometry/Polygon'
import { Triangle } from '../geometry/Triangle'
import { Arc } from '../geometry/Arc'
import { Ellipse } from '../geometry/Ellipse'
import { Plot } from '../geometry/Plot'
import { Transform } from '../core/Transform'
import { Path, type PathSegment } from '../path/Path'
import { toPath } from '../path/PathLike'
import { isPaintable, type Renderable } from '../render/Renderer'
import type { ClipSpec } from '../render/StyleMapper'

export type FrameName = 'screen' | 'math'

/**
 * A renderable that knows how to rewrite itself from a frame's
 * coordinates to screen space — what an extension implements so its
 * objects work in a `frame: 'math'` picture.
 */
export interface FrameMappable {
  mapFrame(frame: Frame): Renderable
}

/**
 * Geometry that is already in screen px, handed to a verb of a
 * `frame: 'math'` picture: the frame leaves it alone. For results of
 * screen-space operations — a decorated path, a mark set — built from
 * `pic.frame.renderable(shape)`:
 *
 * ```ts
 * pic.draw(screen(decoratePath(pic.frame.renderable(p), 'snake', { amplitude: 4 })))
 * ```
 */
export function screen<T extends object>(obj: T): T {
  return Object.assign(Object.create(obj) as T, { mapFrame: () => obj })
}

export function isFrameMappable(obj: unknown): obj is FrameMappable {
  return typeof obj === 'object' && obj !== null && typeof (obj as FrameMappable).mapFrame === 'function'
}

export interface FrameOptions {
  /**
   * `'screen'` (default): px, y down, clockwise angles — SVG's frame.
   * `'math'`: y up, counter-clockwise angles, `A.90` is the top —
   * TikZ's frame. Mapped at insertion; see {@link Frame}.
   */
  frame?: FrameName
  /**
   * Px per coordinate unit. Default: 1 in the screen frame, `cm(1)`
   * (≈ 37.8px) in the math frame, as in TikZ.
   */
  unit?: number
}

/** A relative coordinate — TikZ `++(dx, dy)`. Build with {@link rel}. */
export interface RelativePoint {
  readonly rel: true
  readonly dx: number
  readonly dy: number
}

/** TikZ `++(dx, dy)`: a step from the pen's current position. */
export function rel(dx: number, dy: number): RelativePoint {
  return { rel: true, dx, dy }
}

export function isRelative(p: unknown): p is RelativePoint {
  return typeof p === 'object' && p !== null && (p as RelativePoint).rel === true
}

/** Slack for telling a right angle or an even scale from rounding. */
const SKEW = 1e-9

export class Frame {
  static readonly SCREEN = new Frame('screen', 1)

  readonly name: FrameName
  readonly unit: number
  /** Coordinates to px, through every enclosing scope's transform. */
  private readonly toPx: Transform
  private fromPx?: Transform
  /** Whether lengths scale alike in every direction, and right angles stay right. */
  private readonly even: boolean
  /** Screen direction of the frame's x axis, degrees. */
  private readonly turn: number

  /** `moved`: the px motion of the scopes around — see {@link within}. */
  constructor(
    name: FrameName = 'screen',
    unit = name === 'math' ? cm(1) : 1,
    readonly moved: Transform = new Transform()
  ) {
    if (!(unit > 0)) throw new JikzError('invalid-argument', `Picture: unit must be > 0 (got ${unit}).`)
    this.name = name
    this.unit = unit
    this.toPx = moved.compose(Transform.scaling(unit, this.flip ? -unit : unit))
    const { a, b, c, d } = this.toPx
    const size = Math.hypot(a, b)
    this.even =
      Math.abs(size - Math.hypot(c, d)) <= SKEW * size && Math.abs(a * c + b * d) <= SKEW * size * size
    this.turn = radToDeg(Math.atan2(b, a))
  }

  static of(options: FrameOptions | undefined): Frame {
    const frame = new Frame(options?.frame, options?.unit)
    return frame.identity ? Frame.SCREEN : frame
  }

  /** The frame inside a scope that applies `t`, written in this one. */
  within(t: Transform): Frame {
    if (t.isIdentity()) return this
    const base = Transform.scaling(this.unit, this.flip ? -this.unit : this.unit)
    return new Frame(this.name, this.unit, this.toPx.compose(t).compose(base.inverse()))
  }

  /**
   * The frame of geometry built in px — a layout's nodes — in the same
   * scope: only the scopes' transforms apply to it.
   */
  get px(): Frame {
    return this.moved.isIdentity() ? Frame.SCREEN : new Frame('screen', 1, this.moved)
  }

  private get flip(): boolean {
    return this.name === 'math'
  }

  /** Whether this frame's y axis points up (mapping negates y and angles). */
  get flipsY(): boolean {
    return this.flip
  }

  /** True when a coordinate is its px: every map is the identity. */
  get identity(): boolean {
    return this.toPx.isIdentity()
  }

  /** Whether the axes are horizontal and vertical on screen, x across. */
  get upright(): boolean {
    const { a, b, c, d } = this.toPx
    return Math.abs(b) <= SKEW * Math.abs(a) && Math.abs(c) <= SKEW * Math.abs(d)
  }

  /** A frame coordinate to screen px. */
  point(p: PointLike): Point {
    if (this.identity) return p instanceof Point ? p : point(p.x, p.y)
    return point(p.x, p.y).transform(this.toPx.matrix)
  }

  /** Screen px back to a frame coordinate — the inverse of {@link point}. */
  unmap(p: PointLike): Point {
    if (this.identity) return p instanceof Point ? p : point(p.x, p.y)
    this.fromPx ??= this.toPx.inverse()
    const { x, y } = point(p.x, p.y).transform(this.fromPx.matrix)
    return point(x || 0, y || 0) // no −0
  }

  /** A frame displacement to a screen displacement (no origin). */
  vector(dx: number, dy: number): Point {
    const { a, b, c, d } = this.toPx
    return point(a * dx + c * dy, b * dx + d * dy)
  }

  /** A frame length (coordinate units) to px; under an uneven scale, the mean. */
  length(v: number): number {
    const { a, b, determinant } = this.toPx
    return v * (this.even ? Math.hypot(a, b) : Math.sqrt(Math.abs(determinant)))
  }

  /** A direction in the frame, degrees, as a screen angle. */
  angle(deg: number): number {
    if (this.even) return this.turn + (this.toPx.determinant < 0 ? -deg : deg)
    const v = this.vector(Math.cos(degToRad(deg)), Math.sin(degToRad(deg)))
    return radToDeg(Math.atan2(v.y, v.x))
  }

  /**
   * A node's or a text's own rotation. A scope's transform moves them
   * without turning them, so only the frame's sense of turning counts.
   */
  spin(deg: number): number {
    return this.flip ? -deg : deg
  }

  /** A bend to the left of travel: a mirroring scope sends it right. */
  bend(deg: number): number {
    return this.moved.determinant < 0 ? -deg : deg
  }

  /** A transform written in this frame, as the same motion on screen. */
  transform(t: Transform): Transform {
    if (this.identity) return t
    return this.toPx.compose(t).compose(this.toPx.inverse())
  }

  /** An anchor spec: numeric angles are frame angles; names are convention-free. */
  anchor(spec: AnchorSpec): AnchorSpec {
    if (!this.flip) return spec
    if (typeof spec === 'number') return -spec
    const m = spec.trim().match(/^(-?\d+(?:\.\d+)?)\s*(?:deg)?$/)
    return m ? -parseFloat(m[1]!) : spec
  }

  /** Map the anchor part of a `"name.anchor"` spec. */
  anchorString(anchor: string): string {
    return String(this.anchor(anchor))
  }

  /**
   * A geometry object written in this frame, as its screen-space twin.
   * Points, lines, circles, rectangles, polygons, arcs, ellipses, plots
   * and paths keep their kind where the frame allows it (a circle in an
   * unevenly scaled scope is an ellipse); anything else with an outline
   * is drawn as that outline. A renderable that paints itself and does
   * not implement {@link FrameMappable} throws — build it in px with
   * `pic.point()` and `pic.length()` and wrap it in {@link screen}.
   */
  renderable<T extends Renderable>(obj: T): T {
    return this.mapRenderable(obj) as T
  }

  private mapRenderable(obj: Renderable): Renderable {
    if (this.identity) return obj
    if (isFrameMappable(obj)) return obj.mapFrame(this)
    if (obj instanceof Point) return this.point(obj)
    if (obj instanceof Line) return new Line(this.point(obj.start), this.point(obj.end))
    if (obj instanceof Circle) return this.ellipse(obj.center, obj.radius, obj.radius, 0)
    if (obj instanceof Ellipse) return this.ellipse(obj.center, obj.a, obj.b, obj.rotation)
    if (obj instanceof Rectangle) {
      const { x, y, width, height } = obj
      const corners = [point(x, y), point(x + width, y), point(x + width, y + height), point(x, y + height)]
      const [p, q, r, s] = corners.map((v) => this.point(v)) as [Point, Point, Point, Point]
      if (!this.upright) return new Polygon([p, q, r, s])
      return new Rectangle(Math.min(p.x, r.x), Math.min(p.y, r.y), Math.abs(r.x - p.x), Math.abs(r.y - p.y))
    }
    if (obj instanceof Triangle) {
      return new Triangle(this.point(obj.A), this.point(obj.B), this.point(obj.C))
    }
    if (obj instanceof Polygon) return new Polygon(obj.vertices.map((v) => this.point(v)))
    if (obj instanceof Arc && this.even) {
      return new Arc(
        this.point(obj.center),
        this.length(obj.radius),
        this.angle(obj.startAngle),
        this.angle(obj.endAngle)
      )
    }
    if (obj instanceof Plot) return new Plot(obj.points.map((p) => this.point(p)), obj.closed, obj.marks)
    if (obj instanceof Path) return this.path(obj)
    if ('toSVGPath' in obj && !isPaintable(obj)) return this.path(toPath(obj))
    const kind =
      (obj as { kind?: string; type?: string }).kind ??
      (obj as { type?: string }).type ??
      obj.constructor?.name ??
      'object'
    throw new JikzError(
      'unsupported',
      `Picture: a ${kind} cannot be mapped into this frame — build it in screen px ` +
        `(pic.point(x, y), pic.length(v)) and wrap it in screen(), or draw it in a ` +
        `scope with \`canvas\` instead of \`transform\`.`
    )
  }

  /**
   * A clip region written in this frame. A placed node is in screen px
   * already. Mapping the result again leaves it as it is.
   */
  clip(spec: ClipSpec): ClipSpec {
    if (this.identity || (spec as { kind?: string }).kind === 'node') return spec
    return screen(this.renderable(spec as ClipSpec & Renderable))
  }

  /** A path written in this frame, in screen space. */
  path(p: Path): Path {
    if (this.identity) return p
    const mirrored = this.toPx.determinant < 0
    const segments: PathSegment[] = p.segments.map((seg) => ({
      ...seg,
      points: seg.points.map((q) => this.point(q)),
      ...(seg.type === 'A'
        ? {
            ...this.radii(seg.rx ?? 0, seg.ry ?? 0, seg.rotation ?? 0),
            sweep: mirrored ? !seg.sweep : seg.sweep,
          }
        : {}),
    }))
    return new Path(segments)
  }

  private ellipse(center: PointLike, rx: number, ry: number, rotation: number): Circle | Ellipse {
    const r = this.radii(rx, ry, rotation)
    const c = this.point(center)
    return rx === ry && this.even ? new Circle(c, r.rx) : new Ellipse(c, r.rx, r.ry, r.rotation)
  }

  /** What an ellipse's radii and tilt become on screen. */
  private radii(rx: number, ry: number, rotation: number): { rx: number; ry: number; rotation: number } {
    if (this.even) {
      return { rx: this.length(rx), ry: this.length(ry), rotation: rx === ry ? 0 : this.angle(rotation) }
    }
    // The images of the two semi-axes span the new ellipse; its own axes
    // are the singular values of the matrix they make.
    const cos = Math.cos(degToRad(rotation))
    const sin = Math.sin(degToRad(rotation))
    const u = this.vector(rx * cos, rx * sin)
    const v = this.vector(-ry * sin, ry * cos)
    const e = (u.x + v.y) / 2
    const f = (u.x - v.y) / 2
    const g = (u.y + v.x) / 2
    const h = (u.y - v.x) / 2
    const q = Math.hypot(e, h)
    const r = Math.hypot(f, g)
    return {
      rx: q + r,
      ry: Math.abs(q - r),
      rotation: radToDeg(Math.atan2(h, e) + Math.atan2(g, f)) / 2,
    }
  }
}
