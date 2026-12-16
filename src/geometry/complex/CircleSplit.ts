import { origin, point } from '../../core/Point'
import { circlePath, path } from '../../path/Path'
import { OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'
import { squareBox } from '../figures'

/**
 * Options of the circle split.
 * @experimental With {@link CircleSplit}.
 */
export type CircleSplitOptions = ShapeOptions

/**
 * A circle with a line across its middle. Anchors: `'text'` and
 * `'lower'`, the middles of the two halves.
 *
 * @experimental A node has one text, so two lines of it stand in for the
 * two parts. Parts with a text each are to come, and will change this.
 */
export class CircleSplit extends OutlineShape {
  readonly kind = 'circle split' as const

  protected override box(asked: Partial<Size>): Size {
    return squareBox(asked)
  }

  protected draw(width: number): Drawing {
    const r = width / 2
    return {
      outline: circlePath(origin, r),
      lines: path().moveTo(point(-r, 0)).lineTo(point(r, 0)),
      anchors: { text: point(0, -r / 2), lower: point(0, r / 2) },
    }
  }
}

/**
 * A {@link CircleSplit}, to draw as it is.
 * @experimental With the class.
 */
export function circleSplit(options?: CircleSplitOptions): CircleSplit {
  return new CircleSplit(options)
}
