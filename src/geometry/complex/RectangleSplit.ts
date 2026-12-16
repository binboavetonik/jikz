import { point } from '../../core/Point'
import { rectPath, path } from '../../path/Path'
import { boxAnchors, OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions } from '../Shape'

/**
 * Options of the rectangle split.
 * @experimental With {@link RectangleSplit}.
 */
export interface RectangleSplitOptions extends ShapeOptions {
  /** Number of parts, up to twenty. Default 2. */
  parts?: number
  /** Set the parts side by side rather than one above the other. Default false. */
  horizontal?: boolean
}

const ORDINALS =
  'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' '
  )

/**
 * A rectangle in equal parts. Anchors: `'one'`, `'two'`, …, the middle
 * of each part.
 *
 * @experimental A node has one text, centred on the whole. Parts with a
 * text each are to come, and will change this.
 */
export class RectangleSplit extends OutlineShape<RectangleSplitOptions> {
  readonly kind = 'rectangle split' as const

  protected draw(width: number, height: number): Drawing {
    const { parts = 2, horizontal = false } = this.options
    const n = Math.min(ORDINALS.length, Math.max(1, Math.round(parts)))
    const [x, y] = [width / 2, height / 2]
    let lines = path()
    for (let i = 1; i < n; i++) {
      const at = i / n - 0.5
      lines = horizontal
        ? lines.moveTo(point(at * width, -y)).lineTo(point(at * width, y))
        : lines.moveTo(point(-x, at * height)).lineTo(point(x, at * height))
    }
    const anchors = boxAnchors(width, height)
    for (let i = 0; i < n; i++) {
      const at = (i + 0.5) / n - 0.5
      anchors[ORDINALS[i]!] = horizontal ? point(at * width, 0) : point(0, at * height)
    }
    return { outline: rectPath(-x, -y, width, height), lines: n > 1 ? lines : undefined, anchors }
  }
}

/**
 * A {@link RectangleSplit}, to draw as it is.
 * @experimental With the class.
 */
export function rectangleSplit(options?: RectangleSplitOptions): RectangleSplit {
  return new RectangleSplit(options)
}
