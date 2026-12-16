import { anchorOnDiamond, type AnchorSpec } from '../core/Anchor'
import { point, type Point } from '../core/Point'
import type { PointLike } from '../core/types'
import { Polygon } from './Polygon'

/** An axis-aligned diamond: a {@link Polygon} with a corner in the middle of each side of its box. */
export class Diamond extends Polygon {
  override readonly kind: string = 'diamond'

  constructor(center: PointLike, width: number, height: number) {
    const halfW = width / 2
    const halfH = height / 2
    super([
      point(center.x, center.y - halfH),
      point(center.x + halfW, center.y),
      point(center.x, center.y + halfH),
      point(center.x - halfW, center.y),
    ])
  }

  /** `'north east'` and the like are the middles of the sides, as in TikZ. */
  override anchor(spec: AnchorSpec): Point {
    return anchorOnDiamond(this.center, this.width, this.height, spec)
  }

  /** An anchor of the diamond whose sides are `sep` px further out. */
  anchorBeyond(spec: AnchorSpec, sep: number): Point {
    const { width: w, height: h } = this
    const side = 2 * sep * Math.hypot(w, h)
    return this.resize(w + side / (h || 1), h + side / (w || 1)).anchor(spec)
  }

  override moveTo(center: PointLike): Diamond {
    return new Diamond(center, this.width, this.height)
  }

  override resize(width: number, height: number): Diamond {
    return new Diamond(this.center, width, height)
  }
}

/**
 * Create an axis-aligned diamond centered at `center` with the given
 * bounding-box dimensions.
 */
export function diamond(
  center: PointLike,
  width: number,
  height: number
): Diamond {
  return new Diamond(center, width, height)
}
