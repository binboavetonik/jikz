import { anchorName, type AnchorSpec } from '../core/Anchor'
import type { Point } from '../core/Point'
import { polygonPath } from '../path/Path'
import { OutlineShape, type Drawing } from './OutlineShape'
import type { ShapeOptions } from './Shape'

/**
 * Base class for shapes with straight sides. Return the corners, and
 * border points, anchors, hit-testing, bounds and SVG follow:
 *
 * ```ts
 * class House extends AnchoredPolygon {
 *   readonly kind = 'house'
 *   get vertices(): Point[] {
 *     const { x, y } = this.center
 *     const hw = this.width / 2, hh = this.height / 2
 *     return [
 *       point(x - hw, y + hh),  // bottom left
 *       point(x - hw, y),       // wall left
 *       point(x, y - hh),       // roof apex
 *       point(x + hw, y),       // wall right
 *       point(x + hw, y + hh),  // bottom right
 *     ]
 *   }
 * }
 * new House({ center: point(100, 100), width: 70, height: 60 })
 * ```
 *
 * For curved sides, extend {@link OutlineShape}.
 */
export abstract class AnchoredPolygon<O extends ShapeOptions = ShapeOptions> extends OutlineShape<O> {
  /** The corners in order, on the page. The last joins up with the first. */
  abstract get vertices(): Point[]

  /**
   * A point for an anchor name of the shape's own (`'apex'`), or `null`.
   * The name comes in lower case with single spaces. Asked before the
   * compass names, which it may therefore replace.
   */
  protected customAnchor(_name: string): Point | null {
    return null
  }

  override anchor(spec: AnchorSpec): Point {
    const own = typeof spec === 'string' ? this.customAnchor(anchorName(spec)) : null
    return own ?? super.anchor(spec)
  }

  protected draw(): Drawing {
    return { outline: polygonPath(this.vertices.map((v) => v.sub(this.center))) }
  }
}
