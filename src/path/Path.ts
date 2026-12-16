import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import { Transform } from '../core/Transform'
import { degToRad } from '../utils/math'
import { scaling } from '../geometry/scaling'
import { mapRadii } from './arcMath'
import { Track } from './Track'
import { bezierControlPoints, type BezierRouteOptions } from './bezier'

/** Keys of `arcTo`, lengths in coordinate units. */
export interface ArcToOptions extends PenCircleOptions {
  /** How far the ellipse is turned, degrees, the way angles go in the picture's frame. Default 0. */
  rotation?: number
  /** The longer way round. Default false. */
  largeArc?: boolean
  /**
   * Which way to turn, as seen on the page. Default true. (A path
   * written with y up, for a `frame: 'math'` picture, is turned over
   * with everything in it; a pen takes care of that.)
   */
  clockwise?: boolean
}

/** A place given as a point or as `x, y`. */
const spot = (a: PointLike | number, y: unknown): Point =>
  typeof a === 'number' ? point(a, y as number) : point(a.x, a.y)

/**
 * Path segment types
 */
export type PathSegmentType = 'M' | 'L' | 'C' | 'Q' | 'A' | 'Z'

/**
 * A segment in a path
 */
export interface PathSegment {
  type: PathSegmentType
  points: Point[]
  // Arc-specific properties
  rx?: number
  ry?: number
  rotation?: number
  largeArc?: boolean
  sweep?: boolean
}

/** Keys of `arc` — TikZ `arc[start angle, end angle, radius]`. */
export interface PenArcOptions {
  /** Start angle, degrees, in the picture's frame. Default 0. */
  start?: number
  /** End angle; give `end` or `delta`. */
  end?: number
  /** Angle swept from `start`; give `end` or `delta`. */
  delta?: number
  /** Radius, in coordinate units. */
  radius?: number
  /** Elliptical radii, in coordinate units (override `radius`). */
  xRadius?: number
  yRadius?: number
}

/** Keys of `grid` — TikZ `grid[step, xstep, ystep]`. */
export interface PenGridOptions {
  /** Grid step in coordinate units (default 1). */
  step?: number
  xstep?: number
  ystep?: number
}

/** Keys of `circle`/`ellipse`, in coordinate units. */
export interface PenCircleOptions {
  radius?: number
  xRadius?: number
  yRadius?: number
}

/**
 * A chainable path builder, TikZ's path operations as methods. Every
 * method returns a new path. One that is drawn on before any `moveTo`
 * begins at the origin, as in TikZ.
 */
export class Path {
  readonly kind = 'path' as const
  private readonly _segments: readonly PathSegment[]
  /** Where the pen is, and whether it was lifted to get there. */
  private _currentPoint: Point
  private lifted: boolean

  constructor(segments: readonly PathSegment[] = []) {
    this._segments = segments
    const last = segments[segments.length - 1]
    // A closed piece ends where it began.
    this.lifted = !last || last.type === 'Z'
    let i = segments.length - 1
    if (last?.type === 'Z') while (i > 0 && segments[i]!.type !== 'M') i--
    const points = segments[i]?.points ?? []
    this._currentPoint = points[points.length - 1] ?? point(0, 0)
  }

  /** This path with more drawn on it. */
  private draw(...segments: PathSegment[]): Path {
    const start: PathSegment[] = this.lifted ? [{ type: 'M', points: [this._currentPoint] }] : []
    return new Path([...this._segments, ...start, ...segments])
  }

