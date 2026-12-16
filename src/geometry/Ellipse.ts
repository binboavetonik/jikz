import { Point, point } from '../core/Point'
import type { PointLike, AngleOptions } from '../core/types'
import { anchorOnEllipse, type AnchorSpec } from '../core/Anchor'
import { degToRad, EPSILON, approxEqual } from '../utils/math'
import type { Shape } from './Shape'

/**
 * An ellipse: a center, a radius each way, and a rotation.
 * Implements the geometry-level {@link Shape} contract.
 */
export class Ellipse implements Shape {
  readonly kind = 'ellipse' as const
  readonly center: Point
  /** Radius across: along x, before the rotation. */
  readonly rx: number
  /** Radius down: along y, before the rotation. */
  readonly ry: number
  /** Degrees, clockwise on the page. */
  readonly rotation: number

  constructor(center: PointLike, rx: number, ry: number, rotation = 0) {
    this.center = point(center.x, center.y)
    this.rx = Math.abs(rx)
    this.ry = Math.abs(ry)
    this.rotation = rotation
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Properties
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Whether the two radii are the same.
   */
  get isCircle(): boolean {
    return approxEqual(this.rx, this.ry, EPSILON)
  }

  /**
   * Eccentricity: sqrt(1 - minor² / major²).
   * 0 = circle, approaches 1 as ellipse becomes more elongated
   */
  get eccentricity(): number {
    const major = Math.max(this.rx, this.ry)
    const minor = Math.min(this.rx, this.ry)
    return Math.sqrt(1 - (minor * minor) / (major * major))
  }

  /**
   * Focal distance from center
   * sqrt(major² - minor²)
   */
  get focalDistance(): number {
    const major = Math.max(this.rx, this.ry)
    const minor = Math.min(this.rx, this.ry)
    return Math.sqrt(major * major - minor * minor)
  }

  /**
   * Get the two foci of the ellipse
   */
  get foci(): [Point, Point] {
    const c = this.focalDistance
    const rotRad = degToRad(this.rotation)

    // Foci are along the major axis
    const isHorizontalMajor = this.rx >= this.ry

    let dx: number, dy: number
    if (isHorizontalMajor) {
      dx = c * Math.cos(rotRad)
      dy = c * Math.sin(rotRad)
    } else {
      dx = -c * Math.sin(rotRad)
      dy = c * Math.cos(rotRad)
    }

    return [
      point(this.center.x - dx, this.center.y - dy),
      point(this.center.x + dx, this.center.y + dy),
    ]
  }

  /**
   * Area of the ellipse: π · rx · ry
   */
  get area(): number {
    return Math.PI * this.rx * this.ry
  }

  /**
   * Approximate circumference using Ramanujan's formula
   */
  get circumference(): number {
    const h = ((this.rx - this.ry) * (this.rx - this.ry)) /
              ((this.rx + this.ry) * (this.rx + this.ry))
    return Math.PI * (this.rx + this.ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)))
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Point Access
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get point on ellipse at given angle (in degrees)
   * Angle is measured from the center, 0° is along positive x-axis (before rotation)
   */
  pointAtAngle(angle: number, options?: AngleOptions): Point {
    const rad = options?.unit === 'rad' ? angle : degToRad(angle)
    const rotRad = degToRad(this.rotation)

    // Point on unrotated ellipse
    const x = this.rx * Math.cos(rad)
    const y = this.ry * Math.sin(rad)

    // Rotate and translate
    const cosRot = Math.cos(rotRad)
    const sinRot = Math.sin(rotRad)

    return point(
      this.center.x + x * cosRot - y * sinRot,
      this.center.y + x * sinRot + y * cosRot
    )
  }

