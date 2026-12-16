import { JikzError } from '../../core/errors'
import { point, polar, type Point } from '../../core/Point'
import type { PointLike } from '../../core/types'
import { polygonPath } from '../../path/Path'
import { boxAnchors, OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions } from '../Shape'

/**
 * What every callout is pointed with. Its size is that of the bubble:
 * the pointer sticks out of it.
 */
export interface PointerOptions extends ShapeOptions {
  /**
   * What it points at — TikZ's `callout absolute pointer`. In a picture
   * this can be a name as well: `'A'`, up to its border, or `'A.north'`.
   * A point inside the bubble leaves the pointer out.
   */
  pointer?: PointLike | string
  /** Without a {@link pointer}: which way it points, degrees clockwise from the right. Default 90, down. */
  pointerAngle?: number
  /** Without a {@link pointer}: how far it reaches beyond the bubble, px. */
  pointerLength?: number
}

/** Options of the rectangle callout. */
export interface CalloutOptions extends PointerOptions {
  /** Width of the pointer where it leaves the bubble, px. Default 15. */
  pointerWidth?: number
}

/**
 * The tip of the pointer, from the middle of the bubble. `reach` is how
 * far the bubble goes in a direction.
 */
export function tipOf(
  options: PointerOptions,
  center: PointLike,
  reach: (dir: Point) => number,
  { angle = 90, length = 20 } = {}
): { tip: Point; outside: boolean } {
  const { pointer } = options
  if (typeof pointer === 'string') {
    throw new JikzError('unknown-name', `Callout: only a picture can tell where "${pointer}" is. Give a point.`)
  }
  if (pointer) {
    const tip = point(pointer.x - center.x, pointer.y - center.y)
    const far = tip.distanceTo({ x: 0, y: 0 })
    return { tip, outside: far > 0 && far > reach(tip.scale(1 / far)) }
  }
  const dir = polar(options.pointerAngle ?? angle, 1)
  const out = Math.max(0, options.pointerLength ?? length)
  return { tip: dir.scale(reach(dir) + out), outside: out > 0 }
}

/** A speech bubble with corners. Anchor: `'pointer'`, its tip; the compass points are the bubble's. */
export class Callout extends OutlineShape<CalloutOptions> {
  readonly type = 'rectangle callout' as const

  protected draw(width: number, height: number): Drawing {
    const [x, y] = [width / 2, height / 2]
    const reach = (dir: Point) => Math.min(x / Math.abs(dir.x), y / Math.abs(dir.y))
    const { tip, outside } = tipOf(this.options, this.center, reach)
    const corners = [point(-x, -y), point(x, -y), point(x, y), point(-x, y)]
    const anchors = { ...boxAnchors(width, height), pointer: tip }
    if (!outside) return { outline: polygonPath(corners), anchors }
    const level = Math.abs(tip.x) * y > Math.abs(tip.y) * x
    const side = level ? (tip.x > 0 ? 1 : 3) : tip.y > 0 ? 2 : 0
    const from = corners[side]!
    const to = corners[(side + 1) % 4]!
    const long = from.distanceTo(to)
    const half = Math.min((this.options.pointerWidth ?? 15) / 2, long / 2)
    // Where the line to the tip leaves, kept clear of the corners.
    const exit = tip.scale(level ? x / Math.abs(tip.x) : y / Math.abs(tip.y))
    const at = Math.min(long - half, Math.max(half, from.distanceTo(exit)))
    const foot = [from.toward(to, (at - half) / long), tip, from.toward(to, (at + half) / long)]
    return { outline: polygonPath([...corners.slice(0, side + 1), ...foot, ...corners.slice(side + 1)]), anchors }
  }
}

export function callout(options?: CalloutOptions): Callout {
  return new Callout(options)
}
