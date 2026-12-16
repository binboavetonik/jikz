import type { Point } from '../core/Point'
import type { PointLike } from '../core/types'
import type { AnchorSpec, Anchorable } from '../core/Anchor'

/**
 * What a {@link Node} needs of a shape, and what every geometric
 * primitive provides. Text and the space round it are the node's own.
 */
export interface Shape extends Anchorable {
  /**
   * Type tag for runtime dispatch. Implementations narrow this via
   * `readonly type = 'circle' as const`. Left as `string` on the
   * interface so geometry types don't need to reference a central union.
   */
  readonly type: string

  /**
   * The size that was asked for, and what {@link resize} sets: the box
   * around {@link center}, before {@link Rotated} turns it. Parts that
   * stick out of a shape's body (a callout's pointer) are not counted.
   */
  readonly width: number
  readonly height: number

  /**
   * The box round all that is drawn, on the page, as [minX, minY, maxX, maxY].
   */
  readonly bounds: [number, number, number, number]

  /** Where a node's text is centred, when that is not {@link center}. */
  readonly textCenter?: Point

  /**
   * Anchor point by name or angle (degrees).
   */
  anchor(spec: AnchorSpec): Point

  /**
   * An anchor `sep` px off the border — TikZ's `outer sep`. Boxes and
   * ellipses do without: the anchor of a copy that much larger on every
   * side is the same.
   */
  anchorBeyond?(spec: AnchorSpec, sep: number): Point

  /**
   * Point on the shape boundary in the given direction from center, in degrees.
   * Screen convention: 0° = east, angles increase clockwise in y-down
   * space (90° = south, 270° = north). See ANCHOR_ANGLES in core/Anchor.
   */
  boundaryPoint(angle: number): Point

  /**
   * Whether a point lies inside the border, or on it.
   */
  contains(p: PointLike): boolean

  /**
   * What is drawn, as SVG path data for a `d` attribute. `turned` is how
   * many degrees {@link Rotated} turns that afterwards: a sign that is to
   * stay upright, such as a minus, is drawn turned back by as much.
   */
  toSVGPath(turned?: number): string

  /**
   * Return a copy translated so that the shape's center is at `center`.
   */
  moveTo(center: PointLike): Shape

  /**
   * Return a copy of the given {@link width} and {@link height} about the
   * same center. A shape of fixed proportions (a circle) may come out
   * larger in one of them.
   */
  resize(width: number, height: number): Shape
}

/** A width and a height, px. */
export interface Size {
  readonly width: number
  readonly height: number
}

/**
 * What every shape factory takes. A {@link Node} passes `width` and
 * `height` as it has worked them out; a size left out is the shape's own
 * to choose. Spacing (`innerSep`, `outerSep`) is the node's business.
 */
export interface ShapeOptions {
  center?: PointLike
  width?: number
  height?: number
}
