import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import { Track } from './Track'
import { bezierControlPoints, type BezierRouteOptions } from './bezier'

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

/**
 * Options for creating a path
 */
export interface PathOptions {
  /**
   * Whether the path is closed
   */
  closed?: boolean
}

/**
 * A chainable path builder inspired by TikZ paths
 */
export class Path {
  readonly kind = 'path' as const
  private _segments: PathSegment[] = []
  private _currentPoint: Point = point(0, 0)

  constructor(segments: PathSegment[] = []) {
    this._segments = segments
    // Set current point to the last point in the path
    if (segments.length > 0) {
      const lastSeg = segments[segments.length - 1]!
      if (lastSeg.points.length > 0) {
        this._currentPoint = lastSeg.points[lastSeg.points.length - 1]!
      }
    }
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

  /**
   * Get the current point (end of path)
   */
  get currentPoint(): Point {
    return this._currentPoint
  }

  /**
   * Check if path is empty
   */
  get isEmpty(): boolean {
    return this._segments.length === 0
  }

  /**
   * Check if path is closed
   */
  get isClosed(): boolean {
    const last = this._segments[this._segments.length - 1]
    return last?.type === 'Z'
  }

  /**
   * Get the starting point of the path
   */
  get startPoint(): Point | null {
    if (this._segments.length === 0) return null
    const first = this._segments[0]!
    return first.points[0] ?? null
  }

  /**
   * Get the ending point of the path
   */
  get endPoint(): Point | null {
    if (this._segments.length === 0) return null
    for (let i = this._segments.length - 1; i >= 0; i--) {
      const seg = this._segments[i]!
      if (seg.type === 'Z') continue
      if (seg.points.length > 0) {
        return seg.points[seg.points.length - 1]!
      }
    }
    return this.startPoint
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Path Building Methods (chainable)
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Move to a point (starts a new subpath)
   */
  moveTo(p: PointLike): Path {
    const pt = point(p.x, p.y)
    const newSegments = [...this._segments, { type: 'M' as const, points: [pt] }]
    const path = new Path(newSegments)
    path._currentPoint = pt
    return path
  }

  /**
   * Draw a line to a point
   */
  lineTo(p: PointLike): Path {
    const pt = point(p.x, p.y)
    const newSegments = [...this._segments, { type: 'L' as const, points: [pt] }]
    const path = new Path(newSegments)
    path._currentPoint = pt
    return path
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
    const pt1 = point(cp1.x, cp1.y)
    const pt2 = point(cp2.x, cp2.y)
    const ptEnd = point(end.x, end.y)
    const newSegments = [...this._segments, { type: 'C' as const, points: [pt1, pt2, ptEnd] }]
    const path = new Path(newSegments)
    path._currentPoint = ptEnd
    return path
  }

  /**
   * Draw a smooth cubic bezier (auto-calculate first control point)
   */
  smoothCurveTo(cp2: PointLike, end: PointLike): Path {
    // Calculate cp1 as reflection of previous control point
    let cp1: Point
    const lastSeg = this._segments[this._segments.length - 1]
    if (lastSeg?.type === 'C' && lastSeg.points.length >= 2) {
      const prevCp2 = lastSeg.points[1]!
      cp1 = this._currentPoint.add(
        this._currentPoint.x - prevCp2.x,
        this._currentPoint.y - prevCp2.y
      )
    } else {
      cp1 = this._currentPoint
    }
    return this.curveTo(cp1, cp2, end)
  }

  /**
   * Draw a quadratic bezier curve
   */
  quadraticTo(cp: PointLike, end: PointLike): Path {
    const ptCp = point(cp.x, cp.y)
    const ptEnd = point(end.x, end.y)
    const newSegments = [...this._segments, { type: 'Q' as const, points: [ptCp, ptEnd] }]
    const path = new Path(newSegments)
    path._currentPoint = ptEnd
    return path
  }

  /**
   * Draw an arc to a point
   */
  arcTo(
    rx: number,
    ry: number,
    rotation: number,
    largeArc: boolean,
    sweep: boolean,
    end: PointLike
  ): Path {
    const ptEnd = point(end.x, end.y)
    const newSegments = [
      ...this._segments,
      {
        type: 'A' as const,
        points: [ptEnd],
        rx,
        ry,
        rotation,
        largeArc,
        sweep,
      },
    ]
    const path = new Path(newSegments)
    path._currentPoint = ptEnd
    return path
  }

  /**
   * Draw a circular arc to a point
   */
  circularArcTo(radius: number, largeArc: boolean, sweep: boolean, end: PointLike): Path {
    return this.arcTo(radius, radius, 0, largeArc, sweep, end)
  }

  /**
   * Close the path
   */
  close(): Path {
    const newSegments = [...this._segments, { type: 'Z' as const, points: [] }]
    const path = new Path(newSegments)
    // After close, current point returns to start
    if (this.startPoint) {
      path._currentPoint = this.startPoint
    }
    return path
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
  to(p: PointLike, options?: BezierRouteOptions): Path {
    const end = point(p.x, p.y)
    if (!options || !hasRouting(options)) return this.lineTo(end)
    const [c1, c2] = bezierControlPoints(this._currentPoint, end, options)
    return this.curveTo(c1, c2, end)
  }

  /**
   * TikZ -| operator: horizontal then vertical
   */
  hvTo(p: PointLike): Path {
    return this.horizontalTo(p.x).verticalTo(p.y)
  }

  /**
   * TikZ |- operator: vertical then horizontal
   */
  vhTo(p: PointLike): Path {
    return this.verticalTo(p.y).horizontalTo(p.x)
  }

  /**
   * Smooth curve from the current point THROUGH `p` to `end`: two cubic
   * segments joined at `p` with a shared tangent (Catmull-Rom, the same
   * spline {@link smoothPath} uses), so the curve actually passes
   * through the point rather than bulging toward it.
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
   * Bent curve — TikZ `to[bend left=<angle>]`; a negative angle bends
   * right. Sugar for `to(end, { bend: angle })`.
   */
  bendTo(end: PointLike, angle: number): Path {
    return this.to(end, { bend: angle })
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
    return this.pointAt(t - 1e-3).angleTo(this.pointAt(t + 1e-3))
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

  /**
   * Translate the path
   */
  translate(dx: number, dy: number): Path {
    const newSegments = this._segments.map((seg) => ({
      ...seg,
      points: seg.points.map((p) => p.add(dx, dy)),
    }))
    return new Path(newSegments)
  }

  /**
   * Scale the path around a center point
   */
  scale(sx: number, sy: number = sx, center: PointLike = { x: 0, y: 0 }): Path {
    const newSegments = this._segments.map((seg) => ({
      ...seg,
      points: seg.points.map((p) =>
        point(center.x + (p.x - center.x) * sx, center.y + (p.y - center.y) * sy)
      ),
      rx: seg.rx !== undefined ? Math.abs(seg.rx * sx) : undefined,
      ry: seg.ry !== undefined ? Math.abs(seg.ry * sy) : undefined,
      // A mirror image turns the other way.
      sweep: sx * sy < 0 && seg.sweep !== undefined ? !seg.sweep : seg.sweep,
      rotation: sx * sy < 0 && seg.rotation ? 360 - seg.rotation : seg.rotation,
    }))
    return new Path(newSegments)
  }

  /**
   * Rotate the path around a center point
   */
  rotate(angle: number, center: PointLike = { x: 0, y: 0 }): Path {
    const centerPt = point(center.x, center.y)
    const newSegments = this._segments.map((seg) => ({
      ...seg,
      points: seg.points.map((p) => p.rotateAround(centerPt, angle)),
      rotation:
        seg.rotation !== undefined
          ? (((seg.rotation + angle) % 360) + 360) % 360
          : undefined,
    }))
    return new Path(newSegments)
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

/** Whether `to()` options ask for a curve (out/in/bend set). */
function hasRouting(o: BezierRouteOptions): boolean {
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
    .arcTo(radius, radius, 0, false, true, point(cx - radius, cy))
    .arcTo(radius, radius, 0, false, true, point(cx + radius, cy))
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
    .arcTo(rx, ry, 0, false, true, point(cx - rx, cy))
    .arcTo(rx, ry, 0, false, true, point(cx + rx, cy))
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
