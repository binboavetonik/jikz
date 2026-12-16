import { point } from '../../core/Point'
import { path, rectPath } from '../../path/Path'
import { boxAnchors, OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions } from '../Shape'

/** Options of the cross-out. */
export type CrossOutOptions = ShapeOptions

/** A cross from corner to corner of a box that is not itself drawn. */
export class CrossOut extends OutlineShape {
  readonly kind = 'cross out' as const

  protected draw(width: number, height: number): Drawing {
    const [x, y] = [width / 2, height / 2]
    return {
      outline: rectPath(-x, -y, width, height),
      lines: path().moveTo(point(-x, -y)).lineTo(point(x, y)).moveTo(point(x, -y)).lineTo(point(-x, y)),
      hidden: true,
      anchors: boxAnchors(width, height),
    }
  }
}

export function crossOut(options?: CrossOutOptions): CrossOut {
  return new CrossOut(options)
}
