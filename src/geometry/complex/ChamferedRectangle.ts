import { point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'
import { middle } from '../figures'

/** Options of the chamfered rectangle. */
export interface ChamferedRectangleOptions extends ShapeOptions {
  /** How much of each side the cut corners take, px. Default 8. */
  chamferSize?: number
}

/** The cuts touch the corners of the text's box. */
export function fitChamferedRectangle(content: Size, { chamferSize = 8 }: ChamferedRectangleOptions): Size {
  return { width: content.width + chamferSize, height: content.height + chamferSize }
}

/**
 * A rectangle with its corners cut off. Anchors: `'north east'`, … are
 * the middles of the cuts; `'before north east'` and `'after north
 * east'` their ends, counter-clockwise.
 */
export class ChamferedRectangle extends OutlineShape<ChamferedRectangleOptions> {
  readonly kind = 'chamfered rectangle' as const

  protected draw(width: number, height: number): Drawing {
    const [x, y] = [width / 2, height / 2]
    const cut = Math.max(0, Math.min(this.options.chamferSize ?? 8, x, y))
    const corners = {
      'north east': [point(x, cut - y), point(x - cut, -y)],
      'north west': [point(cut - x, -y), point(-x, cut - y)],
      'south west': [point(-x, y - cut), point(cut - x, y)],
      'south east': [point(x - cut, y), point(x, y - cut)],
    } as const
    return {
      outline: polygonPath(Object.values(corners).flat()),
      anchors: Object.fromEntries(
        Object.entries(corners).flatMap(([name, [before, after]]) => [
          [`before ${name}`, before],
          [name, middle(before, after)],
          [`after ${name}`, after],
        ])
      ),
    }
  }
}

export function chamferedRectangle(options?: ChamferedRectangleOptions): ChamferedRectangle {
  return new ChamferedRectangle(options)
}
