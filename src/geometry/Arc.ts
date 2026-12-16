import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import { degToRad, radToDeg, normalizeAngle, EPSILON, approxEqual } from '../utils/math'
import type { ArcToOptions } from '../path/Path'
import { Circle } from './Circle'

/**
 * An arc of a circle, swept from `startAngle` to `endAngle` — TikZ's
 * `arc (start:end:r)`, with the centre given instead of the start point.
 *
 * The angles are taken as written, so they say which way the arc goes
 * and how far: `0 → 90` is a quarter clockwise on screen (y points
 * down), `90 → 0` the same quarter backwards, `0 → 360` the whole
 * circle and `0 → 0` nothing. To cross east, count past it: `300 → 420`,
 * not `300 → 60`, which goes the long way back.
 *
 * An arc written for a `frame: 'math'` picture turns the other way on
 * screen, so there `0 → 90` is counter-clockwise, as in TikZ.
 */
export class Arc {
  readonly kind = 'arc' as const
  readonly center: Point
  readonly radius: number
  /** Where the arc starts, degrees, as given. */
  readonly startAngle: number
  /** Signed sweep, degrees: positive turns clockwise on screen. */
  readonly delta: number

  constructor(center: PointLike, radius: number, startAngle: number, endAngle: number) {
    this.center = point(center.x, center.y)
    this.radius = Math.abs(radius)
    this.startAngle = startAngle
    this.delta = endAngle - startAngle
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Properties
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Start point of the arc
   */
  get start(): Point {
    return this.pointAt(0)
  }

  /**
   * End point of the arc
   */
  get end(): Point {
    return this.pointAt(1)
  }

  /**
   * Middle point of the arc
   */
  get midpoint(): Point {
    return this.pointAt(0.5)
  }

  /** Where the arc ends, degrees: `startAngle + delta`. */
  get endAngle(): number {
    return this.startAngle + this.delta
  }

  /** How far the arc turns, degrees, whichever way: `|delta|`. */
  get sweep(): number {
    return Math.abs(this.delta)
  }

  /** Whether the arc turns clockwise as seen on screen. */
  get clockwise(): boolean {
    return this.delta > 0
  }

  /**
   * Arc length
   */
  get length(): number {
    return (this.sweep / 360) * 2 * Math.PI * this.radius
  }

  /**
   * Whether the arc goes all the way round
   */
  get isFullCircle(): boolean {
    return this.sweep >= 360 - EPSILON
  }

  /**
   * The circle this arc is part of
   */
  get circle(): Circle {
    return new Circle(this.center, this.radius)
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Point Access
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get point at parameter t (0 = start, 1 = end)
   */
  pointAt(t: number): Point {
    const angle = this.angleAt(t)
    const rad = degToRad(angle)
    return point(
      this.center.x + this.radius * Math.cos(rad),
      this.center.y + this.radius * Math.sin(rad)
    )
  }

  /**
   * Get angle at parameter t (0 = startAngle, 1 = endAngle)
   */
  angleAt(t: number): number {
    return this.startAngle + t * this.delta
  }

  /**
   * Get the parameter t for a given angle (any multiple of 360° away
   * counts as the same angle). Returns null if angle is not on the arc
   */
  parameterOfAngle(angle: number, epsilon = EPSILON): number | null {
    // Degrees travelled from the start before reaching `angle`.
    let travelled = normalizeAngle(this.delta < 0 ? this.startAngle - angle : angle - this.startAngle)
    if (travelled > 360 - epsilon) travelled = 0
    if (travelled > this.sweep + epsilon) return null
    return this.sweep === 0 ? 0 : Math.min(1, travelled / this.sweep)
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Geometric Operations
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Check if an angle is within the arc's sweep
   */
  containsAngle(angle: number, epsilon = EPSILON): boolean {
    return this.parameterOfAngle(angle, epsilon) !== null
  }

  /**
   * Check if a point lies on the arc
   */
  passesThrough(p: PointLike, epsilon = EPSILON): boolean {
    // First check if point is on the circle
    if (!approxEqual(this.center.distanceTo(p), this.radius, epsilon)) {
      return false
    }
    // Then check if angle is within sweep
    const angle = this.center.angleTo(p)
    return this.containsAngle(angle, epsilon)
  }

  /**
   * Get the closest point on the arc to a given point
   */
  closestPoint(p: PointLike): Point {
    const angle = this.center.angleTo(p)
    const t = this.parameterOfAngle(angle)

    if (t !== null) {
      // Point's radial projection is on the arc
      return this.circle.closestPoint(p)
    }

    // Find closest endpoint
    const distToStart = this.start.distanceTo(p)
    const distToEnd = this.end.distanceTo(p)
    return distToStart <= distToEnd ? this.start : this.end
  }

  /**
   * Reverse the arc direction
   */
  reverse(): Arc {
    return new Arc(this.center, this.radius, this.endAngle, this.startAngle)
  }

  /**
   * Split arc at parameter t
   */
  split(t: number): [Arc, Arc] {
    const midAngle = this.angleAt(t)
    return [
      new Arc(this.center, this.radius, this.startAngle, midAngle),
      new Arc(this.center, this.radius, midAngle, this.endAngle),
    ]
  }

  /**
   * Get a sub-arc from t1 to t2
   */
  subArc(t1: number, t2: number): Arc {
    return new Arc(this.center, this.radius, this.angleAt(t1), this.angleAt(t2))
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Utilities
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get bounding box as [minX, minY, maxX, maxY]
   */
  get bounds(): [number, number, number, number] {
    const points: Point[] = [this.start, this.end]

    // Check cardinal directions
    for (const angle of [0, 90, 180, 270]) {
      if (this.containsAngle(angle)) points.push(this.circle.pointAtAngle(angle))
    }

    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)

    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  }

  /**
   * Convert to SVG arc path data. SVG draws nothing for an arc that
   * ends where it starts, so one that comes (nearly) all the way round
   * is written as half-turns.
   */
  toSVGPath(): string {
    const sweepFlag = this.clockwise ? 1 : 0
    const arcTo = (largeArc: number, to: Point): string =>
      `A ${this.radius} ${this.radius} 0 ${largeArc} ${sweepFlag} ${to.x} ${to.y}`
    const move = `M ${this.start.x} ${this.start.y}`
    if (this.sweep < 359) return `${move} ${arcTo(this.sweep > 180 ? 1 : 0, this.end)}`
    const pieces = Math.ceil(this.sweep / 180 - EPSILON)
    const ends = Array.from({ length: pieces }, (_, i) => this.pointAt((i + 1) / pieces))
    return [move, ...ends.map((to) => arcTo(0, to))].join(' ')
  }

  toString(): string {
    return `Arc(${this.center}, r=${this.radius}, ${this.startAngle}° -> ${this.endAngle}°)`
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Factory Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * An arc around `center` from `startAngle` to `endAngle`, degrees. The
 * angles say which way it turns and how far — see {@link Arc}.
 */
export function arc(center: PointLike, radius: number, startAngle: number, endAngle: number): Arc {
  return new Arc(center, radius, startAngle, endAngle)
}

/**
 * Create an arc from three points on the arc
 * Returns null if points are collinear
 */
export function arcThrough(start: PointLike, middle: PointLike, end: PointLike): Arc | null {
  const a = point(start.x, start.y)
  // The circumcircle, measured from `a`.
  const bx = middle.x - a.x
  const by = middle.y - a.y
  const cx = end.x - a.x
  const cy = end.y - a.y
  const bSq = bx * bx + by * by
  const cSq = cx * cx + cy * cy

  // `d` is the triangle's area, against its size: pixel coordinates on
  // a line leave a rounding residue that is not a curve.
  const d = 2 * (bx * cy - by * cx)
  if (Math.abs(d) <= EPSILON * Math.max(bSq, cSq)) {
    return null
  }

  const ux = (cy * bSq - by * cSq) / d
  const uy = (bx * cSq - cx * bSq) / d
  const center = a.add(ux, uy)
  const radius = Math.hypot(ux, uy)

  const startAngle = center.angleTo(a)
  const middleAngle = center.angleTo(middle)
  const endAngle = center.angleTo(end)

  // Turning clockwise (increasing angles), is the middle point met
  // before the end? If not, the arc turns the other way.
  const toEnd = normalizeAngle(endAngle - startAngle)
  const toMiddle = normalizeAngle(middleAngle - startAngle)
  const delta = toMiddle > toEnd ? toEnd - 360 : toEnd

  return new Arc(center, radius, startAngle, startAngle + delta)
}

/**
 * Create an arc from start point, end point, and bulge.
 * Bulge = tan(sweep/4): 1 is a half circle, positive turns clockwise on
 * screen, negative counter-clockwise. Returns null for a bulge of 0,
 * which is a straight line.
 */
export function arcFromBulge(start: PointLike, end: PointLike, bulge: number): Arc | null {
  if (approxEqual(bulge, 0, EPSILON)) return null
  const sweep = 4 * Math.atan(Math.abs(bulge))
  const chord = point(start.x, start.y).distanceTo(end)
  return arcOnChord(start, end, chord / 2 / Math.sin(sweep / 2), radToDeg(sweep), bulge > 0)
}

/**
 * The circular arc between two points — SVG's endpoint form, and
 * `path().arcTo()`'s: the smaller one unless `largeArc`, turning
 * clockwise on screen unless `clockwise` is false. Returns null when the radius is
 * too small to span the points.
 */
export function arcFromRadius(
  start: PointLike,
  end: PointLike,
  radius: number,
  options: Pick<ArcToOptions, 'largeArc' | 'clockwise'> = {}
): Arc | null {
  const { largeArc = false, clockwise = true } = options
  const chord = point(start.x, start.y).distanceTo(end)
  if (chord > 2 * radius) return null
  const minor = radToDeg(2 * Math.asin(chord / (2 * radius)))
  return arcOnChord(start, end, radius, largeArc ? 360 - minor : minor, clockwise)
}

/** The arc from `start` to `end` that turns through `sweep` degrees. */
function arcOnChord(start: PointLike, end: PointLike, radius: number, sweep: number, clockwise: boolean): Arc {
  const from = point(start.x, start.y)
  // Turning clockwise, the centre lies to the right of the chord for
  // less than half a turn and to the left of it for more.
  const toCenter = from.angleTo(end) + (clockwise ? 90 : -90)
  const offset = radius * Math.cos(degToRad(sweep / 2))
  const mid = from.midpoint(end)
  const center = point(
    mid.x + offset * Math.cos(degToRad(toCenter)),
    mid.y + offset * Math.sin(degToRad(toCenter))
  )
  const startAngle = center.angleTo(from)
  return new Arc(center, radius, startAngle, startAngle + (clockwise ? sweep : -sweep))
}
