import { point } from '../../core/Point'
import { path } from '../../path/Path'
import { boxAnchors, OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'

/** Options of the rounded rectangle. */
export interface RoundedRectangleOptions extends ShapeOptions {
  /** Radius of its corners, px. By default its short sides are half circles. */
  cornerRadius?: number
}

/** The text ends where the corners start to turn. */
export function fitRoundedRectangle(content: Size, options: RoundedRectangleOptions): Size {
  const height = options.height || content.height
  return { width: content.width + 2 * Math.min(options.cornerRadius ?? Infinity, height / 2), height }
}

/**
 * A rectangle with round ends. To round the corners of a plain one a
 * little, the style `roundedCorners` will do.
 */
export class RoundedRectangle extends OutlineShape<RoundedRectangleOptions> {
  readonly type = 'rounded rectangle' as const

  protected draw(width: number, height: number): Drawing {
    const [x, y] = [width / 2, height / 2]
    const r = Math.max(0, Math.min(this.options.cornerRadius ?? Infinity, x, y))
    const turn = (p: ReturnType<typeof path>, px: number, py: number) =>
      r ? p.arcTo(r, r, 0, false, true, point(px, py)) : p
    let outline = path().moveTo(point(r - x, -y)).lineTo(point(x - r, -y))
    outline = turn(outline, x, r - y).lineTo(point(x, y - r))
    outline = turn(outline, x - r, y).lineTo(point(r - x, y))
    outline = turn(outline, -x, y - r).lineTo(point(-x, r - y))
    const cut = 2 * r * (1 - Math.SQRT1_2)
    const { north, south, east, west } = boxAnchors(width, height)
    return {
      outline: turn(outline, r - x, -y).close(),
      anchors: { ...boxAnchors(width - cut, height - cut), north: north!, south: south!, east: east!, west: west! },
    }
  }
}

export function roundedRectangle(options?: RoundedRectangleOptions): RoundedRectangle {
  return new RoundedRectangle(options)
}