  /** This path with the pen lifted and put down elsewhere; a piece begins there when something is drawn. */
  private park(at: PointLike): Path {
    const parked = new Path(this._segments)
    parked._currentPoint = point(at.x, at.y)
    parked.lifted = true
    return parked
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Properties
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get all segments
   */
  get segments(): readonly PathSegment[] {
    return this._segments
  }

  /** The current point: where the next segment starts. After `close()` that is where the piece began. */
  get currentPoint(): Point {
    return this._currentPoint
  }

  /** The pieces drawn without lifting the pen, each as a path of its own. */
  get subpaths(): Path[] {
    const pieces: PathSegment[][] = []
    for (const seg of this._segments) {
      if (seg.type === 'M' || pieces.length === 0) pieces.push([])
      pieces[pieces.length - 1]!.push(seg)
    }
    return pieces.filter((p) => p.some((seg) => seg.type !== 'M')).map((p) => new Path(p))
  }

  /**
   * Check if path is empty
   */
  get isEmpty(): boolean {
    return this._segments.length === 0
  }

  /** Whether the path ends in a `close()`. */
  get isClosed(): boolean {
    const last = this._segments[this._segments.length - 1]
    return last?.type === 'Z'
  }

  /** Where the path begins. */
  get startPoint(): Point | null {
    return this._segments[0]?.points[0] ?? null
  }

  /** Where the path ends; a closed one ends where its last piece began. */
  get endPoint(): Point | null {
    return this.isEmpty ? null : new Path(this._segments)._currentPoint
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Path Building Methods (chainable)
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Move to a point (starts a new subpath)
   */
  moveTo(p: PointLike): Path
  moveTo(x: number, y: number): Path
  moveTo(a: PointLike | number, y?: number): Path {
    return new Path([...this._segments, { type: 'M', points: [spot(a, y)] }])
  }

  /**
   * Draw a line to a point
   */
  lineTo(p: PointLike): Path
  lineTo(x: number, y: number): Path
  lineTo(a: PointLike | number, y?: number): Path {
    return this.draw({ type: 'L', points: [spot(a, y)] })
  }

  /**
   * Draw a horizontal line to x coordinate
   */
  horizontalTo(x: number): Path {
    return this.lineTo(point(x, this._currentPoint.y))
  }

  /**
   * Draw a vertical line to y coordinate
   */
  verticalTo(y: number): Path {
    return this.lineTo(point(this._currentPoint.x, y))
  }

  /**
   * Draw a line by relative offset
   */
  lineBy(dx: number, dy: number): Path {
    return this.lineTo(point(this._currentPoint.x + dx, this._currentPoint.y + dy))
  }

  /**
   * Draw a cubic bezier curve
   */
  curveTo(cp1: PointLike, cp2: PointLike, end: PointLike): Path {
    return this.draw({ type: 'C', points: [cp1, cp2, end].map((p) => point(p.x, p.y)) })
  }

  /**
   * Draw a smooth cubic bezier (auto-calculate first control point)
   */
  smoothCurveTo(cp2: PointLike, end: PointLike): Path {
    // The first control point mirrors the previous curve's second.
    const last = this._segments[this._segments.length - 1]
    const at = this._currentPoint
    const cp1 = last?.type === 'C' && !this.lifted ? last.points[1]!.toward(at, 2) : at
    return this.curveTo(cp1, cp2, end)
  }

  /**
   * Draw a quadratic bezier curve
   */
  quadraticTo(cp: PointLike, end: PointLike): Path {
    return this.draw({ type: 'Q', points: [point(cp.x, cp.y), point(end.x, end.y)] })
  }

  /**
   * A piece of a circle or an ellipse to a point: SVG's endpoint arc,
   * the shorter way round unless `largeArc`. A radius too small to reach
   * is made just large enough. TikZ's `arc`, by its angles, is {@link arc}.
   */
  arcTo(end: PointLike, options: ArcToOptions): Path
  arcTo(x: number, y: number, options: ArcToOptions): Path
  arcTo(a: PointLike | number, b: number | ArcToOptions, c?: ArcToOptions): Path {
    const { radius = 1, xRadius: rx = radius, yRadius: ry = radius, rotation = 0, largeArc = false, clockwise: sweep = true } =
      c ?? (b as ArcToOptions)
    return this.draw({ type: 'A', points: [spot(a, b)], rx, ry, rotation, largeArc, sweep })
  }

  /** Close the piece being drawn: a line back to where it began, which is the current point again. */
  close(): Path {
    return new Path([...this._segments, { type: 'Z', points: [] }])
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // TikZ-style Path Operations
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * TikZ's `to` operation. With no routing options it is exactly `--`
   * (a straight segment); with `out`/`in`/`bend`/`looseness` it is one
   * cubic Bézier whose control points come from those angles — the
   * same {@link bezierControlPoints} model {@link Edge} and the pen's
   * `to()` use, so a curve reads the same wherever it is written:
   *
   * ```ts
   * path().moveTo(a).to(b)                    // straight, like lineTo
   * path().moveTo(a).to(b, { bend: 'left' })  // TikZ `to[bend left]`
   * path().moveTo(a).to(b, { out: 30, in: 150 })
   * ```
   */
  to(p: PointLike, options?: BezierRouteOptions): Path
  to(x: number, y: number, options?: BezierRouteOptions): Path
  to(a: PointLike | number, b?: number | BezierRouteOptions, c?: BezierRouteOptions): Path {
    const end = spot(a, b)
    const options = typeof b === 'object' ? b : c
    if (!options || !hasRouting(options)) return this.lineTo(end)
    const [c1, c2] = bezierControlPoints(this._currentPoint, end, options)
    return this.curveTo(c1, c2, end)
  }

  /**
   * TikZ -| operator: horizontal then vertical
   */
  hvTo(p: PointLike): Path
  hvTo(x: number, y: number): Path
  hvTo(a: PointLike | number, b?: number): Path {
    const { x, y } = spot(a, b)
    return this.horizontalTo(x).verticalTo(y)
  }

  /**
   * TikZ |- operator: vertical then horizontal
   */
  vhTo(p: PointLike): Path
  vhTo(x: number, y: number): Path
  vhTo(a: PointLike | number, b?: number): Path {
    const { x, y } = spot(a, b)
    return this.verticalTo(y).horizontalTo(x)
  }

  /**
   * Smooth curve from the current point THROUGH `p` to `end`: two cubic
   * segments joined at `p` with a shared tangent (Catmull-Rom), so the
   * curve actually passes through the point rather than bulging toward
   * it. For more points see {@link smoothPath}.
   */
  through(p: PointLike, end: PointLike): Path {
    const p0 = this._currentPoint
    const p1 = point(p.x, p.y)
    const p2 = point(end.x, end.y)
    // Catmull-Rom with the end points reflected as phantom neighbours,
    // so the tangent at p1 is the chord p0→p2 and the ends are relaxed.
    const t1 = point((p2.x - p0.x) / 6, (p2.y - p0.y) / 6)
    const t0 = point((p1.x - p0.x) / 3, (p1.y - p0.y) / 3)
    const t2 = point((p2.x - p1.x) / 3, (p2.y - p1.y) / 3)
    return this.curveTo(p0.add(t0), p1.sub(t1), p1).curveTo(
      p1.add(t1),
      p2.sub(t2),
      p2
    )
  }

  /**
   * TikZ `rectangle (corner)`: the upright rectangle between the current
   * point and `corner`, a closed piece of its own. The current point
   * moves to `corner`, as in TikZ.
   */
  rectangle(corner: PointLike): Path
  rectangle(x: number, y: number): Path
  rectangle(a: PointLike | number, b?: number): Path {
    const corner = spot(a, b)
    const { x, y } = this._currentPoint
    return (this.moved ? this : this.moveTo(this._currentPoint))
      .lineTo(point(corner.x, y))
      .lineTo(corner)
      .lineTo(point(x, corner.y))
      .close()
      .park(corner)
  }

  /** Whether the path ends in a move: a piece is about to begin. */
  private get moved(): boolean {
    return this._segments[this._segments.length - 1]?.type === 'M'
  }

  /**
   * TikZ `circle[radius=…]`: a circle round the current point, a closed
   * piece of its own. The current point stays.
   */
  circle(radius: number | PenCircleOptions): Path {
    const o = typeof radius === 'number' ? { radius } : radius
    const rx = o.xRadius ?? o.radius ?? 1
    const ry = o.yRadius ?? o.radius ?? 1
    const { x, y } = this._currentPoint
    const [left, right] = [point(x - rx, y), point(x + rx, y)]
    const bare = this.moved ? new Path(this._segments.slice(0, -1)) : this
    return bare
      .moveTo(right)
      .arcTo(left, { xRadius: rx, yRadius: ry })
      .arcTo(right, { xRadius: rx, yRadius: ry })
      .close()
      .park(this._currentPoint)
  }

  /** TikZ `ellipse[x radius=…, y radius=…]` — see {@link circle}. */
  ellipse(xRadius: number, yRadius: number): Path {
    return this.circle({ xRadius, yRadius })
  }

  /**
   * TikZ `arc[start angle=…, end angle=…, radius=…]`: along the circle
   * or ellipse on which the current point lies at `start`, to `end` or
   * by `delta`.
   */
  arc(options: PenArcOptions): Path
  arc(start: number, end: number, radius: number): Path
  arc(a: PenArcOptions | number, end?: number, radius?: number): Path {
    const o: PenArcOptions = typeof a === 'number' ? { start: a, end, radius } : a
    const from = this._currentPoint
    const rx = o.xRadius ?? o.radius ?? 1
    const ry = o.yRadius ?? o.radius ?? 1
    const s = o.start ?? 0
    const turn = (o.end ?? s + (o.delta ?? 90)) - s
    const snap = (v: number) => Math.round(v * 1e9) / 1e9 // cos(90°) is 6e-17, not 0
    const on = (angle: number) => point(rx * Math.cos(degToRad(angle)), ry * Math.sin(degToRad(angle)))
    const at = (angle: number) => {
      const { x, y } = from.sub(on(s)).add(on(angle))
      return point(snap(x), snap(y))
    }
    // SVG draws nothing for an arc that ends where it starts: one that
    // comes (nearly) all the way round is drawn as half-turns.
    const pieces = Math.abs(turn) < 359 ? 1 : Math.ceil(Math.abs(turn) / 180 - 1e-9)
    const largeArc = pieces === 1 && Math.abs(turn) > 180
    return this.draw(
      ...Array.from({ length: pieces }, (_, i): PathSegment => {
        const points = [at(s + (turn * (i + 1)) / pieces)]
        return { type: 'A', points, rx, ry, rotation: 0, largeArc, sweep: turn > 0 }
      })
    )
  }

  /**
   * TikZ `grid[step=…] (corner)`: lines at the multiples of `step` in
   * the box between the current point and `corner`, so they run through
   * the origin wherever the box starts. The current point moves to
   * `corner`.
   */
  grid(corner: PointLike, options?: PenGridOptions): Path
  grid(x: number, y: number, options?: PenGridOptions): Path
  grid(a: PointLike | number, b?: number | PenGridOptions, c?: PenGridOptions): Path {
    const corner = spot(a, b)
    const options = (typeof b === 'object' ? b : c) ?? {}
    const from = this._currentPoint
    const { step = 1, xstep = step, ystep = step } = options
    const [x0, x1] = from.x < corner.x ? [from.x, corner.x] : [corner.x, from.x]
    const [y0, y1] = from.y < corner.y ? [from.y, corner.y] : [corner.y, from.y]
    const lines = [
      ...multiples(xstep, x0, x1).map((x) => [point(x, y0), point(x, y1)]),
      ...multiples(ystep, y0, y1).map((y) => [point(x0, y), point(x1, y)]),
    ]
    const kept = this.moved ? this._segments.slice(0, -1) : this._segments
    return new Path([
      ...kept,
      ...lines.flatMap(([a, b]): PathSegment[] => [
        { type: 'M', points: [a!] },
        { type: 'L', points: [b!] },
      ]),
    ]).park(corner)
  }

  /**
   * TikZ `parabola[bend=(b)] (end)`: a parabola to `end`, its vertex
   * the current point or, when given, `bend`. Exact: each half is one
   * quadratic Bézier.
   */
  parabola(end: PointLike, options: { bend?: PointLike } = {}): Path {
    const { x, y } = this._currentPoint
    const { bend } = options
    if (!bend) return this.quadraticTo(point((x + end.x) / 2, y), end)
    return this.quadraticTo(point((x + bend.x) / 2, bend.y), bend).quadraticTo(
      point((end.x + bend.x) / 2, bend.y),
      end
    )
  }

  /**
   * TikZ `sin (end)`: a quarter of a sine wave fitted between the
   * current point, where it is steepest, and `end`, where it is level.
   * One cubic Bézier, within 0.2% of the true curve.
   */
  sin(end: PointLike): Path {
    const { x, y } = this._currentPoint
    const [dx, dy] = [end.x - x, end.y - y]
    return this.curveTo(point(x + 0.36 * dx, y + 0.5655 * dy), point(x + 0.64 * dx, end.y), end)
  }

  /** TikZ `cos (end)`: the same wave from its crest, level at the current point and steepest at `end`. */
  cos(end: PointLike): Path {
    const { x, y } = this._currentPoint
    const [dx, dy] = [end.x - x, end.y - y]
    return this.curveTo(point(x + 0.36 * dx, y), point(x + 0.64 * dx, y + 0.4345 * dy), end)
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Path Analysis
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get all points in the path
   */
  get allPoints(): Point[] {
    const points: Point[] = []
    for (const seg of this._segments) {
      points.push(...seg.points)
    }
    return points
  }

  /** Length of everything drawn, px. */
  get length(): number {
    return Track.of(this).length
  }

  /**
   * The point a fraction of the way along the path, by distance: 0.5 is
   * half its length in, however it bends.
   */
  pointAt(t: number): Point {
    return Track.of(this).at(Math.min(1, Math.max(0, t))) ?? this.startPoint ?? point(0, 0)
  }

  /** The direction of travel a fraction of the way along, degrees; on a corner, half way round it. */
  tangentAt(t: number): number {
    const track = Track.of(this)
    if (track.pieces.length === 0) return 0
    return point(0, 0).angleTo(track.place(Math.min(1, Math.max(0, t)) * track.length).heading)
  }

  /**
   * How far along (0–1) TikZ's `pos=t` is. On one curve `t` is the
   * curve's own parameter, not distance; on a path of several pieces
   * each has an equal share, so 0.5 on a `-|` is its corner.
   */
  fractionAt(t: number): number {
    return Track.of(this).fractionAt(t)
  }

  /** Bounding box of what is drawn, as [minX, minY, maxX, maxY]. */
  get bounds(): [number, number, number, number] {
    const points: Point[] = this._segments.flatMap((s) => s.points.slice(-1))
    for (const piece of Track.of(this).pieces) points.push(...piece.extremes())
    if (points.length === 0) return [0, 0, 0, 0]

    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const p of points) {
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
    }
    return [minX, minY, maxX, maxY]
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Transformations
  // ─────────────────────────────────────────────────────────────────────────────

  /** The path moved, turned, scaled or sheared by a transform. */
  transform(t: Transform): Path {
    const mirrored = t.determinant < 0
    return new Path(
      this._segments.map((seg) => ({
        ...seg,
        points: seg.points.map((p) => p.transform(t.matrix)),
        ...(seg.type === 'A'
          ? { ...mapRadii(t, seg.rx ?? 0, seg.ry ?? 0, seg.rotation ?? 0), sweep: seg.sweep !== mirrored }
          : {}),
      }))
    )
  }

  /**
   * Translate the path
   */
  translate(dx: number, dy: number): Path {
    return this.transform(Transform.translation(dx, dy))
  }

  /** Scale about a point, the origin if none is given. */
  scale(factor: number, about?: PointLike): Path
  scale(sx: number, sy: number, about?: PointLike): Path
  scale(a: number, b?: number | PointLike, c?: PointLike): Path {
    return this.transform(scaling(a, b, c, { x: 0, y: 0 }))
  }

  /** Turn about a point, the origin if none is given. */
  rotate(angle: number, about: PointLike = { x: 0, y: 0 }): Path {
    return this.transform(Transform.rotationAround(about.x, about.y, angle))
  }

  /**
   * The same outline drawn the other way: every piece reversed, the
   * last one first.
   */
  reverse(): Path {
    const pieces: PathSegment[][] = []
    let at = point(0, 0)
    let start = at
    for (const seg of this._segments) {
      const end = seg.points[seg.points.length - 1]
      if (seg.type === 'M' || pieces.length === 0) {
        start = at = seg.type === 'M' && end ? end : at
        pieces.unshift([{ type: 'M', points: [at] }])
        if (seg.type === 'M') continue
      }
      const piece = pieces[0]!
      if (!end) {
        piece.push(seg) // Z: back where the piece began, either way round
        at = start
        continue
      }
      // The piece now begins where this segment ended, and goes back to `at`.
      const back: PathSegment = { ...seg, points: [...seg.points.slice(0, -1).reverse(), at] }
      if (seg.type === 'A') back.sweep = !seg.sweep
      piece.splice(0, 1, { type: 'M', points: [end] }, back)
      at = end
    }
    return new Path(pieces.flat())
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SVG Output
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Convert to SVG path data string.
   *
   * Pass `precision` (decimal places) to round coordinates — useful for
   * compact, deterministic output (collapses float noise like
   * `cos(90°) ≈ 6e-17`). Omitted, coordinates emit at full precision.
   */
  toSVGPath(precision?: number): string {
    const f = (n: number): string => {
      if (precision === undefined) return String(n)
      const factor = 10 ** precision
      return String(Math.round(n * factor) / factor)
    }

    const parts: string[] = []

    for (const seg of this._segments) {
      switch (seg.type) {
        case 'M':
          if (seg.points[0]) {
            parts.push(`M ${f(seg.points[0].x)} ${f(seg.points[0].y)}`)
          }
          break
        case 'L':
          if (seg.points[0]) {
            parts.push(`L ${f(seg.points[0].x)} ${f(seg.points[0].y)}`)
          }
          break
        case 'C':
          if (seg.points.length >= 3) {
            parts.push(
              `C ${f(seg.points[0]!.x)} ${f(seg.points[0]!.y)}, ${f(seg.points[1]!.x)} ${f(seg.points[1]!.y)}, ${f(seg.points[2]!.x)} ${f(seg.points[2]!.y)}`
            )
          }
          break
        case 'Q':
          if (seg.points.length >= 2) {
            parts.push(
              `Q ${f(seg.points[0]!.x)} ${f(seg.points[0]!.y)}, ${f(seg.points[1]!.x)} ${f(seg.points[1]!.y)}`
            )
          }
          break
        case 'A':
          if (seg.points[0] && seg.rx !== undefined && seg.ry !== undefined) {
            parts.push(
              `A ${f(seg.rx)} ${f(seg.ry)} ${f(seg.rotation ?? 0)} ${seg.largeArc ? 1 : 0} ${seg.sweep ? 1 : 0} ${f(seg.points[0].x)} ${f(seg.points[0].y)}`
            )
          }
          break
        case 'Z':
          parts.push('Z')
          break
      }
    }

    return parts.join(' ')
  }

  toString(): string {
    return `Path(${this._segments.length} segments)`
  }
}

/** The multiples of `step` from `lo` to `hi`, both included; none for a step of 0. */
function multiples(step: number, lo: number, hi: number): number[] {
  const out: number[] = []
  if (step > 0) for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi + step * 1e-9; i++) out.push(i * step)
  return out
}

/** Whether `to()` options ask for a curve (out/in/bend set). */
export function hasRouting(o: BezierRouteOptions): boolean {
  return o.out !== undefined || o.in !== undefined || (o.bend ?? 0) !== 0
}

// ─────────────────────────────────────────────────────────────────────────────
// Factory Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create an empty path
 */
export function path(): Path {
  return new Path()
}

/**
 * Create a path starting at a point
 */
export function pathFrom(start: PointLike): Path {
  return new Path().moveTo(start)
}

/**
 * Create a rectangular path
 */
export function rectPath(x: number, y: number, width: number, height: number): Path {
  return path()
    .moveTo(point(x, y))
    .lineTo(point(x + width, y))
    .lineTo(point(x + width, y + height))
    .lineTo(point(x, y + height))
    .close()
}

/**
 * Create a circular path
 */
export function circlePath(center: PointLike, radius: number): Path {
  const cx = center.x
  const cy = center.y
  return path()
    .moveTo(point(cx + radius, cy))
    .arcTo(point(cx - radius, cy), { radius })
    .arcTo(point(cx + radius, cy), { radius })
    .close()
}

/**
 * Create an elliptical path
 */
export function ellipsePath(center: PointLike, rx: number, ry: number): Path {
  const cx = center.x
  const cy = center.y
  return path()
    .moveTo(point(cx + rx, cy))
    .arcTo(point(cx - rx, cy), { xRadius: rx, yRadius: ry })
    .arcTo(point(cx + rx, cy), { xRadius: rx, yRadius: ry })
    .close()
}

/**
 * Create a polygon path from vertices
 */
export function polygonPath(vertices: PointLike[]): Path {
  if (vertices.length < 3) {
    return path()
  }

  let p = path().moveTo(vertices[0]!)
  for (let i = 1; i < vertices.length; i++) {
    p = p.lineTo(vertices[i]!)
  }
  return p.close()
}

/**
 * Create a polyline path (not closed)
 */
export function polylinePath(points: PointLike[]): Path {
  if (points.length === 0) {
    return path()
  }

  let p = path().moveTo(points[0]!)
  for (let i = 1; i < points.length; i++) {
    p = p.lineTo(points[i]!)
  }
  return p
}
