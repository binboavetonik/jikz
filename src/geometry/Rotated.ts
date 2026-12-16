import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import { anchorAngle, type AnchorSpec } from '../core/Anchor'
import { rotatePathData } from '../path/rotatePath'
import type { Shape } from './Shape'

/**
 * A {@link Shape} decorator that rotates another shape around its center.
 *
 * Rotation is **geometric, not visual**: anchors, boundary points,
 * hit-testing and bounds all live in rotated absolute coordinates, so
 * edges attach to the rotated border exactly as they do for unrotated
 * shapes. `toSVGPath()` returns rotated path data (absolute commands),
 * so renderers need no special handling for the outline.
 *
 * Anchor semantics follow TikZ: named anchors rotate with the shape —
 * `anchor('north')` on a rectangle rotated 90° returns the point where
 * the pre-rotation north edge midpoint ended up (on the visual right).
 * `boundaryPoint(angle)` takes an *absolute* screen-convention angle, so
 * edge 'auto' attachment keeps working unchanged.
 *
 * `Node` wraps shapes in this automatically for `node({ rotate })`;
 * it can also wrap user-registered shapes by hand.
 */
export class Rotated implements Shape {
  readonly base: Shape
  readonly angle: number

  constructor(base: Shape, angle: number) {
    this.base = base
    this.angle = angle
  }

  /** Same tag as the wrapped shape — rotation is transparent to dispatch. */
  get kind(): string {
    return this.base.kind
  }

  /** Rotation is around the center, so the center is invariant. */
  get center(): Point {
    return this.base.center
  }

  private rotatePt(p: Point): Point {
    return p.rotateAround(this.center, this.angle)
  }

  private unrotatePt(p: PointLike): Point {
    return point(p.x, p.y).rotateAround(this.center, -this.angle)
  }

  /** Axis-aligned bounding box of the rotated outline. */
  get bounds(): [number, number, number, number] {
    const [minX, minY, maxX, maxY] = this.base.bounds
    const corners = [
      point(minX, minY),
      point(maxX, minY),
      point(maxX, maxY),
      point(minX, maxY),
    ].map((p) => this.rotatePt(p))

    const xs = corners.map((p) => p.x)
    const ys = corners.map((p) => p.y)
    return [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
    ]
  }

  /** Of the wrapped shape, as {@link resize} takes them; {@link bounds} is the box on the page. */
  get width(): number {
    return this.base.width
  }

  get height(): number {
    return this.base.height
  }

  get textCenter(): Point {
    return this.rotatePt(this.base.textCenter ?? this.center)
  }

  /**
   * Anchor by name or angle.
   *
   * Frame rules (matching the library's anchor philosophy — "named
   * anchors match TikZ; bare numbers match the screen"):
   *   - NAMED anchors rotate with the shape (TikZ semantics):
   *     `anchor('north')` on a rectangle rotated 90° lies on the
   *     visual right edge.
   *   - NUMERIC specs (including '30deg' strings) are ABSOLUTE screen
   *     directions, routed through {@link boundaryPoint}. This is what
   *     keeps edge 'auto' attachment correct: an edge approaching from
   *     the east hits the rotated shape's visual east border.
   */
  anchor(spec: AnchorSpec): Point {
    return this.rotatePt(this.base.anchor(this.own(spec)))
  }

  anchorBeyond(spec: AnchorSpec, sep: number): Point {
    const { base } = this
    const off = base.anchorBeyond?.(this.own(spec), sep)
    return this.rotatePt(off ?? base.resize(base.width + 2 * sep, base.height + 2 * sep).anchor(this.own(spec)))
  }

  /** The anchor of the wrapped shape that `spec` names here. */
  private own(spec: AnchorSpec): AnchorSpec {
    const angle = anchorAngle(spec)
    return angle === null ? spec : angle - this.angle
  }

  /**
   * Border point in an *absolute* screen-convention direction from the
   * center: ask the base shape in the unrotated direction, then rotate.
   */
  boundaryPoint(angle: number): Point {
    return this.rotatePt(this.base.boundaryPoint(angle - this.angle))
  }

  contains(p: PointLike): boolean {
    return this.base.contains(this.unrotatePt(p))
  }

  /**
   * Rotated outline as absolute SVG path data. Arcs are handled
   * (x-axis-rotation shifts by the angle; radii and sweep preserved).
   */
  toSVGPath(turned = 0): string {
    return rotatePathData(this.base.toSVGPath(turned + this.angle), this.angle, this.center)
  }

  moveTo(center: PointLike): Rotated {
    return new Rotated(this.base.moveTo(center), this.angle)
  }

  /** Resize the wrapped shape and keep the rotation. */
  resize(width: number, height: number): Rotated {
    return new Rotated(this.base.resize(width, height), this.angle)
  }

  toString(): string {
    return `Rotated(${this.base}, angle=${this.angle})`
  }
}

/**
 * Wrap `shape` in a {@link Rotated} rotating `angle` degrees
 * (clockwise on screen) around the shape's center.
 */
export function rotated(shape: Shape, angle: number): Rotated {
  return new Rotated(shape, angle)
}
