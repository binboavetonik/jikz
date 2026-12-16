import { point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { OutlineShape, turned, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { arrowHead, type SingleArrowOptions } from './SingleArrow'

/** Options of the double arrow: the single arrow's, for both heads. */
export type DoubleArrowOptions = SingleArrowOptions

/** As the single arrow's, with a head at either end. */
export const fitDoubleArrow = turned((content: Size, options: DoubleArrowOptions): Size => {
  const height = options.height || content.height + 2 * (options.headExtend ?? 10)
  const { length, narrow } = arrowHead(options, height)
  return { width: Math.max(content.width + 2 * narrow, 2 * length), height }
})

/**
 * A broad arrow with a head at either end, lying level: stand it up with
 * `borderRotate: 90`. Anchors as the single arrow's, numbered: `'tip 1'`
 * is on the right, `'tip 2'` on the left.
 */
export class DoubleArrow extends OutlineShape<DoubleArrowOptions> {
  readonly type = 'double arrow' as const

  protected draw(width: number, height: number): Drawing {
    const x = width / 2
    const { half, shaft, length, joint } = arrowHead(this.options, height, x)
    const anchors = {
      'before head 1': point(x - joint, -shaft),
      'before tip 1': point(x - length, -half),
      'tip 1': point(x, 0),
      'after tip 1': point(x - length, half),
      'after head 1': point(x - joint, shaft),
      'before head 2': point(joint - x, shaft),
      'before tip 2': point(length - x, half),
      'tip 2': point(-x, 0),
      'after tip 2': point(length - x, -half),
      'after head 2': point(joint - x, -shaft),
    }
    return { outline: polygonPath(Object.values(anchors)), anchors }
  }
}

export function doubleArrow(options?: DoubleArrowOptions): DoubleArrow {
  return new DoubleArrow(options)
}
