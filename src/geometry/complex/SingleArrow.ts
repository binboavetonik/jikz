import { point } from '../../core/Point'
import { polygonPath } from '../../path/Path'
import { OutlineShape, turned, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { cot } from '../figures'

/** Options of both arrow shapes. */
export interface SingleArrowOptions extends BorderRotateOptions {
  /** Angle at the tip, degrees. Default 90. */
  tipAngle?: number
  /** How far the head stands out from the shaft on either side, px. Default 10. */
  headExtend?: number
  /** How far the back of the head is cut in towards the tip, px. Default 0. */
  headIndent?: number
}

/** The measures of a head on an arrow `width` long and `height` across. */
export function arrowHead(options: SingleArrowOptions, height: number, room = Infinity) {
  const { tipAngle = 90, headExtend = 10, headIndent = 0 } = options
  const half = height / 2
  const shaft = Math.max(half - headExtend, half / 5)
  const length = Math.min(half * cot(tipAngle / 2), room)
  /** Px from the tip to where the head has narrowed to the shaft. */
  const narrow = (length * shaft) / half
  return { half, shaft, length, narrow, joint: length - Math.min(headIndent, length - narrow) }
}

/** The shaft is as high as the text, which reaches into the head until that gets too narrow. */
export const fitSingleArrow = turned((content: Size, options: SingleArrowOptions): Size => {
  const height = options.height || content.height + 2 * (options.headExtend ?? 10)
  const { length, narrow } = arrowHead(options, height)
  return { width: Math.max(content.width + narrow, length), height }
})

/**
 * A broad arrow pointing right: turn it with `borderRotate`. Anchors:
 * `'tip'`, `'tail'` and the corners either side of them and of the
 * joint with the shaft, clockwise: `'after tail'`, `'before head'`,
 * `'before tip'`, `'after tip'`, `'after head'`, `'before tail'`.
 */
export class SingleArrow extends OutlineShape<SingleArrowOptions> {
  readonly kind = 'single arrow' as const

  protected draw(width: number, height: number): Drawing {
    const x = width / 2
    const { half, shaft, length, narrow, joint } = arrowHead(this.options, height, width)
    const anchors = {
      'after tail': point(-x, -shaft),
      'before head': point(x - joint, -shaft),
      'before tip': point(x - length, -half),
      tip: point(x, 0),
      'after tip': point(x - length, half),
      'after head': point(x - joint, shaft),
      'before tail': point(-x, shaft),
    }
    return {
      outline: polygonPath(Object.values(anchors)),
      text: point(-narrow / 2, 0),
      anchors: { ...anchors, tail: point(-x, 0) },
    }
  }
}

export function singleArrow(options?: SingleArrowOptions): SingleArrow {
  return new SingleArrow(options)
}