  /**
   * Get points along the ellipse for rendering
   * @param segments - Number of line segments to approximate the ellipse
   */
  getPoints(segments = 64): Point[] {
    const points: Point[] = []
    const step = 360 / segments

    for (let angle = 0; angle < 360; angle += step) {
      points.push(this.pointAtAngle(angle))
    }

    return points
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Shape interface
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Bounding-box width (accounts for rotation).
   */
  get width(): number {
    const [minX, , maxX] = this.bounds
    return maxX - minX
  }

  /**
   * Bounding-box height (accounts for rotation).
   */
  get height(): number {
    const [, minY, , maxY] = this.bounds
    return maxY - minY
  }

  /**
   * Anchor point by name or angle. Delegates to {@link anchorOnEllipse},
   * the single source of truth for ellipse anchoring, passing
   * {@link Ellipse.rotation} through so rotated ellipses resolve anchors
   * on the rotated boundary. Named anchors ('north', 'ne', …) follow the
   * screen convention (see `ANCHOR_ANGLES`); numeric specs are
   * degrees; 'center' returns the center.
   */
  anchor(spec: AnchorSpec): Point {
    return anchorOnEllipse(this.center, this.rx, this.ry, spec, this.rotation)
  }

  /**
   * The point of the outline in the direction `angle` (degrees) from the
   * centre. ({@link pointAtAngle} takes the ellipse's own parameter instead.)
   */
  boundaryPoint(angle: number): Point {
    return this.anchor(angle)
  }

  /** Whether a point is inside the ellipse, or on it. */
  contains(p: PointLike, epsilon = EPSILON): boolean {
    return this.level(p) <= 1 + epsilon
  }

  /**
   * Copy with center at `newCenter`, axes and rotation preserved.
   */
  moveTo(newCenter: PointLike): Ellipse {
    return new Ellipse(newCenter, this.rx, this.ry, this.rotation)
  }

  /**
   * Copy resized so its (axis-aligned) bounding box matches width × height.
   * For an unrotated ellipse this sets `rx = width/2`, `ry = height/2`.
   * Rotation is cleared — fitting a rotated ellipse into an arbitrary
   * bounding box is not generally well-defined in one step.
   */
  resize(width: number, height: number): Ellipse {
    return new Ellipse(this.center, width / 2, height / 2, 0)
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Geometric Operations
  // ─────────────────────────────────────────────────────────────────────────────

  /** Whether a point is on the ellipse itself. */
  passesThrough(p: PointLike, epsilon = EPSILON): boolean {
    return approxEqual(this.level(p), 1, epsilon)
  }

  /** 1 on the ellipse, less inside and more outside. */
  private level(p: PointLike): number {
    const { x, y } = this.toLocalCoords(p)
    return (x / this.rx) ** 2 + (y / this.ry) ** 2
  }


  /**
   * Transform a point to the ellipse's local coordinate system
   * (centered at origin, unrotated)
   */
  private toLocalCoords(p: PointLike): Point {
    const dx = p.x - this.center.x
    const dy = p.y - this.center.y
    const rotRad = degToRad(-this.rotation)  // Negative to undo rotation

    return point(
      dx * Math.cos(rotRad) - dy * Math.sin(rotRad),
      dx * Math.sin(rotRad) + dy * Math.cos(rotRad)
    )
  }

  /**
   * Translate the ellipse
   */
  translate(dx: number, dy: number): Ellipse {
    return new Ellipse(this.center.add(dx, dy), this.rx, this.ry, this.rotation)
  }

  /** Scale about a point, its centre if none is given. */
  scale(factor: number, about: PointLike = this.center): Ellipse {
    const { x, y } = this.center
    const center = point(about.x + (x - about.x) * factor, about.y + (y - about.y) * factor)
    return new Ellipse(center, this.rx * factor, this.ry * factor, this.rotation)
  }

  /**
   * Rotate the ellipse by additional degrees
   */
  rotate(angle: number, about: PointLike = this.center): Ellipse {
    return new Ellipse(this.center.rotateAround(about, angle), this.rx, this.ry, this.rotation + angle)
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // SVG Path
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Generate SVG path data for the ellipse
   */
  toSVGPath(): string {
    // Use two arc commands to draw a complete ellipse
    const start = this.pointAtAngle(0)
    const mid = this.pointAtAngle(180)

    const largeArc = 0
    const sweep = 1

    return `M ${start.x} ${start.y} ` +
           `A ${this.rx} ${this.ry} ${this.rotation} ${largeArc} ${sweep} ${mid.x} ${mid.y} ` +
           `A ${this.rx} ${this.ry} ${this.rotation} ${largeArc} ${sweep} ${start.x} ${start.y} Z`
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Utilities
  // ─────────────────────────────────────────────────────────────────────────────

  /**
   * Get bounding box (approximate for rotated ellipses)
   */
  get bounds(): [number, number, number, number] {
    if (this.rotation === 0) {
      return [
        this.center.x - this.rx,
        this.center.y - this.ry,
        this.center.x + this.rx,
        this.center.y + this.ry,
      ]
    }

    // For rotated ellipse, compute tight bounds
    const rotRad = degToRad(this.rotation)
    const cos = Math.cos(rotRad)
    const sin = Math.sin(rotRad)

    // Half-widths of bounding box
    const ux = this.rx * cos
    const uy = this.rx * sin
    const vx = this.ry * sin
    const vy = this.ry * cos

    const halfWidth = Math.sqrt(ux * ux + vx * vx)
    const halfHeight = Math.sqrt(uy * uy + vy * vy)

    return [
      this.center.x - halfWidth,
      this.center.y - halfHeight,
      this.center.x + halfWidth,
      this.center.y + halfHeight,
    ]
  }

  equals(other: Ellipse, epsilon = EPSILON): boolean {
    return (
      this.center.equals(other.center, epsilon) &&
      approxEqual(this.rx, other.rx, epsilon) &&
      approxEqual(this.ry, other.ry, epsilon) &&
      approxEqual(this.rotation % 360, other.rotation % 360, epsilon)
    )
  }

  toString(): string {
    return `Ellipse(${this.center}, rx=${this.rx}, ry=${this.ry}, rot=${this.rotation}°)`
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Factory Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create an ellipse from center and semi-axes
 */
export function ellipse(center: PointLike, rx: number, ry: number, rotation = 0): Ellipse {
  return new Ellipse(center, rx, ry, rotation)
}

/**
 * Create an ellipse from center and the two axis endpoints
 */
export function ellipseFromAxes(center: PointLike, majorEnd: PointLike, minorEnd: PointLike): Ellipse {
  const c = point(center.x, center.y)
  const a = c.distanceTo(majorEnd)
  const b = c.distanceTo(minorEnd)
  const rotation = c.angleTo(majorEnd)
  return new Ellipse(center, a, b, rotation)
}

/**
 * Create an ellipse from the two foci and a point on the ellipse
 */
export function ellipseFromFoci(focus1: PointLike, focus2: PointLike, pointOnEllipse: PointLike): Ellipse {
  const f1 = point(focus1.x, focus1.y)
  const f2 = point(focus2.x, focus2.y)
  const p = point(pointOnEllipse.x, pointOnEllipse.y)

  // Center is midpoint of foci
  const center = f1.midpoint(f2)

  // 2a = sum of distances from any point to both foci
  const twoA = f1.distanceTo(p) + f2.distanceTo(p)
  const a = twoA / 2

  // c = distance from center to focus
  const c = center.distanceTo(f1)

  // b² = a² - c²
  const b = Math.sqrt(a * a - c * c)

  // Rotation is angle of major axis (line between foci)
  const rotation = f1.angleTo(f2)

  return new Ellipse(center, a, b, rotation)
}

/**
 * Create an ellipse that fits inside a rectangle
 */
export function ellipseInRect(x: number, y: number, width: number, height: number): Ellipse {
  const center = point(x + width / 2, y + height / 2)
  return new Ellipse(center, width / 2, height / 2)
}
